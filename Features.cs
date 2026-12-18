using System;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Controls;
using System.Windows.Shapes;
using Microsoft.Win32;
using Forms=System.Windows.Forms;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using System.Collections.Generic;

partial class Felo {
 const string server="37.221.93.182";
 Forms.NotifyIcon tray;
 Forms.ToolStripMenuItem quick,show,quit;
 bool extra,autoTheme,failed,testingDns,weak;
 string toast="",health="",lastAlarm="";
 DateTime toastUntil,healthAt,routeAt;
 double angle,lastPhase;
 readonly RotateTransform rotor=new RotateTransform();
 readonly RotateTransform spinner=new RotateTransform();
 readonly SolidColorBrush signal=new SolidColorBrush(Colors.Gray);
 Color target;
 bool active {get{return connected&&!waiting&&!failed;}}
 void popup(string content,bool balloon=false){
 toast=content;toastUntil=DateTime.Now.AddSeconds(4);
 if(balloon&&tray!=null&&!closing)try{tray.ShowBalloonTip(4500,"FeloDns",content,Forms.ToolTipIcon.Info);}catch{}
 }
 void copy(string value){
 try{Clipboard.SetText(value);popup(L("کپی شد","Copied")+"  "+value);}
 catch{popup(L("کپی انجام نشد","Clipboard unavailable"));}
 notice();
 }
 void alarm(){
 if(account==""||profile=="")return;
 var days=(expires-DateTime.UtcNow).TotalDays;
 string why=expires!=DateTime.MinValue&&days<=3?(days<=0?L("اشتراک منقضی شد","Subscription expired"):L("کمتر از سه روز تا انقضا","Subscription expires within three days")):"";
 if(remaining>=0&&remaining<=10)why+=(why==""?"":" • ")+(remaining==0?L("حجم تمام شد","Quota exhausted"):L("حجم کمتر از ۱۰ درصد","Low data"));
 if(lastAlarm!=why&&why!="")popup(why,true);
 lastAlarm=why;
 }
 void bring(){
 w.Show();w.WindowState=WindowState.Normal;w.Activate();updateMotion();
 }
 void traySetup(){
 var menu=new Forms.ContextMenuStrip();
 show=new Forms.ToolStripMenuItem();quick=new Forms.ToolStripMenuItem();quit=new Forms.ToolStripMenuItem();
 menu.Items.Add(show);menu.Items.Add(quick);menu.Items.Add(new Forms.ToolStripSeparator());menu.Items.Add(quit);
 tray=new Forms.NotifyIcon{Icon=System.Drawing.Icon.ExtractAssociatedIcon(System.Reflection.Assembly.GetExecutingAssembly().Location),Text="FeloDns",ContextMenuStrip=menu,Visible=true};
 show.Click+=delegate{bring();};tray.DoubleClick+=delegate{bring();};
 quick.Click+=async delegate{await toggle();};
 quit.Click+=delegate{w.Close();};
 w.Closed+=delegate{tray.Visible=false;tray.Dispose();menu.Dispose();SystemEvents.UserPreferenceChanged-=preferences;};
 }
 async Task toggle(){
 if(busy)return;
 if(old==null){
 if(card==null||!adapterUp(card.Id))choose();
 if(link.Text.Trim()==""||secret.Password==""||card==null){bring();extra=false;screen(true);return;}
 }
 await change();
 if(failed){bring();popup(message,true);}
 }
 bool windowsLight(){
 return Convert.ToInt32(Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize","AppsUseLightTheme",1))!=0;
 }
 void preferences(object sender,UserPreferenceChangedEventArgs e){
 if(!closing)w.Dispatcher.BeginInvoke(new Action(delegate{if(autoTheme){light=windowsLight();palette();refresh();}updateMotion();}));
 }
 void themes(){
 var menu=new ContextMenu();
 foreach(var mode in new[]{"dark","light","system"}){
 var item=new MenuItem{Header=mode=="dark"?L("تیره","Dark"):mode=="light"?L("روشن","Light"):L("هماهنگ با ویندوز","System"),IsChecked=autoTheme?mode=="system":mode==(light?"light":"dark")};
 item.Click+=delegate{settings.SetValue("Theme",mode);autoTheme=mode=="system";light=autoTheme?windowsLight():mode=="light";palette();refresh();};
 menu.Items.Add(item);
 }
 menu.PlacementTarget=btn("theme");menu.Placement=System.Windows.Controls.Primitives.PlacementMode.Bottom;menu.IsOpen=true;
 }
 void wire(){
 autoTheme=(string)settings.GetValue("Theme","dark")=="system";
 if(autoTheme){light=windowsLight();palette();}
 SystemEvents.UserPreferenceChanged+=preferences;
 traySetup();
 get<Path>("wave").RenderTransform=rotor;get<Path>("wave").Stroke=signal;
 get<Path>("core").Stroke=signal;get<Path>("power").RenderTransform=spinner;
 btn("orb").Click+=async delegate{await toggle();};
 btn("copyDns").Click+=delegate{copy(server);};
 btn("copyIp").Click+=delegate{copy(ip);};
 btn("health").Click+=async delegate{await testHealth(true);};
 btn("more").Click+=delegate{extra=!extra;mask(false);refresh();};
 btn("history").Click+=delegate{extra=true;screen(true);};
 btn("check").Click+=async delegate{await updates(true);};
 get<TextBox>("repo").Text=(string)settings.GetValue("Repo",defaultRepo);
 foreach(string id in new[]{"orb","health","history","more","check","copyDns","copyIp"})soften(btn(id));
 }
 void controls(){
 btn("more").Content=extra?L("اشتراک","Account"):L("تاریخچه و آپدیت","History & updates");
 btn("history").ToolTip=L("تاریخچه و به‌روزرسانی","History and updates");
 btn("theme").Content=autoTheme?L("تم سیستم ▾","System ▾"):light?L("تم روشن ▾","Light ▾"):L("تم تیره ▾","Dark ▾");
 get<StackPanel>("extra").Visibility=extra?Visibility.Visible:Visibility.Collapsed;
 get<StackPanel>("signin").Visibility=extra?Visibility.Collapsed:Visibility.Visible;
 if(extra)history();
 text("updateLabel",L("به‌روزرسانی خودکار • مخزن عمومی GitHub","Automatic updates • public GitHub repository")+"  (owner/repo)");
 btn("check").Content=L("ذخیره و بررسی","Save & check");
 text("copyIpValue",ip+"   IP");
 btn("copyIp").Visibility=connected&&!String.IsNullOrEmpty(ip)?Visibility.Visible:Visibility.Collapsed;
 btn("copyIp").MaxWidth=325;
 btn("copyIp").ToolTip=L("کپی IP عمومی","Copy public IP");
 btn("copyDns").ToolTip=L("کپی DNS","Copy DNS");
 btn("orb").IsEnabled=!busy;btn("orb").ToolTip=tx("caption").Text;
 btn("min").ToolTip=L("انتقال کنار ساعت","Minimize to tray");
 quick.Enabled=!busy;quick.Text=tx("caption").Text;show.Text=L("نمایش برنامه","Open FeloDns");quit.Text=L("خروج","Exit");
 tray.Text="FeloDns • "+tx("status").Text;
 healthText();tint();
 }
 void tint(){
 Color next=(Color)ColorConverter.ConvertFromString(busy||waiting?"#9664FF":failed?"#F24759":!connected?"#8A95AA":weak?"#F59631":light?"#1840FF":"#739DFF");
 if(next==target)return;
 target=next;Color start=signal.Color;signal.Color=next;
 if(animate&&w.IsLoaded)signal.BeginAnimation(SolidColorBrush.ColorProperty,new ColorAnimation(start,next,TimeSpan.FromMilliseconds(320)){FillBehavior=FillBehavior.Stop});
 get<Ellipse>("halo").Fill=new RadialGradientBrush(Color.FromArgb(light?(byte)36:(byte)62,next.R,next.G,next.B),Colors.Transparent);
 get<Ellipse>("dot").Fill=active&&!weak?color("#23DB87"):signal;
 }
 void success(){
 if(!animate||!w.IsVisible)return;
 var glow=get<Ellipse>("halo");
 glow.BeginAnimation(UIElement.OpacityProperty,glide(.05,1,550));
 var tickMark=get<Path>("core");
 tickMark.Data=Geometry.Parse("M0,11 L9,20 L27,1");
 tickMark.BeginAnimation(UIElement.OpacityProperty,glide(.1,1,400));
 }
 void number(string id,string value){
 if(tx(id).Text==value)return;
 text(id,value);
 if(animate&&!options&&w.IsVisible){
 var t=new TranslateTransform();tx(id).RenderTransform=t;
 t.BeginAnimation(TranslateTransform.YProperty,glide(3,0,180));
 tx(id).BeginAnimation(UIElement.OpacityProperty,glide(.58,1,180));
 }
 }
 class Day {public long Seconds{get;set;}public long Sum{get;set;}public long Count{get;set;}}
 Day day;
 string dayKey;
 long counted;
 string dayId(DateTime date){return profile+"-"+date.ToString("yyyyMMdd",System.Globalization.CultureInfo.InvariantCulture);}
 Day loadDay(string id){
 try{return js.Deserialize<Day>((string)settings.GetValue(id,"{}"))??new Day();}catch{return new Day();}
 }
 void flush(){if(day!=null)try{settings.SetValue(dayKey,js.Serialize(day));}catch{}}
 void logSample(double ms){
 if(profile==""||!connected)return;
 string k=dayId(DateTime.Now);
 if(k!=dayKey){flush();dayKey=k;day=loadDay(k);}
 long now=elapsed.ElapsedMilliseconds/1000;
 day.Seconds+=Math.Max(0,now-counted);counted=now;
 if(ms>=0&&active){day.Sum+=(long)ms;day.Count++;}
 if(now%15==0&&ms>=0)flush();
 }
 void history(){
 var list=get<StackPanel>("records");list.Children.Clear();
 text("historyLabel",L("۷ روز اخیر   •   زمان اتصال و میانگین پینگ","Last 7 days   •   Connection time & average ping"));
 for(int i=0;i<7;i++){
 DateTime d=DateTime.Today.AddDays(-i);string k=dayId(d);
 var row=k==dayKey?day:loadDay(k);
 list.Children.Add(new TextBlock{FontFamily=new FontFamily("Consolas"),FontSize=15,Height=23,TextAlignment=TextAlignment.Center,Foreground=i==0?ink("buttonInk"):ink("ink"),
 Text=d.ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture)+"      "+duration(row.Seconds)+"      "+(row.Count>0?Math.Round((double)row.Sum/row.Count)+" ms":"— ms").PadLeft(8)});
 }}
 static bool resolve(){
 try{
 using(var sock=new UdpClient(AddressFamily.InterNetwork)){
 sock.Client.ReceiveTimeout=2200;sock.Connect(server,53);
 byte[] packet={0,0,1,0,0,1,0,0,0,0,0,0,7,101,120,97,109,112,108,101,3,99,111,109,0,0,1,0,1};
 var id=new byte[2];using(var r=RandomNumberGenerator.Create())r.GetBytes(id);
 packet[0]=id[0];packet[1]=id[1];sock.Send(packet,packet.Length);
 IPEndPoint source=null;var reply=sock.Receive(ref source);
 if(reply.Length<=packet.Length||reply[0]!=id[0]||reply[1]!=id[1]||(reply[2]&130)!=128||(reply[3]&15)!=0||!reply.Skip(12).Take(17).SequenceEqual(packet.Skip(12)))return false;
 int pos=packet.Length;
 for(int n=reply[6]*256+reply[7];n>0;n--){
 while(reply[pos]>0&&reply[pos]<64)pos+=reply[pos]+1;
 pos+=reply[pos]==0?1:2;
 int len=reply[pos+8]*256+reply[pos+9];
 if(reply[pos]==0&&reply[pos+1]==1&&reply[pos+2]==0&&reply[pos+3]==1&&len==4&&pos+14<=reply.Length)return true;
 pos+=10+len;
 }
 }}catch{}return false;
 }
 void healthText(){
 btn("health").Content=testingDns?L("در حال تست…","Testing…"):health=="ok"?L("✓ پاسخ DNS","✓ DNS online"):health=="bad"?L("تست مجدد DNS","Retry DNS"):L("تست DNS","Test DNS");
 btn("health").IsEnabled=!testingDns&&!busy;
 }
 async Task testHealth(bool manual){
 if(testingDns||busy)return;
 var snapshot=old;testingDns=true;healthText();
 bool ok=await Task.Run(()=>resolve()||resolve());
 testingDns=false;if(closing)return;
 if(snapshot!=old){healthText();return;}
 healthAt=DateTime.UtcNow.AddSeconds(ok?60:15);
 bool recovered=health=="bad"&&ok;
 health=ok?"ok":"bad";
 if(connected&&!waiting&&(!failed||dnsFault)){
 if(!ok&&!dnsFault)popup(L("سرور DNS پاسخ نداد","DNS server did not respond"),true);
 if(recovered&&dnsFault)popup(L("پاسخ DNS برقرار شد","DNS is responding again"),true);
 if(!ok||dnsFault){failed=dnsFault=!ok;if(ok){elapsed.Start();success();}else elapsed.Stop();refresh();}
 }
 if(manual)popup(ok?L("پاسخ معتبر از DNS دریافت شد","Valid DNS answer received"):L("پاسخ معتبر دریافت نشد","No valid DNS answer"));
 healthText();
 }
 bool dnsFault;
 [DllImport("iphlpapi.dll")] static extern int GetBestInterface(uint address,out uint index);
 static NetworkInterface best(){
 try{
 uint idx;
 if(GetBestInterface(BitConverter.ToUInt32(IPAddress.Parse(server).GetAddressBytes(),0),out idx)!=0)return null;
 return NetworkInterface.GetAllNetworkInterfaces().FirstOrDefault(n=>n.OperationalStatus==OperationalStatus.Up&&n.Supports(NetworkInterfaceComponent.IPv4)&&n.GetIPProperties().GetIPv4Properties().Index==idx&&
 (n.NetworkInterfaceType==NetworkInterfaceType.Ethernet||n.NetworkInterfaceType==NetworkInterfaceType.Wireless80211||n.NetworkInterfaceType==NetworkInterfaceType.GigabitEthernet));
 }catch{return null;}
 }
 string baseline;
 async Task route(){
 if(closing||busy||checking||testingLink||testingDns||DateTime.UtcNow<routeAt)return;
 routeAt=DateTime.UtcNow.AddSeconds(5);
 var next=best();
 if(!connected){if(old==null&&next!=null&&(card==null||!adapterUp(card.Id))){card=next;refresh();}return;}
 if(old==null)return;
 if(next==null){if(!adapterUp(old.id)&&!waiting)reconnecting();return;}
 if(next.Id==old.id){baseline=next.Id;return;}
 if(next.Id==baseline&&adapterUp(old.id))return;
 busy=true;refresh();
 try{
 var actual=await register(token,secret.Password.Trim());
 if(!adapterUp(next.Id))throw new Exception(L("شبکه در دسترس نیست","Network unavailable"));
 var b=new Backup{id=next.Id,ips=read(next.Id)};
 restore();
 using(var k=Registry.LocalMachine.CreateSubKey(key))k.SetValue("Backup",js.Serialize(b));
 old=b;card=next;
 set(next.Id,new[]{server,"1.1.1.1"});
 selected=baseline=next.Id;ip=actual;waiting=failed=dnsFault=false;message="";elapsed.Start();
 success();health="";healthAt=DateTime.MinValue;popup(L("اتصال روی ","Connected on ")+next.Name,true);
 }catch(Exception e){
 if(old==null||old.id==next.Id){try{stop();}catch{}failed=true;}
 else reconnecting();
 message=error(e);routeAt=DateTime.UtcNow.AddSeconds(15);
 }finally{busy=false;refresh();}
 }
 async Task services(){
 await route();
 if(active||dnsFault)if(connected&&!waiting&&DateTime.UtcNow>=healthAt)await testHealth(false);
 }
}
