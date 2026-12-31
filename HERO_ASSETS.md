# هیرو: تصویر، پنل‌های زنده و تنظیمات

## به‌روزرسانی (v38): پلیتِ جدید
- `hero-desktop.jpg/.webp` از روی تصویرِ فضانوردِ جدید ساخته شد (۱۶۸۱×۹۳۵ → کراپ به نسبتِ صحنه، بزرگ‌کردن ×۲ با Lanczos، شارپِ لومیننس و دانه‌ی ظریفِ ضدبندینگ) و `hero-mobile.jpg/.webp` از همان تصویر با آسمانِ تکمیلی ساخته شد (۱۲۹۰×۲۷۹۲).
- مدارهای طلاییِ داخلِ خودِ تصویر نگه داشته شدند؛ مدارِ زنده‌ی قبلی حذف شد و به‌جایش ستاره‌دنباله‌دارها دقیقاً روی همین خطوط حرکت می‌کنند (مسیرها در `heroSceneData.js` زیرِ `orbits`).
- جای پنل‌ها، بازو و نوکِ انگشت نسبت به پلیتِ قبلی تقریباً بدون تغییر ماند؛ فقط ظاهرِ شیشه‌ی پنل‌ها و گوشه‌نماهای طلاییِ آن‌ها در `heroScene.css` بهتر شد.
- اگر بعداً پلیتِ ۴K واقعی ساختی: مدارهای طلایی را داخلِ پلیت نگه دار و عکسش را بفرست تا مسیرِ دنباله‌دارها را دوباره اندازه بگیرم.

## به‌روزرسانی (v39): پنل‌های سینمایی و حرکتِ آرام
- پنل‌ها دوباره طراحی شدند: شیشه‌ی نازکِ نیمه‌شفاف با لبه‌ی نورگرفته، خطوطِ نازک، متن و عددهای ریزِ رابط و سلسله‌مراتبِ روشنایی (در `HeroScene.jsx` و `heroScene.css`).
- حرکت بسیار آرام شد: شناوریِ ۳ پیکسلی در ۱۵ ثانیه، کج‌شدنِ خیلی کم با ماوس، ستاره‌ها و غبارِ کمتر، کره‌ی آهسته‌تر. نمودار و خطِ آمار فقط یک‌بار کشیده می‌شوند.
- درخششِ نوکِ انگشت حذف شد (ستاره‌ی نوری و حلقه‌های تپنده)؛ فقط یک نورِ کوچک و یک موجِ بسیار محو مانده است.

## به‌روزرسانی (v40): پلیتِ ۴K واقعی
- پلیتِ دسکتاپ حالا مستقیم از تصویرِ ۳۸۴۰×۲۱۶۰ ساخته شده (بدون بزرگ‌کردن؛ فقط ۲۱ پیکسل از بالا و پایین کراپ برای نسبتِ صحنه). فایل‌ها: `hero-desktop.webp` (۳۸۴۰)، `hero-desktop-1920.webp` (برای نمایشگرهای معمولی) و `hero-desktop.jpg` (۳۲۰۰، پشتیبان).
- پلیتِ موبایل دوباره از همین تصویر ساخته شد. مدارهای طلایی، بازوی فضانورد (کلیپِ پنل‌ها)، نوکِ انگشت و ماتریسِ پنل‌ها دوباره روی تصویرِ جدید تنظیم شدند (`heroSceneData.js`).

## هیرو از چه ساخته شده
هیرو دیگر یک عکسِ یکپارچه نیست؛ دو لایه است:

1. **پلیت (عکسِ زمینه)**: فقط فضانورد، سیاره، قمرها، زمین و ستاره‌ها. هیچ پنل هولوگرامی و هیچ مدار طلایی‌ای داخلش نیست.
2. **صحنه‌ی زنده** (`components/HeroScene.jsx` + `heroScene.css`): چهار پنل شیشه‌ایِ سه‌بعدی، مدار طلایی با ستاره‌دنباله‌دار، درخششِ نوکِ انگشت، ستاره‌های چشمک‌زن و گردوغبار. همه با کد کشیده می‌شوند، پس در هر اندازه‌ای شفاف و تیزند.

پنل‌ها شناورند، با ماوس کمی کج می‌شوند، و داخلشان زنده است: کره‌ی چرخان با کمان‌های طلایی، نبضِ روی مدارهای چیپ، میله‌های نمودار که بالا می‌آیند، امواج دکل مخابراتی.

