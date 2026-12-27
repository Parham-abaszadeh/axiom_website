"use client";
import { useEffect, useRef } from "react";
import { initHero } from "./heroScroll.js";
import "./hero.css";

// ───────── محتوا؛ متن‌ها و لینک‌ها را همین‌جا عوض کن ─────────
const BRAND = { mark: "/hero/logo-mark.png", word: "/hero/logo-word.png", name: "AXIOM" };
const LINKS = [
  { t: "About Us", h: "#about" },
  { t: "Services", h: "#services", menu: true },
  { t: "Portfolio", h: "#portfolio" },
  { t: "Start a Project", h: "#contact" },
  { t: "Contact", h: "#contact" },
];
const COPY = {
  eyebrow: "DIGITAL AGENCY • SINCE 2020",
  l1: "Innovate.", l2a: "Build.", l2b: "Grow.",
  sub: "Turning ideas into powerful digital experiences with modern technology and elegant design.",
  cta: { t: "Start a Project", h: "#contact" }, reel: "Watch Our Showreel", touch: { t: "Get in Touch", h: "#contact" },
};
const SERVICES = [
  { i: "code", a: "Web Development", b: "& Software" },
  { i: "phone", a: "Mobile Apps", b: "& Platforms" },
  { i: "chip", a: "AI & Intelligent", b: "Solutions" },
];

