mod update;
mod diagnostic;
use serde_json::{Value,json};
use std::net::UdpSocket;
use tauri::Manager;
#[cfg(windows)]mod windows;
fn cfg(k:&str)->String{let b:Value=serde_json::from_str(include_str!("../../brand.json")).unwrap();b[k].as_str().unwrap().into()}
#[cfg(target_os="android")]
type Bridge=tauri::plugin::PluginHandle<tauri::Wry>;
async fn device(app:&tauri::AppHandle,op:&str,data:Value)->Result<Value,String>{
 #[cfg(windows)]{
 let a=app.clone();let cmd=op.to_owned();
 tauri::async_runtime::spawn_blocking(move||windows::native(&a,&cmd,data)).await.map_err(|_|"service")?
 }
 #[cfg(target_os="android")]{
 app.state::<Bridge>().run_mobile_plugin_async("execute",json!({"op":op,"data":data})).await.map_err(|_|"vpn".into())
 }
}
fn extract(h:&str,p:&str)->String{
 regex::Regex::new(p).unwrap().captures(h).map(|c|html_escape::decode_html_entities(c[1].trim()).into_owned()).unwrap_or_default()
}
fn client()->reqwest::Client{reqwest::Client::builder().user_agent("FeloDns/3").timeout(std::time::Duration::from_secs(12)).redirect(reqwest::redirect::Policy::none()).build().unwrap()}
async fn session(d:&Value)->Result<Value,String>{
 let token=d["token"].as_str().ok_or("login")?.trim().trim_end_matches('/').rsplit('/').next().unwrap().split(['?','#']).next().unwrap();
 if !regex::Regex::new(r"^[A-Za-z0-9_-]{1,256}$").unwrap().is_match(token){return Err("invalid".into())}
 let secret=d["secret"].as_str().ok_or("login")?;
 let host=cfg("panel");let hyper=cfg("protocol")=="hyperdns";
 let http=client();
 let req=if hyper{http.post(format!("{host}/ip/{token}")).json(&json!({"secret":secret}))}else{http.post(format!("{host}/v1/session")).json(&json!({"token":token,"secret":secret}))};
 let r=req.send().await.map_err(|_|"offline")?;let ok=r.status().is_success();
 let j:Value=r.json().await.map_err(|_|"panel")?;
 if !ok{return Err(j["reason"].as_str().unwrap_or("panel").into())}
 if !hyper{if !j["name"].is_string()||!j["ip"].is_string(){return Err("panel".into())}return Ok(j)}
 let ip=j["bound_ip"].as_str().or(j["detected_ip"].as_str()).ok_or("panel")?;
 let h=http.get(format!("{host}/sub/{token}")).send().await.map_err(|_|"offline")?.text().await.map_err(|_|"offline")?;
 Ok(json!({"country":j["country_code"],"ip":ip,"name":extract(&h,r#"class="value-lg">([^<]+)"#),"traffic":extract(&h,r#"id="traffic-display">([^<]+)"#),"left":extract(&h,r#"id="traffic-remaining"[^>]*>([^<]+)"#),"percent":extract(&h,r#"id="traffic-fill"[^>]*width:\s*([0-9.]+)%"#).parse::<f64>().ok(),"expires_at":extract(&h,r#"data-expires="([0-9]+)"#).parse::<u64>().ok()}))
}
fn ping(alternate:bool)->Result<u128,String>{
 let s=UdpSocket::bind("0.0.0.0:0").map_err(|_|"offline")?;
 s.set_read_timeout(Some(std::time::Duration::from_secs(3))).map_err(|_|"offline")?;
 s.connect(format!("{}:53",cfg(if alternate{"backup"}else{"dns"}))).map_err(|_|"offline")?;
 let mut q=*b"\0\0\x01\0\0\x01\0\0\0\0\0\0\x07example\x03com\0\0\x01\0\x01";
 q[..2].copy_from_slice(&uuid::Uuid::new_v4().as_bytes()[..2]);
 let t=std::time::Instant::now();s.send(&q).map_err(|_|"dns")?;
 let mut buf=[0;4096];let n=s.recv(&mut buf).map_err(|_|"dns")?;
 if n<=q.len()||buf[..2]!=q[..2]||buf[2]&128==0||buf[3]&15!=0||buf[6..8]==[0,0]||buf[12..q.len()]!=q[12..]{return Err("dns".into())}
 Ok(t.elapsed().as_millis().max(1))
}
#[tauri::command]
async fn action(app:tauri::AppHandle,op:String,data:Value)->Result<Value,String>{
 match op.as_str(){
 "login"|"renew"=>{
 let d=if op=="renew"{device(&app,"load",Value::Null).await?}else{data};
 let result=session(&d).await?;
 if op=="login"{device(&app,"save",d).await?;}Ok(result)
 }
 "ping"=>Ok(json!(tauri::async_runtime::spawn_blocking(move||ping(data==true)).await.map_err(|_|"dns")??)),
 "leak"=>tauri::async_runtime::spawn_blocking(move||diagnostic::check(data==true)).await.map_err(|_|"dns")?,
 "startup"|"widget"|"vpnSettings"|"status"|"start"|"stop"|"network"|"forget"=>device(&app,&op,data).await,
 "notify"=>{use tauri_plugin_notification::NotificationExt;app.notification().builder().title(cfg("name")).body(data.as_str().unwrap_or("")).show().map_err(|_|"notify")?;Ok(Value::Null)}
 "update"|"release"=>update::check(&app,op=="release").await,
 "site"|"telegram"=>{use tauri_plugin_opener::OpenerExt;let url=if op=="release"{format!("https://github.com/{}/releases/latest",cfg("repo"))}else{cfg(&op)};app.opener().open_url(url,None::<&str>).map_err(|_|"open")?;Ok(Value::Null)}
 _=>Err("invalid".into())}
}
#[cfg_attr(mobile,tauri::mobile_entry_point)]
pub fn run(){
 let b=tauri::Builder::default();
 #[cfg(windows)]let b=b.plugin(tauri_plugin_single_instance::init(|app,_,_|{if let Some(w)=app.get_webview_window("main"){let _=w.show();let _=w.unminimize();let _=w.set_focus();}})).setup(|app|{windows::tray(app)?;Ok(())});
 #[cfg(target_os="android")]let b=b.plugin(tauri::plugin::Builder::<tauri::Wry,()>::new("dnsbridge").setup(|app,api|{app.manage(api.register_android_plugin("ir.felodns.nativebridge","DnsPlugin")?);Ok(())}).build());
 b.plugin(tauri_plugin_opener::init()).plugin(tauri_plugin_notification::init()).invoke_handler(tauri::generate_handler![action]).run(tauri::generate_context!()).unwrap()
}

