"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";

const REF = 1672, MAXN = 24;
// هر پس‌زمینه: عکس + اندازه‌ی عرضش + اجسام [x, y, شعاع, عمق] به پیکسلِ خودِ عکس.
// شعاع منفی = جسم ثابت (سیاره، سحابی)، شعاع مثبت = شناور. عمق: ۰ دور، ۱ نزدیک.
const BACKGROUNDS = [
  { src: "/space.jpg", w: 1672, objects: [
    [190, 90, -240, 0.25], [1540, 200, -290, 0.15], [90, 960, -390, 0.9],
    [1340, 435, 205, 0.55], [1540, 690, 135, 0.8], [160, 515, 80, 0.62],
    [1055, 238, 62, 0.55], [1605, 192, 40, 0.5], [365, 493, 58, 0.45],
    [855, 665, 46, 0.4], [85, 290, 55, 0.42], [40, 625, 72, 0.75],
    [515, 217, 40, 0.22], [525, 408, 28, 0.25], [535, 752, 34, 0.35],
    [694, 772, 28, 0.3], [1136, 688, 30, 0.42], [1017, 527, 22, 0.35], [921, 295, 20, 0.28] ] },
  { src: "/space2.jpg", w: 1508, objects: [
    [170, -5, -330, 0.2], [500, 600, -260, 0.4], [820, 650, -220, 0.4], [1150, 610, -260, 0.4],
    [1080, 345, -130, 0.1], [300, 1000, -400, 0.9], [626, 163, 45, 0.4], [1292, 415, 150, 0.45],
    [951, 587, 22, 0.4], [290, 565, 150, 0.75], [1415, 672, 60, 0.7] ] },
];
const PAD = new THREE.Vector4(-9999, -9999, -1, 0);
const OBJS = BACKGROUNDS.map(({ w, objects }) => Array.from({ length: MAXN }, (_, i) => {
  const o = objects[i], k = REF / w;
  return o ? new THREE.Vector4(o[0] * k, o[1] * k, o[2] * k, o[3]) : PAD;
}));
const scrollP = { v: 0 };
const target = new THREE.Vector2();

const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const frag = `
#define N ${MAXN}
uniform sampler2D mapA, mapB; uniform vec4 obj[${MAXN * 2}]; uniform vec2 mouse; uniform float time, aspect, mixT;
varying vec2 vUv;
const vec2 SIZE = vec2(1672., 941.);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
vec2 par(){ return vec2(mouse.x*28. + sin(time*.15)*6., -mouse.y*18. + cos(time*.12)*4.); }

// نگاشت پیکسل صفحه به پیکسل عکس (cover) + محل نشانگر در عکس
vec2 view(float sc, out vec2 cur){
  float ia = SIZE.x / SIZE.y;
  vec2 s = aspect > ia ? vec2(1., ia/aspect) : vec2(aspect/ia, 1.);
  // روی صفحه‌ی عمودی، با حرکت انگشت می‌شود چپ و راستِ صحنه را دید
  vec2 center = vec2(.5 + (aspect < 1. ? mouse.x*(.5 - s.x*.5) : 0.), .5), k = s*.95*sc;
  vec2 uv = (vUv - .5)*k + center, cu = mouse*.5*k + center;
  cur = vec2(cu.x, 1. - cu.y)*SIZE;
  return vec2(uv.x, 1. - uv.y)*SIZE;
}

// عمق هر نقطه + شناوریِ مستقلِ هر جسم و دور شدنِ ملایمش از نشانگر
void scene(int base, vec2 p, vec2 cur, out float depth, out vec2 shift){
  depth = smoothstep(780., 941., p.y) * .5; shift = vec2(0.);
  for(int i = 0; i < N; i++){
    vec4 o = obj[base + i];
    float m = 1. - smoothstep(.85, 1.4, length(p - o.xy) / abs(o.z));
    depth = mix(depth, o.w, m);
    if(o.z > 0.){
      float k = float(base + i); vec2 away = o.xy - cur;
      shift += m * (vec2(sin(time*.45 + k*2.1)*3., sin(time*.6 + k*1.3)*6.)
             + normalize(away + .001) * smoothstep(260., 0., length(away)) * 9.);
    }
  }
}

vec3 layer(sampler2D tex, int base, float sc){
  vec2 cur, sh, p = view(sc, cur), pr = par(), q = p; float d;
  for(int k = 0; k < 2; k++){ scene(base, q, cur, d, sh); q = p + pr*(d - .25) - sh; }
  vec3 c = texture2D(tex, vec2(q.x, SIZE.y - q.y)/SIZE).rgb;
  // نوری که روی خطوط طلایی حرکت می‌کند و تپش آرام سحابی
  float gold = smoothstep(.06, .4, c.r - c.b);
  float wave = pow(.5 + .5*sin(q.x*.011 + q.y*.006 - time*1.6), 8.);
  c += c * gold * (wave*.7 + .12*sin(time*1.3));
  c += vec3(0., .02, .07) * smoothstep(.1, .5, c.b - c.r) * (.5 + .5*sin(time*.5 + q.x*.004));
  return c;
}

void main(){
  vec3 c = vec3(0.);
  // گذار بین دو پس‌زمینه: محو شدن همراه با زوم (حس عبور از میان صحنه)
  if(mixT < .999) c = layer(mapA, 0, 1. - .35*mixT);
  if(mixT > .001) c = mix(c, layer(mapB, N, .65 + .35*mixT), smoothstep(0., 1., mixT));
  vec2 cur, p = view(1., cur), pr = par();
  for(int L = 1; L < 3; L++){ // دو لایه غبار ستاره‌ای
    float l = float(L);
    vec2 g = (p + pr*l*.9 + vec2(time*4.*l, -time*1.5*l)) / (46.*l), id = floor(g);
    vec2 f = fract(g) - .5 - (vec2(hash(id + 3.), hash(id + 7.)) - .5)*.7;
    c += vec3(.65,.75,1.) * step(.9, hash(id)) * smoothstep(.035, 0., length(f)) * (.35 + .3*sin(time*1.5 + hash(id)*40.));
  }
  gl_FragColor = vec4(c, 1.);
}`;

