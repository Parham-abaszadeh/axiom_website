"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import MechEye from "./MechEye";
import { EYE } from "./config";
import { ATLAS } from "./spriteAtlas";
import { ATLASES2 } from "./spriteAtlas2";
import { layout, hh, SH } from "./sceneLayout"; // چیدمانِ بدون روی‌هم‌افتادن در sceneLayout.js

// دنیای سه‌بعدیِ پیوسته: دوربین با اسکرول در آن پایین می‌رود. تمام اجسام از روی نسبتِ صفحه چیده می‌شوند، پس روی هر اندازه‌ای (موبایل هم) در دیدند.
const PAGES_MIN = 11;
const TIME = { value: 0 };
const VH = () => document.querySelector(".fluid")?.clientHeight || innerHeight; // ثابت؛ با نوار آدرسِ گوشی عوض نمی‌شود
// طولِ «باندِ» هیرو (Hero.jsx): در این مسافتِ اسکرول فقط هیرو باز می‌شود و دوربینِ صحنه هنوز نمی‌رود
const RUN = () => document.querySelector(".hero-runway")?.offsetHeight || 0;
const HERO_ZOOM = 1.4; // دوربین موقعِ باز شدنِ هیرو از این‌قدر دورتر شروع می‌کند و نزدیک می‌شود (حسِ «وارد شدن» به صحنه)
const POINTER = { x: 0, y: 0, on: false }; // جای ماوس در مختصات صفحه (-۱ تا ۱)
const sstep = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _v = new THREE.Vector3();

const NOISE = `float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),
mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*n3(p);p=p*2.1+3.7;a*=.5;}return s;}`;
const LIGHT = `vec3(.55,.4,.7)`;

// ───── نورِ طلاییِ متحرک روی خطوط و حلقه‌ها ─────
const glowV = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const glowF = `uniform float time,k,ph,loop;varying vec2 vUv;void main(){
  float h=fract(vUv.x-time*.05-ph);
  float a=(.25+pow(h,14.)*2.)*mix(sin(3.1416*vUv.x),1.,loop)*k;
  gl_FragColor=vec4(vec3(1.,.72,.34)*a,1.);}`;

// سایه‌ی مشترک برای همه‌ی خطوط درخشان
const glowProps = { vertexShader: glowV, fragmentShader: glowF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function useDrift(base, amp = 0.12) { // شناوریِ آرام؛ ماوس فقط لایه‌ی تاریک را کنار می‌زند و صحنه را تکان نمی‌دهد
  const g = useRef();
  useFrame(({ clock }) => { g.current.position.y = base[1] + Math.sin(clock.elapsedTime * 0.4 + base[0] * 3 + base[1]) * amp; });
  return g;
}

function Glow({ core, halo, ph = 0, loop = 0 }) {
  const mk = (k) => ({ time: TIME, k: { value: k }, ph: { value: ph }, loop: { value: loop } });
  const a = useMemo(() => mk(1), []), b = useMemo(() => mk(0.09), []);
  return (
    <>
      <mesh geometry={core}><shaderMaterial uniforms={a} {...glowProps} /></mesh>
      <mesh geometry={halo}><shaderMaterial uniforms={b} {...glowProps} /></mesh>
    </>
  );
}

function Trail({ pts, ph }) {
  const [core, halo] = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    return [new THREE.TubeGeometry(c, 160, 0.009, 4), new THREE.TubeGeometry(c, 160, 0.06, 6)];
  }, [pts]);
  useEffect(() => () => { core.dispose(); halo.dispose(); }, [core, halo]);
  return <Glow core={core} halo={halo} ph={ph} />;
}

function OrbitRing({ r, tilt, speed, ph }) {
  const g = useRef();
  const [core, halo] = useMemo(() => [new THREE.TorusGeometry(r, 0.008, 6, 180), new THREE.TorusGeometry(r, 0.05, 6, 120)], [r]);
  useEffect(() => () => { core.dispose(); halo.dispose(); }, [core, halo]);
  useFrame((_, dt) => { g.current.rotation.z += dt * speed; });
  return <group rotation={tilt}><group ref={g}><Glow core={core} halo={halo} ph={ph} loop={1} /></group></group>;
}

