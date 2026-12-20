"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { ATLAS, SPRITES } from "./spriteAtlas";
import { ATLASES2, SPRITES2 } from "./spriteAtlas2";

// همه‌ی اجسام: اطلس ۰ = بریده‌های عکس‌های اول، بقیه = ۲۰ جسمِ جدید
const ALL = [...SPRITES.map((q) => ({ ...q, at: 0, aw: ATLAS.w, ah: ATLAS.h })), ...SPRITES2.map((q) => ({ ...q, aw: ATLASES2[q.at].w, ah: ATLASES2[q.at].h, at: q.at + 1 }))];

// دنیای سه‌بعدیِ پیوسته: دوربین با اسکرول در آن پایین می‌رود. تمام اجسام از روی نسبتِ صفحه چیده می‌شوند، پس روی هر اندازه‌ای (موبایل هم) در دیدند.
const PAGES_MIN = 11, SH = 8.28; // SH: ارتفاعِ یک صفحه در عمق صفر
const hh = (z) => Math.tan(Math.PI / 8) * (10 - z); // نیم‌ارتفاع دید در عمق z
const scroll = { v: 0 }, TIME = { value: 0 };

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
function Sprite({ tex, q, r, p, seed }) {
  const g = useDrift(p, 0.08), spin = useRef(0);
  const u = useMemo(() => ({
    map: { value: tex }, rect: { value: new THREE.Vector4(q.x / q.aw, 1 - (q.y + q.h) / q.ah, q.w / q.aw, q.h / q.ah) },
    ell: { value: q.hard || q.noEll ? 0 : 1 }, uI: { value: 1 },
  }), [tex, q]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, o = g.current;
    u.uI.value = 1 + (q.pulse || 0) * Math.sin(t * 1.2 + seed * 3);
    if (q.hard) return;
    spin.current += dt * (q.spin || 0);
    o.rotation.z = q.spin ? spin.current : Math.sin(t * 0.12 + seed) * 0.05;
    if (q.sway) o.position.x = p[0] + Math.sin(t * 0.07 + seed) * q.sway * r;
  });
  return (
    <group ref={g} position={p}>
      <mesh scale={[r * 2 * (q.w / q.h), r * 2, 1]}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending}
          vertexShader={`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`uniform sampler2D map;uniform vec4 rect;uniform float ell,uI;varying vec2 vUv;void main(){
            vec3 c=texture2D(map,rect.xy+vUv*rect.zw).rgb;float e=ell>.5?1.-smoothstep(.55,1.,length((vUv-.5)*2.)):1.;
            gl_FragColor=vec4(max(c-.035,0.)/.965*e*uI,1.);}`} />
      </mesh>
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

// ───── چیدمان: برای هر «صفحه» از اسکرول، دو جسم بزرگ، دو جسم متوسط و چند جسم ریز ─────
const BIG = ALL.filter((q) => q.g === "big" && q.at > 0).concat(ALL.filter((q) => q.g === "hero"));
const MID = ALL.filter((q) => q.g === "mid" && q.at > 0).concat(ALL.filter((q) => q.g === "mid" && !q.at));
const SMALL = ALL.filter((q) => q.g === "small");
const STEP = 0.5; // فاصله‌ی عمودیِ دو جسم پشت‌سرهم (به واحد ارتفاع صفحه)؛ بیشتر = اجسام از هم دورتر
function layout(pages) {
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = (a, b) => a + r() * (b - a);
  const L = { sprites: [], trails: [], nebulae: [] };
  const add = (q, u, v, z, m) => L.sprites.push({ q, u, v, z, m });
  // خطِ راست و چپ برای اجسام بزرگ و متوسط، خطِ وسط فقط برای اجسام ریز: هیچ‌کدام روی هم نمی‌افتند
  let bi = 0, mi = 0, n = 0, bhV = -9;
  for (let v = 0.3; v < pages; v += STEP, n++) {
    const big = n % 2 === 0, q = big ? BIG[bi++ % BIG.length] : MID[mi++ % MID.length];
    if (q.k === "blackhole") bhV = v;
    add(q, [1, -1, -1, 1][n % 4] * o(0.6, 0.8), v, big ? o(-6, -3) : o(-3, -1), o(0.95, 1.1));
  }
  for (let k = 0; k < pages; k++) {
    for (let i = 0; i < 2; i++) { // دور سیاهچاله هیچ جسمی نیست
      const v = k + o(0, 1), q = SMALL[Math.floor(r() * SMALL.length)];
      if (Math.abs(v - bhV) > 0.8) add(q, o(-0.18, 0.18), v, o(-8, 2), o(0.8, 1.3));
    }
    L.nebulae.push({ u: o(-0.7, 0.7), v: k + o(0.2, 0.8), z: -o(18, 26), seed: k * 3.1 });
    const tv = k + o(0.25, 0.75), tr = { ph: r(), z: o(-5, 1), v: tv, dv: o(-0.25, 0.25) };
    if (Math.abs(tv - bhV) > 0.9) L.trails.push(tr);
  }
  return L;
}

function World({ low, still, pages }) {
  const aspect = useThree((s) => s.size.width / s.size.height), invalidate = useThree((s) => s.invalidate);
  const k = THREE.MathUtils.clamp(aspect / 1.2, 0.55, 1), sc = useRef(0);
  const texs = useLoader(THREE.TextureLoader, [ATLAS.src, ...ATLASES2.map((a) => a.src)]);
  useMemo(() => texs.forEach((t) => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }), [texs]);
  const L = useMemo(() => layout(pages), [pages]);
  const at = (u, v, z) => [u * hh(z) * aspect * 0.9, -(v - 0.5) * SH, z];
  useEffect(() => {
    const on = () => { scroll.v = scrollY / innerHeight; invalidate(); };
    on(); addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, [invalidate]);
  useFrame(({ camera, clock }, dt) => {
    if (!still) TIME.value = clock.elapsedTime;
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
        return <Sprite key={i} tex={texs[q.at]} q={q} r={r} p={[x, -(a.v - 0.5) * SH, a.z]} seed={i} />;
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
