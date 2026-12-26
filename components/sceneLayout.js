// چیدمانِ اجسام در دنیای سه‌بعدی (بدون هیچ وابستگی به React/Three، پس جداگانه قابل تست است)
import { ATLAS, SPRITES } from "./spriteAtlas";
import { ATLASES2, SPRITES2 } from "./spriteAtlas2";
import { EYE } from "./config";

// همه‌ی اجسام: اطلس ۰ = بریده‌های عکس‌های اول، بقیه = ۲۰ جسمِ جدید
export const ALL = [
  ...SPRITES.map((q) => ({ ...q, at: 0, aw: ATLAS.w, ah: ATLAS.h })),
  ...SPRITES2.map((q) => ({ ...q, aw: ATLASES2[q.at].w, ah: ATLASES2[q.at].h, at: q.at + 1 })),
];

export const SH = 8.28; // ارتفاعِ یک صفحه در عمق صفر
export const hh = (z) => Math.tan(Math.PI / 8) * (10 - z); // نیم‌ارتفاع دید در عمق z

// ───── تنظیمات چیدمان ─────
export const SPACING = {
  gap: 0.16,       // کمترین فاصله‌ی لبه‌ی دو جسمِ بزرگ/متوسط روی صفحه (به واحد ارتفاع صفحه‌ی نمایش، ۰.۱۶ ≈ ۱۶٪). بیشتر = اجسام از هم دورتر
  gapSmall: 0.09,  // همین فاصله برای اجسام ریز
  step: 0.6,       // فاصله‌ی عمودیِ دو جسمِ بزرگ/متوسط پشت‌سرهم (به واحد صفحه). بیشتر = اجسام کمتر و خلوت‌تر
  maxPush: 1.6,    // اگر جایی جا نبود، جسم حداکثر این‌قدر (به صفحه) پایین‌تر می‌رود
};
const LANES = [-0.6, 0, 0.6]; // ستون‌ها: چپ، وسط، راست (نسبت به نیم‌عرض صفحه)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// اندازه‌ی جسم در دنیای سه‌بعدی (همان فرمولِ رندر)
export function size(q, z, m, aspect) {
  const k = clamp(aspect / 1.2, 0.55, 1);
  const r = (q.f ?? q.h / 941) * m * hh(z) * k; // نیم‌ارتفاع
  return { r, wx: r * (q.w / q.h) };                // نیم‌عرض
}

// موقعیتِ افقیِ جسم در دنیای سه‌بعدی (همان فرمولِ رندر)
export function worldX(q, u, z, m, aspect) {
  const { wx } = size(q, z, m, aspect), hw = hh(z) * aspect;
  return q.hard === "l" ? -hw * 1.03 + wx : q.hard === "r" ? hw * 1.03 - wx : u * hw * 0.85;
}

// جسمِ جایگزین (tools/replace_object.py) ممکن است کادرِ بزرگ‌تری از جسمِ قبلی داشته باشد؛ چیدمان با «جایگاهِ قبلی» حساب می‌شود
// تا جای بقیه‌ی اجسام عوض نشود (real=true: با اندازه‌ی واقعی، فقط برای تست)
const slotQ = (q) => q.layoutF == null ? q : { ...q, f: q.layoutF, w: q.layoutW, h: q.layoutH, sway: q.layoutSway, spin: q.layoutSpin };

// مستطیلِ جسم روی صفحه‌ی نمایش (به واحد ارتفاع صفحه‌ی نمایش). حرکت‌های زنده (لغزش، شناوری، چرخش) هم در اندازه حساب می‌شوند
function box(s, aspect, real = false) {
  const { u, v, z, m } = s, q = real ? s.q : slotQ(s.q), { r, wx } = size(q, z, m, aspect), d = 2 * hh(z);
  const sway = (q.sway || 0) * r, drift = 0.1;
  let hx = wx + sway, hy = r + drift;
  if (q.spin) hx = hy = Math.max(wx, r) + drift; // جسمِ چرخان در هر زاویه‌ای باید جا داشته باشد
  return { cx: worldX(q, u, z, m, aspect) / d, hx: hx / d, hy: hy / d, a: SH / d, v };
}