// هر جسم یک صفحه‌ی سه‌بعدی در عمق خودش است؛ پارالاکسِ اسکرول از خودِ دوربینِ پرسپکتیو می‌آید.
// حرکتِ زنده: شناوری، چرخش آرام، تپشِ نور و لغزشِ افقی
// وقتی ماوس روی جسم می‌آید: اندازه‌اش هیچ تغییری نمی‌کند (بدون زوم)؛ فقط مثل نقش‌برجسته‌های سایت immersive
// نورِ نرمی از جای ماوس روی سطحش می‌افتد و برجسته‌اش می‌کند. چرخش و تکان و لرزشی هم در کار نیست.
const HOVER = {
  relief: 1,     // شدتِ برجسته‌نمایی با نور (۰ = خاموش، بیشتر از ۱ = برجسته‌تر)
  glow: 0.08,    // چقدر جسم روشن‌تر شود
  live: 1,       // شدتِ زنده بودنِ آرام (نفسِ برجستگی و لغزشِ نور؛ ۰ = ثابت)
  inSpeed: 1.8,  // سرعتِ آمدنِ برجستگی (کمتر = آهسته‌تر)
  outSpeed: 1.5, // سرعتِ رفتنِ برجستگی
  glide: 6,      // نرمیِ دنبال کردنِ ماوس توسط نور
};

// ───── ساعت شنی: شن می‌ریزد، کمی مکث، ۱۸۰ درجه می‌چرخد و دوباره ─────
const SAND_TIME = { flow: 14, pause: 0.8, flip: 1.8 }; // ثانیه
function runSand(u, o, t) {
  const { flow, pause, flip } = SAND_TIME, len = flow + pause + flip, n = Math.floor(t / len), x = t - n * len;
  const done = Math.min(1, x / flow), k = sstep(0, 1, (x - flow - pause) / flip), top = n % 2 ? done : 1 - done;
  u.fill.value.set(top, 1 - top); u.flip.value = k; u.tm.value = t % 100;
  u.ang.value = o.rotation.z = ((n % 2) + k) * Math.PI;
}
const SAND = `uniform sampler2D mask;uniform float sand,ang,flip,tm;uniform vec2 fill;
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 T(vec2 uv){
  vec3 g=T0(uv);
  if(sand<.5) return g;
  vec3 m=texture2D(mask,uv).rgb;                 // r: حباب بالای عکس، g: حباب پایین، b: فاصله از دیواره
  vec2 px=vec2(uv.x*640.,(1.-uv.y)*642.);
  vec2 d=vec2(px.x-321.,308.-px.y);              // نسبت به گلوگاه
  float ca=cos(ang),sa=sin(ang);
  vec2 w=vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca);      // مختصات واقعی (جاذبه رو به پایین)
  bool isA=m.r>m.g;
  float inside=max(m.r,m.g), f=isA?fill.x:fill.y, D=isA?163.:192., cd=isA?90.:-96.;
  bool top=cd*ca>0.;
  float pile=min(1.,4.*f)*42.*max(0.,1.-abs(w.x)/80.);
  float floorH=-D+62.*pow(f,.8)+pile;
  float h=top?150.*pow(f,.55)-min(1.,8.*f*(1.-f))*14.*exp(-w.x*w.x/300.):floorH;
  if(flip>0.) h=mix(-D+62.+pile*(1.-flip),cd*ca+mix(-20.,54.,flip),smoothstep(0.,.3,flip));
  float depth=h-w.y;
  float s=smoothstep(-1.,1.,depth)*inside*step(.001,f);
  vec3 col=mix(vec3(.36,.21,.05),vec3(.86,.62,.24),smoothstep(0.,.8,m.b));
  col=mix(col,vec3(.98,.78,.38),1.-smoothstep(3.,10.,depth)); // سطحِ رویِ شن
  col*=.78+.44*hs(floor(px/2.));
  vec3 c=mix(g,col+max(g-.12,0.)*.6,s*.95);
  float run=step(.001,fill.x)*step(.001,fill.y)*step(flip,0.);
  float line=run*(1.-smoothstep(1.2,2.8,abs(w.x)))*step(w.y,3.)*step(h-2.,w.y)*step(.3,inside)*(top?0.:1.);
  return mix(c,vec3(.95,.72,.3)*(.5+hs(floor(vec2(w.x,w.y+tm*240.)/2.5))),line*.95);
}`;

