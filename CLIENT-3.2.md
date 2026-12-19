# FeloDns 3.2.0

## راهنمای نسخهٔ آزمایشی

در نصب تازه، زبان فارسی، تم تیره و پروفایل روزمره انتخاب می‌شوند. هنگام ارتقا تنظیمات قبلی شما باقی می‌مانند. برای دیدن پروفایل‌ها، دکمهٔ زیر کلید اتصال را بزنید. برای دیدن جزئیات شبکه، کارت پینگ را باز کنید.

| پروفایل | ترتیب انتخاب DNS |
| --- | --- |
| روزمره | سرور اصلی در اولویت است. اگر پاسخ ندهد، سرور دوم انتخاب می‌شود. |
| هوشمند | انتخاب بر اساس میانگین زمان پاسخ و جریمهٔ پاسخ ناموفق |
| گیمینگ | اولویت به پاسخ پایدارتر با در نظر گرفتن زمان پاسخ و تغییرات بین نمونه‌های پیاپی |

هر دو سرور در ابتدای اتصال بررسی می‌شوند. در حالت هوشمند و گیمینگ انتخاب حدود هر سه دقیقه با ثبت مجدد IP تکرار می‌شود. سرور جایگزین نسخهٔ رسمی 1.1.1.1 است و ممکن است قابلیت‌های سرور اختصاصی را نداشته باشد. این پروفایل‌ها انتخاب DNS را تغییر می‌دهند و تضمینی برای کاهش تأخیر شبکهٔ بازی نیستند.

- **سلامت شبکه** — پینگ زمان پاسخ DNS به درخواست example.com است. نوسان میانگین اختلاف مطلق بین نمونه‌های متوالی اخیر است. برای دیدن مقدار هر نقطه، موس را روی نمودار ببرید.
- **تست نشت** — با انتخاب کاربر، برنامه whoami.akamai.net را از طریق DNS سیستم و مستقیم از سرور انتخاب‌شده می‌پرسد. پاسخ متفاوت ممکن است ناشی از کش، چند سرور بالادستی یا تغییر مسیر باشد. یکسان بودن پاسخ هم مسیر همهٔ برنامه‌ها یا DNS خصوصی مرورگر را تضمین نمی‌کند.
- **پرچم** — از کد کشور پنل یا جدول محلی IPv4 استفاده می‌شود. کشور ثبت شبکه ممکن است با مکان فیزیکی متفاوت باشد. برای آدرس ناشناخته پرچم نشان داده نمی‌شود.
- **ورود با QR** — از صفحهٔ ورود عکس کد حاوی توکن، لینک اشتراک همان پنل یا دادهٔ JSON با کلیدهای token و secret را انتخاب کنید. خواندن تصویر روی دستگاه انجام می‌شود. رمز را در صورت نیاز وارد و ورود را تأیید کنید. تصویر شامل رمز را خصوصی نگه دارید.
- **ویندوز** — در تنظیمات، اجرا و اتصال هنگام ورود به ویندوز را فعال کنید. این گزینه برای کاربر فعلی است. پیش از نصب به‌روزرسانی، اتصال نسخهٔ قبلی را قطع کنید و از کنار ساعت خارج شوید.
- **اندروید** — ابتدا وارد شوید و مجوز VPN را بدهید. از تنظیمات به صفحهٔ VPN سیستم بروید و VPN همیشه فعال را برای FeloDns انتخاب کنید. برای قطع دستی پایدار، ابتدا گزینهٔ همیشه فعال را غیرفعال کنید. ویجت را از فهرست ویجت‌های صفحهٔ اصلی اضافه کنید. لمس ویجت کلاینت را باز می‌کند و درخواست اتصال یا قطع را می‌فرستد. برای دیدن زمان انقضا در اعلان، دسترسی اعلان‌ها را بدهید.

## English

Fresh installs use Persian, dark mode and Everyday. Upgrades retain saved preferences. Choose a profile below the power button. Everyday prefers the configured primary. Smart compares DNS response times, and Gaming adds a jitter penalty. Both may select the public backup, which can resolve names differently. The chart measures DNS latency, not game-server round trips.

Open the ping card for diagnostics. The optional leak test compares system and direct answers for whoami.akamai.net. Cache effects and rotating upstreams can change the result. It cannot certify every application’s DNS path.

Import a subscription QR image on the sign-in screen and confirm the decoded fields. Use Settings for accent color, Windows sign-in startup or Android’s system Always-on VPN page. Sign in before enabling Always-on VPN. The Android home-screen widget opens the client to toggle the connection.

## Data

IPv4 country ranges are derived from [IPtoASN via ip-location-db](https://github.com/sapics/ip-location-db/tree/main/iptoasn-country) under [PDDL](https://opendatacommons.org/licenses/pddl/1-0/). Refresh with `node tools/country.mjs path/to/iptoasn-country-ipv4.csv`. The client bundles local Dastkhat, country-flag-icons and jsQR licenses.