// آیا دو جسم در لحظه‌ای از اسکرول (وقتی هر دو دیده می‌شوند) روی هم می‌افتند؟
// مرکزِ عمودیِ هر جسم روی صفحه = (v - 0.5 - vc) * a  (vc: محل دوربین به واحد صفحه، a: سرعت پارالاکس)
function clash(A, B, gap, vMax) {
  if (Math.abs(A.cx - B.cx) >= A.hx + B.hx + gap) return false; // در راستای افقی همیشه از هم جدا هستند
  const G = A.hy + B.hy + gap;
  const vis = (S) => [S.v - 0.5 - (0.5 + S.hy) / S.a, S.v - 0.5 + (0.5 + S.hy) / S.a];
  let [lo, hi] = vis(A);
  const [l2, h2] = vis(B);
  lo = Math.max(lo, l2, -0.05); hi = Math.min(hi, h2, vMax + 0.05); // فقط جاهایی که دوربین واقعاً می‌رود
  const C = (A.v - 0.5) * A.a - (B.v - 0.5) * B.a, D = A.a - B.a;   // dy(vc) = C - D*vc
  if (Math.abs(D) < 1e-9) { if (Math.abs(C) >= G) return false; }
  else { const t1 = (C - G) / D, t2 = (C + G) / D; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
  return hi - lo > 1e-4;
}

// لیستِ جفت‌هایی که روی هم می‌افتند (برای تست)
export function overlaps(sprites, aspect, pages, gap = 0, real = false) {
  const boxes = sprites.map((s) => box(s, aspect, real)), out = [];
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (clash(boxes[i], boxes[j], gap, pages - 1)) out.push([sprites[i].q.k, sprites[j].q.k, +sprites[i].v.toFixed(2), +sprites[j].v.toFixed(2)]);
  return out;
}

const BIG = ALL.filter((q) => q.g === "big" && q.at > 0).concat(ALL.filter((q) => q.g === "hero"));
const MID = ALL.filter((q) => q.g === "mid" && q.at > 0).concat(ALL.filter((q) => q.g === "mid" && !q.at));
const SMALL = ALL.filter((q) => q.g === "small");

// ───── چیدمان: برای هر «صفحه» از اسکرول، دو جسم بزرگ/متوسط و چند جسم ریز؛ هیچ‌کدام روی هم نمی‌افتند ─────
export function layout(pages, aspect = 1.78) {
  let s = 11, s2 = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = (a, b) => a + r() * (b - a);
  const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647, o2 = (a, b) => a + r2() * (b - a);
  const L = { sprites: [], trails: [], nebulae: [] }, boxes = [], vMax = pages - 1;

  const fits = (item, gap) => {
    const b = box(item, aspect);
    return boxes.every((p) => !clash(b, p, gap, vMax)) ? b : null;
  };
  const put = (item, b) => { L.sprites.push(item); boxes.push(b); };

  // جای چشم مکانیکی: نزدیک‌ترین جای خالی به وسط صفحه‌ی اول؛ بعد از اولین جسم انتخاب می‌شود تا جای آن عوض نشود
  const placeEye = () => {
    for (let v = 0.5; v < pages; v += 0.05) for (const u of [0, -0.1, 0.1, -0.2, 0.2, -0.3, 0.3, -0.45, -0.6]) {
      const item = { q: { k: "eye", w: 1.15, h: 1, f: EYE.size }, u, v, z: -2, m: 1 }, b = fits(item, 0.03);
      if (b) { boxes.push(b); L.eye = item; return; }
    }
  };

  // ۱) اجسام بزرگ و متوسط روی سه ستون (راست، چپ، وسط) می‌چرخند؛ دو جسمِ پشت‌سرهم هیچ‌وقت در یک ستون نیستند.
  //    اگر در ستونِ خودش جا نبود: ستونِ دیگر، عمقِ دیگر، یا کمی پایین‌تر
  let bi = 0, mi = 0, n = 0, bhV = -9;
  const gap = SPACING.gap + 0.03; // کمی حاشیه، چون چیدمان با شکل صفحه‌ی گردشده حساب می‌شود
  for (let v0 = 0.3; v0 < pages; v0 += SPACING.step, n++) {
    const big = n % 2 === 0, q = big ? BIG[bi++ % BIG.length] : MID[mi++ % MID.length];
    const pref = (Math.floor(n / 3) % 2 ? [0, 2, 1] : [2, 0, 1])[n % 3];
    const lanes = [pref, ...(pref === 1 ? [0, 2] : [2 - pref, 1])];
    let done = false;
    for (let push = 0; push <= SPACING.maxPush && !done; push += 0.1) {
      const v = v0 + push;
      if (v >= pages) break;
      for (let t = 0; t < 12 && !done; t++) {
        const lane = lanes[t < 5 ? 0 : t < 9 ? 1 : 2];
        const item = {
          q, v, u: LANES[lane] + o(-0.1, 0.1),
          z: big ? o(-6, -3) : o(-3, -1), m: o(0.95, 1.1),
        };
        const b = fits(item, gap);
        if (b) { put(item, b); done = true; if (q.k === "blackhole") bhV = v; }
      }
    }
    if (n === 0) placeEye();
  }

  // ۲) اجسام ریز: فقط در جاهای خالی؛ دورِ سیاهچاله هیچ جسمی نیست
  for (let k = 0; k < pages; k++) {
    for (let i = 0; i < 2; i++) {
      const q = SMALL[Math.floor(r() * SMALL.length)];
      for (let t = 0; t < 40; t++) {
        const v = k + o(0, 1);
        if (Math.abs(v - bhV) <= 0.8) continue;
        const item = { q, u: o(-0.9, 0.9), v, z: o(-8, 2), m: o(0.8, 1.3) };
        const b = fits(item, SPACING.gapSmall);
        if (b) { put(item, b); break; }
      }
    }
  }

  // ۳) سحابی‌ها و خطوط نورانی (تزئینی)
  for (let k = 0; k < pages; k++) {
    L.nebulae.push({ u: o2(-0.7, 0.7), v: k + o2(0.2, 0.8), z: -o2(18, 26), seed: k * 3.1 });
    const tv = k + o2(0.25, 0.75), tr = { ph: r2(), z: o2(-5, 1), v: tv, dv: o2(-0.25, 0.25) };
    if (Math.abs(tv - bhV) > 0.9) L.trails.push(tr);
  }
  // کره‌ی حلقه‌دار (core) حذف شده و چشم مکانیکی جای آن نشسته است
  const core = L.sprites.find((a) => a.q.k === "core");
  if (core) L.eye = { ...core, f: core.q.f * core.m * 0.8 };
  L.sprites = L.sprites.filter((a) => a.q.k !== "core");
  return L;
}