function Sprite({ tex, q, r, p, seed, live, mask }) {
  const g = useDrift(p, 0.08), s = useRef(), spin = useRef(0), mat = useRef();
  const st = useRef({ h: 0, dx: 0, dy: 0 }).current;
  const u = useMemo(() => ({
    map: { value: tex }, rect: { value: new THREE.Vector4(q.x / q.aw, 1 - (q.y + q.h) / q.ah, q.w / q.aw, q.h / q.ah) },
    ell: { value: q.hard || q.noEll ? 0 : 1 }, uI: { value: 1 },
    texel: { value: new THREE.Vector2(1 / q.aw, 1 / q.ah) }, hov: { value: 0 }, light: { value: new THREE.Vector2() },
    mask: { value: mask }, sand: { value: q.sand ? 1 : 0 }, fill: { value: new THREE.Vector2(0.55, 0.45) }, ang: { value: 0 }, flip: { value: 0 }, tm: { value: 0 },
  }), [tex, q]);
  useFrame(({ clock, camera, size }, dtRaw) => {
    const t = clock.elapsedTime, o = g.current, dt = Math.min(dtRaw, 1 / 30);
    let boost = 1;
    if (live && !q.hard) {
      // ماوس کجای این جسم است؟ (۱ = لبه‌ی جسم)
      _v.copy(o.position).project(camera);
      const hz = hh(p[2]), hxN = (r * (q.w / q.h)) / (hz * (size.width / size.height)), hyN = r / hz;
      const rx = (POINTER.x - _v.x) / hxN, ry = (POINTER.y - _v.y) / hyN;
      const target = POINTER.on ? 1 - sstep(0.55, 1.15, Math.hypot(rx, ry)) : 0;
      const cx = THREE.MathUtils.clamp(rx, -1.5, 1.5), cy = THREE.MathUtils.clamp(ry, -1.5, 1.5);
      const ease = (v, k1, k2) => v + (target - v) * (1 - Math.exp(-(target > v ? k1 : k2) * dt)); // نرم می‌آید و نرم می‌رود، بدون فنر
      st.h = ease(st.h, HOVER.inSpeed, HOVER.outSpeed);
      const hc = sstep(0, 1, st.h);
      const sm = st.h < 0.02 ? 1 : 1 - Math.exp(-HOVER.glide * dt);
      st.dx += (cx - st.dx) * sm; st.dy += (cy - st.dy) * sm; // نور نرم دنبال ماوس می‌لغزد
      const a = -(s.current?.rotation.z || 0), c = Math.cos(a), sn = Math.sin(a);
      // زنده بودن: حتی وقتی ماوس ثابت است نور خیلی آرام دور نقطه‌ی ماوس می‌چرخد و برجستگی نرم نفس می‌کشد
      const lx = st.dx + 0.07 * HOVER.live * Math.sin(t * 1.3 + seed), ly = st.dy + 0.07 * HOVER.live * Math.cos(t * 1.1 + seed * 1.7);
      u.light.value.set(lx * c - ly * sn, lx * sn + ly * c);
      u.hov.value = hc * HOVER.relief * (1 - 0.08 * HOVER.live * (0.5 + 0.5 * Math.sin(t * 1.9 + seed * 2.3)));
      boost += HOVER.glow * hc;
    }
    u.uI.value = (1 + (q.pulse || 0) * Math.sin(t * 1.2 + seed * 3)) * boost;
    if (q.hard) return;
    spin.current += dt * (q.spin || 0);
    if (q.sand) { if (live && mat.current) runSand(mat.current.uniforms, s.current, t); } // R3F یونیفرم‌ها را کپی می‌کند؛ باید روی خودِ متریال نوشت
    else s.current.rotation.z = q.spin ? spin.current : Math.sin(t * 0.12 + seed) * 0.05;
    if (q.sway) o.position.x = p[0] + Math.sin(t * 0.07 + seed) * q.sway * r;
  });
  return (
    <group ref={g} position={p}>
      <group ref={s}>
        <mesh scale={[r * 2 * (q.w / q.h), r * 2, 1]}>
          <planeGeometry args={[1, 1]} />
          <shaderMaterial ref={mat} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending}
            vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
            fragmentShader={`uniform sampler2D map;uniform vec4 rect;uniform vec2 texel,light;uniform float ell,uI,hov;varying vec2 vUv;
              vec3 T0(vec2 uv){vec2 q=.5*texel/rect.zw;return texture2D(map,rect.xy+clamp(uv,q,1.-q)*rect.zw).rgb;}
              ${SAND}
              float L(vec2 uv){return dot(T(uv),vec3(.3,.59,.11));}
              vec2 G(vec2 uv,vec2 s){return vec2(L(uv+vec2(s.x,0.))-L(uv-vec2(s.x,0.)),L(uv+vec2(0.,s.y))-L(uv-vec2(0.,s.y)));}
              void main(){
                vec3 c=max(T(vUv)-.035,0.)/.965;
                float e=ell>.5?1.-smoothstep(.55,1.,length((vUv-.5)*2.)):1.;
                float h=clamp(hov,0.,1.);
                if(hov>.003){
                  // برجسته‌نمایی: روشنایی = ارتفاع؛ سه مقیاس برای اینکه هم جزئیات و هم لبه‌ی گرد و نرم دیده شود
                  vec2 w=texel/rect.zw;
                  vec2 gr=G(vUv,2.*w)+.8*G(vUv,6.*w)+.6*G(vUv,14.*w);
                  vec3 n=normalize(vec3(-gr*4.5*max(hov,1.),1.));
                  // نور از جای ماوس می‌آید؛ اطراف ماوس روشن‌تر و برجسته‌تر است و دورتر نرم محو می‌شود
                  vec2 dv=light-(vUv-.5)*2.;
                  vec3 ld=normalize(vec3(dv*.8,.55));
                  float lit=.35+.65*smoothstep(1.9,.1,length(dv));
                  float dif=max(dot(n,ld),0.),spc=pow(max(dot(n,normalize(ld+vec3(0.,0.,1.))),0.),24.);
                  float k=smoothstep(.02,.25,dot(c,vec3(.33)));
                  c*=mix(1.,.3+dif*1.25,h*.95*lit);
                  c+=vec3(1.,.82,.55)*spc*k*h*lit*.6;
                }
                gl_FragColor=vec4(c*e*uI,1.);}`} />
        </mesh>
      </group>
    </group>
  );
}

