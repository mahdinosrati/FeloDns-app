# FeloDns Studio

[**باز کردن FeloDns Studio**](https://mahdinosrati.github.io/FeloDns-app/)　·　[فورک مخزن](https://github.com/mahdinosrati/FeloDns-app/fork)　·　[سرور نمونه و قرارداد API](#rest)

برای سرویس DNS خودتان برنامهٔ ویندوز و اندروید بسازید. در Studio می‌توانید نام، لوگو، رنگ، زبان و تم اولیه را تغییر دهید و پیش‌نمایش برند را ببینید. ساخت برنامه به‌تنهایی سرور DNS یا حساب مشترک ایجاد نمی‌کند.

1. **مخزن را فورک کنید.** کپی شاخهٔ `main` کافی است. در فورک خودتان به **Actions** بروید و اجرای گردش‌کارها را فعال کنید.
2. **برند و اتصال را تنظیم کنید.** در Studio شناسه‌ای یکتا، آدرس پایهٔ HTTPS پنل، نوع ارتباط (HyperDNS یا REST)، دو آدرس IPv4 و سایت خود را وارد کنید. کانال تلگرام اختیاری است.
3. **ساخت را شروع کنید.** آدرس فورک را وارد کنید، تنظیمات را کپی کنید و با لینک ویرایش، کل محتوای `brand.json` را در شاخهٔ `main` جایگزین و Commit کنید.
4. **خروجی را بگیرید.** در **Actions → Build v3** اجرای مربوط به همان تغییر را باز کنید. زیر **Artifacts**، بستهٔ **Windows-x64** شامل فایل MSI و **Android-ARM64-unsigned** شامل APK است. [قبل از نصب، APK را با کلید خودتان امضا کنید.](#android-signing)

**آزمایش بدون سرور** — در **Build v3 → Run workflow** گزینهٔ نمونهٔ NovaDns را فعال کنید. این اجرا فایل مخزن را تغییر نمی‌دهد و آدرس‌های آن برای اتصال واقعی نیستند.

فایل تنظیمات عمومی است. رمز، توکن مشترک، مسیر خصوصی مدیریت و کلید امضا را در آن قرار ندهید. برای ویرایش مجدد، فایل دانلودشده را با «ورود فایل JSON» باز کنید.

نام باید با حرف لاتین شروع شود و در مجموع ۳ تا ۳۱ حرف لاتین یا رقم داشته باشد. لوگو را به صورت PNG مربع تا ۵ مگابایت انتخاب کنید یا از حرف اول نام استفاده کنید. برای به‌روزرسانی، نام، شناسه و کلید امضا را ثابت نگه دارید. هر دو DNS باید سیاست دسترسی شما را اجرا کنند.

### راه‌اندازی سرور نمونه

برای اجرای سرور نمونه روی لینوکس با Docker و Compose از دستورات پایین استفاده کنید. دامنه را مستقیم به IPv4 عمومی سرور وصل کنید. DNS_BIND آدرس IPv4 روی کارت شبکهٔ سرور است. پورت‌های ۸۰ و ۴۴۳ وب و ۵۳ UDP باید آزاد و در دسترس باشند. پورت ۸۰۸۰ فقط روی لوپ‌بک برای Caddy است. سرویس را پشت CDN قرار ندهید. خروجی add شامل دو مقدار محرمانهٔ مشترک است. با دستور list مصرف و تاریخ انقضا را ببینید و با remove دسترسی را لغو کنید. این نمونه درگاه پرداخت یا داشبورد فروش ندارد.

## Build your own app

[**Open FeloDns Studio**](https://mahdinosrati.github.io/FeloDns-app/) · [Fork the repository](https://github.com/mahdinosrati/FeloDns-app/fork) · [API and sample server](#rest)

Build Windows and Android clients for your own DNS service. Studio previews your name, icon, color, initial language and theme. You supply the compatible backend and resolvers.

1. Fork only `main` and enable **Actions** in your fork.
2. Set a unique app ID, HTTPS panel base URL, HyperDNS or REST, two resolver IPv4 addresses and your website. Telegram is optional.
3. Paste your fork URL into Studio. Copy the settings, follow the edit link, replace all of `brand.json` on `main` and commit.
4. Open the matching **Actions → Build v3** run. Under **Artifacts**, extract **Windows-x64** for the MSI and **Android-ARM64-unsigned** for the APK. [Sign the APK before installation](#android-signing).

For a build-only test, select the NovaDns example in **Build v3 → Run workflow**. It uses placeholder addresses and leaves your repository unchanged.

Only enter public settings. Keep passwords, subscriber tokens, private admin paths and signing keys out of the file. Download the JSON and import it later to edit your settings.

Use 3–31 ASCII letters or digits starting with a letter. Upload a square PNG up to 5 MB or use the initial. Keep your name, ID and signing key stable across updates. Both resolvers must enforce your access policy.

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

Rename the extracted unsigned APK to `app-universal-release-unsigned.apk` for the commands below. Use Android SDK Build Tools and a JDK. Run keytool once per product. Keep the keystore outside your checkout and use the same one for every update.

```sh
keytool -genkeypair -keystore "$HOME/brand.p12" -storetype PKCS12 -alias release -keyalg RSA -keysize 3072 -validity 10000
apksigner sign --ks "$HOME/brand.p12" --out Brand.apk app-universal-release-unsigned.apk
apksigner verify --verbose --print-certs Brand.apk
```

[Windows dark](docs/images/Windows-Dark.png) · [Windows light](docs/images/Windows-Light.png) · [Android dark](docs/images/Android-Dark.png) · [Android light](docs/images/Android-Light.png)

The screenshots use sample account data. Production builds load account details from the configured panel.