| فایل | کاربرد |
|---|---|
| `public/hero/hero-desktop.jpg` | پلیتِ دسکتاپ و تبلت افقی، ۳۰۳۲×۱۶۷۲ (**موقت**) |
| `public/hero/hero-mobile.jpg` | پلیتِ موبایل و تبلت عمودی، ۱۱۷۰×۲۵۳۲ (**موقت**) |
| `components/heroSceneData.js` | جای دقیقِ پنل‌ها، مدار، بازو و نوکِ انگشت روی پلیت |
| `components/HeroScene.jsx` / `heroScene.css` | خودِ پنل‌ها و افکت‌ها |
| `public/hero/logo-mark.png` / `logo-word.png` | لوگو با پس‌زمینه‌ی شفاف |
| `app/fonts/SpaceGrotesk-Variable.ttf` | فونت (مجوز OFL کنارش است) |

## یک نکته‌ی صادقانه درباره‌ی کیفیت
پنل‌ها و مدار الان کاملاً تیز و زنده‌اند. اما **فضانورد و سیاره هنوز از روی طرحِ اولیه‌ی خودت ساخته شده‌اند** (پاک‌سازی، بزرگ‌کردن ×۲ و شارپ‌کردن)، پس بیشتر از وضوحِ همان طرح نمی‌شود از آن‌ها گرفت. برای کیفیتِ واقعاً بالا دو پلیتِ تازه با پرامپت‌های پایین بساز.

### بعد از گذاشتنِ پلیتِ جدید
فایل را با **همان نام** در `public/hero/` بگذار. اگر فضانورد و میزِ پنل‌ها دقیقاً همان‌جای قبلی نباشند، سه چیز باید با جای جدید هماهنگ شود (همه در `heroSceneData.js`):
- `panels.*.m`: ماتریسِ جای هر پنل؛ ساخته‌شده از چهار گوشِ پنل روی تصویر.
- `arm`: چندضلعیِ بازو و دست؛ پنل‌ها پشتِ این چندضلعی پنهان می‌شوند.
- `tip`: نوکِ انگشت؛ درخشش و موج‌های کوچک از همین نقطه پخش می‌شوند.

سخت‌ترین قسمتش همین هماهنگی است. اگر پلیتِ جدید را ساختی، عکسش را بفرست تا من این سه را روی آن تنظیم کنم.

---

## پرامپت ۱ — پلیتِ دسکتاپ (`hero-desktop.jpg`)

نسبت **16:9**، حداقل 3840×2160، خروجی JPG (کیفیت ~88).

```
Ultra-detailed cinematic digital illustration, 16:9 widescreen, deep-space sci-fi, premium tech-agency hero background plate.

Scene: a lone astronaut in a dark navy spacesuit with gold trim and a glowing blue-and-gold "A" emblem on the backpack sits on a rugged moon rock in the lower right, seen from the side and slightly behind, one arm stretched forward and index finger pointing toward the empty space in front of him, at the middle of the frame (as if touching an invisible floating screen). Do NOT draw any hologram, screen, panel, UI or glowing shape in front of him: that space stays empty dark space.

Background: a huge blue-lit planet fills the right edge of the frame, its limb glowing with atmosphere, golden city lights on the dark side. Two or three small moons with rim light. Deep navy-black starry sky with fine stars and a very subtle blue nebula haze. Dark moon-surface ground along the bottom edge in shadow.

IMPORTANT composition: the entire LEFT 45% of the image must be calm, empty, very dark navy (#02040f to #07122e) with only tiny stars - this area holds headline text. The bottom 15% must be dark and low-contrast (a UI card overlays it). Keep the top 12% dark (navigation bar overlay). Astronaut's pointing fingertip at roughly 70% from the left and 53% from the top.

Palette: midnight navy, electric blue glow, warm gold (#f6b61f) accents only (suit trim, a few city lights). Soft volumetric light, subtle bloom, crisp focus on the astronaut, shallow depth of field on distant moons, 8k, sharp, no noise.

NO text, NO letters, NO logos except the small "A" emblem on the backpack, NO holograms, NO panels, NO orbit lines, NO UI, NO watermark, NO frame or border, NO glow at the fingertip.
```

