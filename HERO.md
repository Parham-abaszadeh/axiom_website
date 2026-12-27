# هیروسکشن AXIOM (v36)

اولین صفحه‌ای که با باز شدن سایت دیده می‌شود. با اسکرول، هیرو از وسط مثل یک دیافراگم باز می‌شود، متن‌ها بالا می‌روند و محو می‌شوند، دوربینِ صحنه‌ی ۳بعدی کمی جلو می‌آید و فضای پشتِ آن (همان لایه‌ی آبی‌ای که با ماوس باز می‌شود) پیدا می‌شود. بعد از آن، اسکرول مثل قبل دوربینِ ۳بعدی را حرکت می‌دهد.

## فایل‌ها

| فایل | کار |
|---|---|
| `components/Hero.jsx` | متن‌ها، لینک‌ها، آیکون‌ها (بالای فایل؛ همین‌جا عوضشان کن) |
| `components/hero.css` | همه‌ی استایل؛ دسکتاپ و موبایل. بلوکِ «متغیرها» اول فایل است |
| `components/heroScroll.js` | منطقِ اسکرول، حرکتِ ماوس، منوی موبایل، دکمه‌ی اسکرول |
| `components/Space3D.jsx` | سه خط عوض شد تا دوربین بعد از هیرو شروع به حرکت کند (دنبالِ `RUN` و `HERO_ZOOM` بگرد) |
| `public/hero/hero-art.jpg` | عکسِ پس‌زمینه (فضانورد، هولوگرام‌ها، سیاره) |
| `public/hero/logo-mark.png`، `logo-word.png` | لوگوی شفاف (از `axiom-logo.png` بریده شده) |
| `public/fonts/` | Space Grotesk (متغیر، وزن ۳۰۰ تا ۷۰۰) + مجوز OFL |

## مهم: عکسِ فعلی موقتی است

فضانورد و هولوگرام‌ها و سیاره عکس‌اند و با کد ساخته نمی‌شوند. چون عکسِ بدونِ متنِ طرح را نداشتم، عکسِ فعلی را از خودِ طرحی که فرستادی ساخته‌ام (متن‌ها، منو و نوارِ پایین را پاک کردم). برای همین کیفیتش به اندازه‌ی طرح است (حدود ۱۵۰۰ پیکسل عرض، دو برابر بزرگ شده) و زیرِ نوارِ سرویس‌ها کمی مه‌آلود است. روی صفحه‌ی بزرگ نرم‌تر از حالتِ ایده‌آل دیده می‌شود. با پرامپتِ پایین یک عکسِ تمیز و واضح بساز و جایش بگذار.

## پرامپت عکس دسکتاپ (۱۶:۹، ترجیحاً ۳۸۴۰×۲۱۶۰)

اگر ابزارت اجازه‌ی عکسِ مرجع می‌دهد، همان عکسِ طرحِ دسکتاپ را ضمیمه کن و اول این جمله را بنویس: *«Recreate this exact composition, but remove all website UI: the navigation bar, headline, subtitle, buttons, and the bottom services panel. Fill in the terrain behind them.»*

```
Ultra-detailed cinematic 3D render, wide 16:9 hero banner for a digital agency website, deep navy outer space.

Composition: the LEFT 45% of the frame is calm, nearly empty dark navy space with only a few tiny faint stars (text will be placed here, so no objects and no bright glow on the left). The bottom-left corner is dark rocky lunar terrain with a soft blue rim light, no bright spots.

Right side: an astronaut in a dark navy space suit with gold trim and a backpack carrying a small golden "A" logo, seen from behind in three-quarter view, sitting on a rocky lunar ridge at the bottom right. He extends his right arm and points a glowing fingertip at a cluster of floating holographic glass panels: one large panel with a glowing wireframe globe, a "</>" code symbol and a cloud-upload icon; one smaller panel with a radio tower and signal waves; one with a CPU chip circuit; one with a bar chart. Thin elegant golden orbital rings sweep around the holograms.

Background: a huge blue Earth-like planet at the upper right, partly cropped by the frame, with golden city lights on its night side and an electric-blue atmospheric rim glow. Two or three small moons. A distant glowing horizon behind the lunar ridge.

Style: premium sci-fi, volumetric light, soft bloom, subtle film grain, shallow depth of field, photorealistic materials. Palette: deep navy #02040f, electric blue, gold accents #f4bd45.

No text, no website UI, no frame or border, no watermark, no other logos.
```

Negative prompt (اگر ابزار دارد): `text, letters, watermark, frame, border, phone bezel, cluttered left side, bright left side, low resolution, blurry`