function Scene({ still }) {
  const maps = useLoader(THREE.TextureLoader, BACKGROUNDS.map((b) => b.src));
  const invalidate = useThree((s) => s.invalidate);
  const mat = useRef(), st = useRef({ sp: 0, idx: -1 });
  const uniforms = useMemo(() => {
    maps.forEach((m) => { m.minFilter = THREE.LinearFilter; m.generateMipmaps = false; });
    return {
      mapA: { value: maps[0] }, mapB: { value: maps[Math.min(1, maps.length - 1)] },
      obj: { value: Array.from({ length: MAXN * 2 }, () => new THREE.Vector4()) },
      mouse: { value: new THREE.Vector2() }, time: { value: 0 }, aspect: { value: 1 }, mixT: { value: 0 },
    };
  }, [maps]);
  useEffect(() => { // پیشرفت اسکرول (۰ تا ۱)
    const on = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      scrollP.v = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0;
      invalidate();
    };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [invalidate]);
  useFrame(({ clock, size }, dt) => {
    const u = mat.current.uniforms, s = st.current, n = maps.length;
    u.aspect.value = size.width / size.height;
    s.sp = still ? scrollP.v : s.sp + (scrollP.v - s.sp) * (1 - Math.exp(-4 * dt));
    const f = s.sp * (n - 1), i = Math.min(Math.floor(f), Math.max(n - 2, 0)), j = Math.min(i + 1, n - 1);
    const t = Math.min(1, Math.max(0, (f - i - 0.3) / 0.4));
    u.mixT.value = n > 1 ? t * t * (3 - 2 * t) : 0;
    if (i !== s.idx) {
      s.idx = i; u.mapA.value = maps[i]; u.mapB.value = maps[j];
      for (let k = 0; k < MAXN; k++) { u.obj.value[k].copy(OBJS[i][k]); u.obj.value[MAXN + k].copy(OBJS[j][k]); }
    }
    if (still) return;
    u.time.value = clock.elapsedTime;
    u.mouse.value.lerp(target, 1 - Math.exp(-2.5 * dt));
  });
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={vert} fragmentShader={frag} />
    </mesh>
  );
}

export default function Space3D() {
  const [still, setStill] = useState(null);
  useEffect(() => {
    const move = (e) => target.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    addEventListener("pointermove", move);
    addEventListener("pointerdown", move);
    setStill(matchMedia("(prefers-reduced-motion: reduce)").matches);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerdown", move); };
  }, []);
  return (
    <>
      {still !== null && (
        <div className="space" aria-hidden="true">
          <Canvas dpr={[1, 2]} gl={{ antialias: false }} frameloop={still ? "demand" : "always"}>
            <Scene still={still} />
          </Canvas>
        </div>
      )}
      {/* ارتفاعِ اسکرول: هر پس‌زمینه یک صفحه. محتوای سایت را روی همین بگذارید */}
      <div className="track" style={{ height: `${BACKGROUNDS.length * 100}vh` }} />
    </>
  );
}
