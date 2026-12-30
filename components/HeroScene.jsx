"use client";
import { useEffect, useRef } from "react";
import { SCENE } from "./heroSceneData";
import { HERO_STATE } from "./heroState";
import "./heroScene.css";

// ─────────────────────────────────────────────────────────────────────────────
// صحنه‌ی هیرو: تصویرِ زمینه (فضانورد و سیاره) + پنل‌های هولوگرامیِ زنده که با کد ساخته می‌شوند.
// همه‌چیز در «فضای صحنه» (۱۵۱۶×۸۳۶) چیده شده و با یک ضریبِ k با اندازه‌ی صفحه بزرگ و کوچک می‌شود.
// ─────────────────────────────────────────────────────────────────────────────
const DESK_AR = SCENE.scene.w / SCENE.scene.h;
const MOB = SCENE.mobile;
const mat = (m) => `matrix3d(${m.join(",")})`;

// ───── مدارِ طلایی (بخشی از یک بیضی) ─────
const OR = SCENE.orbit, OR_TILT = ((OR.rot - 90) * Math.PI) / 180;
const orbitPts = (t0, t1, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = ((t0 + ((t1 - t0) * i) / n) * Math.PI) / 180;
    const lx = OR.ry * Math.cos(t), ly = OR.rx * Math.sin(t);
    pts.push([OR.cx + lx * Math.cos(OR_TILT) + ly * Math.sin(OR_TILT), OR.cy - lx * Math.sin(OR_TILT) + ly * Math.cos(OR_TILT)]);
  }
  return pts;
};
const ORBIT = orbitPts(118, 308, 96);
const ORBIT_D = ORBIT.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");

// ───── عددِ تصادفیِ ثابت (برای ستاره‌ها؛ سرور و کلاینت یکی بمانند) ─────
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const mkStars = (n, x0, y0, x1, y1, seed, cls) => {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => ({ k: cls + i, x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0), s: 1.4 + r() * 2.2, d: 2.2 + r() * 4.5, o: r() * 6, c: r() > 0.86 ? "g" : "" }));
};
const STARS = [...mkStars(56, 0, 0, 1500, 700, 11, "d"), ...mkStars(60, 650, -790, 1500, 120, 23, "m")];
const DUST = Array.from({ length: 16 }, (_, i) => { const r = rng(300 + i); return { k: i, x: 300 + r() * 1100, y: 250 + r() * 500, s: 2 + r() * 3, d: 14 + r() * 16, o: -r() * 20 }; });