// ستاره‌های چشمک‌زن؛ جایشان ثابت است (بدون Math.random) تا سرور و مرورگر یکی باشند
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const STARS = (() => {
  const r = rng(20200), out = [];
  for (let i = 0; i < 64; i++) {
    out.push({ x: +(r() * 100).toFixed(2), y: +(r() * 78).toFixed(2), s: +(1 + r() * 1.5).toFixed(2), o: +(0.35 + r() * 0.55).toFixed(2), d: +(2.6 + r() * 4.4).toFixed(2), w: +(r() * -7).toFixed(2), m: r() < 0.5 });
  }
  return out;
})();

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
const Icon = {
  code: (<svg viewBox="0 0 24 24" {...P}><path d="M8 7.5 3.5 12 8 16.5M16 7.5l4.5 4.5-4.5 4.5M13.6 5.2l-3.2 13.6" /></svg>),
  phone: (<svg viewBox="0 0 24 24" {...P}><rect x="6.8" y="2.6" width="10.4" height="18.8" rx="2.4" /><path d="M10.4 18.4h3.2" /></svg>),
  chip: (<svg viewBox="0 0 24 24" {...P}><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="1.8" /><rect x="9.8" y="9.8" width="4.4" height="4.4" rx=".7" /><path d="M9.5 3.4v3.2M14.5 3.4v3.2M9.5 17.4v3.2M14.5 17.4v3.2M3.4 9.5h3.2M3.4 14.5h3.2M17.4 9.5h3.2M17.4 14.5h3.2" /></svg>),
  arrow: (<svg viewBox="0 0 24 24" {...P}><path d="M4 12h15M13.2 6.2 19 12l-5.8 5.8" /></svg>),
  down: (<svg viewBox="0 0 24 24" {...P}><path d="M12 4.5v14.5M6.2 13.2 12 19l5.8-5.8" /></svg>),
  chev: (<svg viewBox="0 0 24 24" {...P} strokeWidth="2.2"><path d="m6 9.5 6 6 6-6" /></svg>),
  play: (<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.6" fill="none" stroke="currentColor" strokeWidth="1.3" opacity=".75" /><path d="M11 8.8v10.4l8.6-5.2z" fill="currentColor" /></svg>),
  burger: (<svg viewBox="0 0 28 28" {...P} strokeWidth="2"><path d="M3.5 7h21M3.5 14h21M3.5 21h21" /></svg>),
  close: (<svg viewBox="0 0 28 28" {...P} strokeWidth="2"><path d="M6 6l16 16M22 6 6 22" /></svg>),
};

export default function Hero() {
  const ref = useRef(null);
  useEffect(() => initHero(ref.current), []);

  return (
    <section className="hero" id="top" ref={ref} dir="ltr" lang="en" aria-label="AXIOM">
      {/* لایه‌ی ثابتِ هیرو؛ با اسکرول باز می‌شود و پس‌زمینه‌ی ۳بعدی پیدا می‌شود */}
      <div className="hero__fixed">
        <div className="hero__bg" aria-hidden="true">
          <div className="hero__stars">
            {STARS.map((s, i) => (
              <i key={i} className={s.m ? "star star--m" : "star"} style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.s}px`, height: `${s.s}px`, "--o": s.o, animationDuration: `${s.d}s`, animationDelay: `${s.w}s` }} />
            ))}
          </div>
          <div className="hero__stage">
            <img className="hero__art" src="/hero/hero-art.jpg" alt="" width="3024" height="1664" decoding="async" fetchPriority="high" />
            <i className="glow glow--hand" /><i className="glow glow--globe" /><i className="glow glow--chip" /><i className="glow glow--chart" /><i className="glow glow--tower" /><i className="glow glow--city" />
          </div>
          <div className="hero__shade" />
        </div>

        <div className="hero__text">
          <p className="eyebrow rise" style={{ "--i": 0 }}><span className="eyebrow__line" />{COPY.eyebrow}</p>
          <h1 className="title">
            <span className="title__l rise" style={{ "--i": 1 }}>{COPY.l1}</span>
            <span className="title__l rise" style={{ "--i": 2 }}>{COPY.l2a} <em>{COPY.l2b}</em></span>
          </h1>
          <p className="sub rise" style={{ "--i": 3 }}>{COPY.sub}</p>
          <div className="actions rise" style={{ "--i": 4 }}>
            <a className="btn btn--gold" href={COPY.cta.h}>{COPY.cta.t}<span className="ico">{Icon.arrow}</span></a>
            <button className="btn btn--ghost" type="button" data-hero-action="showreel"><span className="ico ico--play">{Icon.play}</span>{COPY.reel}</button>
          </div>
        </div>

        <div className="hero__bottom">
          <button className="scrollbtn rise" style={{ "--i": 6 }} type="button" aria-label="Scroll down" data-hero-action="scroll"><span className="ico">{Icon.down}</span></button>
          <ul className="services rise" style={{ "--i": 7 }}>
            {SERVICES.map((s) => (
              <li key={s.a}><span className="ico ico--gold">{Icon[s.i]}</span><span className="services__t">{s.a}<br />{s.b}</span></li>
            ))}
          </ul>
        </div>
      </div>

      {/* نوار بالا؛ همیشه می‌ماند و بعد از هیرو شیشه‌ای می‌شود */}
      <header className="nav rise" style={{ "--i": 0 }}>
        <a className="nav__logo" href="#top" aria-label={BRAND.name}>
          <img className="nav__mark" src={BRAND.mark} alt="" width="513" height="279" />
          <img className="nav__word" src={BRAND.word} alt={BRAND.name} width="746" height="90" />
        </a>
        <nav className="nav__links" aria-label="Main">
          {LINKS.map((l) => (<a key={l.t} href={l.h}>{l.t}{l.menu && <span className="ico ico--chev">{Icon.chev}</span>}</a>))}
        </nav>
        <a className="pill" href={COPY.touch.h}>{COPY.touch.t}<span className="ico">{Icon.arrow}</span></a>
        <button className="burger" type="button" aria-label="Menu" aria-expanded="false" data-hero-action="menu"><span className="ico ico--b">{Icon.burger}</span><span className="ico ico--x">{Icon.close}</span></button>
      </header>

      <div className="mnav" aria-hidden="false">
        {LINKS.map((l) => (<a key={l.t} href={l.h}>{l.t}</a>))}
        <a className="btn btn--gold" href={COPY.touch.h}>{COPY.touch.t}<span className="ico">{Icon.arrow}</span></a>
      </div>

      {/* فاصله‌ی اسکرول: در این مسافت هیرو باز می‌شود، بعد دوربینِ ۳بعدی شروع به حرکت می‌کند */}
      <div className="hero-runway" aria-hidden="true" />
    </section>
  );
}
