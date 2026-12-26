#!/usr/bin/env python3
"""
عوض‌کردنِ یک جسمِ پس‌زمینه با عکسِ خودتان: جسمِ قبلی حذف می‌شود و جسمِ جدید دقیقاً همان‌جا می‌نشیند.

    python tools/replace_object.py <نامِ جسمِ قبلی> <عکسِ جسمِ جدید> [گزینه‌ها]

نامِ جسم = کلیدِ همان جسم در components/spriteAtlas2.js (earth, comet, crystal, arm, rocks, beacon, ...).
جسمِ جدید در مرکزِ جایگاهِ جسمِ قبلی می‌نشیند و جای بقیه‌ی اجسام در چیدمان تغییر نمی‌کند.
اندازه‌ی جسمِ جدید طوری انتخاب می‌شود که حضورش روی صفحه با جسمِ قبلی برابر باشد (مساحتِ یکسان).
هر بار که اجرا می‌شود:
  ۱) عکس تمیز می‌شود (حذفِ پس‌زمینه، بریدنِ حاشیه‌ی اضافه، نرم‌کردنِ لبه‌های بریده‌شده، بزرگ‌کردن اگر کم‌کیفیت بود)
  ۲) در tools/objects/<نام>.png ذخیره می‌شود
  ۳) همه‌ی اجسامِ tools/objects/ در یک اطلس (public/objects3.jpg) کنار هم گذاشته می‌شوند
  ۴) components/replacements.js نوشته می‌شود تا سایت از جسمِ جدید استفاده کند
برای برگرداندنِ جسمِ اصلی:  python tools/replace_object.py --remove <نام>

گزینه‌ها:
  --scale 1.0    اندازه‌ی جسمِ جدید نسبت به حالتِ خودکار (۱.۲ = ۲۰٪ بزرگ‌تر، ۰.۸ = ۲۰٪ کوچک‌تر)
  --bg auto      پس‌زمینه: auto (تشخیص و حذف)، black (عکس از قبل روی سیاهِ خالص است)
  --bgmax 26     در حالتِ auto: پیکسل‌هایی که روشنایی‌شان کمتر از این است «پس‌زمینه» حساب می‌شوند
  --crop 40,0,0,0  بریدنِ چند پیکسل از چپ,بالا,راست,پایینِ عکسِ اصلی (مثلاً نوارِ اضافه‌ی اسکرین‌شات)
  --pad 0.03     حاشیه‌ی خالیِ دورِ جسم هنگام بریدن (برای نگه‌داشتنِ درخششِ لبه‌ها)
  --fade 8       نرم‌کردنِ لبه‌هایی که جسم از عکس بیرون زده (پیکسلِ عکسِ اصلی)
  --floor 3      کم‌کردنِ نویزِ خیلی تیره (۰ تا ۸)
  --pulse 0.08   ضربان نور (۰ = ثابت)    --sway 0   تکان افقی    --spin 0   چرخش
نیازمند: Python 3 + Pillow + numpy
"""
import argparse, hashlib, json, math, os, re, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OBJ = os.path.join(HERE, "objects")
ATLAS_OUT = os.path.join(ROOT, "public", "objects3.jpg")
JS_OUT = os.path.join(ROOT, "components", "replacements.js")
LUMW = np.array([0.30, 0.55, 0.15], dtype=np.float32)
MAX_UPSCALE = 2.6


def gblur(x, s):
    r = int(3 * s) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    p = np.pad(x, [(r, r)] + [(0, 0)] * (x.ndim - 1), mode="edge")
    y = sum(k[i] * p[i:i + x.shape[0]] for i in range(2 * r + 1))
    p = np.pad(y, [(0, 0), (r, r)] + [(0, 0)] * (x.ndim - 2), mode="edge")
    return sum(k[i] * p[:, i:i + x.shape[1]] for i in range(2 * r + 1))


def load_rgb(path):
    im = Image.open(path)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (0, 0, 0, 255)); bg.alpha_composite(im); im = bg
    return np.asarray(im.convert("RGB"), dtype=np.float32)