// ───── گلوبِ سیمیِ چرخان (canvas) ─────
function Globe() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, g = c.getContext("2d");
    const S = 340, R = 132, C = S / 2;
    const r = rng(7);
    const land = [];
    for (let i = 0; i < 2600; i++) {
      const lat = Math.asin(r() * 2 - 1), lon = r() * Math.PI * 2;
      const v = (Math.sin(lon * 2 + lat * 3) + Math.sin(lon * 3 - lat * 2 + 1.3) * 0.7 + Math.sin(lon * 5 + lat * 4 + 0.4) * 0.45) / 2.15;
      if (v > 0.12) land.push([lat, lon, r()]);
    }
    const cities = land.filter((_, i) => i % 97 === 0).slice(0, 9);
    const links = [[0, 3], [1, 5], [2, 7], [4, 8], [3, 6], [0, 8]].filter(([a, b]) => cities[a] && cities[b]);
    const P = (lat, lon, rot, tilt, lift = 1) => {
      const cl = Math.cos(lat), x = cl * Math.sin(lon + rot), y = Math.sin(lat), z = cl * Math.cos(lon + rot);
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      return [x * lift, (y * ct - z * st) * lift, (y * st + z * ct) * lift];
    };
    let raf, rot = 0, last = performance.now();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (HERO_STATE.p > 0.99 || document.hidden) return;
      if (!reduce) rot += dt * 0.2;
      const rt = rot + HERO_STATE.mx * 0.5, tilt = 0.38 + HERO_STATE.my * 0.12;
      g.clearRect(0, 0, S, S);
      // درخششِ بیرونی و بدنه
      let gr = g.createRadialGradient(C, C, R * 0.7, C, C, R * 1.45);
      gr.addColorStop(0, "rgba(70,150,255,.40)"); gr.addColorStop(1, "rgba(70,150,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      gr = g.createRadialGradient(C - R * 0.35, C - R * 0.4, R * 0.1, C, C, R);
      gr.addColorStop(0, "rgba(120,200,255,.62)"); gr.addColorStop(0.55, "rgba(40,110,235,.42)"); gr.addColorStop(1, "rgba(10,40,150,.55)");
      g.fillStyle = gr; g.beginPath(); g.arc(C, C, R, 0, 7); g.fill();
      // مدار و مدارهای عرضی
      g.lineWidth = 1.2;
      for (let la = -60; la <= 60; la += 30) {
        const lat = (la * Math.PI) / 180;
        for (let pass = 0; pass < 2; pass++) {
          g.beginPath(); let pen = false;
          for (let lo = 0; lo <= 360; lo += 6) {
            const p = P(lat, (lo * Math.PI) / 180, rt, tilt);
            if ((p[2] > 0) === (pass === 0)) { const X = C + R * p[0], Y = C - R * p[1]; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } else pen = false;
          }
          g.strokeStyle = pass === 0 ? "rgba(170,225,255,.62)" : "rgba(110,170,255,.16)"; g.stroke();
        }
      }
      for (let lo = 0; lo < 360; lo += 30) {
        const lon = (lo * Math.PI) / 180;
        for (let pass = 0; pass < 2; pass++) {
          g.beginPath(); let pen = false;
          for (let la = -90; la <= 90; la += 6) {
            const p = P((la * Math.PI) / 180, lon, rt, tilt);
            if ((p[2] > 0) === (pass === 0)) { const X = C + R * p[0], Y = C - R * p[1]; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } else pen = false;
          }
          g.strokeStyle = pass === 0 ? "rgba(170,225,255,.5)" : "rgba(110,170,255,.12)"; g.stroke();
        }
      }
      // خشکی‌ها (نقطه‌نقطه)
      for (let i = 0; i < land.length; i++) {
        const [la, lo, q] = land[i], p = P(la, lo, rt, tilt);
        if (p[2] < -0.05) continue;
        const a = (0.25 + 0.6 * Math.max(p[2], 0)) * (0.6 + 0.4 * q);
        g.fillStyle = `rgba(190,235,255,${a.toFixed(3)})`;
        g.fillRect(C + R * p[0] - 0.9, C - R * p[1] - 0.9, 1.8, 1.8);
      }
      // شهرها و قوس‌های ارتباطی با نقطه‌ی در حال حرکت
      const tt = now / 1000;
      for (let li = 0; li < links.length; li++) {
        const A = cities[links[li][0]], B = cities[links[li][1]];
        const a = P(A[0], A[1], rt, tilt), b = P(B[0], B[1], rt, tilt);
        const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], om = Math.acos(Math.min(1, Math.max(-1, dot))) || 1e-3;
        g.beginPath(); let pen = false, head = null;
        const ph = (tt * 0.35 + li * 0.37) % 1;
        for (let i = 0; i <= 28; i++) {
          const t = i / 28, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om), lift = 1 + 0.2 * Math.sin(Math.PI * t);
          const x = (a[0] * s1 + b[0] * s2) * lift, y = (a[1] * s1 + b[1] * s2) * lift, z = (a[2] * s1 + b[2] * s2) * lift;
          if (z > -0.1) { const X = C + R * x, Y = C - R * y; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; if (Math.abs(t - ph) < 0.02) head = [X, Y]; } else pen = false;
        }
        g.strokeStyle = "rgba(255,214,110,.5)"; g.lineWidth = 1.4; g.stroke();
        if (head) { g.fillStyle = "rgba(255,235,170,.95)"; g.beginPath(); g.arc(head[0], head[1], 2.6, 0, 7); g.fill(); }
      }
      for (const cty of cities) {
        const p = P(cty[0], cty[1], rt, tilt); if (p[2] < 0) continue;
        const pulse = 0.5 + 0.5 * Math.sin(tt * 2 + cty[1] * 3);
        g.fillStyle = `rgba(255,214,110,${(0.55 + 0.4 * pulse).toFixed(2)})`; g.beginPath(); g.arc(C + R * p[0], C - R * p[1], 2.4 + pulse, 0, 7); g.fill();
      }
      // لبه‌ی روشن (رِیم) و بازتاب
      g.lineWidth = 2.4; g.strokeStyle = "rgba(170,225,255,.85)"; g.beginPath(); g.arc(C, C, R, 0, 7); g.stroke();
      gr = g.createLinearGradient(C - R, C - R, C + R, C + R);
      gr.addColorStop(0, "rgba(255,255,255,.28)"); gr.addColorStop(0.4, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(C, C, R - 1, 0, 7); g.fill();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="globe" width="340" height="340" aria-hidden="true" />;
}

