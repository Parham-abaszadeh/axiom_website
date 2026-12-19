"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// دنیای سه‌بعدیِ پیوسته: دوربین با اسکرول در آن پایین می‌رود. تمام اجسام از روی نسبتِ صفحه چیده می‌شوند، پس روی هر اندازه‌ای (موبایل هم) در دیدند.
const PAGES_MIN = 4, SH = 8.28; // SH: ارتفاعِ یک صفحه در عمق صفر
const hh = (z) => Math.tan(Math.PI / 8) * (10 - z); // نیم‌ارتفاع دید در عمق z
const scroll = { v: 0 }, TIME = { value: 0 };

const NOISE = `float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),
mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*n3(p);p=p*2.1+3.7;a*=.5;}return s;}`;
const LIGHT = `vec3(.55,.4,.7)`;

// ───── سیاره (سایه‌زن + جوّ آبی + شهرهای طلایی روی سمت تاریک + حلقه) ─────
const vertP = `varying vec3 vP,vWN,vWP;void main(){vP=position;vWN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const planetFrag = `uniform float uSeed;varying vec3 vP,vWN,vWP;${NOISE}
void main(){
  vec3 N0=normalize(vWN),V=normalize(cameraPosition-vWP),L=normalize(${LIGHT});
  vec3 q=normalize(vP)*2.6+uSeed*7.;
  float c=fbm(q),e=.025;
  vec3 g=vec3(fbm(q+vec3(e,0.,0.)),fbm(q+vec3(0.,e,0.)),fbm(q+vec3(0.,0.,e)))-c;
  vec3 N=normalize(N0-4.*(g-N0*dot(g,N0)));
  float dl=dot(N0,L),lit=smoothstep(-.05,.8,dot(N,L));
  vec3 base=mix(vec3(.01,.016,.034),vec3(.075,.095,.17),smoothstep(.35,.7,c));
  vec3 col=base*(.03+lit*3.4)+vec3(.25,.5,1.)*pow(1.-max(dot(N0,V),0.),4.)*smoothstep(0.,.6,dl)*1.1;
  float net=smoothstep(.03,.0,abs(fbm(q*7.+3.)-.5))*smoothstep(.42,.58,c)*(1.-smoothstep(-.05,.25,dl));
  col+=vec3(1.,.6,.22)*(net+step(.92,n3(normalize(vP)*150.+uSeed))*.5)*(1.-smoothstep(-.05,.25,dl))*1.5;
  gl_FragColor=vec4(col,1.);
}`;
const atmoFrag = `varying vec3 vP,vWN,vWP;void main(){
  vec3 N=normalize(vWN),V=normalize(cameraPosition-vWP);
  float f=pow(1.-max(dot(N,V),0.),6.),lit=.12+.88*smoothstep(-.2,.7,dot(N,normalize(${LIGHT})));
  gl_FragColor=vec4(vec3(.15,.42,1.)*f*lit*.4,1.);}`;
const ringV = `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const ringF = `uniform vec2 uR;varying vec3 vP;void main(){
  float t=(length(vP.xy)-uR.x)/(uR.y-uR.x),b=.5+.5*sin(t*48.+sin(t*7.)*2.);
  float a=smoothstep(0.,.15,t)*smoothstep(1.,.7,t)*(.04+.3*pow(b,3.));
  gl_FragColor=vec4(mix(vec3(.5,.45,.6),vec3(1.,.78,.45),b),a);}`;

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

