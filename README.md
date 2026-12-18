## FeloDns 3.0.0 • پیش‌انتشار

[ویندوز x64](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.0.0/FeloDns-3.0.0-x64.msi) · [اندروید ARM64](https://github.com/mahdinosrati/FeloDns-app/releases/download/v3.0.0/FeloDns-3.0.0-arm64.apk) · [پنل ساخت اختصاصی](https://mahdinosrati.github.io/FeloDns-app/) · [راهنما و نمونه سرور](https://github.com/mahdinosrati/FeloDns-app/blob/v3/STUDIO.md) · [تلگرام](https://t.me/felodns)

رابط فارسی و انگلیسی با دو تم، نمایش مصرف و انقضا، تست زندهٔ DNS و ثبت مجدد IP. دکمهٔ روشن‌کردن را بزنید و لینک اشتراک یا توکن و رمز ثبت را وارد کنید. نسخهٔ پایدار همچنان ۲.۱ است.

**ویندوز** قبل از نصب، اتصال قبلی را قطع کنید و برنامه را کاملاً ببندید. نصب‌کننده نسخهٔ قبلی را ارتقا می‌دهد. نصب سرویس دسترسی مدیر می‌خواهد. رابط کاربری با دسترسی معمولی اجرا می‌شود. WebView2 و ‎.NET Framework 4.8 لازم است. فایل MSI امضای Authenticode ندارد.

**اندروید** فایل مخصوص ARM64 است. مجوز VPN را برای انتقال DNS تأیید کنید. این برنامه تمام ترافیک شما را تونل نمی‌کند. استفادهٔ هم‌زمان با VPN دیگر و DNS خصوصی دستگاه می‌تواند باعث اختلال شود. بررسی IP در پس‌زمینه به محدودیت‌های گوشی بستگی دارد.

## English

Rust + Tauri client with a Windows resolver service and Android DNS-only VPN. Open Power and enter your subscription link or token and registration secret. Windows x64 requires WebView2, .NET Framework 4.8 and administrator consent for installation. Disconnect and exit v2 before installing. The unsigned MSI upgrades v2. Android 8+ ARM64 requires VPN consent.

Builds passed on GitHub Actions. Windows UI startup and APK signature were checked. Live connect/disconnect on an installed v3 system and physical Android testing remain outstanding. Screenshots use sample data.

[Windows dark](https://github.com/mahdinosrati/FeloDns-app/blob/v3/docs/images/Windows-Dark.png) · [Windows light](https://github.com/mahdinosrati/FeloDns-app/blob/v3/docs/images/Windows-Light.png) · [Android dark](https://github.com/mahdinosrati/FeloDns-app/blob/v3/docs/images/Android-Dark.png) · [Android light](https://github.com/mahdinosrati/FeloDns-app/blob/v3/docs/images/Android-Light.png)

Android signing certificate SHA-256 `74122e94cfcbd6d68d9d4a85fbaca58af30bc8858c4694ced109a0848efc2036`


![Windows](docs/images/Windows-Dark.png)

---

<div align="center">

# FeloDns 2.1.0 for Windows

[**دانلود نصب‌کنندهٔ ویندوز**](https://github.com/mahdinosrati/FeloDns-app/releases/latest/download/FeloDns-Setup.msi) · [**Download MSI**](https://github.com/mahdinosrati/FeloDns-app/releases/latest/download/FeloDns-Setup.msi) · [English guide](docs/English.md) · [وب‌سایت](https://felodns.ir)

</div>

<div dir="rtl">

کلاینت ویندوز فلو برای ثبت خودکار IP و تنظیم DNS روی کارت شبکهٔ انتخابی است. با کلیک روی موج می‌توانید وصل یا قطع شوید، زمان باقی‌ماندهٔ اشتراک را ببینید و پاسخ سرور DNS را جدا از پینگ بررسی کنید.

</div>

| فارسی · تیره | English · Light |
|:---:|:---:|
| ![صفحه اصلی فلو در تم تیره](docs/images/Dark.png) | ![FeloDns connected in light mode](docs/images/Light.png) |

<div dir="rtl">

تصاویر از خود برنامه با اطلاعات نمونه گرفته شده‌اند.

## نصب و اولین اتصال

**از نسخهٔ ۲.۰.۰ استفاده می‌کنید؟** ابتدا در نسخهٔ قدیمی اتصال را قطع کنید و برنامه را از منوی کنار ساعت ببندید. نسخهٔ قبلی فقط فایل EXE را جست‌وجو می‌کند، بنابراین برای مهاجرت به ۲.۱.۰ یک بار فایل MSI را دستی دانلود و نصب کنید.

۱. برای ویندوز ۶۴ بیتی با ‎.NET Framework 4.8‎ یا جدیدتر، [نصب‌کنندهٔ ۲.۱.۰](https://github.com/mahdinosrati/FeloDns-app/releases/download/v2.1.0/FeloDns-Setup.msi) را دریافت کنید. فایل امضای دیجیتال ندارد و ممکن است SmartScreen هشدار دهد. برای تطبیق هش با [فایل SHA256SUMS.txt](https://github.com/mahdinosrati/FeloDns-app/releases/download/v2.1.0/SHA256SUMS.txt)، در پوشهٔ دانلود این دستور را در PowerShell اجرا کنید.

</div>

```powershell
Get-FileHash .\FeloDns-Setup.msi -Algorithm SHA256
```

<div dir="rtl">

۲. فایل **FeloDns-Setup.msi** را اجرا و درخواست مدیر ویندوز را تأیید کنید. نصب‌کننده برنامه و سرویس **FeloDnsResolver** را نصب می‌کند. سپس **FeloDns** را از منوی Start باز کنید. اجرای روزمره، اتصال و قطع DNS دیگر اجازهٔ مدیر نمی‌خواهند.

۳. روی موج یا چرخ‌دنده بزنید. لینک اشتراک یا توکن، **رمز ثبت مشترک** و کارت شبکه را وارد کنید. رمز مدیریت پنل را وارد نکنید.

۴. «اتصال و ثبت IP» را بزنید. برنامه IP عمومی را در پنل ثبت و تنظیم قبلی DNS را ذخیره می‌کند. پس از تنظیم DNS، پاسخ سرور اصلی را می‌آزماید. اگر آزمایش اولیه ناموفق باشد، برای بازگرداندن تنظیمات قبلی تلاش می‌کند.

</div>

<p align="center"><img src="docs/images/UISignin.png" width="510" alt="تنظیمات اشتراک و انتخاب کارت شبکه"></p>

<div dir="rtl">

## استفادهٔ روزانه

- **اتصال سریع** با کلیک روی موج یا منوی کنار ساعت انجام می‌شود. کوچک کردن پنجره اتصال را حفظ می‌کند. با دوبار کلیک روی آیکون کنار ساعت پنجره برمی‌گردد.
- **قطع اتصال** یا بستن برنامه با ضربدر، DNS قبلی را بازمی‌گرداند. اگر برنامه ناگهان بسته شود، سرویس تلاش می‌کند تنظیمات قبلی را بازگرداند. اگر کارت شبکه جدا شده است، دوباره آن را وصل کنید.
- **شبکه** هر سه دقیقه ثبت IP را تازه می‌کند. در حالت انتظار هر ۱۵ ثانیه دوباره تلاش می‌کند. برنامه تغییر مسیر بین اترنت و وای‌فای را هم بررسی می‌کند.
- **پینگ** سبز برای کمتر از ۱۰۰، زرد برای ۱۰۰ تا کمتر از ۱۶۰ و قرمز برای ۱۶۰ میلی‌ثانیه یا بیشتر است. خط تیره یعنی پاسخ پینگ نرسیده است. برای بررسی مستقیم از دکمهٔ تست DNS استفاده کنید.
- **تاریخچه** زمان اتصال و میانگین پینگ‌های پاسخ‌دار هفت روز اخیر را نشان می‌دهد. برای کپی IP یا DNS روی آدرس کلیک کنید.
- **ظاهر** از چرخ‌دنده بین تم تیره، روشن و هماهنگ با ویندوز جابه‌جا شوید. دکمهٔ بالای پنجره زبان برنامه را عوض می‌کند.

## حریم خصوصی و شبکه

برنامه DNS کارت IPv4 انتخابی را روی `37.221.93.182` و `1.1.1.1` می‌گذارد. ممکن است درخواست‌ها به سرور دوم هم برسند. مرورگر دارای DNS مستقل یا VPN ممکن است تنظیم دیگری داشته باشد. تست سلامت، رکورد A دامنهٔ example.com را مستقیم روی UDP پورت ۵۳ سرور اصلی می‌پرسد.

توکن و رمز ثبت با DPAPI در حساب فعلی ویندوز ذخیره می‌شوند. برای حذف آن‌ها پس از قطع اتصال از «حذف اطلاعات ذخیره‌شده» استفاده کنید. آمار روزانه در رجیستری کاربر باقی می‌ماند. حذف مشخصات محلی، IP ثبت‌شده در پنل را پاک نمی‌کند.

## به‌روزرسانی و ساخت

در صفحهٔ تاریخچه، مخزن پیش‌فرض `mahdinosrati/FeloDns-app` است. برای بررسی دستی، «ذخیره و بررسی» را بزنید. برنامه هنگام شروع و هر ۱۲ ساعت انتشار جدید را بررسی می‌کند. پس از تطبیق SHA-256 فایل را دانلود می‌کند. برای نصب، نسخهٔ فعلی را ببندید و فایل تازه را از مسیر نمایش‌داده‌شده اجرا کنید. برای غیرفعال‌کردن دریافت خودکار، فیلد مخزن را خالی و ذخیره کنید.

برای حذف، ابتدا ارتباط را قطع کنید و از بخش برنامه‌های نصب‌شدهٔ ویندوز، FeloDns را حذف کنید. ارتقا و حذف سرویس به دسترسی مدیر نیاز دارند.

برای ساخت نصب‌کننده از سورس، دستور زیر را در پوشهٔ پروژه با PowerShell 7 اجرا کنید.

</div>

```powershell
.\package.ps1
```

[راهنمای انگلیسی و جزئیات ساخت](docs/English.md) · [مجوز فونت وزیر](OFL.txt)

