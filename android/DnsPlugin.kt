package ir.felodns.nativebridge
import android.app.*
import android.content.*
import android.net.*
import android.os.ParcelFileDescriptor
import androidx.activity.result.ActivityResult
import app.tauri.annotation.*
import app.tauri.plugin.*
import java.io.*
import java.net.*
import android.security.keystore.*
import javax.crypto.*
import javax.crypto.spec.GCMParameterSpec
import java.security.KeyStore
import android.util.Base64

@TauriPlugin
class DnsPlugin(private val host:Activity):Plugin(host) {
 private val intent get()=Intent(host,Resolver::class.java)
 private fun vault(input:String?,invoke:Invoke){
  val prefs=host.getSharedPreferences("private",0)
  val store=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
  val key=store.getKey("session",null)?:KeyGenerator.getInstance("AES","AndroidKeyStore").run{
   init(KeyGenParameterSpec.Builder("session",3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build())
   generateKey()
  }
  val cipher=Cipher.getInstance("AES/GCM/NoPadding")
  if(input!=null){
   cipher.init(Cipher.ENCRYPT_MODE,key)
   check(prefs.edit().putString("auth",Base64.encodeToString(cipher.iv+cipher.doFinal(input.toByteArray()),Base64.NO_WRAP)).commit())
   invoke.resolve(JSObject())
  }else{
   val v=prefs.getString("auth",null)?:return invoke.resolve(JSObject())
   val raw=Base64.decode(v,Base64.NO_WRAP)
   cipher.init(Cipher.DECRYPT_MODE,key,GCMParameterSpec(128,raw,0,12))
   invoke.resolve(JSObject(String(cipher.doFinal(raw,12,raw.size-12))))
  }
 }
 @Command fun execute(invoke:Invoke){
  try{
   val args=invoke.getArgs()
   when(args.getString("op")){
    "save"->vault(args.getJSONObject("data").toString(),invoke)
    "load"->vault(null,invoke)
    "forget"->{host.getSharedPreferences("private",0).edit().clear().commit();invoke.resolve(JSObject())}
    "network"->{
     val cm=host.getSystemService(ConnectivityManager::class.java)
     val route=cm.allNetworks.firstOrNull{cm.getNetworkCapabilities(it)?.let{c->c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)&&c.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN)}==true}
     invoke.resolve(JSObject().apply{put("route",route?.toString()?:"");put("active",Resolver.running)})
    }
    "start"->{
     val prompt=VpnService.prepare(host)
     if(prompt!=null)startActivityForResult(invoke,prompt,"approved") else launch(invoke)
    }
    "stop"->{host.stopService(intent);invoke.resolve(JSObject())}
    else->invoke.reject("invalid")
   }
  }catch(e:Exception){invoke.reject("vpn")}
 }
 private fun launch(i:Invoke){host.startForegroundService(intent);i.resolve(JSObject())}
 @ActivityCallback fun approved(invoke:Invoke,result:ActivityResult){
  if(result.resultCode==Activity.RESULT_OK)launch(invoke) else invoke.reject("vpn")
 }
}

class Resolver:VpnService(){
 companion object{@Volatile var running=false}
 private var tun:ParcelFileDescriptor?=null
 private val workers=java.util.concurrent.ThreadPoolExecutor(4,4,0L,java.util.concurrent.TimeUnit.SECONDS,java.util.concurrent.ArrayBlockingQueue<Runnable>(64),java.util.concurrent.ThreadPoolExecutor.DiscardPolicy())
 override fun onStartCommand(i:Intent?,flags:Int,id:Int):Int{
  if(tun!=null)return START_NOT_STICKY
  getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("dns","DNS",NotificationManager.IMPORTANCE_LOW))
  startForeground(23,Notification.Builder(this,"dns").setSmallIcon(android.R.drawable.ic_lock_lock).setContentTitle("@NAME@").setContentText("DNS • @DNS@").setOngoing(true).build())
  try{
   val fd=Builder().setSession("@NAME@").setMtu(1500).addAddress("10.111.0.1",32).addDnsServer("10.111.0.2").addRoute("10.111.0.2",32).allowFamily(android.system.OsConstants.AF_INET6).setBlocking(true).establish()?:error("vpn")
   tun=fd
   val src=FileInputStream(fd.fileDescriptor)
   val dst=FileOutputStream(fd.fileDescriptor)
   running=true
   Thread{
    val buf=ByteArray(2048)
    try{
     while(running){
      val n=src.read(buf)
      if(n<0)break
      if(n<40||buf[0].toInt()!=69||buf[9].toInt()!=17||buf[22].toInt()!=0||buf[23].toInt()!=53)continue
      val p=buf.copyOf(n)
      workers.execute{forward(p,dst)}
     }
    }catch(_:IOException){}finally{stopSelf(id)}
   }.start()
  }catch(_:Exception){stopSelf()}
  return START_NOT_STICKY
 }
 private fun forward(p:ByteArray,out:FileOutputStream){
  for(server in listOf("@DNS@","@BACKUP@")){
   try{
    DatagramSocket().use{s->
     check(protect(s));s.soTimeout=2400;s.connect(InetAddress.getByName(server),53)
     s.send(DatagramPacket(p,28,p.size-28))
     val r=DatagramPacket(ByteArray(4096),4096);s.receive(r)
     if(r.length<12||r.data[0]!=p[28]||r.data[1]!=p[29])return@use
     val a=p.copyOf(28)+r.data.copyOf(r.length)
     fun word(k:Int,v:Int){a[k]=(v ushr 8).toByte();a[k+1]=v.toByte()}
     p.copyInto(a,12,16,20);p.copyInto(a,16,12,16);p.copyInto(a,22,20,22)
     word(20,53);word(2,a.size);word(24,a.size-20);word(26,0);word(10,0)
     var sum=0
     for(k in 0..18 step 2)sum+=((a[k].toInt() and 255) shl 8)+(a[k+1].toInt() and 255)
     while(sum>65535)sum=(sum and 65535)+(sum ushr 16)
     word(10,sum.inv())
     synchronized(out){out.write(a)}
     return
    }
   }catch(_:Exception){}
  }
 }
 override fun onRevoke(){stopSelf()}
 override fun onDestroy(){running=false;tun?.close();workers.shutdownNow();super.onDestroy()}
}
