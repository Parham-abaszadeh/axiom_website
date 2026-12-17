"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";

// [x, y, شعاع, عمق] روی پیکسل‌های space.jpg با اندازه‌ی ۱۶۷۲×۹۴۱ (عمق: ۰ دور، ۱ نزدیک)
const OBJECTS = [
  [190, 90, 240, 0.25], [1540, 200, 290, 0.15], [90, 960, 390, 0.9],
  [1340, 435, 205, 0.55], [1540, 690, 135, 0.8], [160, 515, 80, 0.62],
  [1055, 238, 62, 0.55], [1605, 192, 40, 0.5], [365, 493, 58, 0.45],
  [855, 665, 46, 0.4], [85, 290, 55, 0.42], [40, 625, 72, 0.75],
  [515, 217, 40, 0.22], [525, 408, 28, 0.25], [535, 752, 34, 0.35],
  [694, 772, 28, 0.3], [1136, 688, 30, 0.42], [1017, 527, 22, 0.35], [921, 295, 20, 0.28],
];
const target = new THREE.Vector2();

const vert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const frag = `
#define N ${OBJECTS.length}
uniform sampler2D map; uniform vec4 obj[N]; uniform vec2 mouse; uniform float time, aspect;
varying vec2 vUv;
const vec2 SIZE = vec2(1672., 941.);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }

// عمق هر نقطه + شناوریِ مستقلِ هر جسم و دور شدنِ ملایمش از نشانگر
void scene(vec2 p, vec2 cur, out float depth, out vec2 shift){
  depth = smoothstep(780., 941., p.y) * .5; shift = vec2(0.);
  for(int i = 0; i < N; i++){
    vec4 o = obj[i];
    float m = 1. - smoothstep(.85, 1.4, length(p - o.xy) / o.z);
    depth = mix(depth, o.w, m);
    if(o.z < 220.){
      float k = float(i); vec2 away = o.xy - cur;
      shift += m * (vec2(sin(time*.45 + k*2.1)*3., sin(time*.6 + k*1.3)*6.)
             + normalize(away + .001) * smoothstep(260., 0., length(away)) * 9.);
    }
  }
}

void main(){
  float ia = SIZE.x / SIZE.y;
  vec2 s = aspect > ia ? vec2(1., ia/aspect) : vec2(aspect/ia, 1.);
  // روی صفحه‌ی عمودی، با حرکت انگشت می‌شود چپ و راستِ صحنه را دید
  vec2 center = vec2(.5 + (aspect < 1. ? mouse.x*(.5 - s.x*.5) : 0.), .5);
  vec2 uv = (vUv - .5)*s*.95 + center;
  vec2 cu = mouse*.5*s*.95 + center;
  vec2 p = vec2(uv.x, 1. - uv.y)*SIZE, cur = vec2(cu.x, 1. - cu.y)*SIZE;
  vec2 par = vec2(mouse.x*28. + sin(time*.15)*6., -mouse.y*18. + cos(time*.12)*4.);

  vec2 q = p, sh; float d;
  for(int k = 0; k < 2; k++){ scene(q, cur, d, sh); q = p + par*(d - .25) - sh; }
  vec3 c = texture2D(map, vec2(q.x, SIZE.y - q.y)/SIZE).rgb;

  // نوری که روی خطوط طلایی حرکت می‌کند و تپش آرام سحابی
  float gold = smoothstep(.06, .4, c.r - c.b);
  float wave = pow(.5 + .5*sin(q.x*.011 + q.y*.006 - time*1.6), 8.);
  c += c * gold * (wave*.7 + .12*sin(time*1.3));
  c += vec3(0., .02, .07) * smoothstep(.1, .5, c.b - c.r) * (.5 + .5*sin(time*.5 + q.x*.004));

  // دو لایه غبار ستاره‌ای
  for(int L = 1; L < 3; L++){
    float l = float(L);
    vec2 g = (p + par*l*.9 + vec2(time*4.*l, -time*1.5*l)) / (46.*l);
    vec2 id = floor(g);
    vec2 f = fract(g) - .5 - (vec2(hash(id + 3.), hash(id + 7.)) - .5)*.7;
    c += vec3(.65,.75,1.) * step(.9, hash(id)) * smoothstep(.035, 0., length(f)) * (.35 + .3*sin(time*1.5 + hash(id)*40.));
  }
  gl_FragColor = vec4(c, 1.);
}`;

function Scene({ still }) {
  const map = useLoader(THREE.TextureLoader, "/space.jpg");
  const mat = useRef();
  const uniforms = useMemo(() => {
    map.minFilter = THREE.LinearFilter;
    map.generateMipmaps = false;
    return {
      map: { value: map }, obj: { value: OBJECTS.map((o) => new THREE.Vector4(...o)) },
      mouse: { value: new THREE.Vector2() }, time: { value: 0 }, aspect: { value: 1 },
    };
  }, [map]);
  useFrame(({ clock, size }, dt) => {
    const u = mat.current.uniforms;
    u.aspect.value = size.width / size.height;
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
  if (still === null) return null;
  return (
    <div className="space" aria-hidden="true">
      <Canvas dpr={[1, 2]} gl={{ antialias: false }} frameloop={still ? "demand" : "always"}>
        <Scene still={still} />
      </Canvas>
    </div>
  );
}
