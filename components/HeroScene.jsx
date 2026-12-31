"use client";
import { useEffect, useRef } from "react";
import { SCENE } from "./heroSceneData";
import { HERO_STATE } from "./heroState";
import "./heroScene.css";
import GlassPanels from "./GlassPanels";

// ─────────────────────────────────────────────────────────────────────────────
// صحنه‌ی هیرو: تصویرِ زمینه (فضانورد و سیاره) + پنل‌های هولوگرامیِ زنده که با کد ساخته می‌شوند.
// همه‌چیز در «فضای صحنه» (۱۵۱۶×۸۳۶) چیده شده و با یک ضریبِ k با اندازه‌ی صفحه بزرگ و کوچک می‌شود.
// ─────────────────────────────────────────────────────────────────────────────
const DESK_AR = SCENE.scene.w / SCENE.scene.h;
const MOB = SCENE.mobile;
const mat = (m) => `matrix3d(${m.join(",")})`;

// ───── ستاره‌دنباله‌دارها: روی خطوطِ طلاییِ خودِ تصویر حرکت می‌کنند (مسیرها از روی تصویر اندازه‌گیری شده‌اند) ─────
// هر دنباله از سه لایه ساخته می‌شود (دنباله‌ی بلند و کم‌رنگ، میانی، و سرِ سفیدِ درخشان) تا نرم و سینمایی به نظر برسد
const TAIL = [{ L: 20, w: 1.7, o: 0.22 }, { L: 10, w: 2.3, o: 0.5 }, { L: 3.4, w: 3.1, o: 1, head: true }];
const TAIL_MAX = 20;

