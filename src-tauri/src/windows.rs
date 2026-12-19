use super::*;
use std::{fs::{File,OpenOptions},io::{Read,Write},os::windows::fs::OpenOptionsExt,sync::Mutex};
static PIPE:Mutex<Option<File>>=Mutex::new(None);
#[repr(C)]struct Blob{len:u32,ptr:*mut u8}
#[link(name="crypt32")]
extern "system"{
 fn CryptProtectData(a:&Blob,b:usize,c:usize,d:usize,e:usize,f:u32,g:&mut Blob)->i32;
 fn CryptUnprotectData(a:&Blob,b:usize,c:usize,d:usize,e:usize,f:u32,g:&mut Blob)->i32;
}
#[link(name="kernel32")]
extern "system"{fn LocalFree(p:*mut u8)->usize;}
fn protect(mut bytes:Vec<u8>,save:bool)->Result<Vec<u8>,String>{
 let input=Blob{len:bytes.len() as u32,ptr:bytes.as_mut_ptr()};
 let mut out=Blob{len:0,ptr:std::ptr::null_mut()};
 unsafe{
 let f=if save{CryptProtectData}else{CryptUnprotectData};
 if f(&input,0,0,0,0,1,&mut out)==0{return Err("vault".into())}
 let v=std::slice::from_raw_parts(out.ptr,out.len as usize).to_vec();LocalFree(out.ptr);Ok(v)}
}
fn rpc(file:&mut File,request:&[u8])->std::io::Result<()>{
 file.write_all(request)?;let mut ack=[0];file.read_exact(&mut ack)?;
 if ack[0]!=1{return Err(std::io::ErrorKind::Other.into())}Ok(())
}
pub fn native(app:&tauri::AppHandle,op:&str,data:Value)->Result<Value,String>{
 let mut pipe=PIPE.lock().unwrap();
 let dir=app.path().app_data_dir().map_err(|_|"vault")?;
 let path=dir.join("session.dat");
 match op{
 "save"=>{std::fs::create_dir_all(dir).map_err(|_|"vault")?;
 std::fs::write(path,protect(data.to_string().into_bytes(),true)?).map_err(|_|"vault")?;}
 "load"=>return serde_json::from_slice(&protect(std::fs::read(path).map_err(|_|"login")?,false)?).map_err(|_|"vault".into()),
 "forget"=>{if path.exists(){std::fs::remove_file(path).map_err(|_|"vault")?;}}
 "stop"=>{if let Some(mut f)=pipe.take(){rpc(&mut f,&[2]).map_err(|_|"restore")?}}
 "startup"=>{
  use winreg::{RegKey,enums::HKEY_CURRENT_USER};
  let (key,_)=RegKey::predef(HKEY_CURRENT_USER).create_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run").map_err(|_|"service")?;
  let name=cfg("name");
  if data.as_bool()==Some(true){
   let exe=std::env::current_exe().map_err(|_|"service")?;
   key.set_value(&name,&format!("\"{}\"",exe.display())).map_err(|_|"service")?;
  }else if let Err(e)=key.delete_value(&name){if e.kind()!=std::io::ErrorKind::NotFound{return Err("service".into())}}
 }
 "network"|"start"=>{
 let sock=UdpSocket::bind("0.0.0.0:0").map_err(|_|"offline")?;
 sock.connect(format!("{}:53",cfg("dns"))).map_err(|_|"offline")?;
 let addr=sock.local_addr().map_err(|_|"offline")?.ip();
 let list=ipconfig::get_adapters().map_err(|_|"offline")?;
 let names:Vec<_>=list.iter().filter(|a|a.gateways().iter().any(|g|g.is_ipv4())).map(|a|a.friendly_name()).collect();
 let target=data.as_str().or(data["adapter"].as_str()).unwrap_or("");
 let a=list.iter().find(|a|if target.is_empty(){a.ip_addresses().contains(&addr)}else{a.friendly_name()==target}).ok_or("offline")?;
 if op=="network"{return Ok(json!({"route":format!("{}-{}",a.adapter_name(),addr),"names":names,"active":pipe.is_some()}))}
 let id=uuid::Uuid::parse_str(a.adapter_name().trim_matches(&['{','}'][..])).map_err(|_|"offline")?;
 if let Some(mut f)=pipe.take(){rpc(&mut f,&[2]).map_err(|_|"restore")?}
 let mut f=OpenOptions::new().access_mode(0x0012019B).custom_flags(0x00100000|0x00010000).open(format!(r"\\.\pipe\{}.Resolver.v1",cfg("name"))).map_err(|_|"service")?;
 let mut cmd=vec![if data["alternate"]==true{3u8}else{1u8}];cmd.extend(id.to_bytes_le());rpc(&mut f,&cmd).map_err(|_|"service")?;*pipe=Some(f);
 }
 _=>return Err("invalid".into())
 }Ok(Value::Null)
}
pub fn tray(app:&mut tauri::App)->tauri::Result<()>{
 use tauri::{menu::MenuBuilder,tray::TrayIconBuilder,Emitter};
 let menu=MenuBuilder::new(app).text("open",cfg("name")).text("toggle","اتصال / قطع • Connect / Disconnect").text("quit","خروج • Exit").build()?;
 TrayIconBuilder::new().icon(app.default_window_icon().unwrap().clone()).menu(&menu).on_menu_event(|app,event|{
 let win=app.get_webview_window("main").unwrap();
 match event.id().as_ref(){"quit"=>app.exit(0),"toggle"=>{let _=win.emit("toggle",());},_=>{let _=win.show();let _=win.unminimize();let _=win.set_focus();}}
 }).build(app)?;Ok(())
}