## پرامپت ۲ — پلیتِ موبایل (`hero-mobile.jpg`)

نسبت **عمودی 9:19.5** (مثلاً 1290×2796)، خروجی JPG.

```
Ultra-detailed cinematic digital illustration, tall vertical 9:19.5 portrait format for a phone screen, deep-space sci-fi, premium tech-agency hero background plate.

Composition from top to bottom: the TOP 55% is calm dark navy starry space with a very subtle blue nebula haze and fine stars, and one small rim-lit moon near the top right - this area must stay empty because headline text overlays it. In the LOWER part (roughly 62%-85% of the height) a lone astronaut in a dark navy spacesuit with gold trim and a glowing blue-and-gold "A" emblem on the backpack sits on a rugged moon rock at the right, one arm stretched toward the left-center with the index finger pointing into empty dark space (no hologram, no screen, no panel, no glow there). A big blue-lit planet with golden city lights peeks in from the right edge behind the astronaut, plus one or two small moons. The bottom 15% is dark moon ground in shadow (a UI card overlays it).

Palette: midnight navy, electric blue glow, warm gold (#f6b61f) accents only. Soft volumetric light, subtle bloom, crisp focus on the astronaut, 8k, sharp, no noise.

NO text, NO letters, NO UI, NO navigation bar, NO status bar, NO phone frame, NO holograms, NO panels, NO orbit lines, NO watermark, NO border.
```

> میان‌بر: اگر ابزارت ویرایش تصویر دارد، به‌جای ساختن از صفر می‌توانی تصویرِ فعلی را بدهی و بگویی: *"Keep the astronaut, planet and moons exactly. Redraw them at 4K with sharper details. Do not add any hologram, panel or glow."*

---

## تنظیم گذر از هیرو به پس‌زمینه
هیرو مثل یک صفحه‌ی عادی با اسکرول بالا می‌رود (عکسش کمی آهسته‌تر، برای عمق). زیرِ لبه‌ی پایینی‌اش، کیهانِ پس‌زمینه با یک هاله‌ی نرم بیرون می‌آید و هیرو که تمام شد، پس‌زمینه‌ی همیشگی ادامه دارد. هیچ چیز از وسط صفحه شروع نمی‌شود.

همه‌ی عددها در `components/config.js` (پایین فایل، `HERO`):

| مقدار | کار می‌کند |
|---|---|
| `pages` | هیرو چند صفحه اسکرول برای رفتن می‌گیرد (پیش‌فرض ۱) |
| `dolly` | دوربین سه‌بعدی هنگام ورود چقدر جلو می‌آید (۰ = خاموش) |
| `wave` | قدرتِ هاله‌ی زیرِ لبه‌ی هیرو (۰ = خاموش) |
| `waveWidth` | هاله تا چه فاصله‌ای زیرِ لبه کم‌رنگ می‌شود |

اندازه‌ی متن‌ها و فاصله‌ها در `components/hero.css` با واحد `u` نوشته شده (۱u = یک پیکسل در طرح ۱۵۳۲ پیکسلی دسکتاپ / ۳۹۳ پیکسلی موبایل) و خودکار با اندازه‌ی صفحه بزرگ و کوچک می‌شود. متن‌ها و لینک‌ها بالای `components/Hero.jsx` هستند.

## چیزهایی که هنوز جای‌نگه‌دارند
- لینک‌های منو (`#about`، `#services`، `#portfolio`، `#start`، `#contact`) و «Watch Our Showreel» (`#showreel`) به بخش‌هایی اشاره می‌کنند که هنوز ساخته نشده‌اند.
- هیرو انگلیسی و چپ‌به‌راست است (`lang="en" dir="ltr"` فقط روی خودِ هیرو)؛ بقیه‌ی سایت همچنان فارسی و راست‌به‌چپ است.
- صفحه‌ی اول اسکرول مالِ هیرو است و پس‌زمینه از صفحه‌ی دوم شروع می‌شود (چیدمان اشیای پس‌زمینه دست‌نخورده است، فقط یک صفحه پایین‌تر آمده). اگر محتوایی را هم‌تراز با بخش‌های پس‌زمینه می‌گذاری، یک صفحه (`100vh`) به موقعیتش اضافه کن.
- با «کاهش حرکت» در تنظیمات سیستم، پنل‌ها ثابت می‌مانند و انیمیشن‌ها خاموش می‌شوند.
