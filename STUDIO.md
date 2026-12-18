# FeloDns Studio • نسخه اختصاصی

[پنل ساخت](https://mahdinosrati.github.io/FeloDns-app/) · [کد نسخه ۳](https://github.com/mahdinosrati/FeloDns-app/tree/v3)

۱. مخزن را با تمام شاخه‌ها Fork کنید. تیک Copy the main branch only را بردارید. در مخزن خودتان Actions را فعال کنید. در صفحهٔ Studio فقط اطلاعات عمومی وارد کنید. نام را با یک حرف انگلیسی شروع کنید و در مجموع ۳ تا ۳۱ حرف یا رقم بگذارید. شناسهٔ برنامه را منحصربه‌فرد انتخاب کنید و بعد از انتشار تغییر ندهید. لوگوی PNG مربعی را انتخاب کنید. اگر لوگو انتخاب نکنید لوگوی نمونه باقی می‌ماند.

۲. آدرس HTTPS پنل را بدون اسلش انتهایی وارد کنید. HyperDNS برای پنل سازگار با مسیرهای ip و sub است. سایر پنل‌ها باید قرارداد REST زیر را اجرا کنند. آدرس اصلی و جایگزین باید DNSهای قابل دسترس خودتان باشند. DNS جایگزین عمومی می‌تواند محدودیت‌ها و سیاست‌های سرویس شما را دور بزند.

۳. تنظیمات را کپی کنید و با لینک ویرایش، محتوای brand.json را در شاخهٔ v3 فورک خودتان جایگزین و Commit کنید. در Actions اجرای Build v3 را باز کنید. در قسمت Artifacts بسته‌های Windows و Linux را بگیرید. فایل MSI برای ویندوز ۶۴ بیتی است. APK داخل Linux برای ARM64 است و باید پیش از نصب با کلید خودتان امضا شود. نمونهٔ دستور پایین صفحه است. رمز، فایل کلید، توکن کاربر و کلید مدیریت نباید به گیت بروند. نسخهٔ پشتیبان کلید و رمز را جداگانه نگه دارید.

۴. برای اجرای سرور نمونه روی لینوکس با Docker و Compose از دستورات پایین استفاده کنید. دامنه را مستقیم به IPv4 عمومی سرور وصل کنید. DNS_BIND آدرس IPv4 روی کارت شبکهٔ سرور است. پورت‌های ۸۰ و ۴۴۳ وب و ۵۳ UDP باید آزاد و در دسترس باشند. پورت ۸۰۸۰ فقط روی لوپ‌بک برای Caddy است. سرویس را پشت CDN قرار ندهید. خروجی add شامل دو مقدار محرمانهٔ مشترک است. با دستور list مصرف و تاریخ انقضا را ببینید و با remove دسترسی را لغو کنید. این نمونه درگاه پرداخت یا داشبورد فروش ندارد.

## Build your own app

Fork **all branches** and enable Actions. Open [Studio](https://mahdinosrati.github.io/FeloDns-app/), choose a unique ASCII product name, package ID, square PNG, brand color, HTTPS panel URL, two IPv4 resolvers and your own GitHub repository. The form generates public configuration in the browser. Do not enter credentials. Paste the result into brand.json on **v3** and commit. Open Actions → Build v3 → Artifacts. Extract the Windows x64 MSI from Windows and ARM64 unsigned APK from Linux. Use a fresh checkout for each build because configuration rewrites installer and service sources. To publish updates, increment the version in the Rust, Tauri, web and packaging files, create a stable GitHub release tagged vX.Y.Z in your own repository and upload Name-X.Y.Z-x64.msi plus your signed APK. Windows downloads newer stable installers and checks GitHub's SHA-256 digest before offering installation. Android opens the release for manual installation.

### REST

POST /v1/session over HTTPS with JSON `{"token":"subscriber-token","secret":"registration-secret"}`. Validate the secret, bind or refresh the client source IP, then return HTTP 200 with JSON such as

```json
{"name":"Arman","ip":"192.0.2.7","used_bytes":6500000000,"limit_bytes":25000000000,"expires_at":1900000000}
```

Use Unix seconds and nullable limits. On denial return HTTP 403 with a reason of secret, invalid, suspended, expired, conflict or quota. The app refreshes every three minutes while active. HyperDNS uses POST /ip/{token} and GET /sub/{token} instead. The panel credentials are never bundled.

### Optional reference service

Linux, Docker Compose, dedicated IPv4, a direct DNS A record and no CDN. Use the actual interface IP below. Only Caddy should reach the loopback HTTP port. The service trusts its X-Real-IP header. Run on a dedicated host without untrusted local users. Allow inbound TCP 80/443 and UDP 53. Back up the data directory privately.

```sh
cd server
printf 'DOMAIN=panel.example.org\nDNS_BIND=192.0.2.10\n' > .env
sudo install -d -m 700 -o 1000 -g 1000 data
docker compose up -d
docker compose exec dns node service.mjs add Arman 30 1
docker compose exec dns node service.mjs list
docker compose exec dns node service.mjs remove TOKEN
```

The example creates a 30-day account with 1 decimal GB of **DNS payload**, counting UDP queries and replies only. It forwards to 1.1.1.1. One active subscriber per IPv4, one address per token, 10-minute IP lease. Clients behind the same NAT share DNS access. The sample does not meter web traffic, implement TCP DNS, handle billing, or guarantee continuous background refresh on phones. Test the deployment, upstream, firewall, abuse controls and capacity before commercial use. For local checks run `node server/test.mjs` from the repository root with Node 24.

### Android signing

Use Android SDK Build Tools and a JDK. Run keytool once per product. Keep the keystore outside your checkout and use the same one for every update.

```sh
keytool -genkeypair -keystore "$HOME/brand.p12" -storetype PKCS12 -alias release -keyalg RSA -keysize 3072 -validity 10000
apksigner sign --ks "$HOME/brand.p12" --out Brand.apk app-universal-release-unsigned.apk
apksigner verify --verbose --print-certs Brand.apk
```

[Windows dark](docs/images/Windows-Dark.png) · [Windows light](docs/images/Windows-Light.png) · [Android dark](docs/images/Android-Dark.png) · [Android light](docs/images/Android-Light.png)

The screenshots use sample account data. Production builds load account details from the configured panel.