// ───── ستاره‌ها و سحابی ─────
function Stars({ count, aspect, pages }) {
  const [pos, rnd] = useMemo(() => {
    const p = new Float32Array(count * 3), r = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const z = -6 - Math.random() * 34;
      p.set([(Math.random() * 2 - 1) * hh(z) * aspect * 1.1, 25 - Math.random() * ((pages + 0.5) * SH + 50), z], i * 3);
      r[i] = Math.random();
    }
    return [p, r];
  }, [count, aspect, pages]);
  const u = useMemo(() => ({ time: TIME, px: { value: Math.min(devicePixelRatio, 2) } }), []);
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-aR" args={[rnd, 1]} />
      </bufferGeometry>
      <shaderMaterial uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`attribute float aR;uniform float px;varying float vR;void main(){vR=aR;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=(1.2+aR*2.6+step(.94,aR)*5.)*px*22./-m.z;gl_Position=projectionMatrix*m;}`}
        fragmentShader={`uniform float time;varying float vR;void main(){float d=length(gl_PointCoord-.5),a=smoothstep(.5,0.,d);a*=a*(.65+.35*sin(time*2.+vR*50.));
          vec3 c=vR>.94?vec3(1.,.75,.4):mix(vec3(.45,.6,1.),vec3(1.),vR);gl_FragColor=vec4(c*a,1.);}`} />
    </points>
  );
}