def remove_bg(a, mode, bgmax):
    lum = a @ LUMW
    border = np.concatenate([a[:3].reshape(-1, 3), a[-3:].reshape(-1, 3), a[:, :3].reshape(-1, 3), a[:, -3:].reshape(-1, 3)])
    if mode == "black" or (mode == "auto" and border.mean() < 1.5 and np.percentile(lum, 20) < 2):
        return a, "black"
    mask = (lum < bgmax).astype(np.float32)
    if mask.mean() < 0.05:
        return a, "none"
    s = max(6.0, min(a.shape[:2]) / 18)
    bgf = gblur(a * mask[..., None], s) / np.maximum(gblur(mask, s)[..., None], 1e-3)
    # سقف: پس‌زمینه از ~۲ برابرِ رنگِ میانه‌ی حاشیه‌ها روشن‌تر نمی‌شود (تا بدنه‌ی تیره‌ی خودِ جسم به‌عنوان پس‌زمینه حذف نشود)
    bgf = np.minimum(bgf, np.median(border, axis=0) * 2.2 + 2.0)
    return np.clip(a - bgf * 1.1 - 1.0, 0, 255), "subtracted"


def content_bbox(a, thr=14, minpx=3):
    on = (a @ LUMW) > thr
    cols = np.where(on.sum(0) >= minpx)[0]; rows = np.where(on.sum(1) >= minpx)[0]
    if len(cols) == 0 or len(rows) == 0:
        return 0, 0, a.shape[1], a.shape[0]
    return cols[0], rows[0], cols[-1] + 1, rows[-1] + 1


def read_js_array(name):
    src = open(os.path.join(ROOT, "components", "spriteAtlas2.js"), encoding="utf-8").read()
    m = re.search(r"const " + name + r" = (\[.*?\]);", src, re.S)
    if not m:
        sys.exit(f"{name} در components/spriteAtlas2.js پیدا نشد")
    return json.loads(m.group(1))


def read_slot(key):
    """اندازه‌ی کادر و تنظیماتِ جسمِ اصلی + اندازه‌ی واقعیِ خودِ جسم (بدونِ سیاهیِ دورش)"""
    sprites, atlases = read_js_array("BASE_SPRITES"), read_js_array("BASE_ATLASES")
    for q in sprites:
        if q["k"] == key:
            at = Image.open(os.path.join(ROOT, "public", atlases[q["at"]]["src"].lstrip("/"))).convert("RGB")
            crop = np.asarray(at.crop((q["x"], q["y"], q["x"] + q["w"], q["y"] + q["h"])), dtype=np.float32)
            x0, y0, x1, y1 = content_bbox(crop, thr=30, minpx=3)
            q = dict(q); q["bw"], q["bh"] = max(8, x1 - x0), max(8, y1 - y0)
            return q
    sys.exit(f"جسمی به نامِ «{key}» نیست. نام‌های ممکن: " + ", ".join(q["k"] for q in sprites))