// ───── عددِ تصادفیِ ثابت (برای ستاره‌ها؛ سرور و کلاینت یکی بمانند) ─────
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const mkStars = (n, x0, y0, x1, y1, seed, cls) => {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => ({ k: cls + i, x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0), s: 1.1 + r() * 1.3, d: 4 + r() * 6, o: r() * 6, c: r() > 0.86 ? "g" : "" }));
};
const STARS = [...mkStars(16, 0, 0, 1500, 700, 11, "d"), ...mkStars(26, 650, -790, 1500, 120, 23, "m")];
const DUST = Array.from({ length: 6 }, (_, i) => { const r = rng(300 + i); return { k: i, x: 300 + r() * 1100, y: 250 + r() * 500, s: 2 + r() * 3, d: 14 + r() * 16, o: -r() * 20 }; });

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
      if (!reduce) rot += dt * 0.07;
      const rt = rot + HERO_STATE.mx * 0.12, tilt = 0.38 + HERO_STATE.my * 0.04;
      g.clearRect(0, 0, S, S);
      // درخششِ بیرونی و بدنه
      let gr = g.createRadialGradient(C, C, R * 0.7, C, C, R * 1.45);
      gr.addColorStop(0, "rgba(70,150,255,.20)"); gr.addColorStop(1, "rgba(70,150,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      gr = g.createRadialGradient(C - R * 0.35, C - R * 0.4, R * 0.1, C, C, R);
      gr.addColorStop(0, "rgba(120,200,255,.34)"); gr.addColorStop(0.55, "rgba(40,110,235,.2)"); gr.addColorStop(1, "rgba(10,40,150,.34)");
      g.fillStyle = gr; g.beginPath(); g.arc(C, C, R, 0, 7); g.fill();
      // مدار و مدارهای عرضی
      g.lineWidth = 1;
      for (let la = -60; la <= 60; la += 30) {
        const lat = (la * Math.PI) / 180;
        for (let pass = 0; pass < 2; pass++) {
          g.beginPath(); let pen = false;
          for (let lo = 0; lo <= 360; lo += 6) {
            const p = P(lat, (lo * Math.PI) / 180, rt, tilt);
            if ((p[2] > 0) === (pass === 0)) { const X = C + R * p[0], Y = C - R * p[1]; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } else pen = false;
          }
          g.strokeStyle = pass === 0 ? "rgba(170,225,255,.4)" : "rgba(110,170,255,.1)"; g.stroke();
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
          g.strokeStyle = pass === 0 ? "rgba(170,225,255,.32)" : "rgba(110,170,255,.08)"; g.stroke();
        }
      }
      // خشکی‌ها (نقطه‌نقطه)
      for (let i = 0; i < land.length; i++) {
        const [la, lo, q] = land[i], p = P(la, lo, rt, tilt);
        if (p[2] < -0.05) continue;
        const a = (0.2 + 0.5 * Math.max(p[2], 0)) * (0.6 + 0.4 * q);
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
        g.strokeStyle = "rgba(255,214,110,.38)"; g.lineWidth = 1.1; g.stroke();
        if (head) { g.fillStyle = "rgba(255,235,170,.95)"; g.beginPath(); g.arc(head[0], head[1], 2.6, 0, 7); g.fill(); }
      }
      for (const cty of cities) {
        const p = P(cty[0], cty[1], rt, tilt); if (p[2] < 0) continue;
        const pulse = 0.5 + 0.5 * Math.sin(tt * 2 + cty[1] * 3);
        g.fillStyle = `rgba(255,214,110,${(0.55 + 0.4 * pulse).toFixed(2)})`; g.beginPath(); g.arc(C + R * p[0], C - R * p[1], 2.4 + pulse, 0, 7); g.fill();
      }
      // لبه‌ی روشن (رِیم) و بازتاب
      g.lineWidth = 1.8; g.strokeStyle = "rgba(170,225,255,.6)"; g.beginPath(); g.arc(C, C, R, 0, 7); g.stroke();
      gr = g.createLinearGradient(C - R, C - R, C + R, C + R);
      gr.addColorStop(0, "rgba(255,255,255,.16)"); gr.addColorStop(0.4, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(C, C, R - 1, 0, 7); g.fill();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="globe" width="340" height="340" aria-hidden="true" />;
}

// ───── محتوای پنل‌ها (SVG در دستگاهِ مختصاتِ خودِ پنل) — خطوطِ نازک، سلسله‌مراتبِ روشنایی، جزئیاتِ ریز مثل رابطِ هولوگرامیِ فیلم‌ها ─────
const Dot = ({ x = 44, y = 40 }) => <circle cx={x} cy={y} r="4.5" className="fl" />;
const Label = ({ x, y, children, anchor = "start", size = 17, o = 0.55, w = 500 }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={w} opacity={o} className="tx">{children}</text>
);

function Tower() {
  const bars = [14, 24, 36, 50, 66];
  return (
    <svg viewBox="0 0 440 410" className="ic">
      <Dot x={40} y={42} /><path d="M56 42h52" className="dim" />
      <Label x={400} y={48} anchor="end">5G · SIGNAL</Label>
      {[0, 1, 2].map((i) => { const r = 40 + i * 30; return (
        <g key={i} className="sig" style={{ "--d": `${i * 0.55}s` }}>
          <path d={`M${220 - r * 0.8} ${126 - r * 0.6}A${r} ${r} 0 0 0 ${220 - r * 0.8} ${126 + r * 0.6}`} />
          <path d={`M${220 + r * 0.8} ${126 - r * 0.6}A${r} ${r} 0 0 1 ${220 + r * 0.8} ${126 + r * 0.6}`} />
        </g>); })}
      <circle cx="220" cy="126" r="7" className="fl" />
      <g className="thin">
        <path d="M220 138 160 304M220 138 280 304M188 226H252M174 262H266M188 226 266 262M252 226 174 262M204 182H236M204 182 252 226M236 182 188 226M214 138h12" />
      </g>
      <path d="M116 304H324" /><path d="M96 316H344" className="dim" />
      <g className="ticks dim"><path d="M60 352v10M84 352v6M108 352v10M132 352v6" /></g>
      {bars.map((h, i) => <rect key={i} x={262 + i * 26} y={366 - h} width="14" height={h} rx="2" className="bar fl" style={{ "--d": `${i * 0.9}s` }} />)}
      <Label x={60} y={382} size={30} o={0.9} w={600}>99.98%</Label>
      <Label x={60} y={400} size={13} o={0.45}>NETWORK UPTIME</Label>
    </svg>
  );
}

const CODE = [
  [0, [34, "g"], [60, "b"]], [0, [22, "b"], [92, "d"], [40, "b"]], [1, [48, "d"], [24, "g"], [66, "b"]],
  [1, [30, "b"], [84, "d"]], [2, [64, "d"], [36, "b"]], [2, [28, "g"], [52, "d"], [44, "b"]],
  [1, [40, "d"]], [0, [18, "b"]], [0, [52, "d"], [30, "g"]],
];
function Main() {
  return (
    <>
      <svg viewBox="0 0 940 580" className="ic">
        {/* نوار عنوان */}
        <circle cx="38" cy="30" r="6" className="dim" /><circle cx="60" cy="30" r="6" className="dim" /><circle cx="82" cy="30" r="6" className="dim" />
        <Label x={470} y={36} anchor="middle" size={18} o={0.5}>axiom.studio / build</Label>
        <path d="M0 60H940" className="dim" />
        {/* ستونِ کد */}
        <rect x="24" y="190" width="268" height="34" rx="6" className="hl" />
        {CODE.map((row, i) => {
          let x = 84 + row[0] * 26; const y = 104 + i * 38;
          return (
            <g key={i}>
              <Label x={40} y={y + 5} size={14} o={0.3}>{String(i + 1).padStart(2, "0")}</Label>
              {row.slice(1).map(([w, k], j) => { const xx = x; x += w * 1.9 + 12; return <rect key={j} x={xx} y={y - 3} width={w * 1.9} height="8" rx="4" className={"cs cs-" + k} />; })}
              {i === 4 && <rect x={x + 2} y={y - 6} width="3" height="16" className="caret" />}
            </g>
          );
        })}
        {/* ستونِ آمار */}
        <g className="card">
          <rect x="652" y="92" width="256" height="112" rx="12" />
          <Label x={674} y={124} size={14} o={0.5}>CLIENT SATISFACTION</Label>
          <Label x={674} y={178} size={50} o={0.95} w={600}>98%</Label>
          <path d="M806 178 826 164 846 170 864 146 880 132 894 124" className="spark" pathLength="100" />
        </g>
        <g className="card">
          <rect x="652" y="220" width="256" height="112" rx="12" />
          <Label x={674} y={252} size={14} o={0.5}>PROJECTS DELIVERED</Label>
          <Label x={674} y={306} size={50} o={0.95} w={600}>120+</Label>
          {[22, 34, 28, 44, 38, 54].map((h, i) => <rect key={i} x={810 + i * 15} y={314 - h} width="8" height={h} rx="2" className="fl mini" />)}
        </g>
        <g className="card">
          <rect x="652" y="348" width="256" height="112" rx="12" />
          <Label x={674} y={380} size={14} o={0.5}>SUPPORT &amp; MONITORING</Label>
          <Label x={674} y={434} size={50} o={0.95} w={600}>24/7</Label>
          <circle cx="868" cy="410" r="20" className="dim" /><path d="M868 410V396M868 410l11 6" /><circle cx="868" cy="410" r="2.6" className="fl" />
        </g>
        {/* مدارِ دور کره */}
        <g className="orb"><ellipse cx="470" cy="340" rx="196" ry="54" transform="rotate(-8 470 340)" /></g>
        {/* خط زمان */}
        <path d="M40 528H900" className="dim" />
        <path d="M40 528H560" className="prog" />
        <g className="ticks dim"><path d="M40 520v16M180 522v12M320 522v12M460 522v12M600 522v12M740 522v12M900 520v16" /></g>
        <Label x={40} y={560} size={14} o={0.5}>DEPLOY · v3.2.1</Label>
        <Label x={600} y={560} anchor="end" size={14} o={0.5}>ALL SYSTEMS NOMINAL</Label>
      </svg>
      <Globe />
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
      <Dot x={36} y={36} /><Label x={52} y={42} size={16} o={0.6}>NEURAL ENGINE</Label>
      <Label x={566} y={42} anchor="end" size={14} o={0.4}>v4.1</Label>
      {TR.map((d, i) => <path key={"t" + i} d={d} className="trace" />)}
      {TR.map((d, i) => <path key={"p" + i} d={d} pathLength="100" className="pulse" style={{ "--d": `${(i % 8) * 0.7 + (i > 7 ? 0.4 : 0)}s` }} />)}
      {[[72, 98], [92, 153], [70, 206], [58, 231], [96, 256], [528, 98], [508, 153], [530, 206], [542, 231], [504, 256], [212, 66], [300, 50], [388, 66], [212, 294], [300, 310], [388, 294]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" className="node" />)}
      <g className="thin">
        {pins.map((y) => <path key={"l" + y} d={`M225 ${y}h-20M375 ${y}h20`} />)}
        {px.map((x) => <path key={"v" + x} d={`M${x} 105v-20M${x} 255v20`} />)}
      </g>
      <rect x="225" y="105" width="150" height="150" rx="14" strokeWidth="4" />
      <rect x="256" y="136" width="88" height="88" rx="9" className="thin" />
      <rect x="276" y="156" width="48" height="48" rx="6" className="core" />
      <text x="300" y="187" textAnchor="middle" dominantBaseline="middle" fontSize="22" fontWeight="600" className="tx tx-core">AI</text>
      <Label x={300} y={346} anchor="middle" size={16} o={0.6}>98.7% INFERENCE ACCURACY</Label>
    </svg>
  );
}
function Chart() {
  const hs = [58, 96, 78, 132, 104, 168, 206];
  return (
    <svg viewBox="0 0 520 370" className="ic">
      <defs>
        <linearGradient id="cbg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fd8ff" stopOpacity="0.8" /><stop offset="1" stopColor="#3f8cff" stopOpacity="0.07" />
        </linearGradient>
      </defs>
      <Dot x={36} y={36} /><Label x={52} y={42} size={16} o={0.6}>GROWTH</Label>
      <Label x={484} y={48} anchor="end" size={32} o={1} w={600}><tspan className="gold-t">+248%</tspan></Label>
      <path d="M62 66V312H478" className="dim" />
      <g className="dim"><path d="M62 252H478M62 192H478M62 132H478" /></g>
      {hs.map((h, i) => <rect key={i} x={92 + i * 56} y={312 - h} width="32" height={h} rx="2" fill="url(#cbg)" className="bar cbar" style={{ "--d": `${i * 0.8}s` }} />)}
      {hs.map((h, i) => <path key={"c" + i} d={`M${92 + i * 56} ${312 - h}h32`} className="cap" />)}
      <path d="M108 262 164 226 220 242 276 176 332 196 388 130 444 96" className="trend" pathLength="100" />
      <circle cx="444" cy="96" r="6" className="fl dotp" />
      {["J", "F", "M", "A", "M", "J", "J"].map((m, i) => <Label key={i} x={108 + i * 56} y={338} anchor="middle" size={14} o={0.4}>{m}</Label>)}
    </svg>
  );
}

// یک دوربینِ مشترک برای همه‌ی پنل‌ها؛ s مقیاسِ یکنواخت است تا هیچ پنلی کشیده نشود
const PANELS = [
  { id: "tower", C: Tower, s: 0.277, ox: 0, ph: 0 },
  { id: "main", C: Main, s: 0.319, ox: 0, ph: -4.6 },
  { id: "chip", C: Chip, s: 0.272, ox: 0, ph: -8.1 },
  { id: "chart", C: Chart, s: 0.228, ox: 0, ph: -11.3 },
];
const center = (m, w, h) => {
  const x = w / 2, y = h / 2, q = m[3] * x + m[7] * y + 1;
  return [(m[0] * x + m[4] * y + m[12]) / q, (m[1] * x + m[5] * y + m[13]) / q];
};

const ITEMS = PANELS.map(({ id, s }) => {
  const p = SCENE.panels[id], [cx, cy] = center(p.m, p.w, p.h);
  return { id, s, w: p.w, h: p.h, cx, cy };
});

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
    const panels = el.querySelectorAll(".pw");
    const move = (e) => panels.forEach((p) => {
      const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const on = x > 0 && x < 1 && y > 0 && y < 1;
      p.toggleAttribute("data-h", on);
      if (on) { p.style.setProperty("--px", `${x * 100}%`); p.style.setProperty("--py", `${y * 100}%`); }
    });
    if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("resize", layout); removeEventListener("pointermove", move); };
  }, []);

  const arm = SCENE.arm.map(([x, y]) => `calc(var(--tx, 0px) + var(--k, 1) * ${x}px) calc(var(--ty, 0px) + var(--k, 1) * ${y}px)`).join(",");
  const art = (<>
        <source media="(max-width: 820px), (max-aspect-ratio: 5/4)" srcSet="/hero/hero-mobile.webp" type="image/webp" />
        <source media="(max-width: 820px), (max-aspect-ratio: 5/4)" srcSet="/hero/hero-mobile.jpg" />
        <source srcSet="/hero/hero-desktop-1920.webp 1920w, /hero/hero-desktop.webp 3840w" sizes="100vw" type="image/webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero/hero-desktop.jpg" alt="" decoding="async" fetchPriority="high" draggable="false" />
      </>);
  return (
    <div className="stage" ref={stage}>
      <picture>{art}</picture>

      <div className="scene" aria-hidden="true">
        <div className="sky">
          {STARS.map((s) => <i key={s.k} className={`st ${s.k[0]} ${s.c}`} style={{ left: s.x, top: s.y, width: s.s, height: s.s, "--d": `${s.d}s`, "--o": `-${s.o}s` }} />)}
          {DUST.map((s) => <i key={s.k} className="dust" style={{ left: s.x, top: s.y, width: s.s, height: s.s, "--d": `${s.d}s`, "--o": `${s.o}s` }} />)}
          <i className="shoot" />
        </div>

        <svg className="orbit" viewBox={`0 0 ${SCENE.scene.w} ${SCENE.scene.h}`}>
          {SCENE.orbits.map((o, i) => (
            <g key={i} className="comet" style={{ "--dur": `${o.dur}s`, "--dl": `${o.delay}s`, "--run": 100 + TAIL_MAX }}>
              {TAIL.map((t, j) => (
                <path key={j} d={o.d} pathLength="100" className={t.head ? "c-head" : "c-tail"}
                  style={{ "--L": t.L, strokeDasharray: `${t.L} 400`, strokeWidth: t.w, opacity: t.o }} />
              ))}
            </g>
          ))}
        </svg>

        <GlassPanels items={ITEMS} />
        <div className="panels">
          {PANELS.map(({ id, C, s, ox, ph }) => {
            const p = SCENE.panels[id], [cx, cy] = center(p.m, p.w, p.h);
            return (
              <div key={id} className={`pw pw-${id}`} style={{ width: p.w, height: p.h, left: cx + ox - p.w / 2, top: cy - p.h / 2, "--s": s, "--ph": `${ph}s` }}>
                <div className="pf"><div className="glass"><C /></div></div>
              </div>
            );
          })}
        </div>

        <div className="touch" style={{ left: SCENE.tip[0], top: SCENE.tip[1] }}>
          <i className="t-glow" /><i className="t-ring" />
        </div>
      </div>
      {/* بازوی فضانورد دوباره روی پنل‌ها کشیده می‌شود تا شیشه بتواند پس‌زمینه را محو کند */}
      <picture aria-hidden="true" style={{ clipPath: `polygon(${arm})` }}>{art}</picture>
    </div>
  );
}
