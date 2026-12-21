"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { ATLAS } from "./spriteAtlas";
import { ATLASES2 } from "./spriteAtlas2";
import { layout, hh, SH } from "./sceneLayout"; // چیدمانِ بدون روی‌هم‌افتادن در sceneLayout.js

// دنیای سه‌بعدیِ پیوسته: دوربین با اسکرول در آن پایین می‌رود. تمام اجسام از روی نسبتِ صفحه چیده می‌شوند، پس روی هر اندازه‌ای (موبایل هم) در دیدند.
const PAGES_MIN = 11;
const scroll = { v: 0 }, TIME = { value: 0 };
const POINTER = { x: 0, y: 0, px: 0, py: 0, sp: 0, on: false }; // جای ماوس در مختصات صفحه (-۱ تا ۱) و سرعتش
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
// وقتی ماوس روی جسم می‌آید: برجسته می‌شود (نورِ برجسته‌نما از سمتِ ماوس)، به سمتِ ماوس می‌چرخد و بزرگ می‌شود،
// با فنرِ نرم کمی بالا و پایین می‌پرد و مثل ژله می‌لرزد
const HOVER = {
  pop: 0.1,       // چقدر موقعِ رفتنِ ماوس روی جسم بزرگ شود
  tilt: 0.38,     // چرخش به سمتِ ماوس (رادیان)
  shift: 0.12,    // کشیده شدن جسم به سمتِ ماوس (نسبت به اندازه‌اش)
  relief: 1,      // شدتِ برجسته‌نمایی (۰ = خاموش)
  jelly: 1,       // شدتِ لرزشِ ژله‌ای (۰ = خاموش)
  stiffness: 120, // سفتیِ فنر (بیشتر = سریع‌تر)
  damping: 10,    // میرایی (کمتر = بیشتر می‌پرد)
};