function Flare({ pos }) {
  const g = useMemo(() => { const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); return b; }, [pos]);
  const u = useMemo(() => ({ time: TIME, px: { value: Math.min(devicePixelRatio, 2) } }), []);
  return (
    <points geometry={g} frustumCulled={false}>
      <shaderMaterial uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        vertexShader={`uniform float px;void main(){gl_PointSize=110.*px;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
        fragmentShader={`uniform float time;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);
          float a=(exp(-d*16.)*.9+max(exp(-abs(c.x)*70.)*exp(-abs(c.y)*5.),exp(-abs(c.y)*70.)*exp(-abs(c.x)*5.))*.7)*(.85+.15*sin(time*1.7));
          gl_FragColor=vec4(vec3(1.,.78,.45)*a,1.);}`} />
    </points>
  );
}

function Planet({ p, r, seed, ring, flare }) {
  const g = useDrift(p, 0.1, 0.3), body = useRef();
  const u = useMemo(() => ({ uSeed: { value: seed } }), [seed]);
  const ru = useMemo(() => ({ uR: { value: new THREE.Vector2(r * 1.45, r * 2.4) } }), [r]);
  useFrame((_, dt) => { body.current.rotation.y += dt * 0.03; });
  return (
    <group ref={g} position={p}>
      <mesh ref={body} rotation={[0.3, 0, 0.3]}>
        <sphereGeometry args={[r, 64, 48]} />
        <shaderMaterial uniforms={u} vertexShader={vertP} fragmentShader={planetFrag} />
      </mesh>
      <mesh scale={1.07}>
        <sphereGeometry args={[r, 48, 32]} />
        <shaderMaterial vertexShader={vertP} fragmentShader={atmoFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {flare && <Flare pos={[r * 0.78, r * 0.58, r * 0.1]} />}
      {ring && (
        <mesh rotation={[1.25, 0.15, 0.3]}>
          <ringGeometry args={[r * 1.45, r * 2.4, 160]} />
          <shaderMaterial uniforms={ru} vertexShader={ringV} fragmentShader={ringF} transparent side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

// ───── ساختار هندسیِ تکه‌تکه با درزهای طلایی ─────
const BOX = new RoundedBoxGeometry(1, 1, 1, 3, 0.1);
const CELLS = [...Array(27).keys()].filter((k) => k !== 13).map((k) =>
  new THREE.Vector3((k % 3) - 1, (Math.floor(k / 3) % 3) - 1, Math.floor(k / 9) - 1).multiplyScalar(0.7));
const METAL = new THREE.MeshStandardMaterial({ color: "#1a2a52", metalness: 0.95, roughness: 0.16, envMapIntensity: 2.4, emissive: "#050a18" });
const EDGES = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
const EDGE_MAT = new THREE.LineBasicMaterial({ color: "#ffb85c", transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending });
const CORE = new THREE.MeshBasicMaterial({ color: "#ffb85c" });

function Structure({ p, r }) {
  const g = useDrift(p, 0.14, 0.35), parts = useRef();
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, q = parts.current;
    q.rotation.y += dt * 0.08; q.rotation.x += dt * 0.03;
    q.children.forEach((c, k) => c.userData.h && c.position.copy(c.userData.h).multiplyScalar(1 + Math.sin(t * 0.6 + k) * 0.05));
  });
  return (
    <group ref={g} position={p} scale={r / 1.05}>
      <group ref={parts} rotation={[0.5, 0.7, 0.15]}>
        {CELLS.map((c, k) => <mesh key={k} geometry={BOX} material={METAL} position={c} userData={{ h: c }} scale={0.52 + ((k * 37) % 17) / 100}>{k % 3 === 0 && <lineSegments geometry={EDGES} material={EDGE_MAT} scale={1.002} />}</mesh>)}
        <mesh geometry={BOX} material={CORE} scale={0.95} />
      </group>
      {[[2.4, [1.35, 0.1, 0.3], 0.14], [3, [1.1, -0.4, 0.1], -0.1]].map(([s, t, v], i) => <OrbitRing key={i} r={s} tilt={t} speed={v} ph={i * 0.4} />)}
    </group>
  );
}

// ───── سنگ‌ها (رگه‌های طلایی) و گوی‌های فلزی: instancing ─────
const ROCK_GEO = new THREE.IcosahedronGeometry(1, 3), ORB_GEO = new THREE.SphereGeometry(1, 40, 32);
const rockV = `${NOISE}varying vec3 vO,vWP;varying float vS;void main(){
  mat4 im=instanceMatrix;float seed=im[3].x*3.1+im[3].y*1.7;vS=seed;
  float d=fbm(position*1.5+seed)*1.1+(1.-abs(n3(position*3.+seed)*2.-1.))*.25;
  vec3 p=position*(.55+d*.75);vO=p;vec4 w=modelMatrix*im*vec4(p,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const rockF = `${NOISE}varying vec3 vO,vWP;varying float vS;void main(){
  vec3 N=normalize(cross(dFdx(vWP),dFdy(vWP))),V=normalize(cameraPosition-vWP),L=normalize(${LIGHT});
  if(dot(N,V)<0.)N=-N;
  float vein=smoothstep(.02,.0,abs(fbm(vO*2.2+vS)-.5)),lit=max(dot(N,L),0.),fr=pow(1.-max(dot(N,V),0.),2.5);
  vec3 col=vec3(.025,.035,.075)*(.25+lit*2.8)+vec3(.05,.15,.5)*fr*.7+vec3(.9,.55,.2)*pow(max(dot(reflect(-L,N),V),0.),12.)*.35*lit;
  gl_FragColor=vec4(col+vec3(1.,.62,.2)*vein*1.5,1.);}`;

function Swarm({ items, geo, spin = 0.1, children }) {
  const ref = useRef(), o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    items.forEach((it, i) => {
      o.position.set(it.p[0], it.p[1] + Math.sin(t * 0.4 + i * 2.1) * 0.1, it.p[2]);
      o.rotation.set(t * spin * it.a + i, t * spin + i * 1.3, i);
      o.scale.set(it.r * it.sx, it.r * it.sy, it.r);
      o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={items.length} ref={ref} args={[geo, undefined, items.length]} frustumCulled={false}>{children}</instancedMesh>;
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

// ───── چیدمان: برای هر «صفحه» از اسکرول، یک مجموعه‌ی ثابت ─────
function layout(pages) {
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, o = (a, b) => a + r() * (b - a);
  const L = { planets: [], structs: [], orbs: [], rocks: [], trails: [], nebulae: [] };
  for (let k = 0; k < pages; k++) {
    const side = k % 2 ? -1 : 1, h = k % 3;
    if (h === 0) L.planets.push({ u: side * 0.55, v: k + 0.5, z: -4, f: 0.34, seed: k + 1, ring: true });
    if (h === 1) L.structs.push({ u: side * 0.5, v: k + 0.5, z: 0, f: 0.36 });
    if (h === 2) L.planets.push({ u: -side * 0.6, v: k + 0.4, z: -9, f: 0.5, seed: k + 5 });
    L.planets.push({ u: -side * o(0.45, 0.85), v: k + o(0.6, 0.95), z: o(-12, -6), f: o(0.07, 0.12), seed: k + 20 });
    L.nebulae.push({ u: o(-0.7, 0.7), v: k + o(0.2, 0.8), z: -o(18, 26), seed: k * 3.1 });
    L.trails.push({ ph: r(), z: o(-5, 1), v: k + o(0.25, 0.75), dv: o(-0.25, 0.25) });
    for (let i = 0; i < 3; i++) L.orbs.push({ u: o(-0.9, 0.9), v: k + o(0, 1), z: o(-3, 3), f: o(0.025, 0.05), sx: 1, sy: 1, a: 1 });
    for (let i = 0; i < 3; i++) L.rocks.push({ u: o(-0.95, 0.95), v: k + o(0, 1), z: o(-4, 3), f: o(0.05, 0.1), sx: o(0.8, 1.4), sy: o(0.6, 1.1), a: o(0.5, 1.5) });
  }
  return L;
}

function World({ low, still, pages }) {
  const aspect = useThree((s) => s.size.width / s.size.height), invalidate = useThree((s) => s.invalidate);
  const k = THREE.MathUtils.clamp(aspect / 1.2, 0.55, 1), sc = useRef(0);
  const L = useMemo(() => layout(pages), [pages]);
  const at = (u, v, z) => [u * hh(z) * aspect * 0.9, -(v - 0.5) * SH, z], R = (f, z) => f * hh(z) * k;
  const place = (a) => ({ ...a, p: at(a.u, a.v, a.z), r: R(a.f, a.z) });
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
  const orbs = L.orbs.map(place), rocks = L.rocks.map(place);
  return (
    <>
      <color attach="background" args={["#02040f"]} />
      <Stars count={Math.round((low ? 260 : 600) * (pages + 2))} aspect={aspect} pages={pages} />
      {L.nebulae.map((n, i) => <Nebula key={i} p={at(n.u, n.v, n.z)} w={hh(n.z) * 3} seed={n.seed} />)}
      {L.planets.map((a, i) => { const q = place(a); return <Planet key={i} p={q.p} r={q.r} seed={a.seed} ring={a.ring} flare={a.f >= 0.3} />; })}
      {L.structs.map((a, i) => { const q = place(a); return <Structure key={i} p={q.p} r={q.r} />; })}
      {L.trails.map((t, i) => (
        <Trail key={i} ph={t.ph} pts={[[-1.25, 0], [-0.35, 0.1], [0.5, -0.08], [1.3, 0.06 + t.dv]].map(([u, d]) => at(u, t.v + d, t.z))} />
      ))}
      <Swarm items={rocks} geo={ROCK_GEO}><shaderMaterial vertexShader={rockV} fragmentShader={rockF} /></Swarm>
      <Swarm items={orbs} geo={ORB_GEO} spin={0.3}><meshStandardMaterial color="#a9bce8" metalness={1} roughness={0.07} envMapIntensity={1.6} /></Swarm>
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
            <ambientLight color="#2a4590" intensity={1.2} />
            <directionalLight position={[6, 4, 6]} color="#ffb85c" intensity={2.2} />
            <directionalLight position={[-6, 2, -3]} color="#4f7dff" intensity={1.6} />
            <Environment resolution={256} frames={1}>
              <Lightformer position={[5, 2, -3]} scale={[2, 8, 1]} color="#4f7dff" intensity={5} />
              <Lightformer position={[-5, -1, 2]} scale={[1, 5, 1]} color="#ffb85c" intensity={4} />
              <Lightformer position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} color="#9fbaff" intensity={3} />
              <Lightformer position={[-3, 3, 8]} scale={[10, 3, 1]} color="#3b5fc0" intensity={3} />
            </Environment>
            <World {...env} pages={pages} />
          </Canvas>
        </div>
      )}
      {/* ارتفاعِ اسکرول؛ وقتی محتوای سایت بلندتر شد، صحنه خودش بلندتر می‌شود */}
      <div className="track" style={{ height: `${PAGES_MIN * 100}vh` }} />
    </>
  );
}