def process(src, slot, args):
    a = load_rgb(src)
    cl, ct, cr, cb = (int(v) for v in args.crop.split(","))
    a = a[ct:a.shape[0] - cb, cl:a.shape[1] - cr]
    a, how = remove_bg(a, args.bg, args.bgmax)
    if args.floor > 0:
        a = np.clip(a - args.floor, 0, 255)
    h, w = a.shape[:2]
    x0, y0, x1, y1 = content_bbox(a)
    # لبه‌هایی که جسم از عکس بیرون زده (بریده شده): آن‌جا محو می‌کنیم تا خط صاف دیده نشود
    touch = dict(l=x0 <= 1, t=y0 <= 1, r=x1 >= w - 1, b=y1 >= h - 1)
    f = int(max(1, args.fade))
    ramp = (1 - np.cos(np.linspace(0, 1, f) * np.pi)) / 2  # ۰ → ۱ نرم
    if touch["t"]: a[:f] *= ramp[:, None, None]
    if touch["b"]: a[-f:] *= ramp[::-1][:, None, None]
    if touch["l"]: a[:, :f] *= ramp[None, :, None]
    if touch["r"]: a[:, -f:] *= ramp[::-1][None, :, None]
    cw, ch = x1 - x0, y1 - y0
    m = int(round(max(cw, ch) * args.pad)) + 2
    # حاشیه را از خودِ عکس برمی‌داریم (نه سیاهِ خالی) و لبه‌ی برش را نرم محو می‌کنیم؛ وگرنه درخششِ کم‌رنگ با یک خطِ صاف بریده می‌شود
    X0, Y0, X1, Y1 = max(0, x0 - m), max(0, y0 - m), min(w, x1 + m), min(h, y1 + m)
    sub = a[Y0:Y1, X0:X1].copy()
    for ln, sl in ((x0 - X0, "l"), (X1 - x1, "r"), (y0 - Y0, "t"), (Y1 - y1, "b")):
        if ln < 2: continue
        rp = (1 - np.cos(np.linspace(0, 1, ln) * np.pi)) / 2
        if sl == "l": sub[:, :ln] *= rp[None, :, None]
        if sl == "r": sub[:, -ln:] *= rp[::-1][None, :, None]
        if sl == "t": sub[:ln] *= rp[:, None, None]
        if sl == "b": sub[-ln:] *= rp[::-1][:, None, None]
    im = Image.fromarray(np.clip(sub + 0.5, 0, 255).astype(np.uint8))
    # اندازه: مساحتِ جسمِ جدید = مساحتِ جسمِ قبلی (× --scale)، ولی نه بیشتر از ۲.۶ برابرِ عکسِ اصلی و نه بیشتر از ۱.۸ برابرِ کادرِ قبلی
    SW, SH = slot["w"], slot["h"]
    area_old = slot["bw"] * slot["bh"] * args.scale ** 2
    scale = math.sqrt(area_old / (im.width * im.height))
    scale = min(scale, 1.8 * SW / im.width, 1.8 * SH / im.height)
    capped = scale > MAX_UPSCALE
    scale = min(scale, MAX_UPSCALE)
    nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
    im = im.resize((nw, nh), Image.LANCZOS)
    if scale > 1.3:
        im = im.filter(ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))
    # کادرِ نهایی: دست‌کم به اندازه‌ی کادرِ قبلی، و اگر جسم بزرگ‌تر بود بزرگ‌تر؛ همیشه با همان مرکز
    CW, CH = max(SW, nw + 4), max(SH, nh + 4)
    CW += CW % 2; CH += CH % 2
    canvas = Image.new("RGB", (CW, CH), (0, 0, 0))
    canvas.paste(im, ((CW - nw) // 2, (CH - nh) // 2))
    return canvas, how, scale, (x0, y0, x1, y1), touch, capped


def pack(sprites, maxw=2048, gap=4):
    """چیدنِ ردیفی (shelf) — خروجی: اندازه‌ی اطلس و جای هر جسم"""
    order = sorted(sprites, key=lambda k: -sprites[k].height)
    x = y = rowh = 0; pos = {}; W = 0
    for k in order:
        im = sprites[k]
        if x + im.width + gap > maxw and x > 0:
            y += rowh + gap; x = 0; rowh = 0
        pos[k] = (x + gap // 2, y + gap // 2); x += im.width + gap; rowh = max(rowh, im.height); W = max(W, x)
    H = y + rowh + gap
    return W, H, pos


def build():
    sprites, meta = {}, {}
    for fn in sorted(os.listdir(OBJ)):
        if fn.endswith(".png"):
            k = fn[:-4]
            sprites[k] = Image.open(os.path.join(OBJ, fn)).convert("RGB")
            meta[k] = json.load(open(os.path.join(OBJ, k + ".json")))
    if not sprites:
        if os.path.exists(ATLAS_OUT): os.remove(ATLAS_OUT)
        open(JS_OUT, "w", encoding="utf-8").write("// هنوز جسمی عوض نشده است\nexport default { atlas: null, sprites: {} };\n")
        print("هیچ جسمِ جایگزینی نمانده؛ اطلس پاک شد."); return
    W, H, pos = pack(sprites)
    W, H = (W + 3) // 4 * 4, (H + 3) // 4 * 4
    atlas = Image.new("RGB", (W, H), (0, 0, 0))
    out = {}
    for k, im in sprites.items():
        atlas.paste(im, pos[k])
        m = meta[k]
        out[k] = dict(x=pos[k][0], y=pos[k][1], w=im.width, h=im.height, f=m["f"], pulse=m["pulse"], sway=m["sway"], spin=m["spin"],
                      layoutF=m["layoutF"], layoutW=m["layoutW"], layoutH=m["layoutH"], layoutSway=m["layoutSway"], layoutSpin=m["layoutSpin"], **({"sand": 1} if m.get("sand") else {}))
    atlas.save(ATLAS_OUT, quality=95, subsampling=0, optimize=True)
    ver = hashlib.md5(open(ATLAS_OUT, "rb").read()).hexdigest()[:8]
    data = dict(atlas=dict(src=f"/objects3.jpg?v={ver}", w=W, h=H), sprites=out)
    open(JS_OUT, "w", encoding="utf-8").write(
        "// این فایل را tools/replace_object.py می‌نویسد؛ دستی ویرایش نکنید\nexport default " + json.dumps(data, indent=1) + ";\n")
    print(f"اطلس {W}×{H} با {len(out)} جسم: {', '.join(out)}")


def main():
    ap = argparse.ArgumentParser(description="عوض‌کردنِ یک جسمِ پس‌زمینه با عکسِ خودتان")
    ap.add_argument("key", nargs="?"); ap.add_argument("image", nargs="?")
    ap.add_argument("--scale", type=float, default=1.0); ap.add_argument("--bg", default="auto", choices=["auto", "black"])
    ap.add_argument("--bgmax", type=float, default=26); ap.add_argument("--pad", type=float, default=0.03)
    ap.add_argument("--fade", type=int, default=8); ap.add_argument("--floor", type=float, default=3.0)
    ap.add_argument("--crop", default="0,0,0,0")
    ap.add_argument("--pulse", type=float, default=0.0); ap.add_argument("--sway", type=float, default=0.0); ap.add_argument("--spin", type=float, default=0.0)
    ap.add_argument("--remove", metavar="KEY")
    a = ap.parse_args()
    os.makedirs(OBJ, exist_ok=True)
    if a.remove:
        for ext in (".png", ".json"):
            p = os.path.join(OBJ, a.remove + ext)
            if os.path.exists(p): os.remove(p)
        build(); return
    if not a.key or not a.image:
        ap.error("نامِ جسمِ قبلی و عکسِ جسمِ جدید لازم است"); return
    if not (0.3 <= a.scale <= 2.0):
        ap.error("--scale باید بین ۰.۳ و ۲ باشد"); return
    slot = read_slot(a.key)
    im, how, scale, bb, touch, capped = process(a.image, slot, a)
    im.save(os.path.join(OBJ, a.key + ".png"))
    f_new = slot["f"] * im.height / slot["h"]   # هر پیکسل همان اندازه‌ی جهانی را می‌گیرد؛ کادرِ بزرگ‌تر = f بزرگ‌تر
    json.dump(dict(f=round(f_new, 5), pulse=a.pulse, sway=a.sway, spin=a.spin,
                   layoutF=slot["f"], layoutW=slot["w"], layoutH=slot["h"], layoutSway=slot.get("sway", 0), layoutSpin=slot.get("spin", 0)),
              open(os.path.join(OBJ, a.key + ".json"), "w"))
    print(f"{a.key}: پس‌زمینه={how} ، بزرگ‌نمایی ×{scale:.2f}{' (به سقف رسید؛ عکس کم‌کیفیت است)' if capped else ''} ، "
          f"کادر {im.width}×{im.height} (کادرِ قبلی {slot['w']}×{slot['h']}) ، لبه‌ی بریده={[k for k, v in touch.items() if v]}")
    build()


if __name__ == "__main__":
    main()
