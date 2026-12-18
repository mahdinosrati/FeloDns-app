using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Controls;
using System.Windows.Threading;
partial class Felo {
 public class Release {public string tag_name{get;set;}public Asset[] assets{get;set;}}
 public class Asset {public string name{get;set;}public string digest{get;set;}public long size{get;set;}}
 bool updating;
 DispatcherTimer updater=new DispatcherTimer{Interval=TimeSpan.FromHours(12)};
 const string defaultRepo="mahdinosrati/FeloDns-app";
 static string repository(string s){
 s=Regex.Replace(s.Trim(),@"^https://github\.com/","",RegexOptions.IgnoreCase).TrimEnd('/');
 if(!Regex.IsMatch(s,@"^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$"))throw new Exception(L("آدرس مخزن معتبر نیست","Invalid repository"));
 return s;
 }
 static bool verified(byte[] data,string hash){
 using(var sha=SHA256.Create())return string.Equals("sha256:"+BitConverter.ToString(sha.ComputeHash(data)).Replace("-",""),hash,StringComparison.OrdinalIgnoreCase);
 }
 async Task updates(bool manual){
 if(updating||closing)return;
 var input=get<TextBox>("repo");
 string repo=manual?input.Text.Trim():(string)settings.GetValue("Repo",defaultRepo);
 if(repo==""){
 if(manual){settings.SetValue("Repo","");text("result",L("دریافت خودکار خاموش است","Automatic downloads disabled"));}
 return;}
 updating=true;btn("check").IsEnabled=false;
 try{
 repo=repository(repo);
 if(manual){settings.SetValue("Repo",repo);input.Text=repo;text("result",L("در حال بررسی…","Checking…"));}
 using(var client=new HttpClient{Timeout=TimeSpan.FromSeconds(60),MaxResponseContentBufferSize=32*1024*1024}){
 client.DefaultRequestHeaders.UserAgent.ParseAdd("FeloDns/2.1");
 var release=js.Deserialize<Release>(await client.GetStringAsync("https://api.github.com/repos/"+repo+"/releases/latest"));
 Version ver;
 if(!Regex.IsMatch(release.tag_name,@"^v?\d+\.\d+\.\d+(\.\d+)?$")||!Version.TryParse(release.tag_name.TrimStart('v'),out ver))throw new Exception(L("برچسب نسخه نامعتبر است","Invalid version tag"));
 if(ver<=typeof(Felo).Assembly.GetName().Version){text("result",L("نسخه به‌روز است","Up to date"));return;}
 var asset=release.assets.FirstOrDefault(x=>x.name=="FeloDns-Setup.msi");
 if(asset==null||asset.size<1||asset.size>32*1024*1024||string.IsNullOrEmpty(asset.digest))throw new Exception(L("فایل قابل بررسی نیست","No verifiable FeloDns-Setup.msi asset"));
 string dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"FeloDns","Updates",repo.Replace('/','_'),ver.ToString());
 Directory.CreateDirectory(dir);
 string path=Path.Combine(dir,"FeloDns-Setup.msi");
 if(!File.Exists(path)){
 var data=await client.GetByteArrayAsync("https://github.com/"+repo+"/releases/download/"+release.tag_name+"/FeloDns-Setup.msi");
 if(data.LongLength!=asset.size||!verified(data,asset.digest))throw new Exception(L("هش فایل ناسازگار است","Digest mismatch"));
 using(var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write))f.Write(data,0,data.Length);
 popup(L("نسخه جدید دریافت شد ","New version downloaded ")+ver,true);
 }else if(!verified(File.ReadAllBytes(path),asset.digest))throw new Exception(L("فایل محلی با انتشار متفاوت است","Local file differs from release"));
 text("result",path);
 }
 }catch(Exception e){text("result",e.GetType()==typeof(Exception)?e.Message:L("نسخه عمومی در دسترس نیست","Public release unavailable"));}
 finally{updating=false;btn("check").IsEnabled=true;}
 }
}
