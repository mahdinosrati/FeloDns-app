using Microsoft.Win32;
using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.ServiceProcess;
using System.Threading;
using System.Text.RegularExpressions;
using Microsoft.Win32.SafeHandles;
[assembly:System.Reflection.AssemblyVersion("2.1.0.0")]

sealed class DnsService : ServiceBase {
    const string PipeName="FeloDns.Resolver.v1";
    const string State=@"SOFTWARE\FeloDnsResolver";
    static readonly string[] Fixed={"37.221.93.182","1.1.1.1"};
    readonly ManualResetEvent stopping=new ManualResetEvent(false);
    Thread worker;

    public DnsService(){ServiceName="FeloDnsResolver";CanShutdown=true;}
    static void Main(){Run(new DnsService());}
    protected override void OnStart(string[] args){
        worker=new Thread(Serve){IsBackground=true};
        worker.Start();
    }
    protected override void OnStop(){
        stopping.Set();
        RequestAdditionalTime(35000);
        worker.Join(30000);
    }
    protected override void OnShutdown(){stopping.Set();worker.Join(15000);}

    static NetworkInterface Adapter(Guid id){
        return NetworkInterface.GetAllNetworkInterfaces().First(n=>String.Equals(n.Id,id.ToString("B"),StringComparison.OrdinalIgnoreCase));
    }
    static string[] Read(Guid id){
        string path=@"SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces\"+id.ToString("B");
        using(var sub=Registry.LocalMachine.OpenSubKey(path)){
            if(sub==null)throw new IOException();
            return Regex.Split(Convert.ToString(sub.GetValue("NameServer","")),@"[,;\s]+")
                .Where(x=>x.Length>0).Select(IPAddress.Parse)
                .Where(ip=>ip.AddressFamily==AddressFamily.InterNetwork).Select(ip=>ip.ToString()).ToArray();
        }
    }
    static void Netsh(string args){
        var info=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"netsh.exe"),"interface ipv4 "+args){
            UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Environment.SystemDirectory};
        using(var p=Process.Start(info)){
            if(!p.WaitForExit(6000)){try{p.Kill();}catch{}throw new System.TimeoutException();}
            if(p.ExitCode!=0)throw new IOException();
        }
    }
    static void Write(Guid id,string[] servers){
        if(servers.Any(s=>IPAddress.Parse(s).AddressFamily!=AddressFamily.InterNetwork||IPAddress.Parse(s).ToString()!=s))throw new IOException();
        string dev=" name="+Adapter(id).GetIPProperties().GetIPv4Properties().Index;
        Netsh("set dnsservers"+dev+(servers.Length==0?" source=dhcp":" source=static address="+servers[0]+" validate=no"));
        for(int i=1;i<servers.Length;i++)Netsh("add dnsservers"+dev+" address="+servers[i]+" index="+(i+1)+" validate=no");
        if(!Read(id).SequenceEqual(servers))throw new IOException();
    }
    // Snapshot lives only in the machine hive. No caller-supplied DNS addresses.
    static void Restore(){
        using(var key=Registry.LocalMachine.CreateSubKey(State)){
            var record=key.GetValue("Pending") as string;
            if(record==null)return;
            var parts=record.Split('|');
            Guid id=Guid.ParseExact(parts[0],"D");
            var previous=parts.Skip(1).ToArray();
            if(!Read(id).SequenceEqual(previous))Write(id,previous);
            key.DeleteValue("Pending",false);
            key.Flush();
        }
    }
    static void Apply(Guid id,bool alternate){
        var adapter=Adapter(id);
        if(adapter.OperationalStatus!=OperationalStatus.Up||adapter.NetworkInterfaceType==NetworkInterfaceType.Loopback||
            !adapter.Supports(NetworkInterfaceComponent.IPv4)||
            !adapter.GetIPProperties().GatewayAddresses.Any(g=>g.Address.AddressFamily==AddressFamily.InterNetwork))throw new IOException();
        using(var key=Registry.LocalMachine.CreateSubKey(State)){
            var pending=key.GetValue("Pending") as string;
            if(pending!=null&&!String.Equals(pending.Split('|')[0],id.ToString("D"),StringComparison.OrdinalIgnoreCase))throw new IOException();
            if(pending==null){
                key.SetValue("Pending",String.Join("|",new[]{id.ToString("D")}.Concat(Read(id))));
                key.Flush();
            }
        }
        var order=alternate?Fixed.Reverse().ToArray():Fixed;
        if(!Read(id).SequenceEqual(order))Write(id,order);
    }
    [DllImport("kernel32.dll",SetLastError=true)]
    static extern bool GetNamedPipeClientProcessId(SafePipeHandle pipe,out uint id);
    static bool InstalledClient(NamedPipeServerStream pipe){
        uint pid;
        if(!GetNamedPipeClientProcessId(pipe.SafePipeHandle,out pid))return false;
        using(var p=Process.GetProcessById((int)pid)){
            string app=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"FeloDns.exe");
            return p.SessionId!=0&&String.Equals(p.MainModule.FileName,app,StringComparison.OrdinalIgnoreCase);
        }
    }
    static PipeSecurity Access(){
        var acl=new PipeSecurity();
        acl.SetAccessRuleProtection(true,false);
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.NetworkSid,null),PipeAccessRights.FullControl,AccessControlType.Deny));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.LocalSystemSid,null),PipeAccessRights.FullControl,AccessControlType.Allow));
        acl.AddAccessRule(new PipeAccessRule(new SecurityIdentifier(WellKnownSidType.InteractiveSid,null),PipeAccessRights.ReadWrite|PipeAccessRights.Synchronize,AccessControlType.Allow));
        return acl;
    }
    bool Receive(NamedPipeServerStream pipe,byte[] buf,int timeout){
        int n=0;
        while(n<buf.Length){
            var ar=pipe.BeginRead(buf,n,buf.Length-n,null,null);
            if(WaitHandle.WaitAny(new[]{stopping,ar.AsyncWaitHandle},timeout)!=1)return false;
            int count=pipe.EndRead(ar);
            if(count==0)return false;
            n+=count;
        }
        return true;
    }
    void Session(NamedPipeServerStream pipe){
        if(!InstalledClient(pipe))return;
        bool active=false;
        while(!stopping.WaitOne(0)){
            var op=new byte[1];
            if(!Receive(pipe,op,active?Timeout.Infinite:5000))return;
            if(op[0]==2){
                Restore();pipe.WriteByte(1);return;
            }
            if(op[0]!=1 && op[0]!=3)return;
            var id=new byte[16];
            if(!Receive(pipe,id,3000))return;
            Apply(new Guid(id),op[0]==3);
            active=true;
            pipe.WriteByte(1);
        }
    }
    void Serve(){
        while(!stopping.WaitOne(0)){
            try{
                Restore();
                using(var pipe=new NamedPipeServerStream(PipeName,PipeDirection.InOut,1,PipeTransmissionMode.Byte,
                    PipeOptions.Asynchronous,256,256,Access())){
                    var wait=pipe.BeginWaitForConnection(null,null);
                    if(WaitHandle.WaitAny(new[]{stopping,wait.AsyncWaitHandle})!=1)return;
                    pipe.EndWaitForConnection(wait);
                    try{Session(pipe);}finally{Restore();}
                }
            }catch{stopping.WaitOne(750);}
        }
    }
}
