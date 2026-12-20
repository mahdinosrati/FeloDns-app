use super::*;
use sha2::{Sha256,Digest};
pub async fn check(app:&tauri::AppHandle,open:bool)->Result<Value,String>{
 let repo=cfg("repo");
 if repo.is_empty(){return Err("disabled".into())}
 let v:Value=client().get(format!("https://api.github.com/repos/{repo}/releases/latest")).send().await.map_err(|_|"offline")?.error_for_status().map_err(|_|"update")?.json().await.map_err(|_|"update")?;
 let tag=v["tag_name"].as_str().ok_or("update")?;
 let ver=tag.trim_start_matches('v');
 let parts=ver.split('.').map(str::parse::<u32>).collect::<Result<Vec<_>,_>>().map_err(|_|"version")?;
 if parts.len()!=3||parts.as_slice()<=[3,2,1].as_slice(){return Ok(json!("3.2.1"))}
 #[cfg(windows)]{
 let name=cfg("name");
 let names=[format!("{name}-Setup.msi"),format!("{name}-{ver}-x64.msi")];
 let asset=v["assets"].as_array().ok_or("asset")?.iter().find(|x|names.iter().any(|n|x["name"].as_str()==Some(n.as_str()))).ok_or("asset")?;
 let file=asset["name"].as_str().ok_or("asset")?;
 let size=asset["size"].as_u64().ok_or("size")?;
 if !(1..67108864).contains(&size){return Err("size".into())}
 let dir=app.path().app_cache_dir().map_err(|_|"cache")?.join("updates");std::fs::create_dir_all(&dir).map_err(|_|"cache")?;
 let path=dir.join(format!("{ver}.msi"));
 let valid=|data:&[u8]|data.len() as u64==size&&json!(format!("sha256:{:x}",Sha256::digest(data)))==asset["digest"];
 if !std::fs::read(&path).is_ok_and(|d|valid(&d)){
 let mut res=reqwest::Client::builder().https_only(true).timeout(std::time::Duration::from_secs(90)).build().map_err(|_|"http")?.get(format!("https://github.com/{repo}/releases/download/{tag}/{file}")).send().await.map_err(|_|"offline")?;
 let mut data=Vec::new();
 while let Some(chunk)=res.chunk().await.map_err(|_|"download")?{data.extend_from_slice(&chunk);if data.len() as u64>size{return Err("size".into())}}
 if !valid(&data){return Err("digest".into())}
 std::fs::write(&path,data).map_err(|_|"cache")?;
 }
 if open{windows::native(app,"stop",Value::Null)?;
 let root=std::env::var("SystemRoot").map_err(|_|"windows")?;
 std::process::Command::new(std::path::Path::new(&root).join("System32/msiexec.exe")).arg("/i").arg(path).spawn().map_err(|_|"installer")?;app.exit(0);}
 }
 #[cfg(target_os="android")]
 if open{use tauri_plugin_opener::OpenerExt;app.opener().open_url(format!("https://github.com/{repo}/releases/latest"),None::<&str>).map_err(|_|"open")?;}
 Ok(json!(tag))
}
