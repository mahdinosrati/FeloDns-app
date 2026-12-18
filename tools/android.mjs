import fs from 'node:fs'
const root='src-tauri/gen/android/app/src/main/'
const m=root+'AndroidManifest.xml',b=JSON.parse(fs.readFileSync('brand.json'))
fs.writeFileSync(m,fs.readFileSync(m,'utf8').replace('<application', ['FOREGROUND_SERVICE','FOREGROUND_SERVICE_SYSTEM_EXEMPTED','POST_NOTIFICATIONS','ACCESS_NETWORK_STATE'].map(p=>'<uses-permission android:name="android.permission.'+p+'"/>').join('\n')+'<application android:allowBackup="false"').replace('</application>', '<service android:name="ir.felodns.nativebridge.Resolver" android:exported="false" android:stopWithTask="true" android:foregroundServiceType="systemExempted" android:permission="android.permission.BIND_VPN_SERVICE"><intent-filter><action android:name="android.net.VpnService"/></intent-filter></service></application>'))
fs.writeFileSync(root+'java/DnsPlugin.kt',fs.readFileSync('android/DnsPlugin.kt','utf8').replaceAll('@DNS@',b.dns).replaceAll('@BACKUP@',b.backup).replaceAll('@NAME@',b.name))
