using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using System.Windows.Threading;
using System.Security.Cryptography;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Web.Script.Serialization;
using Microsoft.Win32;
[assembly:System.Reflection.AssemblyTitle("FeloDns")]
[assembly:System.Reflection.AssemblyVersion("2.1.0.0")]
partial class Felo {
 const string host="https://dns.felodns.ir:37011",key=@"SOFTWARE\FeloDNS";
 static HttpClient http=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(15)};
 static JavaScriptSerializer js=new JavaScriptSerializer();
 public class Response{public string reason{get;set;}public string detected_ip{get;set;}public string bound_ip{get;set;}}
 public class Backup{public string id{get;set;}}
 Backup old;
 string token,ip;
 bool busy,connected;
 static string[] read(string id){
 string path=@"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\"+id;
 string s=Convert.ToString(Registry.GetValue(path,"NameServer",""));
 return Regex.Split(s,@"[,;\s]+").Where(v=>v!="" && IPAddress.Parse(v).AddressFamily==AddressFamily.InterNetwork).ToArray();
 }
 static System.IO.Pipes.NamedPipeClientStream resolver;
 static readonly object dnsLock=new object();
 static void request(byte command,Guid id){
  lock(dnsLock){
   try{
    if(resolver==null){
     resolver=new System.IO.Pipes.NamedPipeClientStream(".","FeloDns.Resolver.v1",
       System.IO.Pipes.PipeAccessRights.ReadWrite,System.IO.Pipes.PipeOptions.Asynchronous,
       System.Security.Principal.TokenImpersonationLevel.Identification,System.IO.HandleInheritability.None);
     resolver.Connect(4000);
    }
    byte[] data=command==1?new byte[]{command}.Concat(id.ToByteArray()).ToArray():new byte[]{command};
    resolver.Write(data,0,data.Length);
    var result=new byte[1];
    var ar=resolver.BeginRead(result,0,1,null,null);
    if(!ar.AsyncWaitHandle.WaitOne(20000)||resolver.EndRead(ar)!=1||result[0]!=1)throw new System.IO.IOException();
    if(command==2){resolver.Dispose();resolver=null;}
   }catch{
    if(resolver!=null)resolver.Dispose();
    resolver=null;
    throw new Exception(L("سرویس DNS در دسترس نیست یا تغییر شبکه انجام نشد. نصب برنامه را بررسی کنید.","DNS service unavailable or network change failed. Check the installation."));
   }
  }
 }
 static void set(string id,string[] ips){
  if(!ips.SequenceEqual(new[]{server,"1.1.1.1"}))throw new InvalidOperationException();
  request(1,Guid.Parse(id));
 }
 void restore(){
  if(old==null)return;
  request(2,Guid.Empty);
  old=null;
 }

 static async Task<string> register(string t,string password){
 using(var body=new StringContent(js.Serialize(new{secret=password}),Encoding.UTF8,"application/json"))
 using(var res=await http.PostAsync(host+"/ip/"+t,body)){
 var r=js.Deserialize<Response>(await res.Content.ReadAsStringAsync());
 if(!res.IsSuccessStatusCode){
 switch(r.reason){
 case "secret":case "invalid":throw new Exception(L("توکن یا رمز ثبت اشتباه است","Incorrect token or secret"));
 case "expired":throw new Exception(L("اشتراک منقضی شده است","Subscription expired"));
 case "quota":throw new Exception(L("حجم اشتراک تمام شده است","Data limit reached"));
 case "conflict":throw new Exception(L("این IP برای مشترک دیگری ثبت شده است","IP belongs to another account"));
 case "suspended":throw new Exception(L("اشتراک غیرفعال است","Account suspended"));
 default:throw new Exception(L("خطای ثبت در پنل ","Registration error ")+(int)res.StatusCode);
 }}
 IPAddress a;
 return IPAddress.TryParse(r.bound_ip??r.detected_ip,out a)?a.ToString():"";
 }}
 static bool english;
 static string L(string fa,string en){return english?en:fa;}
 Window w;
 TextBox link,shown;
 PasswordBox secret;
 NetworkInterface card;
 bool reveal,closing,checking;
 string account="",traffic="",message="",profile="",selected="";
 DateTime expires=DateTime.MinValue;
 Stopwatch elapsed=new Stopwatch();
 long prior;
 DispatcherTimer second=new DispatcherTimer{Interval=TimeSpan.FromSeconds(1)},sync=new DispatcherTimer{Interval=TimeSpan.FromMinutes(3)};
 RegistryKey settings=Registry.CurrentUser.CreateSubKey(key);
 T get<T>(string id) where T:FrameworkElement{return (T)w.FindName(id);}
 TextBlock tx(string id){return get<TextBlock>(id);}
 Button btn(string id){return get<Button>(id);}
 static Brush color(string s){return (Brush)new BrushConverter().ConvertFromString(s);}
 void text(string id,string v){tx(id).Text=v;tx(id).ToolTip=v;}
 void mask(bool show){
 if(reveal==show)return;
 reveal=show;
 if(show)shown.Text=secret.Password;
 else {secret.Password=shown.Text;shown.Clear();}
 shown.Visibility=show?Visibility.Visible:Visibility.Collapsed;
 secret.Visibility=show?Visibility.Collapsed:Visibility.Visible;
 }
 void choose(){
 var list=NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up && n.Supports(NetworkInterfaceComponent.IPv4)&&n.GetIPProperties().GatewayAddresses.Any(g=>g.Address.AddressFamily==AddressFamily.InterNetwork)).ToArray();
 card=list.FirstOrDefault(n=>n.Id==selected)??list.FirstOrDefault();
 var menu=new ContextMenu{Background=color("#10243A"),Foreground=Brushes.White};
 foreach(var n in list){
 var item=new MenuItem{Header=n.Name,Padding=new Thickness(10,6,10,6)};
 item.Click+=delegate{card=n;selected=n.Id;refresh();};menu.Items.Add(item);
 }
 btn("network").ContextMenu=menu;
 }
 double remaining=-1;
 string leftText="";
 bool waiting,testingLink;
 int lost;
 DateTime retryAt,checkAt;
 double scale;
 void quota(string html){
 leftText=extract(html,"id=\"traffic-remaining\"[^>]*>([^<]+)");
 string pct=extract(html,"id=\"traffic-fill\"[^>]*width:\\s*([0-9.]+)%");
 double used;
 remaining=traffic.IndexOf("Unlimited",StringComparison.OrdinalIgnoreCase)>=0||!double.TryParse(pct,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out used)?-1:Math.Max(0,Math.Min(100,100-used));
 leftText=Regex.Match(leftText,@"[\d.,]+\s*[KMGT]?B",RegexOptions.IgnoreCase).Value;
 }
 bool light,options;
 bool showingOptions,rendering;
 int pageRevision;
 Stopwatch phase=new Stopwatch();
 double lastDraw=-1;
 bool animate {get{return SystemParameters.ClientAreaAnimation&&!SystemParameters.HighContrast;}}
 static DoubleAnimation glide(double from,double to,int milliseconds){
 return new DoubleAnimation(from,to,TimeSpan.FromMilliseconds(milliseconds)){
 EasingFunction=new CubicEase{EasingMode=EasingMode.EaseOut},FillBehavior=FillBehavior.Stop};
 }
 void switchPage(){
 if(showingOptions==options)return;
 showingOptions=options;
 int revision=++pageRevision;
 var enter=get<Grid>(options?"options":"dashboard");
 var leave=get<Grid>(options?"dashboard":"options");
 leave.IsHitTestVisible=false;leave.IsEnabled=false;
 enter.IsEnabled=true;enter.IsHitTestVisible=true;
 bool hidden=enter.Visibility!=Visibility.Visible;
 enter.Visibility=Visibility.Visible;
 if(!animate){enter.BeginAnimation(UIElement.OpacityProperty,null);enter.Opacity=1;enter.RenderTransform=Transform.Identity;leave.Visibility=Visibility.Collapsed;return;}
 double direction=options?1:-1;
 foreach(var panel in new[]{enter,leave}){
 bool incoming=panel==enter;
 var offset=panel.RenderTransform as TranslateTransform;
 if(offset==null||offset.IsFrozen)panel.RenderTransform=offset=new TranslateTransform();
 double x=incoming&&hidden?direction*16:offset.X;
 double alpha=incoming&&hidden?0:panel.Opacity;
 int duration=incoming?235:145;
 offset.X=incoming?0:-direction*12;
 offset.BeginAnimation(TranslateTransform.XProperty,glide(x,incoming?0:-direction*12,duration));
 panel.Opacity=incoming?1:0;
 var fade=glide(alpha,incoming?1:0,duration);
 if(!incoming)fade.Completed+=delegate{if(revision==pageRevision)leave.Visibility=Visibility.Collapsed;};
 panel.BeginAnimation(UIElement.OpacityProperty,fade);
 }
 }
 void frame(object sender,EventArgs e){
 double now=phase.Elapsed.TotalMilliseconds;
 if(now-lastDraw<(connected||busy?15:38))return;
 lastDraw=now;wave();
 }
 void updateMotion(){
 bool run=w.IsVisible&&!options&&!closing&&animate&&w.WindowState!=WindowState.Minimized;
 if(run==rendering)return;
 rendering=run;
 if(run){phase.Start();CompositionTarget.Rendering+=frame;}
 else{phase.Stop();CompositionTarget.Rendering-=frame;}
 }
 void soften(Button b){
 var size=new ScaleTransform();
 b.RenderTransformOrigin=new Point(.5,.5);b.RenderTransform=size;
 Action update=delegate{
 double to=b.IsPressed ? .954:b.IsMouseOver?1.025:1;
 if(!animate)to=1;
 var curve=glide(size.ScaleX,to,b.IsPressed?80:150);
 size.ScaleX=size.ScaleY=to;
 size.BeginAnimation(ScaleTransform.ScaleXProperty,curve);
 size.BeginAnimation(ScaleTransform.ScaleYProperty,curve);
 };
 b.MouseEnter+=delegate{update();};b.MouseLeave+=delegate{update();};
 b.PreviewMouseLeftButtonDown+=delegate{b.Dispatcher.BeginInvoke(update);};
 b.PreviewMouseLeftButtonUp+=delegate{b.Dispatcher.BeginInvoke(update);};
 b.LostMouseCapture+=delegate{b.Dispatcher.BeginInvoke(update);};
 }
 Brush ink(string id){return (Brush)w.Resources[id];}
 void palette(){
 w.Resources["glass"]=new LinearGradientBrush(light?Color.FromArgb(156,241,247,255):Color.FromArgb(135,31,49,78),light?Color.FromArgb(92,216,232,255):Color.FromArgb(70,23,36,64),35);
 string[] keys={"bg","ink","muted","line","waveInk","accent","buttonInk","tint","track","fieldBg","warning"};
 string[] colors=light?new[]{"#FAFAFA","#0B0B10","#5B5B62","#CECFD5","#1840FF","#103CFF","#113AFF","#EAF3FF","#D3D3DA","#FFFFFF","#AD4D00"}:
 new[]{"#0B101A","#F4F6FC","#A7B1C3","#3A4353","#739DFF","#1249FF","#AAC8FF","#0D2045","#30394E","#121C2D","#FFBC70"};
 for(int i=0;i<keys.Length;i++){
 var before=w.Resources[keys[i]] as SolidColorBrush;
 var after=new SolidColorBrush((Color)ColorConverter.ConvertFromString(colors[i]));
 if(before!=null&&animate)after.BeginAnimation(SolidColorBrush.ColorProperty,new ColorAnimation(before.Color,after.Color,TimeSpan.FromMilliseconds(240)){EasingFunction=new SineEase{EasingMode=EasingMode.EaseInOut},FillBehavior=FillBehavior.Stop});
 w.Resources[keys[i]]=after;
 }
 get<Rectangle>("brandBase").Fill=light?Brushes.White:Brushes.Black;
 get<Path>("wordmark").Fill=get<Path>("dnsMark").Fill=light?color("#0A153B"):Brushes.White;
 get<Ellipse>("brandDot").Fill=color("#154DE0");
 }
 void wave(){
 if(options||w.WindowState==WindowState.Minimized)return;
 double now=phase.Elapsed.TotalSeconds;
 double delta=Math.Min(.08,now-lastPhase);lastPhase=now;
 angle+=delta*(busy||waiting?2.3:active?1:.27);
 double t=angle;
 rotor.Angle=busy||waiting?now*90:0;
 spinner.Angle=busy?now*300:0;
 var shape=new StreamGeometry();
 using(var ctx=shape.Open()){
 for(int k=0;k<23;k++){
 double u=k/22.0,rot=u*1.52+0.12*Math.Sin(t*.54);
 for(int j=0;j<164;j++){
 double a=j*Math.PI/82;
 double r=79+18*Math.Cos(2*a+rot*2.55+t*.53)+12*Math.Cos(3*a-rot*2.33-t*.41)+3*Math.Sin(2*a+t*.44);
 var p=new Point(142+1.14*r*Math.Cos(a),117+.95*r*Math.Sin(a));
 if(j==0)ctx.BeginFigure(p,false,true);else ctx.LineTo(p,true,false);
 }
 }}
 shape.Freeze();get<Path>("wave").Data=shape;
 }
 void screen(bool show){
 options=show;mask(false);refresh();
 }
 void meter(){
 bool limited=remaining>=0&&account!="";
 bool unlimited=traffic.IndexOf("Unlimited",StringComparison.OrdinalIgnoreCase)>=0;
 var bar=get<Border>("bar");
 double width=limited?276*remaining/100:0;
 if(Math.Abs(width-bar.Width)>.1){
 double from=bar.Width;bar.Width=width;
 if(animate&&w.IsLoaded)bar.BeginAnimation(FrameworkElement.WidthProperty,glide(from,width,350));
 }
 bar.Background=remaining<=10?ink("warning"):ink("accent");
 string v=leftText;
 if(traffic.Contains("/")&&v!=""){
 string cap=traffic.Split('/').Last().Trim();
 string unit=cap.Split(' ').Last();
 if(v.EndsWith(" "+unit))v=v.Substring(0,v.Length-unit.Length-1);
 v+=" / "+cap;
 }
 number("left",limited?(v==""?remaining.ToString("0.#")+"%":v):unlimited?L("نامحدود","Unlimited"):"—");
 tx("left").ToolTip=traffic;
 text("remain",L("حجم باقی‌مانده","Data remaining"));
 }
 void notice(){
 bool exp=account!=""&&expires!=DateTime.MinValue&&expires<=DateTime.UtcNow.AddDays(3);
 bool low=account!=""&&remaining>=0&&remaining<=10;
 string alert=exp?(expires<=DateTime.UtcNow?L("اشتراک منقضی شده","Expired"):L("کمتر از ۳ روز تا انقضا","Expires within 3 days")):"";
 if(low)alert+=(exp?" • ":"")+(remaining<=0?L("حجم تمام شده","Quota exhausted"):L("حجم باقی‌مانده کم است","Low data"));
 tx("expiry").Foreground=exp?ink("warning"):ink("ink");
 tx("left").Foreground=low?ink("warning"):ink("ink");
 tx("note").Foreground=ink("warning");
 string normal=old!=null&&!connected?L("تنظیمات شبکه را بازیابی کنید","Restore DNS"):"";
 alarm();text("note",DateTime.Now<toastUntil?toast:message!=""?message:waiting?L("در انتظار اینترنت • تلاش خودکار هر ۱۵ ثانیه","Waiting for network • retrying every 15s"):alert!=""?"⚠  "+alert:normal);
 }
 void reconnecting(){
 if(!connected||closing)return;
 if(!waiting)popup(L("ارتباط قطع شد","Connection lost"),true);waiting=true;elapsed.Stop();retryAt=DateTime.UtcNow.AddSeconds(15);refresh();
 }
 async Task monitor(){
 if(!connected||closing||busy||checking||testingLink||testingDns)return;
 var snapshot=old;
 if(waiting){
 if(DateTime.UtcNow>=retryAt){retryAt=DateTime.UtcNow.AddSeconds(15);await renew();}
 return;
 }
 if(lost<3&&DateTime.UtcNow<checkAt)return;
 if(DateTime.UtcNow<retryAt)return;
 testingLink=true;
 checkAt=DateTime.UtcNow.AddSeconds(45);retryAt=DateTime.UtcNow.AddSeconds(15);
 try{
 if(!adapterUp(snapshot.id))throw new Exception();
 var html=await http.GetStringAsync(host+"/sub/"+token);
 if(snapshot!=old||!connected||closing)return;
 var actual=extract(html,"id=\"detected-ip\">([^<]+)");
 IPAddress parsed;
 if(IPAddress.TryParse(actual,out parsed)&&actual!=ip)await renew();
 }catch{if(snapshot==old)reconnecting();}
 finally{testingLink=false;}
 }
 bool adapterUp(string id){
 return NetworkInterface.GetAllNetworkInterfaces().Any(n=>n.Id==id&&n.OperationalStatus==OperationalStatus.Up&&n.GetIPProperties().GatewayAddresses.Any(g=>g.Address.AddressFamily==AddressFamily.InterNetwork));
 }
 void refresh(){
 if(!active)get<Path>("core").Data=Geometry.Parse("M13,0 V13 M6,4 A12,12 0 1 0 20,4");
 switchPage();
 get<Path>("wave").Opacity=connected||busy||failed?1:.7;
 updateMotion();
 wave();meter();
 text("pingTitle",L("پینگ","Ping"));
 btn("gear").ToolTip=L("تنظیمات","Settings");
 btn("back").Content=L("بازگشت","Back");
 
 btn("apply").Content=connected?L("بازگشت","Back"):old!=null?L("بازیابی تنظیمات","Restore DNS"):L("اتصال و ثبت IP","Connect and register IP");
 btn("apply").IsEnabled=!busy;btn("apply").FlowDirection=english?FlowDirection.LeftToRight:FlowDirection.RightToLeft;
 text("login",L("اشتراک","Subscription"));
 text("tokenLabel",L("لینک اشتراک یا توکن","Subscription link or token"));
 text("secretLabel",L("رمز ثبت","Registration secret"));
 text("cardLabel",L("کارت شبکه","Network adapter"));
 foreach(string id in new[]{"tokenLabel","secretLabel","cardLabel"})tx(id).TextAlignment=english?TextAlignment.Left:TextAlignment.Right;
 text("account",account==""?L("حساب کاربری","Account"):account);
 tx("account").ToolTip=connected?account+"  "+ip:account;
 text("adapter",card==null?L("انتخاب شبکه","Select network"):card.Name);
 btn("lang").Content=english?"فا":"EN";
 btn("forget").Content=L("حذف اطلاعات ذخیره‌شده","Forget login");
 btn("forget").Visibility=settings.GetValue("Login")==null?Visibility.Collapsed:Visibility.Visible;
 btn("eye").ToolTip=L("نمایش یا پنهان کردن رمز","Show or hide secret");
 bool edit=old==null&&!busy;
 link.IsEnabled=secret.IsEnabled=shown.IsEnabled=btn("eye").IsEnabled=btn("network").IsEnabled=btn("forget").IsEnabled=edit;
 btn("action").IsEnabled=!busy;
 tx("caption").FlowDirection=english?FlowDirection.LeftToRight:FlowDirection.RightToLeft;
 tx("expiry").FlowDirection=tx("caption").FlowDirection;tx("expiry").TextAlignment=TextAlignment.Left;
 text("caption",busy?L("لطفاً صبر کنید","Please wait"):connected?L("قطع اتصال","Disconnect"):old!=null?L("بازیابی تنظیمات","Restore DNS"):L("اتصال","Connect"));
 text("status",busy?L("در حال بررسی","Checking"):failed?L("خطای اتصال","Connection error"):waiting?L("اتصال مجدد","Reconnecting"):connected?L("متصل هستید","Connected"):busy?L("در حال اتصال","Connecting"):L("متصل نیستید","Disconnected"));
 controls();
 tick();
 }
 static string duration(long secs){return string.Format("{0:00}:{1:00}:{2:00}",secs/3600,secs/60%60,secs%60);}
 void tick(){
 notice();
 var s=elapsed.ElapsedMilliseconds/1000;
 text("session",duration(s));tx("session").ToolTip=L("مجموع استفاده  ","Total  ")+duration(prior+s);
 if(connected && s%15==0)saveTime();
 var span=expires-DateTime.UtcNow;
 text("expiry",account==""?"—":expires==DateTime.MinValue?L("بدون انقضا","Unlimited"):span.TotalSeconds<=0?L("منقضی شده","Expired"):span.TotalDays>=1?string.Format(L("{0} روز تا انقضا","{0} days left"),span.Days):duration((long)span.TotalSeconds));
 if(expires!=DateTime.MinValue)tx("expiry").ToolTip=expires.ToLocalTime().ToString("yyyy-MM-dd HH:mm:ss");
 }
 void saveTime(){if(profile!="")try{settings.SetValue(profile,prior+elapsed.ElapsedMilliseconds/1000,RegistryValueKind.QWord);}catch{}}
 void remember(){
 byte[] raw=Encoding.UTF8.GetBytes(js.Serialize(new[]{token,secret.Password,card.Id}));
 settings.SetValue("Login",ProtectedData.Protect(raw,null,DataProtectionScope.CurrentUser));
 }
 void identity(){
 using(var hash=SHA256.Create())profile="Seconds"+BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(token)));
 prior=Convert.ToInt64(settings.GetValue(profile,0L));
 }
 static string extract(string html,string pattern){return WebUtility.HtmlDecode(Regex.Match(html,pattern).Groups[1].Value.Trim());}
 async Task details(){
 string t=token;
 try{
 string html=await http.GetStringAsync(host+"/sub/"+t);
 if(t!=token||closing)return;
 string name=extract(html,"class=\"value-lg\">([^<]+)");
 string used=extract(html,"id=\"traffic-display\">([^<]+)");
 if(name==""||used=="")throw new FormatException();
 account=name;traffic=used;quota(html);
 long secs;
 expires=long.TryParse(extract(html,"data-expires=\"([0-9]+)"),out secs)&&secs>0?new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc).AddSeconds(secs):DateTime.MinValue;
 }catch{if(t==token)message=L("اطلاعات اشتراک در دسترس نیست","Subscription details unavailable");}
 if(!closing)refresh();
 }
 string error(Exception e){return e.GetType()==typeof(Exception)?e.Message:L("دسترسی به پنل و کارت شبکه را بررسی کنید","Check server access and network adapter");}
 void stop(){
 logSample(-1);flush();health="";dnsFault=failed=false;sync.Stop();waiting=false;connected=false;elapsed.Stop();saveTime();restore();
 }
 async Task change(){
 if(busy)return;
 failed=false;busy=true;mask(false);message="";refresh();
 try{
 if(old!=null){stop();return;}
 string input=link.Text.Trim();
 token=input;
 if(token.StartsWith(host+"/sub/",StringComparison.Ordinal))token=token.Substring(host.Length+5).TrimEnd('/');
 if(!Regex.IsMatch(token,@"^[a-zA-Z0-9._~-]{6,256}$")||secret.Password.Trim()=="")throw new Exception(L("لینک اشتراک و رمز ثبت را بررسی کنید","Check subscription link and secret"));
 if(card==null)throw new Exception(L("کارت شبکه را انتخاب کنید","Select a network adapter"));
 ip=await register(token,secret.Password.Trim());
 account=traffic="";remaining=-1;counted=0;elapsed.Reset();identity();
 try{remember();}catch{message=L("ذخیره رمز انجام نشد","Could not save credentials");}
 var b=new Backup{id=card.Id};

 old=b;
 try{string id=card.Id;await Task.Run(()=>set(id,new[]{server,"1.1.1.1"}));if(!await Task.Run(()=>resolve()||resolve()))throw new Exception(L("آزمون DNS ناموفق بود","DNS test failed"));}catch{restore();throw;}
 var primary=best();baseline=primary==null?card.Id:primary.Id;health="ok";healthAt=DateTime.UtcNow.AddSeconds(60);options=false;connected=true;success();waiting=false;lost=0;checkAt=DateTime.UtcNow.AddSeconds(45);elapsed.Start();sync.Start();
 }catch(Exception e){failed=true;message=error(e);}
 finally{busy=false;refresh();}
 if(connected)await details();
 }
 async Task renew(){
 if(checking||busy||!connected)return;
 checking=true;
 string t=token;
 var snapshot=old;
 try{
 if(!adapterUp(snapshot.id)){reconnecting();return;}
 var actual=await register(t,secret.Password.Trim());
 if(snapshot!=old||!connected)return;
 if(resolver==null||!resolver.IsConnected||!read(snapshot.id).SequenceEqual(new[]{"37.221.93.182","1.1.1.1"}))set(snapshot.id,new[]{"37.221.93.182","1.1.1.1"});
 if(waiting||failed){success();popup(L("اتصال دوباره برقرار شد","Reconnected"),true);healthAt=DateTime.MinValue;}failed=dnsFault=false;ip=actual;waiting=false;elapsed.Start();lost=0;message="";checkAt=DateTime.UtcNow.AddSeconds(45);refresh();await details();
 }catch(Exception e){
 if(snapshot==old&&connected){if(e is HttpRequestException||e is TaskCanceledException){message="";reconnecting();return;}
 if(!failed)popup(error(e),true);failed=true;elapsed.Stop();message=L("ثبت مجدد ناموفق • ","IP refresh failed • ")+error(e);refresh();}
 }finally{checking=false;}
 }
 readonly System.Collections.Generic.List<double> samples=new System.Collections.Generic.List<double>();
 bool probing;
 async Task probe(){
 if(probing)return;probing=true;
 double ms=-1;
 try{using(var ping=new System.Net.NetworkInformation.Ping()){
 var r=await ping.SendPingAsync("37.221.93.182",950);
 if(r.Status==IPStatus.Success)ms=r.RoundtripTime;
 }}catch{}finally{probing=false;}
 if(closing)return;
 lost=ms<0?lost+1:0;
 samples.Add(ms);if(samples.Count>36)samples.RemoveAt(0);
 logSample(ms);
 weak=lost>=3||ms>=160;
 tx("pingTitle").ToolTip=lost>=3?L("پینگ پاسخ نداد؛ وضعیت DNS جداگانه بررسی می‌شود","Ping unavailable. DNS is checked separately."):L("سبز زیر ۱۰۰، زرد زیر ۱۶۰، قرمز از ۱۶۰ میلی‌ثانیه","Green <100, yellow <160, red ≥160 ms");
 tint();
 Brush quality=ms<0?ink("muted"):ms<100?color(light?"#008857":"#35D698"):ms<160?color(light?"#A67500":"#F9CA56"):color("#F45B65");
 tx("ping").Foreground=quality;
 number("ping",ms<0?"— ms":ms+" ms");
 var canvas=get<Canvas>("plot");canvas.Children.Clear();
 double lo=samples.Where(v=>v>=0).DefaultIfEmpty(0).Min(),hi=Math.Max(lo,samples.Max());
 double pad=Math.Max(2,(hi-lo)*.15),bottom=Math.Max(0,lo-pad),range=hi+pad-bottom;
 canvas.ToolTip=L("پینگ واقعی • ","ICMP ping • ")+lo+" – "+hi+" ms";
 var points=new PointCollection();
 for(int i=0;i<=samples.Count;i++){
 if(i<samples.Count&&samples[i]>=0){
 points.Add(new Point(2+i*157.0/Math.Max(1,samples.Count-1),49-45*(samples[i]-bottom)/range));continue;}
 if(points.Count==0)continue;
 if(points.Count==1)points.Add(new Point(points[0].X+1,points[0].Y));
 var curve=new PathFigure{StartPoint=points[0]};
 for(int k=1;k<points.Count;k++){
 var a=points[k-1];var b=points[k];var mid=(a.X+b.X)/2;
 curve.Segments.Add(new BezierSegment(new Point(mid,a.Y),new Point(mid,b.Y),b,true));}
 canvas.Children.Add(new Path{Data=new PathGeometry(new[]{curve}),Stroke=quality,StrokeThickness=1.8});
 points=new PointCollection();
 }
 }
 Felo(){
 using(var stream=System.Reflection.Assembly.GetExecutingAssembly().GetManifestResourceStream("Main.xaml"))w=(Window)System.Windows.Markup.XamlReader.Load(stream);
 scale=Math.Min(.88,Math.Min((SystemParameters.WorkArea.Height-12)/536,(SystemParameters.WorkArea.Width-12)/720));
 w.Width=Math.Ceiling(720*scale);w.Height=Math.Ceiling(536*scale);
 light=(string)settings.GetValue("Theme","dark")=="light";palette();
 w.StateChanged+=delegate{if(w.WindowState==WindowState.Minimized){mask(false);w.Hide();}updateMotion();};w.IsVisibleChanged+=delegate{updateMotion();};
 foreach(string name in new[]{"theme","back","apply","action","gear","lang","site","min","close","eye","network","forget"})soften(btn(name));
 btn("gear").Click+=delegate{extra=false;screen(!options);};
 btn("back").Click+=delegate{screen(false);};
 btn("theme").Click+=delegate{themes();};
 btn("apply").Click+=async delegate{if(connected)screen(false);else await change();};
 link=get<TextBox>("link");secret=get<PasswordBox>("secret");shown=get<TextBox>("shown");
 link.TextChanged+=delegate{tx("hint").Visibility=link.Text==""?Visibility.Visible:Visibility.Collapsed;};
 english=(string)settings.GetValue("Lang","fa")=="en";


 try{
 var bytes=settings.GetValue("Login") as byte[];
 if(bytes!=null){
 var values=js.Deserialize<string[]>(Encoding.UTF8.GetString(ProtectedData.Unprotect(bytes,null,DataProtectionScope.CurrentUser)));
 token=link.Text=values[0];secret.Password=values[1];selected=values[2];identity();
 }}catch{message=L("ورود مجدد لازم است","Sign in again");}
 wire();choose();refresh();
 btn("network").Click+=delegate{choose();refresh();var menu=btn("network").ContextMenu;menu.PlacementTarget=btn("network");menu.Placement=System.Windows.Controls.Primitives.PlacementMode.Bottom;menu.IsOpen=true;};
 btn("eye").Click+=delegate{mask(!reveal);};
 btn("lang").Click+=delegate{english=!english;settings.SetValue("Lang",english?"en":"fa");message="";refresh();};
 btn("forget").Click+=delegate{settings.DeleteValue("Login",false);mask(false);token=profile=account=traffic=message="";link.Clear();secret.Clear();prior=0;elapsed.Reset();expires=DateTime.MinValue;remaining=-1;refresh();};
 btn("site").Click+=delegate{try{Process.Start(new ProcessStartInfo("https://felodns.ir/"){UseShellExecute=true});}catch{message=L("باز کردن سایت ممکن نشد","Cannot open website");refresh();}};
 btn("min").Click+=delegate{mask(false);w.Hide();updateMotion();};
 btn("close").Click+=delegate{w.Close();};
 get<Grid>("header").MouseLeftButtonDown+=delegate{w.DragMove();};
 w.KeyDown+=async (sender,e)=>{if(extra&&options&&e.Key==System.Windows.Input.Key.Enter){await updates(true);return;}if(e.Key==System.Windows.Input.Key.Escape)screen(false);else if(e.Key==System.Windows.Input.Key.Enter && !(e.OriginalSource is Button)){if(options&&connected)screen(false);else if(!options&&old==null&&link.Text=="")screen(true);else await change();}};
 btn("action").Click+=async delegate{await toggle();};
 w.Closing+=(sender,e)=>{
 if(busy){e.Cancel=true;bring();return;}
 try{if(connected||old!=null)stop();closing=true;updater.Stop();second.Stop();updateMotion();}catch(Exception ex){e.Cancel=true;bring();message=error(ex);refresh();}
 };
 second.Tick+=async delegate{tick();await probe();await services();await monitor();};
 sync.Tick+=async delegate{if(!waiting)await renew();};
 NetworkChange.NetworkAddressChanged+=delegate{if(!closing)w.Dispatcher.BeginInvoke(new Action(delegate{routeAt=checkAt=retryAt=DateTime.MinValue;}));};
 updater.Tick+=async delegate{await updates(false);};
 w.Loaded+=async delegate{second.Start();updater.Start();updateMotion();await probe();if(!string.IsNullOrEmpty(token)&&!busy&&!connected)await details();await updates(false);};
 }
 [STAThread] static void Main(){
 ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
 bool first;using(var m=new System.Threading.Mutex(true,@"Global\FeloDnsDesktop",out first)){
 if(!first){MessageBox.Show("FeloDns در حال اجرا است • Already running");return;}
 var app=new Application();var client=new Felo();app.Run(client.w);
 }}
}
