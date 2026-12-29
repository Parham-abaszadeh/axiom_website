"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { HERO } from "./config";
import { HERO_STATE } from "./heroState";
import "./hero.css";

// ───────── محتوای هیرو (متن‌ها و لینک‌ها را از همین‌جا عوض کن) ─────────
const NAV = [
  { t: "About Us", h: "#about" },
  { t: "Services", h: "#services", sub: true },
  { t: "Portfolio", h: "#portfolio" },
  { t: "Start a Project", h: "#start" },
  { t: "Contact", h: "#contact" },
];
const SERVICES = [
  { k: "code", a: "Web Development", b: "& Software", h: "#services" },
  { k: "phone", a: "Mobile Apps", b: "& Platforms", h: "#services" },
  { k: "chip", a: "AI & Intelligent", b: "Solutions", h: "#services" },
];

// ───────── آیکون‌ها ─────────
const Arrow = () => (
  <svg className="ic-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>
);
const Chevron = () => (
  <svg className="ic-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
);
const ICONS = {
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  phone: <><rect x="6.5" y="2" width="11" height="20" rx="2.6" /><path d="M10 5.2h4" /><circle cx="12" cy="18.2" r=".6" fill="currentColor" /></>,
  chip: <><rect x="6" y="6" width="12" height="12" rx="2" /><rect x="9.6" y="9.6" width="4.8" height="4.8" rx=".8" /><path d="M9 2.5v3.5M12 2.5v3.5M15 2.5v3.5M9 18v3.5M12 18v3.5M15 18v3.5M2.5 9H6M2.5 12H6M2.5 15H6M18 9h3.5M18 12h3.5M18 15h3.5" /></>,
};
const Icon = ({ k }) => <svg className="ic-svc" viewBox="0 0 24 24" aria-hidden="true">{ICONS[k]}</svg>;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export default function Hero() {
  const root = useRef(null);
  const [open, setOpen] = useState(false);

  // ───── پیشرفتِ هیرو (۰ تا ۱) از روی اسکرول؛ هر فریم نرم می‌شود و به CSS و صحنه‌ی سه‌بعدی داده می‌شود ─────
  useEffect(() => {
    const el = root.current;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const mobileMq = matchMedia("(max-width: 820px), (max-aspect-ratio: 5/4)");
    let raf, hp = -1, goalHp = 0, last = performance.now(), mx = 0, my = 0, tx = 0, ty = 0, wx = 1e9, wy = 1e9;
    const set = (k, v) => el.style.setProperty(k, v);

    const onMove = (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; };
    if (fine && !reduce) addEventListener("pointermove", onMove, { passive: true });

    const apply = () => {
      const o = ss(0.14, 0.8, hp);
      set("--hp", hp.toFixed(4));
      set("--art-o", (1 - o).toFixed(4));
      set("--art-s", ((mobileMq.matches ? 1.02 : 1.025) + 0.22 * (1 - (1 - hp) ** 2)).toFixed(4));
      set("--art-y", (-hp * 3).toFixed(3) + "%");
      set("--copy-o", (1 - ss(0, 0.4, hp)).toFixed(4));
      set("--copy-y", (-hp * 120).toFixed(2));
      set("--foot-o", (1 - ss(0, 0.3, hp)).toFixed(4));
      set("--foot-y", (hp * 60).toFixed(2));
      set("--hdr", ss(0.04, 0.3, hp).toFixed(4));
      el.dataset.done = hp >= 0.995 ? "1" : "";
      HERO_STATE.p = hp;
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      const H = document.querySelector(".fluid")?.clientHeight || innerHeight;
      goalHp = clamp(scrollY / (H * HERO.pages));
      const nhp = reduce || hp < 0 ? goalHp : Math.abs(goalHp - hp) < 0.0004 ? goalHp : hp + (goalHp - hp) * (1 - Math.exp(-dt * 9));
      if (nhp !== hp) { hp = nhp; apply(); }
      if (fine && !reduce) {
        mx += (tx - mx) * (1 - Math.exp(-dt * 2.6)); my += (ty - my) * (1 - Math.exp(-dt * 2.6));
        if (Math.abs(mx - wx) > 0.0008 || Math.abs(my - wy) > 0.0008) { wx = mx; wy = my; set("--mx", mx.toFixed(4)); set("--my", my.toFixed(4)); }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener("pointermove", onMove); HERO_STATE.p = 0; };
  }, []);

  // ───── منوی موبایل: بستن با Escape، قفل اسکرول، بستن وقتی صفحه بزرگ شد ─────
  useEffect(() => {
    if (!open) return;
    const key = (e) => e.key === "Escape" && setOpen(false);
    const size = () => innerWidth > 1100 && setOpen(false);
    addEventListener("keydown", key); addEventListener("resize", size);
    document.documentElement.style.overflow = "hidden";
    return () => { removeEventListener("keydown", key); removeEventListener("resize", size); document.documentElement.style.overflow = ""; };
  }, [open]);

  const down = useCallback(() => {
    const H = document.querySelector(".fluid")?.clientHeight || innerHeight;
    scrollTo({ top: H * HERO.pages, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  return (
    <div ref={root} className="hero-root" lang="en" dir="ltr" id="top">
      {/* ───── هدر ───── */}
      <header className="hdr" data-open={open ? "1" : ""}>
        <a className="brand" href="#top" aria-label="AXIOM — home" onClick={() => setOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-mark" src="/hero/logo-mark.png" alt="" width="400" height="222" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-word" src="/hero/logo-word.png" alt="AXIOM" width="520" height="83" />
        </a>

        <nav className="nav" aria-label="Main">
          {NAV.map((n) =>
            n.sub ? (
              <div className="nav-item has-sub" key={n.t}>
                <a href={n.h} aria-haspopup="true">{n.t}<Chevron /></a>
                <div className="sub" role="menu">
                  {SERVICES.map((s) => (
                    <a key={s.k} href={s.h} role="menuitem"><Icon k={s.k} /><span>{s.a} {s.b}</span></a>
                  ))}
                </div>
              </div>
            ) : (
              <a className="nav-item" href={n.h} key={n.t}>{n.t}</a>
            )
          )}
        </nav>

        <a className="pill-ghost" href="#contact">Get in Touch<Arrow /></a>

        <button className="burger" type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mnav" onClick={() => setOpen((v) => !v)}>
          <i /><i /><i />
        </button>
      </header>

      {/* ───── منوی تمام‌صفحه‌ی موبایل ───── */}
      <div className="mnav" id="mnav" data-open={open ? "1" : ""} aria-hidden={!open}>
        <nav aria-label="Mobile">
          {NAV.map((n, i) => (
            <a key={n.t} href={n.h} tabIndex={open ? 0 : -1} style={{ "--i": i }} onClick={() => setOpen(false)}>{n.t}</a>
          ))}
        </nav>
        <a className="btn-gold" href="#start" tabIndex={open ? 0 : -1} style={{ "--i": NAV.length }} onClick={() => setOpen(false)}>Start a Project<Arrow /></a>
      </div>

      {/* ───── خودِ هیرو ───── */}
      <section className="hero" aria-label="Introduction">
        <div className="art" aria-hidden="true">
          <div className="art-in">
            <picture>
              <source media="(max-width: 820px), (max-aspect-ratio: 5/4)" srcSet="/hero/hero-mobile.jpg" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hero/hero-desktop.jpg" alt="" decoding="async" fetchPriority="high" draggable="false" />
            </picture>
          </div>
          <div className="art-shade" />
        </div>

        <div className="ui">
          <div className="main">
            <div className="copy">
              <p className="eyebrow rise" style={{ "--d": ".25s" }}><b />Digital Agency <em>•</em> Since 2020</p>
              <h1>
                <span className="ln rise" style={{ "--d": ".38s" }}><span className="silver">Innovate.</span></span>
                <span className="ln rise" style={{ "--d": ".52s" }}><span className="silver">Build.</span> <span className="gold">Grow.</span></span>
              </h1>
              <p className="sub-copy rise" style={{ "--d": ".72s" }}>
                Turning ideas into powerful digital experiences<br />with modern technology and elegant design.
              </p>
              <div className="cta rise" style={{ "--d": ".88s" }}>
                <a className="btn-gold" href="#start">Start a Project<Arrow /></a>
                <a className="btn-ghost" href="#showreel">
                  <span className="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8L19 12z" /></svg></span>
                  Watch Our Showreel
                </a>
              </div>
            </div>
          </div>

          <div className="foot">
            <button className="scroll rise" style={{ "--d": "1.05s" }} type="button" aria-label="Scroll down" onClick={down}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13.5l6 6 6-6" /></svg>
            </button>
            <div className="strip rise" style={{ "--d": "1.12s" }}>
              {SERVICES.map((s) => (
                <a className="svc" href={s.h} key={s.k}>
                  <Icon k={s.k} />
                  <span>{s.a}<br />{s.b}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
