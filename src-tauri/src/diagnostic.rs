use super::*;
use std::net::{Ipv4Addr,ToSocketAddrs};
fn skip_name(buf:&[u8],mut pos:usize)->Option<usize>{
 loop{
  let size=*buf.get(pos)? as usize;
  pos+=1;
  if size==0{return Some(pos)}
  if size&192==192{return Some(pos+1)}
  if size>63{return None}
  pos+=size;
 }
}
fn answers(buf:&[u8],mut pos:usize)->Option<Vec<Ipv4Addr>>{
 let mut out=Vec::new();
 for _ in 0..u16::from_be_bytes([*buf.get(6)?,*buf.get(7)?]){
  pos=skip_name(buf,pos)?;
  let h=buf.get(pos..pos+10)?;
  let len=u16::from_be_bytes([h[8],h[9]]) as usize;
  pos+=10;
  let v=buf.get(pos..pos+len)?;
  if h[..4]==[0,1,0,1]&&len==4{
   out.push(Ipv4Addr::new(v[0],v[1],v[2],v[3]));
  }
  pos+=len;
 }
 Some(out)
}
// Compare the resolver egress seen by a public diagnostic name, never a browsing history.
pub fn check(alt:bool)->Result<Value,String>{
 let mut q=*b"\0\0\x01\0\0\x01\0\0\0\0\0\0\x06whoami\x06akamai\x03net\0\0\x01\0\x01";
 q[..2].copy_from_slice(&uuid::Uuid::new_v4().as_bytes()[..2]);
 let s=UdpSocket::bind("0.0.0.0:0").map_err(|_|"offline")?;
 s.set_read_timeout(Some(std::time::Duration::from_secs(4))).map_err(|_|"dns")?;
 s.connect(format!("{}:53",cfg(if alt{"backup"}else{"dns"}))).map_err(|_|"dns")?;
 s.send(&q).map_err(|_|"dns")?;
 let mut buf=[0;4096];
 let n=s.recv(&mut buf).map_err(|_|"dns")?;
 if n<=q.len()||buf[..2]!=q[..2]||buf[2]&130!=128||buf[3]&15!=0||buf[12..q.len()]!=q[12..]{return Err("dns".into())}
 let direct=answers(&buf[..n],q.len()).ok_or("dns")?;
 let system:Vec<_>=("whoami.akamai.net.",80).to_socket_addrs().map_err(|_|"dns")?
  .filter_map(|s|match s.ip(){std::net::IpAddr::V4(v)=>Some(v),_=>None}).collect();
 if system.is_empty()||direct.is_empty(){return Err("dns".into())}
 Ok(json!({"matched":system.iter().all(|ip|direct.contains(ip)),"system":system,"direct":direct}))
}