بعد از ساختن: فایل را با نام `hero-art.jpg` (JPG، کیفیت ۸۰ تا ۸۵، زیر ۸۰۰ کیلوبایت) در `public/hero/` بگذار. اگر نسبتِ عکس با ۱.۸۱۷ فرق دارد (مثلاً ۱۶:۹ می‌شود ۱.۷۷۸)، در `hero.css` مقدارِ `--ar` را عوض کن. اگر هولوگرام‌ها در جای دیگری از عکس‌اند، `--holo` (لبه‌ی چپِ هولوگرام‌ها به نسبتِ عرض) و درصدهای کلاس‌های `.glow--…` را با عکس هماهنگ کن. اگر خواستی، درخشش‌های متحرک را با `.glow` خاموش کن (حذفِ این کلاس‌ها از JSX کافی است).

## پرامپت عکس موبایل (اختیاری، برای کیفیتِ بهتر روی گوشی)

الان موبایل از همان عکسِ دسکتاپ استفاده می‌کند (سمتِ راستش را نشان می‌دهد). اگر یک عکسِ عمودیِ اختصاصی خواستی:

```
Same style and scene as the desktop hero, but PORTRAIT 9:16 (1440×2560): the TOP 50% is calm deep-navy space with a few faint stars (headline text goes there). The LOWER 50%: the floating holographic panels (code+globe, radio tower, CPU chip, bar chart) on the left-center, the astronaut in a dark navy suit with gold trim and golden "A" backpack sitting on a lunar rock at the lower right pointing at the panels, a large blue planet with golden city lights cropped at the right edge, golden orbit rings, small moons, dark rocky terrain with blue rim light at the very bottom. No text, no UI, no frame.
```

برای استفاده: عکس را `public/hero/hero-art-m.jpg` بگذار و در `Hero.jsx` به‌جای تگ `<img className="hero__art" …>` از `<picture>` استفاده کن (یک `<source media="(max-width: 900px), (max-aspect-ratio: 1/1)" srcSet="/hero/hero-art-m.jpg" />` قبل از `img`). در `hero.css` هم داخلِ بلوکِ موبایل `--ar: 0.5625; --m-w: 428; --m-r: 0; --m-b: 0;` را بگذار.

## لوگو

لوگوی بالا از `axiom-logo.png` بریده شده. اگر فایلِ شفافِ اصلی (SVG یا PNG) داری، جای `logo-mark.png` و `logo-word.png` بگذار؛ بقیه خودکار تنظیم می‌شود.

## تنظیم‌های رایج

- **طولِ ترنزیشن:** در `hero.css` ارتفاعِ `.hero-runway` (الان ۹۰٪ ارتفاعِ صفحه). بیشتر = ترنزیشنِ طولانی‌تر.
- **حسِ «وارد شدن» دوربین:** `HERO_ZOOM` بالای `Space3D.jsx` (۰ = خاموش).
- **سرعتِ باز شدنِ دیافراگم:** `--ap` در `.hero__bg` (عددِ ‎0.84‎ را بزرگ‌تر کنی زودتر باز می‌شود).
- **حرکتِ خودکارِ لایه‌ی آبی هنگامِ باز شدن (فقط دسکتاپ):** در `Hero.jsx` به‌جای `initHero(ref.current)` بنویس `initHero(ref.current, { sweep: false })` تا خاموش شود.
- **متن‌ها و لینک‌ها:** بالای `Hero.jsx` (`COPY`، `LINKS`، `SERVICES`). لینک‌های منو به `#about`، `#services` و … اشاره می‌کنند و وقتی بخش‌های سایت ساخته شد کار می‌کنند.
- **دکمه‌ی Watch Our Showreel:** یک رویدادِ `axiom:showreel` روی `window` می‌فرستد؛ هر وقت ویدیو/مودال داشتی به آن گوش بده.
- **اندازه‌ی کلی:** همه‌چیز بر حسبِ `--u` است (طرحِ دسکتاپ ۱۵۳۲×۸۵۲، موبایل ۴۲۸×۷۸۰). اگر کلِ هیرو را کوچک/بزرگ خواستی فقط تعریفِ `--u` را عوض کن.
- **حرکت کمتر:** اگر کاربر `prefers-reduced-motion` داشته باشد، انیمیشن‌ها و حرکتِ خودکار خاموش می‌شوند.

## یادداشت‌های فنی

- هیرو با `position: fixed` و `z-index: 5` روی صحنه‌ی ۳بعدی و لایه‌ی `FluidReveal` می‌نشیند و بعد از پایانِ ترنزیشن `visibility: hidden` می‌شود (هزینه‌ی رندر ندارد). منوی بالا (`z-index: 20`) همیشه می‌ماند و بعد از هیرو شیشه‌ای می‌شود. بخش‌های بعدیِ سایت باید `position: relative; z-index: 6` یا بیشتر بگیرند تا روی لایه‌ی آبی دیده شوند.
- `<html dir="rtl">` به هیرو کاری ندارد؛ خودِ هیرو `dir="ltr"` و `lang="en"` دارد.
- در `Space3D.jsx`، دوربین حالا به‌جای `scrollY` از `scrollY − طولِ باند` حرکت می‌کند و تعدادِ صفحه‌ها هم همان‌قدر کم می‌شود؛ پس چیدمانِ صحنه نسبت به قبل هیچ تغییری نکرده.
