package ir.felodns.nativebridge

import android.app.*
import android.appwidget.*
import android.content.*
import android.net.VpnService
import android.os.Bundle
import android.widget.RemoteViews
import android.util.Base64
import java.net.URL
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject
import @PACKAGE@.R

class QuickAction:Activity(){
 override fun onCreate(savedInstanceState:Bundle?){
  super.onCreate(savedInstanceState)
  val launch=packageManager.getLaunchIntentForPackage(packageName)
  if(launch!=null){
   getSharedPreferences("private",0).edit().putLong("toggle",System.currentTimeMillis()).commit()
   startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP))
  }
  finish()
 }
}
class QuickWidget:AppWidgetProvider(){
 override fun onUpdate(c:Context,m:AppWidgetManager,ids:IntArray){refresh(c)}
 companion object{
  fun refresh(c:Context){
   val view=RemoteViews(c.packageName,R.layout.quick_dns)
   view.setTextViewText(R.id.quickText,"@NAME@  ·  "+if(Resolver.running)"ON" else "OFF")
   view.setOnClickPendingIntent(R.id.quickText,PendingIntent.getActivity(c,17,Intent(c,QuickAction::class.java),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
   AppWidgetManager.getInstance(c).updateAppWidget(ComponentName(c,QuickWidget::class.java),view)
  }
 }
}

// Android starts an always-on VPN without the WebView. Renew using the same keystore
// entry and fixed HTTPS origin. Never forward a credential across redirects.
internal fun renewBackground(c:Context):Boolean{
 val prefs=c.getSharedPreferences("private",0)
 val encrypted=prefs.getString("auth",null)?:return false
 val raw=Base64.decode(encrypted,Base64.NO_WRAP)
 val key=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}.getKey("session",null)?:return false
 val cipher=Cipher.getInstance("AES/GCM/NoPadding")
 cipher.init(Cipher.DECRYPT_MODE,key,GCMParameterSpec(128,raw,0,12))
 val data=JSONObject(String(cipher.doFinal(raw,12,raw.size-12)))
 val token=data.getString("token").trim().trimEnd('/').substringAfterLast('/').substringBefore('?').substringBefore('#')
 if(!token.matches(Regex("[A-Za-z0-9_-]{1,256}")))return false
 val hyper="@PROTOCOL@"=="hyperdns"
 val body=JSONObject().put("secret",data.getString("secret"))
 if(!hyper)body.put("token",token)
 val url=URL("@PANEL@"+if(hyper)"/ip/"+token else "/v1/session")
 val conn=url.openConnection() as javax.net.ssl.HttpsURLConnection
 return try{
  conn.instanceFollowRedirects=false
  conn.connectTimeout=10000
  conn.readTimeout=10000
  conn.requestMethod="POST"
  conn.setRequestProperty("Content-Type","application/json")
  conn.doOutput=true
  conn.outputStream.use{it.write(body.toString().toByteArray())}
  if(conn.responseCode>=500)throw java.io.IOException()
  if(conn.responseCode !in 200..299)false else{
   val result=JSONObject(conn.inputStream.bufferedReader().use{it.readText()})
   if(result.has("expires_at"))prefs.edit().putLong("expires",result.optLong("expires_at")).apply()
   if(hyper)result.has("bound_ip")||result.has("detected_ip") else result.has("ip")&&result.has("name")
  }
 }finally{conn.disconnect()}
}