function Nebula({ p, w, seed, low }) {
  return (
    <mesh position={p}>
      <planeGeometry args={[w, w * 0.7]} />
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{ time: TIME, seed: { value: seed } }}
        vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform float time,seed;varying vec2 vUv;${low ? NOISE.replace("k<4", "k<3") : NOISE}void main(){
          float m=smoothstep(.5,.05,length((vUv-.5)*vec2(1.,1.4)));vec3 q=vec3(vUv*3.2,seed+time*.02);
          float d=smoothstep(.3,.85,fbm(q+fbm(q*1.7)*1.3))*m;
          gl_FragColor=vec4(mix(vec3(.02,.06,.25),vec3(.08,.28,.95),d)*d*.9,1.);}`} />
    </mesh>
  );
}

function World({ low, still, pages }) {
  const aspect = useThree((s) => s.size.width / s.size.height), invalidate = useThree((s) => s.invalidate);
  const k = THREE.MathUtils.clamp(aspect / 1.2, 0.55, 1), sc = useRef(0);
  const texs = useLoader(THREE.TextureLoader, [ATLAS.src, ...ATLASES2.map((a) => a.src)]);
  const mask = useLoader(THREE.TextureLoader, "/hourglass-mask.png");
  useMemo(() => texs.forEach((t) => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }), [texs]);
  const qa = Math.max(0.3, Math.round(aspect * 10) / 10); // چیدمان به شکل صفحه بستگی دارد؛ برای جلوگیری از جابه‌جایی‌های ریز، گرد می‌شود
  const L = useMemo(() => layout(pages, qa), [pages, qa]);
  const at = (u, v, z) => [u * hh(z) * aspect * 0.9, -(v - 0.5) * SH, z];
  useEffect(() => {
    const on = () => invalidate();
    on(); addEventListener("scroll", on, { passive: true });
    const move = (e) => {
      POINTER.x = (e.clientX / innerWidth) * 2 - 1; POINTER.y = 1 - (e.clientY / VH()) * 2;
      POINTER.on = true;
    };
    const off = () => { POINTER.on = false; };
    // موبایل: با شروعِ اسکرول، مرورگر pointer eventها را cancel می‌کند و فقط touchmove ادامه دارد؛ پس لمس را از touch eventها می‌خوانیم
    const isTouch = (e) => e.pointerType === "touch";
    const pMove = (e) => { if (!isTouch(e)) move(e); }, pUp = (e) => { if (e.pointerType === "pen") off(); }, pOff = (e) => { if (!isTouch(e)) off(); };
    const aMove = (e) => { POINTER.x = e.detail.x; POINTER.y = e.detail.y; POINTER.on = true; }; // نورِ برجستگی دنبال حرکت خودکار
    const tMove = (e) => { const t = e.touches[0]; if (t) move(t); }, tEnd = (e) => { if (!e.touches.length) off(); };
    const root = document.documentElement, passive = { passive: true };
    const ev = [[window, "pointermove", pMove], [window, "pointerdown", pMove], [window, "pointerup", pUp], [window, "pointercancel", pOff],
      [window, "blur", off], [window, "axiom:auto", aMove], [root, "pointerleave", pOff], [window, "touchstart", tMove, passive], [window, "touchmove", tMove, passive],
      [window, "touchend", tEnd, passive], [window, "touchcancel", tEnd, passive]];
    ev.forEach(([el, n, fn, o]) => el.addEventListener(n, fn, o));
    return () => {
      removeEventListener("scroll", on);
      ev.forEach(([el, n, fn, o]) => el.removeEventListener(n, fn, o));
    };
  }, [invalidate]);
  const rate = useMemo(() => (matchMedia("(pointer: coarse)").matches ? 14 : 6), []); // لمس: بدون تأخیرِ اضافه
  const run = useRef(0), hp = useRef(0);
  useEffect(() => {
    const f = () => { run.current = RUN(); invalidate(); };
    f(); addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, [invalidate]);
  useFrame(({ camera, clock, size }, dt) => {
    if (!still) TIME.value = clock.elapsedTime;
    const R = run.current, v = Math.max(0, scrollY - R) / size.height;
    sc.current = still ? v : sc.current + (v - sc.current) * (1 - Math.exp(-rate * dt));
    const h = R > 0 ? THREE.MathUtils.clamp(scrollY / R, 0, 1) : 1; // پیشرفتِ هیرو
    hp.current = still ? h : hp.current + (h - hp.current) * (1 - Math.exp(-rate * dt));
    const e = hp.current * hp.current * (3 - 2 * hp.current);
    camera.position.set(0, -sc.current * SH, 10 + (1 - e) * HERO_ZOOM);
  });
  return (
    <>
      <color attach="background" args={["#02040f"]} />
      <Stars count={Math.round((low ? 260 : 600) * (pages + 2))} aspect={aspect} pages={pages} />
      {L.nebulae.map((n, i) => <Nebula low={low} key={i} p={at(n.u, n.v, n.z)} w={hh(n.z) * 3} seed={n.seed} />)}
      {L.trails.map((t, i) => (
        <Trail key={i} ph={t.ph} pts={[[-1.25, 0], [-0.35, 0.1], [0.5, -0.08], [1.3, 0.06 + t.dv]].map(([u, d]) => at(u, t.v + d, t.z))} />
      ))}
      {L.sprites.map((a, i) => {
        const q = a.q, r = (q.f ?? q.h / 941) * a.m * hh(a.z) * k, hw = hh(a.z) * aspect, wx = r * (q.w / q.h);
        // جسمی که به لبه‌ی صفحه می‌چسبد، لبه‌ی سخت‌ش همیشه بیرون از دید می‌ماند
        const x = q.hard === "l" ? -hw * 1.03 + wx : q.hard === "r" ? hw * 1.03 - wx : a.u * hw * 0.85;
        return <Sprite key={i} mask={mask} tex={texs[q.at]} q={q} r={r} p={[x, -(a.v - 0.5) * SH, a.z]} seed={i} live={!still} />;
      })}
      <MechEye pointer={POINTER} live={!still} p={[L.eye.u * hh(L.eye.z) * aspect * 0.85, -(L.eye.v - 0.5) * SH, L.eye.z]} r={(L.eye.f ?? EYE.size) * hh(L.eye.z) * k} />
    </>
  );
}

export default function Space3D() {
  const [env, setEnv] = useState(null), [pages, setPages] = useState(PAGES_MIN);
  useEffect(() => {
    const measure = () => setPages(Math.max(PAGES_MIN, Math.ceil((document.documentElement.scrollHeight - RUN()) / VH() - 0.01)));
    const ro = new ResizeObserver(measure);
    ro.observe(document.body); measure();
    addEventListener("resize", measure);
    setEnv({ low: innerWidth < 768 || (navigator.hardwareConcurrency || 4) <= 4, still: matchMedia("(prefers-reduced-motion: reduce)").matches });
    return () => { ro.disconnect(); removeEventListener("resize", measure); };
  }, []);
  return (
    <>
      {env && (
        <div className="space" aria-hidden="true">
          <Canvas resize={{ scroll: false }} dpr={env.low ? 1 : [1, 1.75]} frameloop={env.still ? "demand" : "always"} gl={{ antialias: !env.low }} camera={{ position: [0, 0, 10], fov: 45, near: 0.1, far: 90 }}>
            <World {...env} pages={pages} />
          </Canvas>
        </div>
      )}
      {/* ارتفاعِ اسکرول؛ وقتی محتوای سایت بلندتر شد، صحنه خودش بلندتر می‌شود */}
      <div className="track" style={{ height: `${PAGES_MIN * 100}vh` }} />
    </>
  );
}
