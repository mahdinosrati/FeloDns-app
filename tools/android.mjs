import fs from 'node:fs'
const root='src-tauri/gen/android/app/src/main/'
const m=root+'AndroidManifest.xml',b=JSON.parse(fs.readFileSync('brand.json'))
fs.writeFileSync(m,fs.readFileSync(m,'utf8').replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ').replace('<application', ['RECEIVE_BOOT_COMPLETED','WAKE_LOCK'].map(p=>'<uses-permission android:name="android.permission.'+p+'" tools:node="remove"/>').join('\n')+'<application').replace('<application', ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_SYSTEM_EXEMPTED','POST_NOTIFICATIONS','ACCESS_NETWORK_STATE'].map(p=>'<uses-permission android:name="android.permission.'+p+'"/>').join('\n')+'<application android:allowBackup="false"').replace('</application>', '<service android:name="ir.felodns.nativebridge.Resolver" android:exported="false" android:stopWithTask="true" android:foregroundServiceType="systemExempted" android:permission="android.permission.BIND_VPN_SERVICE"><intent-filter><action android:name="android.net.VpnService"/></intent-filter></service></application>'))
fs.writeFileSync(root+'java/DnsPlugin.kt',fs.readFileSync('android/DnsPlugin.kt','utf8').replaceAll('@DNS@',b.dns).replaceAll('@BACKUP@',b.backup).replaceAll('@NAME@',b.name))

fs.writeFileSync(root+'java/Quick.kt',fs.readFileSync('android/Quick.kt','utf8')
 .replaceAll('@PACKAGE@',b.id).replaceAll('@NAME@',b.name)
 .replaceAll('@PANEL@',b.panel).replaceAll('@PROTOCOL@',b.protocol))
for(const folder of ['xml','layout'])fs.mkdirSync(root+'res/'+folder,{recursive:true})
fs.writeFileSync(root+'res/xml/quick_info.xml','<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android" android:minWidth="110dp" android:minHeight="40dp" android:updatePeriodMillis="0" android:initialLayout="@layout/quick_dns" android:resizeMode="horizontal" android:widgetCategory="home_screen"/>')
fs.writeFileSync(root+'res/layout/quick_dns.xml','<TextView xmlns:android="http://schemas.android.com/apk/res/android" android:id="@+id/quickText" android:layout_width="match_parent" android:layout_height="match_parent" android:background="#EE1D2E3A" android:gravity="center" android:textColor="#B6E9FF" android:padding="8dp" android:text="'+b.name+'"/>')
fs.writeFileSync(m,fs.readFileSync(m,'utf8').replace('</application>',
 '<activity android:name="ir.felodns.nativebridge.QuickAction" android:excludeFromRecents="true" android:exported="false" android:theme="@android:style/Theme.NoDisplay"/>'+
 '<receiver android:name="ir.felodns.nativebridge.QuickWidget" android:exported="false"><intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE"/></intent-filter><meta-data android:name="android.appwidget.provider" android:resource="@xml/quick_info"/></receiver></application>'))
