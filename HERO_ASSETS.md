# تصاویر هیرو و راهنمای تنظیم

## فایل‌ها
| فایل | کاربرد |
|---|---|
| `public/hero/hero-desktop.jpg` | تصویر هیرو در دسکتاپ و تبلت افقی (فعلاً موقت است) |
| `public/hero/hero-mobile.jpg` | تصویر هیرو در موبایل و تبلت عمودی (فعلاً موقت است) |
| `public/hero/logo-mark.png` / `logo-word.png` | لوگو (نشانِ A و نوشته‌ی AXIOM) با پس‌زمینه‌ی شفاف، از `axiom-logo.png` بریده شده |
| `app/fonts/SpaceGrotesk-Variable.ttf` | فونت (مجوز OFL کنارش است) |

**تصاویر فعلی موقت‌اند.** دسکتاپ از همان طرحی که فرستادی ساخته شده (متن‌ها و دکمه‌ها پاک شده) و کیفیتش به اندازه‌ی طرح است؛ نسخه‌ی موبایل ترکیبی از همان است.
برای نسخه‌ی نهایی با کیفیت بالا، با پرامپت‌های پایین دو تصویر بساز و **با همان نام** در `public/hero/` بگذار؛ هیچ کدی عوض نمی‌شود.

---

## پرامپت ۱ — تصویر دسکتاپ (`hero-desktop.jpg`)

نسبت **16:9**، حداقل 3840×2160، خروجی JPG (کیفیت ~85). اگر ابزارت اجازه می‌دهد طرح هیرو را هم به‌عنوان مرجع بده.

```
Ultra-detailed cinematic digital illustration, 16:9 widescreen, deep-space sci-fi, premium tech-agency hero artwork.

Scene: a lone astronaut in a dark navy spacesuit with gold trim and a glowing blue-and-gold "A" emblem on the backpack sits on a rugged moon rock in the lower right, seen from behind and the side, one arm stretched forward touching a floating holographic interface. The holographic panels float in front of him in a staggered cluster: a large central panel with a glowing wireframe globe, a "</>" code symbol and a cloud-upload icon; a smaller panel on the left with a cell tower emitting signal waves and mini bar charts; a lower-left panel with a glowing circuit-board microchip; a lower-right panel with a rising blue bar chart. All holograms are translucent electric-blue glass with thin glowing edges and soft reflections.

Background: a huge blue-lit planet fills the right edge of the frame, its limb glowing with atmosphere, golden city lights scattered on the dark side. Two or three small moons with rim light. Thin elegant gold orbit ellipses crossing the scene behind the astronaut. Deep navy-black starry sky with fine stars and a very subtle blue nebula haze. Dark moon-surface ground along the bottom edge in shadow.

IMPORTANT composition: the entire LEFT 45% of the image must be calm, empty, very dark navy (#02040f to #07122e) with only tiny stars - this area will hold headline text. The bottom 15% must be dark and low-contrast (a UI card will overlay it). Keep the top 12% dark as well (navigation bar overlay).

Palette: midnight navy, electric blue glow, warm gold (#f6b61f) accents only. Soft volumetric light, subtle bloom, shallow depth of field on distant planets, crisp focus on astronaut and panels, 8k, sharp, no noise.

NO text, NO letters, NO logos except the small "A" emblem on the backpack, NO UI buttons, NO navigation bar, NO watermark, NO frame or border.
```

## پرامپت ۲ — تصویر موبایل (`hero-mobile.jpg`)

نسبت **عمودی 9:19.5** (مثلاً 1290×2796)، خروجی JPG.

```
Ultra-detailed cinematic digital illustration, tall vertical 9:19.5 portrait format for a phone screen, deep-space sci-fi, premium tech-agency hero artwork.

Composition from top to bottom: the TOP 50% is calm dark navy starry space with a very subtle blue nebula haze and fine stars, and one small rim-lit moon near the top right - this area must stay empty because headline text will overlay it. In the LOWER-MIDDLE (roughly 50%-85% of the height) a lone astronaut in a dark navy spacesuit with gold trim and a glowing blue-and-gold "A" emblem on the backpack sits on a rugged moon rock at the right, one arm stretched toward floating holographic panels at the left-center: a large panel with a glowing wireframe globe, "</>" code symbol and cloud icon, a smaller panel with a cell tower and signal waves, a panel with a glowing microchip, and a panel with a rising blue bar chart. Translucent electric-blue glass holograms with thin glowing edges. A big blue-lit planet with golden city lights peeks in from the right edge behind the astronaut, plus two small moons and thin elegant gold orbit ellipses. The bottom 15% is dark moon ground in shadow (a UI card will overlay it).

Palette: midnight navy, electric blue glow, warm gold (#f6b61f) accents only. Soft volumetric light, subtle bloom, crisp focus on astronaut and panels, 8k, sharp, no noise.

NO text, NO letters, NO UI buttons, NO navigation bar, NO status bar, NO phone frame, NO watermark, NO border.
```

> میان‌بر: اگر ابزارت ویرایش تصویر دارد، به‌جای ساختن از صفر می‌توانی طرح هیرو را بدهی و بگویی: *"Remove all text, buttons, navigation bar and the bottom card. Keep only the illustration. Extend the empty dark space on the left. Upscale to 3840×2160."*

---

## تنظیم گذر از هیرو به پس‌زمینه
همه‌ی عددها در `components/config.js` (پایین فایل، `HERO`):

| مقدار | کار می‌کند |
|---|---|
| `pages` | هیرو چند صفحه اسکرول برای محو شدن می‌گیرد (پیش‌فرض ۱) |
| `dolly` | دوربین سه‌بعدی هنگام ورود چقدر جلو می‌آید (۰ = خاموش) |
| `wave` | قدرت موجی که پس‌زمینه را از وسط صفحه نشان می‌دهد (۰ = خاموش) |
| `waveWidth` | پهنای آن موج |

اندازه‌ی متن‌ها و فاصله‌ها در `components/hero.css` با واحد `u` نوشته شده (۱u = یک پیکسل در طرح ۱۵۳۲ پیکسلی دسکتاپ / ۳۹۳ پیکسلی موبایل) و خودکار با اندازه‌ی صفحه بزرگ و کوچک می‌شود. متن‌ها و لینک‌ها بالای `components/Hero.jsx` هستند.

## چیزهایی که هنوز جای‌نگه‌دارند
- لینک‌های منو (`#about`، `#services`، `#portfolio`، `#start`، `#contact`) و «Watch Our Showreel» (`#showreel`) به بخش‌هایی اشاره می‌کنند که هنوز ساخته نشده‌اند.
- هیرو انگلیسی و چپ‌به‌راست است (`lang="en" dir="ltr"` فقط روی خودِ هیرو)؛ بقیه‌ی سایت همچنان فارسی و راست‌به‌چپ است.
- صفحه‌ی اول اسکرول مالِ هیرو است و پس‌زمینه از صفحه‌ی دوم شروع می‌شود (چیدمان اشیای پس‌زمینه دست‌نخورده است، فقط یک صفحه پایین‌تر آمده). اگر محتوایی را هم‌تراز با بخش‌های پس‌زمینه می‌گذاری، یک صفحه (`100vh`) به موقعیتش اضافه کن.
