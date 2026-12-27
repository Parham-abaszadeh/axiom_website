// منطقِ اسکرول و حرکتِ هیرو. فقط جاوااسکریپتِ ساده است (بدون React) تا هم در پروژه و هم در تست‌ها کار کند.
//
//  p = پیشرفتِ ترنزیشن، ۰ (هیروی کامل) تا ۱ (هیرو رفته و پس‌زمینه‌ی ۳بعدی دیده می‌شود)
//  p روی عنصرِ .hero به شکل متغیر CSS ‎--p‎ نوشته می‌شود؛ همه‌ی انیمیشن‌ها در hero.css از آن می‌خوانند.
//  Space3D.jsx هم طولِ «باند» را از عنصر .hero-runway می‌خواند تا دوربینِ ۳بعدی بعد از هیرو شروع به حرکت کند.

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const progress = (scrollY, runwayPx) => (runwayPx > 0 ? clamp01(scrollY / runwayPx) : 1);

const SWEEP_MS = 1300;

// یک «کشیده شدن» نرم روی صفحه که لایه‌ی آبیِ FluidReveal را باز می‌کند؛ مثلِ این‌که ماوس از وسط هیرو رد شده باشد
function sweep(abortRef) {
  const t0 = performance.now();
  const step = (now) => {
    if (abortRef.stop) return;
    const t = Math.min(1, (now - t0) / SWEEP_MS), e = t * t * (3 - 2 * t);
    const x = 0.64 - 0.52 * e + 0.07 * Math.sin(e * 7.5), y = 0.5 + 0.2 * Math.sin(e * 4.2 + 0.6) - 0.1 * e;
    const ev = new PointerEvent("pointermove", { clientX: x * innerWidth, clientY: y * innerHeight, pointerType: "mouse", bubbles: true });
    ev.__hero = true;
    window.dispatchEvent(ev);
    if (t < 1) requestAnimationFrame(step);
    else document.documentElement.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
  };
  requestAnimationFrame(step);
}

export function initHero(root, opts = {}) {
  if (!root) return () => {};
  const runway = root.querySelector(".hero-runway");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  let p = 0, tp = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, last = performance.now();
  let swept = false, sweepAt = -1e9, abort = { stop: false };
  const set = (k, v) => root.style.setProperty(k, v);

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    tp = progress(scrollY, runway ? runway.offsetHeight : innerHeight * 0.9);
    p = still ? tp : p + (tp - p) * (1 - Math.exp(-14 * dt));
    if (Math.abs(tp - p) < 0.0004) p = tp;
    mx += (tx - mx) * (1 - Math.exp(-4 * dt)); my += (ty - my) * (1 - Math.exp(-4 * dt));
    set("--p", p.toFixed(4)); set("--mx", mx.toFixed(4)); set("--my", my.toFixed(4));
    root.classList.toggle("is-gone", p >= 0.999);
    root.classList.toggle("is-scrolled", scrollY > 8);
    // اولین باری که هیرو شروع به باز شدن می‌کند، لایه‌ی آبی هم با یک حرکتِ نرم باز می‌شود
    if (opts.sweep !== false && fine && !still && tp > 0.16 && !swept && now - sweepAt > 4000) {
      swept = true; sweepAt = now; abort = { stop: false }; sweep(abort);
    }
    if (tp < 0.03) swept = false;
    if (Math.abs(tp - p) > 0.0004 || Math.abs(tx - mx) > 0.002 || Math.abs(ty - my) > 0.002) raf = requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  const onMove = (e) => {
    if (e.__hero) return;
    if (e.isTrusted) abort.stop = true; // کاربر خودش ماوس را تکان داد؛ حرکتِ خودکار قطع می‌شود
    if (e.pointerType === "touch" || still) return;
    tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; wake();
  };
  const onClick = (e) => {
    const t = e.target.closest?.("[data-hero-action]");
    if (!t) return;
    const a = t.getAttribute("data-hero-action");
    if (a === "scroll") {
      const to = runway ? runway.offsetHeight : innerHeight;
      scrollTo({ top: to, behavior: still ? "auto" : "smooth" });
    } else if (a === "menu") {
      const on = root.classList.toggle("is-menu");
      t.setAttribute("aria-expanded", String(on));
      document.documentElement.style.overflow = on ? "hidden" : "";
    } else if (a === "showreel") {
      window.dispatchEvent(new CustomEvent("axiom:showreel"));
    }
  };
  const onLink = (e) => {
    if (e.target.closest?.(".mnav a") && root.classList.contains("is-menu")) {
      root.classList.remove("is-menu"); document.documentElement.style.overflow = "";
      root.querySelector('[data-hero-action="menu"]')?.setAttribute("aria-expanded", "false");
    }
  };
  const onKey = (e) => { if (e.key === "Escape" && root.classList.contains("is-menu")) root.querySelector('[data-hero-action="menu"]')?.click(); };

  const passive = { passive: true };
  addEventListener("scroll", wake, passive); addEventListener("resize", wake, passive);
  addEventListener("pointermove", onMove, passive);
  root.addEventListener("click", onClick); root.addEventListener("click", onLink); addEventListener("keydown", onKey);
  wake();
  root.classList.add("is-ready");
  return () => {
    if (raf) cancelAnimationFrame(raf);
    abort.stop = true;
    removeEventListener("scroll", wake); removeEventListener("resize", wake); removeEventListener("pointermove", onMove);
    root.removeEventListener("click", onClick); root.removeEventListener("click", onLink); removeEventListener("keydown", onKey);
    document.documentElement.style.overflow = "";
  };
}