function Sprite({ tex, q, r, p, seed, live }) {
  const g = useDrift(p, 0.08), s = useRef(), m = useRef(), spin = useRef(0);
  const st = useRef({ h: 0, hv: 0, e: 0, dx: 0, dy: 0 }).current;
  const u = useMemo(() => ({
    map: { value: tex }, rect: { value: new THREE.Vector4(q.x / q.aw, 1 - (q.y + q.h) / q.ah, q.w / q.aw, q.h / q.ah) },
    ell: { value: q.hard || q.noEll ? 0 : 1 }, uI: { value: 1 },
    texel: { value: new THREE.Vector2(1 / q.aw, 1 / q.ah) }, hov: { value: 0 }, wob: { value: 0 }, light: { value: new THREE.Vector2() }, time: TIME,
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
      // فنرِ نرم: کمی از هدف رد می‌شود و برمی‌گردد، پس زنده و ژله‌ای حس می‌شود
      st.hv += (HOVER.stiffness * (target - st.h) - HOVER.damping * st.hv) * dt;
      st.h += st.hv * dt;
      st.e = Math.min(1, st.e + (Math.abs(st.hv) * 0.1 + Math.min(POINTER.sp, 5) * Math.max(st.h, 0) * 0.08) * dt) * Math.exp(-2.4 * dt);
      const sm = 1 - Math.exp(-9 * dt);
      st.dx += (THREE.MathUtils.clamp(rx, -1, 1) - st.dx) * sm; st.dy += (THREE.MathUtils.clamp(ry, -1, 1) - st.dy) * sm;
      const h = st.h, hc = THREE.MathUtils.clamp(h, 0, 1), jel = st.e * HOVER.jelly * Math.sin(t * 15) * 0.06, base = (1 + HOVER.pop * h) * (1 + 0.012 * hc * Math.sin(t * 2.6 + seed));
      m.current.rotation.set(-st.dy * HOVER.tilt * h * 0.9, st.dx * HOVER.tilt * h, 0);
      m.current.position.set(st.dx * r * (q.w / q.h) * HOVER.shift * h, st.dy * r * HOVER.shift * h, 0);
      m.current.scale.set(base * (1 + jel), base * (1 - jel), 1);
      const a = -(s.current?.rotation.z || 0), c = Math.cos(a), sn = Math.sin(a);
      u.light.value.set(st.dx * c - st.dy * sn, st.dx * sn + st.dy * c);
      u.hov.value = hc * HOVER.relief; u.wob.value = (st.e + 0.12 * hc) * HOVER.jelly; // حتی وقتی ماوس ثابت است، کمی زنده می‌ماند
      boost += 0.3 * hc;
    }
    u.uI.value = (1 + (q.pulse || 0) * Math.sin(t * 1.2 + seed * 3)) * boost;
    if (q.hard) return;
    spin.current += dt * (q.spin || 0);
    s.current.rotation.z = q.spin ? spin.current : Math.sin(t * 0.12 + seed) * 0.05;
    if (q.sway) o.position.x = p[0] + Math.sin(t * 0.07 + seed) * q.sway * r;
  });
  return (
    <group ref={g} position={p}>
      <group ref={m}>
        <group ref={s}>
          <mesh scale={[r * 2 * (q.w / q.h), r * 2, 1]}>
            <planeGeometry args={[1, 1]} />
            <shaderMaterial uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending}
              vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
              fragmentShader={`uniform sampler2D map;uniform vec4 rect;uniform vec2 texel,light;uniform float ell,uI,hov,wob,time;varying vec2 vUv;
                vec3 T(vec2 uv){return texture2D(map,rect.xy+uv*rect.zw).rgb;}
                float L(vec2 uv){return dot(T(uv),vec3(.3,.59,.11));}
                void main(){
                  vec2 uv=vUv;
                  uv+=wob*.014*vec2(sin(uv.y*9.+time*7.),cos(uv.x*9.+time*6.));
                  vec3 c=max(T(uv)-.035,0.)/.965;
                  float e=ell>.5?1.-smoothstep(.55,1.,length((vUv-.5)*2.)):1.;
                  float h=clamp(hov,0.,1.);
                  if(hov>.003){
                    vec2 s1=2.*texel/rect.zw,s2=6.*texel/rect.zw;
                    vec2 gr=vec2(L(uv+vec2(s1.x,0.))-L(uv-vec2(s1.x,0.)),L(uv+vec2(0.,s1.y))-L(uv-vec2(0.,s1.y)))
                           +.8*vec2(L(uv+vec2(s2.x,0.))-L(uv-vec2(s2.x,0.)),L(uv+vec2(0.,s2.y))-L(uv-vec2(0.,s2.y)));
                    vec3 n=normalize(vec3(-gr*6.,1.));
                    vec3 ld=normalize(vec3(light*.9,.6));
                    float dif=max(dot(n,ld),0.),spc=pow(max(dot(n,normalize(ld+vec3(0.,0.,1.))),0.),28.);
                    float k=smoothstep(.02,.25,dot(c,vec3(.33)));
                    c*=mix(1.,.3+dif*1.25,h*.95);
                    c+=vec3(1.,.82,.55)*spc*k*h*.8;
                  }
                  gl_FragColor=vec4(c*e*uI,1.);}`} />
          </mesh>
        </group>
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

function Nebula({ p, w, seed }) {
  return (
    <mesh position={p}>
      <planeGeometry args={[w, w * 0.7]} />
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{ time: TIME, seed: { value: seed } }}
        vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform float time,seed;varying vec2 vUv;${NOISE}void main(){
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
  useMemo(() => texs.forEach((t) => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }), [texs]);
  const qa = Math.max(0.3, Math.round(aspect * 10) / 10); // چیدمان به شکل صفحه بستگی دارد؛ برای جلوگیری از جابه‌جایی‌های ریز، گرد می‌شود
  const L = useMemo(() => layout(pages, qa), [pages, qa]);
  const at = (u, v, z) => [u * hh(z) * aspect * 0.9, -(v - 0.5) * SH, z];
  useEffect(() => {
    const on = () => { scroll.v = scrollY / innerHeight; invalidate(); };
    on(); addEventListener("scroll", on, { passive: true });
    const move = (e) => {
      POINTER.x = (e.clientX / innerWidth) * 2 - 1; POINTER.y = 1 - (e.clientY / innerHeight) * 2;
      if (!POINTER.on) { POINTER.px = POINTER.x; POINTER.py = POINTER.y; POINTER.sp = 0; }
      POINTER.on = true;
    };
    const off = () => { POINTER.on = false; };
    const up = (e) => e.pointerType !== "mouse" && off();
    addEventListener("pointermove", move); addEventListener("pointerdown", move); addEventListener("pointerup", up);
    addEventListener("pointercancel", off); addEventListener("blur", off); document.documentElement.addEventListener("pointerleave", off);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("pointermove", move); removeEventListener("pointerdown", move); removeEventListener("pointerup", up);
      removeEventListener("pointercancel", off); removeEventListener("blur", off); document.documentElement.removeEventListener("pointerleave", off);
    };
  }, [invalidate]);
  useFrame(({ camera, clock }, dt) => {
    if (!still) TIME.value = clock.elapsedTime;
    POINTER.sp += (Math.hypot(POINTER.x - POINTER.px, POINTER.y - POINTER.py) / Math.max(dt, 1e-3) - POINTER.sp) * 0.25;
    POINTER.px = POINTER.x; POINTER.py = POINTER.y;
    sc.current = still ? scroll.v : sc.current + (scroll.v - sc.current) * (1 - Math.exp(-6 * dt));
    camera.position.set(0, -sc.current * SH, 10);
  });
  return (
    <>
      <color attach="background" args={["#02040f"]} />
      <Stars count={Math.round((low ? 260 : 600) * (pages + 2))} aspect={aspect} pages={pages} />
      {L.nebulae.map((n, i) => <Nebula key={i} p={at(n.u, n.v, n.z)} w={hh(n.z) * 3} seed={n.seed} />)}
      {L.trails.map((t, i) => (
        <Trail key={i} ph={t.ph} pts={[[-1.25, 0], [-0.35, 0.1], [0.5, -0.08], [1.3, 0.06 + t.dv]].map(([u, d]) => at(u, t.v + d, t.z))} />
      ))}
      {L.sprites.map((a, i) => {
        const q = a.q, r = (q.f ?? q.h / 941) * a.m * hh(a.z) * k, hw = hh(a.z) * aspect, wx = r * (q.w / q.h);
        // جسمی که به لبه‌ی صفحه می‌چسبد، لبه‌ی سخت‌ش همیشه بیرون از دید می‌ماند
        const x = q.hard === "l" ? -hw * 1.03 + wx : q.hard === "r" ? hw * 1.03 - wx : a.u * hw * 0.85;
        return <Sprite key={i} tex={texs[q.at]} q={q} r={r} p={[x, -(a.v - 0.5) * SH, a.z]} seed={i} live={!still} />;
      })}
    </>
  );
}

export default function Space3D() {
  const [env, setEnv] = useState(null), [pages, setPages] = useState(PAGES_MIN);
  useEffect(() => {
    const measure = () => setPages(Math.max(PAGES_MIN, Math.ceil(document.documentElement.scrollHeight / innerHeight - 0.01)));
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
          <Canvas dpr={env.low ? 1 : [1, 1.75]} frameloop={env.still ? "demand" : "always"} gl={{ antialias: !env.low }} camera={{ position: [0, 0, 10], fov: 45, near: 0.1, far: 90 }}>
            <World {...env} pages={pages} />
          </Canvas>
        </div>
      )}
      {/* ارتفاعِ اسکرول؛ وقتی محتوای سایت بلندتر شد، صحنه خودش بلندتر می‌شود */}
      <div className="track" style={{ height: `${PAGES_MIN * 100}vh` }} />
    </>
  );
}
