using System;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Windows;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;
using System.Windows.Shapes;
using System.Threading.Tasks;

static class Setup {
    [DllImport("msi.dll", CharSet=CharSet.Unicode)]
    static extern uint MsiInstallProduct(string path,string options);
    [DllImport("msi.dll", CharSet=CharSet.Unicode)]
    static extern int MsiQueryProductState(string product);
    [DllImport("msi.dll")]
    static extern uint MsiSetInternalUI(uint level,IntPtr parent);
    static Window win;
    static bool en,busy,done,reboot,repair,upgrade;
    static string folder,exe;
    static uint failure;
    static T Find<T>(string name) where T:class {return (T)win.FindName(name);}
    static Stream Resource(string name){return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
    static string L(string fa,string english){return en?english:fa;}
    static void Label(string name,string text){Find<TextBlock>(name).Text=text;}
    static void Caption(string name,string text){Find<Button>(name).Content=text;}

    [STAThread] static int Main(string[] args){
        var app=new Application();
        using(var stream=Resource("Setup.xaml"))win=(Window)XamlReader.Load(stream);
        win.FontFamily=new FontFamily(new Uri("pack://application:,,,/"),"./#Dastkhat, Segoe UI");
        win.Title=Product.Name+" Setup";
        folder=System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Product.Name);
        exe=System.IO.Path.Combine(folder,Product.Name+".exe");
        repair=MsiQueryProductState(Product.Code)==5;
        upgrade=File.Exists(exe);
        using(var stream=Resource("Logo.png")){
            var logo=new BitmapImage();
            logo.BeginInit();logo.CacheOption=BitmapCacheOption.OnLoad;logo.StreamSource=stream;logo.EndInit();
            Find<Image>("Logo").Source=logo;win.Icon=logo;
        }
        var waves=Find<Canvas>("Waves");
        for(int j=0;j<20;j++){
            var line=new Polyline{Stroke=new SolidColorBrush(Color.FromRgb(117,208,230)),StrokeThickness=.8,Opacity=.13+.012*j};
            for(int x=0;x<=558;x+=2){
                double y=71+Math.Sin(x/56.0+j*.068)*(9+j*1.35)+Math.Cos(x/39.0)*7;
                line.Points.Add(new Point(x,y));
            }
            waves.Children.Add(line);
        }
        Label("Brand",win.Title);
        Label("Folder",folder);
        Label("Version","v"+Product.Version+"    /    x64");
        Find<DockPanel>("Bar").MouseLeftButtonDown+=(s,e)=>{if(e.LeftButton==System.Windows.Input.MouseButtonState.Pressed)win.DragMove();};
        Find<Button>("Language").Click+=(s,e)=>{en=!en;Draw();};
        Find<Button>("CloseBtn").Click+=(s,e)=>win.Close();
        Find<Button>("CancelBtn").Click+=(s,e)=>win.Close();
        win.Closing+=(s,e)=>e.Cancel=busy;
        win.PreviewKeyDown+=(s,e)=>{if(e.Key==System.Windows.Input.Key.Escape&&!busy)win.Close();};
        Find<Button>("Primary").Click+=Go;
        Draw();
        if(args.Length==1&&args[0]=="--preview"){
            var preview=Find<Grid>("Root");
            foreach(var lang in new[]{false,true}){
                en=lang;Draw();preview.Measure(new Size(560,462));preview.Arrange(new Rect(0,0,560,462));preview.UpdateLayout();
                var bmp=new RenderTargetBitmap(560,462,96,96,PixelFormats.Pbgra32);
                bmp.Render(Find<Grid>("Root"));
                var encoder=new PngBitmapEncoder();encoder.Frames.Add(BitmapFrame.Create(bmp));
                using(var f=File.Create("Setup-"+(en?"EN":"FA")+".png"))encoder.Save(f);
            }
            return 0;
        }
        return app.Run(win);
    }
    static void Draw(){
        Find<StackPanel>("Info").FlowDirection=en?FlowDirection.LeftToRight:FlowDirection.RightToLeft;
        Caption("Language",L("EN","فارسی"));
        Caption("CancelBtn",done?L("بستن","Close"):L("انصراف","Cancel"));
        foreach(var id in new[]{"Primary","CancelBtn","CloseBtn"})Find<Button>(id).IsEnabled=!busy;
        var bar=Find<ProgressBar>("Progress");
        bar.Visibility=busy?Visibility.Visible:Visibility.Hidden;
        bar.IsIndeterminate=busy;
        string title=repair?L("ترمیم برنامه","Repair "+Product.Name):upgrade?L("به‌روزرسانی برنامه","Update "+Product.Name):L("نصب برنامه","Install "+Product.Name);
        string desc=L("برای نصب سرویس DNS، درخواست دسترسی ویندوز را تأیید کنید.","Approve the Windows prompt to install the DNS service.");
        if(upgrade||repair)desc=L("ابتدا اتصال را قطع کنید و برنامه را از کنار ساعت ببندید. سپس درخواست نصب ویندوز را تأیید کنید.","Disconnect and exit the app from the tray, then approve the Windows prompt.");
        string button=repair?L("ترمیم","Repair"):upgrade?L("به‌روزرسانی","Update"):L("نصب","Install");
        Label("Shortcut",L("میان‌بر روی دسکتاپ و در منوی شروع","Desktop and Start menu shortcuts"));
        if(busy){
            title=L("در حال نصب","Installing");
            desc=L("تا پایان نصب، این پنجره را باز نگه دارید.","Keep this window open until setup finishes.");
            button=L("لطفاً صبر کنید","Please wait");
        }else if(done){
            title=L("نصب کامل شد","Installation complete");
            desc=reboot?L("برای پایان نصب، ویندوز را دوباره راه‌اندازی کنید.","Restart Windows to finish setup."):L("برنامه را از روی دسکتاپ یا منوی شروع باز کنید.","Open the app from your desktop or Start menu.");
            button=reboot?L("پایان","Finish"):L("اجرای برنامه","Launch app");
        }else if(failure!=0){
            title=L("نصب کامل نشد","Setup incomplete");
            desc=failure==1602?L("نصب لغو شد.","Installation cancelled."):
              failure==1618?L("صبر کنید تا نصب دیگر ویندوز پایان یابد.","Wait for the other installation to finish."):
              failure==1638?L("نسخهٔ دیگری از برنامه نصب شده است.","Another version is already installed."):
              failure==9001?L("اتصال را قطع کنید و برنامه را از کنار ساعت ببندید.","Disconnect and exit the app from the system tray."):
              L("درخواست نصب را بررسی کنید. کد خطا ","Check the installation prompt. Error ")+failure;
            button=L("تلاش دوباره","Try again");
        }
        Label("Headline",title);Label("Description",desc);Caption("Primary",button);
    }
    static async void Go(object sender,RoutedEventArgs e){
        if(busy)return;
        if(done){
            if(!reboot){
                try{Process.Start(new ProcessStartInfo(exe){UseShellExecute=false,WorkingDirectory=folder});}
                catch{MessageBox.Show(L("برنامه را از منوی شروع اجرا کنید.","Launch the app from Start."));}
            }
            win.Close();return;
        }
        busy=true;Draw();
        try{
            failure=await Task.Run(new Func<uint>(Install));
            reboot=failure==3010||failure==1641;
            done=reboot||failure==0;
        }catch(Exception err){failure=unchecked((uint)err.HResult);}
        busy=false;Draw();
    }
    static uint Install(){
        foreach(var proc in Process.GetProcessesByName(Product.Name)){
            using(proc){
                try{if(String.Equals(proc.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase))return 9001;}
                catch(InvalidOperationException){}
            }
        }
        var dir=System.IO.Path.Combine(System.IO.Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        var path=System.IO.Path.Combine(dir,"client.msi");
        try{
            using(var src=Resource("Payload.msi"))
            using(var dst=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))src.CopyTo(dst);
            using(var locked=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read))
            using(var hash=SHA256.Create()){
                if(BitConverter.ToString(hash.ComputeHash(locked)).Replace("-","")!=Product.Hash)return 1620;
                // Keep the wizard unelevated. Windows Installer owns the UAC prompt.
                const uint none=2,uacOnly=0x200;
                uint old=MsiSetInternalUI(none|uacOnly,IntPtr.Zero);
                try{return MsiInstallProduct(path,"REBOOT=ReallySuppress"+(repair?" REINSTALL=ALL REINSTALLMODE=vomus":""));}
                finally{MsiSetInternalUI(old,IntPtr.Zero);}
            }
        }finally{
            try{File.Delete(path);Directory.Delete(dir);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
}