// ───── محتوای پنل‌ها (SVG در دستگاهِ مختصاتِ خودِ پنل) ─────
function Tower() {
  const bars = [34, 22, 46, 28, 60, 40, 74, 52];
  return (
    <svg viewBox="0 0 440 410" className="ic">
      <circle cx="46" cy="46" r="6" className="fl" /><path d="M64 46h54" className="dim" />
      {[0, 1, 2].map((i) => { const r = 40 + i * 30; return (
        <g key={i} className="sig" style={{ "--d": `${i * 0.3}s` }}>
          <path d={`M${220 - r * 0.8} ${118 - r * 0.6}A${r} ${r} 0 0 0 ${220 - r * 0.8} ${118 + r * 0.6}`} />
          <path d={`M${220 + r * 0.8} ${118 - r * 0.6}A${r} ${r} 0 0 1 ${220 + r * 0.8} ${118 + r * 0.6}`} />
        </g>); })}
      <circle cx="220" cy="118" r="9" className="fl" />
      <path d="M220 130 156 302M220 130 284 302M186 224H254M172 262H268M186 224 268 262M254 224 172 262M202 176H238M202 176 254 224M238 176 186 224M214 130h12" />
      <path d="M118 302H322" />
      {bars.map((h, i) => <rect key={i} x={62 + i * 44} y={372 - h} width="22" height={h} rx="3" className="bar fl" style={{ "--d": `${i * 0.23}s` }} />)}
      <path d="M50 374H392" className="dim" />
    </svg>
  );
}
function Cloud() {
  return (
    <g className="cloud" transform="translate(704 318) scale(1.9)">
      <path d="M25 62h50a22 22 0 0 0 4-43.6A30 30 0 0 0 21 24 20 20 0 0 0 25 62z" />
      <g className="up"><path d="M50 52V28M39 38l11-11 11 11" /></g>
    </g>
  );
}
function Main() {
  return (
    <>
      <svg viewBox="0 0 940 580" className="ic">
        <circle cx="52" cy="50" r="7" className="fl" /><path d="M74 50h120" className="dim" />
        <path d="M92 112 56 142l36 30M142 112l36 30-36 30M126 100l-22 84" strokeWidth="9" />
        <g className="rows">
          {[[640, 104, 230], [640, 138, 180], [640, 172, 250], [700, 224, 170], [640, 258, 210]].map(([x, y, w], i) => (
            <g key={i} className="row" style={{ "--d": `${i * 0.5}s` }}><path d={`M${x} ${y}h${w}`} /><circle cx={x + w + 14} cy={y} r="4" className="fl" /></g>))}
        </g>
        <g className="dim"><path d="M62 430h250M62 466h180M62 502h220" /><path d="M640 430h240M700 466h180M660 502h220" /></g>
        <g className="orb"><ellipse cx="470" cy="340" rx="340" ry="92" transform="rotate(-6 470 340)" /></g>
        <ellipse cx="470" cy="352" rx="250" ry="62" transform="rotate(-6 470 352)" className="dim" />
        <Cloud />
      </svg>
      <Globe />
      <div className="scan" />
    </>
  );
}
const TR = [
  "M205 126H156L128 98H72", "M205 153H92", "M205 180H152L126 206H70", "M205 207H122L98 231H58", "M205 234H168L146 256H96",
  "M395 126H444L472 98H528", "M395 153H508", "M395 180H448L474 206H530", "M395 207H478L502 231H542", "M395 234H432L454 256H504",
  "M246 105V66H212", "M300 105V50", "M354 105V66H388", "M246 255V294H212", "M300 255V310", "M354 255V294H388",
];
function Chip() {
  const pins = [126, 153, 180, 207, 234], px = [246, 273, 300, 327, 354];
  return (
    <svg viewBox="0 0 600 360" className="ic">
      <circle cx="44" cy="40" r="6" className="fl" /><path d="M62 40h50" className="dim" />
      {TR.map((d, i) => <path key={"t" + i} d={d} className="trace" />)}
      {TR.map((d, i) => <path key={"p" + i} d={d} pathLength="100" className="pulse" style={{ "--d": `${(i % 8) * 0.45 + (i > 7 ? 0.2 : 0)}s` }} />)}
      {[[72, 98], [92, 153], [70, 206], [58, 231], [96, 256], [528, 98], [508, 153], [530, 206], [542, 231], [504, 256], [212, 66], [300, 50], [388, 66], [212, 294], [300, 310], [388, 294]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" className="node" />)}
      {pins.map((y) => <path key={"l" + y} d={`M225 ${y}h-20M375 ${y}h20`} />)}
      {px.map((x) => <path key={"v" + x} d={`M${x} 105v-20M${x} 255v20`} />)}
      <rect x="225" y="105" width="150" height="150" rx="14" strokeWidth="6" />
      <rect x="256" y="136" width="88" height="88" rx="9" />
      <rect x="280" y="160" width="40" height="40" rx="5" className="core" />
    </svg>
  );
}
function Chart() {
  const hs = [58, 96, 78, 132, 104, 168, 206];
  return (
    <svg viewBox="0 0 520 370" className="ic">
      <circle cx="44" cy="40" r="6" className="fl" /><path d="M62 40h50" className="dim" />
      <path d="M62 66V312H478" />
      <g className="dim"><path d="M62 252H478M62 192H478M62 132H478" /></g>
      {hs.map((h, i) => <rect key={i} x={92 + i * 56} y={312 - h} width="32" height={h} rx="3" className="bar fl" style={{ "--d": `${i * 0.28}s` }} />)}
      <path d="M100 262 156 226 212 242 268 176 324 196 380 130 436 96" className="trend" pathLength="100" />
      <circle cx="436" cy="96" r="8" className="fl dotp" />
    </svg>
  );
}

const PANELS = [
  { id: "tower", C: Tower, dx: -16, dy: -9, ph: 0 },
  { id: "main", C: Main, dx: -10, dy: -6, ph: -2.4 },
  { id: "chip", C: Chip, dx: -22, dy: -12, ph: -4.1 },
  { id: "chart", C: Chart, dx: -14, dy: -8, ph: -5.6 },
];

export default function HeroScene() {
  const stage = useRef(null);

  // ───── جای و اندازه‌ی صحنه نسبت به صفحه (cover / contain / موبایل) ─────
  useEffect(() => {
    const el = stage.current;
    const mobMq = matchMedia("(max-width: 820px), (max-aspect-ratio: 5/4)");
    const conMq = matchMedia("(min-width: 821px) and (min-aspect-ratio: 5/4) and (max-aspect-ratio: 31/20)");
    const layout = () => {
      const vw = innerWidth, vh = el.closest(".hero")?.clientHeight || innerHeight;
      let sw, sh, sx, sy, k, tx = 0, ty = 0;
      if (mobMq.matches) {
        k = Math.max(vw / MOB.w, vh / MOB.h); sw = MOB.w * k; sh = MOB.h * k;
        sx = (vw - sw) * 0.62; sy = vh - sh + (vw >= 560 ? vh * 0.1 : 0);
        tx = -MOB.x * k; ty = -MOB.y * k;
      } else if (conMq.matches) {
        k = vw / SCENE.scene.w; sw = vw; sh = SCENE.scene.h * k; sx = 0; sy = vh - sh;
      } else {
        k = Math.max(vw / SCENE.scene.w, vh / SCENE.scene.h); sw = SCENE.scene.w * k; sh = SCENE.scene.h * k;
        sx = (vw - sw) * 0.72; sy = (vh - sh) * 0.62;
      }
      const s = el.style;
      s.setProperty("--sx", sx.toFixed(2) + "px"); s.setProperty("--sy", sy.toFixed(2) + "px");
      s.setProperty("--sw", sw.toFixed(2) + "px"); s.setProperty("--sh", sh.toFixed(2) + "px");
      s.setProperty("--k", k.toFixed(5)); s.setProperty("--tx", tx.toFixed(2) + "px"); s.setProperty("--ty", ty.toFixed(2) + "px");
      el.dataset.ready = "1";
    };
    layout();
    addEventListener("resize", layout);
    return () => removeEventListener("resize", layout);
  }, []);

  const arm = SCENE.arm.map((p) => `${p[0]}px ${p[1]}px`).join(",");
  return (
    <div className="stage" ref={stage}>
      <picture>
        <source media="(max-width: 820px), (max-aspect-ratio: 5/4)" srcSet="/hero/hero-mobile.jpg" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/hero-desktop.jpg" alt="" decoding="async" fetchPriority="high" draggable="false" />
      </picture>

      <div className="scene" aria-hidden="true">
        <div className="sky">
          {STARS.map((s) => <i key={s.k} className={`st ${s.k[0]} ${s.c}`} style={{ left: s.x, top: s.y, width: s.s, height: s.s, "--d": `${s.d}s`, "--o": `-${s.o}s` }} />)}
          {DUST.map((s) => <i key={s.k} className="dust" style={{ left: s.x, top: s.y, width: s.s, height: s.s, "--d": `${s.d}s`, "--o": `${s.o}s` }} />)}
          <i className="shoot" />
        </div>

        <svg className="orbit" viewBox={`0 0 ${SCENE.scene.w} ${SCENE.scene.h}`}>
          <defs>
            <linearGradient id="og" gradientUnits="userSpaceOnUse" x1="660" y1="0" x2="1360" y2="0">
              <stop offset="0" stopColor="#f6b61f" stopOpacity="0" /><stop offset="0.12" stopColor="#f6b61f" stopOpacity="0.95" /><stop offset="0.7" stopColor="#ffd25a" stopOpacity="0.9" /><stop offset="1" stopColor="#f6b61f" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={ORBIT_D} className="o-glow" stroke="url(#og)" />
          <path d={ORBIT_D} className="o-line" stroke="url(#og)" />
          <path d={ORBIT_D} className="o-comet" pathLength="100" />
        </svg>

        <div className="panels" style={{ clipPath: `polygon(evenodd, 0px 0px, ${SCENE.scene.w}px 0px, ${SCENE.scene.w}px ${SCENE.scene.h}px, 0px ${SCENE.scene.h}px, 0px 0px, ${arm}, ${SCENE.arm[0][0]}px ${SCENE.arm[0][1]}px)` }}>
          {PANELS.map(({ id, C, dx, dy, ph }) => {
            const p = SCENE.panels[id];
            return (
              <div key={id} className={`pw pw-${id}`} style={{ width: p.w, height: p.h, "--m": mat(p.m), "--dx": dx, "--dy": dy }}>
                <div className="pt"><div className="pf" style={{ "--ph": `${ph}s` }}>
                  <div className="glass"><C /></div>
                </div></div>
              </div>
            );
          })}
        </div>

        <div className="touch" style={{ left: SCENE.tip[0], top: SCENE.tip[1] }}>
          <i className="t-glow" /><i className="t-star" /><i className="t-ring" /><i className="t-ring r2" />
        </div>
      </div>
    </div>
  );
}
