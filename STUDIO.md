# FeloDns Studio

[**باز کردن FeloDns Studio**](https://mahdinosrati.github.io/FeloDns-app/) · [قرارداد API و سرور نمونه](#rest)

برای ساخت برنامهٔ ویندوز و اندروید با برند و سرور خودتان فقط به حساب گیت‌هاب نیاز دارید. نیازی به فورک، توکن یا ویرایش فایل نیست. Studio سرور DNS یا حساب مشترک ایجاد نمی‌کند.

**درخواست و فایل‌های خروجی عمومی هستند.** نام، لوگو، آدرس پنل و سایر تنظیمات در یک Issue عمومی ثبت می‌شوند. رمز، توکن اشتراک، کلید یا مسیر خصوصی مدیریت را وارد نکنید.

1. در پنل، نام، شناسهٔ یکتا، لوگو، رنگ، زبان و تم را انتخاب کنید. برای پیش‌نمایش، «بارگذاری نمونه» را بزنید. نشانی‌های نمونه برای اتصال واقعی نیستند.
2. آدرس پایهٔ HTTPS پنل، HyperDNS یا REST، دو آدرس IPv4 و سایتتان را وارد کنید. کانال تلگرام اختیاری است.
3. «ساخت ویندوز و اندروید» را بزنید و در گیت‌هاب با **Create** یا **Submit** درخواست را بدون تغییر ثبت کنید. اگر تب جدید باز نشد، لینک «باز کردن درخواست آماده» را بزنید.
4. به پنل برگردید یا همان Issue را باز کنید. تا ۷ روز با حساب گیت‌هاب فایل‌های ZIP موردنیاز را دانلود کنید. **Windows-x64** شامل EXE و MSI بدون امضای ویندوز است. برای اندروید یکی از بسته‌های امضاشدهٔ ARM64، x86 یا x86_64 را بگیرید. فقط یکی از دو نصب‌کنندهٔ ویندوز را اجرا کنید.

برای ارتقای اندروید، با همان حساب گیت‌هاب و شناسهٔ برنامه بسازید. کلید امضا در اختیار سرویس استودیو می‌ماند. نسخه‌های ساخته‌شده با کلید دیگری ممکن است به نصب مجدد نیاز داشته باشند. تنظیمات را برای استفادهٔ دوباره ذخیره کنید.

نام باید با حرف لاتین شروع شود و در مجموع ۳ تا ۳۱ حرف لاتین یا رقم داشته باشد. لوگو را به صورت PNG مربع تا ۵ مگابایت انتخاب کنید یا از حرف اول نام استفاده کنید. برای به‌روزرسانی، نام، شناسه و کلید امضا را ثابت نگه دارید. هر دو DNS باید سیاست دسترسی شما را اجرا کنند.

### راه‌اندازی سرور نمونه

برای اجرای سرور نمونه روی لینوکس با Docker و Compose از دستورات پایین استفاده کنید. دامنه را مستقیم به IPv4 عمومی سرور وصل کنید. DNS_BIND آدرس IPv4 روی کارت شبکهٔ سرور است. پورت‌های ۸۰ و ۴۴۳ وب و ۵۳ UDP باید آزاد و در دسترس باشند. پورت ۸۰۸۰ فقط روی لوپ‌بک برای Caddy است. سرویس را پشت CDN قرار ندهید. خروجی add شامل دو مقدار محرمانهٔ مشترک است. با دستور list مصرف و تاریخ انقضا را ببینید و با remove دسترسی را لغو کنید. این نمونه درگاه پرداخت یا داشبورد فروش ندارد.

## Build your own app

[**Open FeloDns Studio**](https://mahdinosrati.github.io/FeloDns-app/) · [API and sample server](#rest)

Build branded Windows and Android clients using your GitHub account. No fork, personal access token or manual file edit is needed. You supply the compatible backend and DNS servers.

**Requests and builds are public.** The GitHub issue includes your settings and logo. Never include a password, subscriber token, key or private admin path.

1. Choose a name, unique app ID, logo, accent, language and theme. **Try example** uses placeholder addresses.
2. Enter the HTTPS panel base URL, HyperDNS or REST, two IPv4 resolvers and your website. Telegram is optional.
3. Select **Build Windows + Android**. Sign in to GitHub and submit the prefilled issue unchanged. If the popup is blocked, select **Open the prefilled request**.
4. Return to Studio or the issue. Download the ZIPs you need within seven days while signed in. **Windows-x64** includes unsigned EXE and MSI installers. Run one of them. Choose one signed Android ZIP matching the device (ARM64, x86 or x86_64).

Save your profile for later. For Android updates use the same GitHub account and app ID. Studio manages the signing key. Apps signed elsewhere may require reinstallation.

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

These manual steps are only for independent builds using your own keys. Public Studio requests already provide a signed APK. Logo images may be reduced to fit the GitHub request URL. Studio builds do not pull updates from the official client repository.

Rename the extracted unsigned APK to `app-universal-release-unsigned.apk` for the commands below. Use Android SDK Build Tools and a JDK. Run keytool once per product. Keep the keystore outside your checkout and use the same one for every update.

```sh
keytool -genkeypair -keystore "$HOME/brand.p12" -storetype PKCS12 -alias release -keyalg RSA -keysize 3072 -validity 10000
apksigner sign --ks "$HOME/brand.p12" --out Brand.apk app-universal-release-unsigned.apk
apksigner verify --verbose --print-certs Brand.apk
```

[Windows dark](docs/images/Windows-Dark.png) · [Windows light](docs/images/Windows-Light.png) · [Android dark](docs/images/Android-Dark.png) · [Android light](docs/images/Android-Light.png)

The screenshots use sample account data. Production builds load account details from the configured panel.
