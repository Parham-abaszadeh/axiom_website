"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EYE } from "./config";

// چشم مکانیکی: حلقه‌های چرخان، کره‌ی چشمی که نگاه می‌کند، دیافراگم و پلک فلزی. تنظیمات در EYE داخل config.js
const PI = Math.PI, OPEN = 0.72;
const MOUSE = { x: 0, y: 0, at: -1e9 };
// ترتیب نگاه: [جهت (۱- چپ، ۰ روبه‌رو، ۱ راست)، مکث به ثانیه]
const LOOK = [[0, 2.2], [-1, 1.7], [0, 1.1], [1, 1.7]];

const Metal = ({ color = "#2b3447", rough = 0.3, ...p }) => <meshStandardMaterial color={color} metalness={0.95} roughness={rough} {...p} />;
const Gold = () => <Metal color="#d9a447" rough={0.22} />;
const Steel = () => <Metal color="#97a4bd" rough={0.24} />;
const Glow = () => <meshBasicMaterial color="#3aa6ff" toneMapped={false} />;
const Torus = ({ r, t, arc = PI * 2, children, ...p }) => <mesh {...p}><torusGeometry args={[r, t, 12, 128, arc]} />{children}</mesh>;

const IRIS_V = `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const IRIS_F = `uniform float t,ap,rot;varying vec2 p;
float band(float x,float c,float w){return 1.-smoothstep(w*.5,w,abs(x-c));}
void main(){
  float r=length(p),a=atan(p.y,p.x),seg=6.2831853/9.;
  float d=r*cos(mod(a-rot,seg)-seg*.5);
  vec3 blue=vec3(.18,.62,1.),col=vec3(.008,.014,.03);
  float fib=.5+.5*sin(a*70.+sin(r*40.)*2.)*sin(a*23.-t*1.5);
  col+=blue*smoothstep(.235,.26,r)*(1.-smoothstep(.40,.46,r))*(.2+.9*fib*fib)*(1.2-(r-.26)*2.5);
  col+=blue*(1.8*band(r,.245,.008)+1.2*band(r,.455,.01));
  col+=vec3(1.,.76,.36)*band(r,.425,.012)*step(.5,fract((a/6.2831853+t*.06)*24.));
  if(r<.235){
    col=mix(vec3(.05,.07,.11),vec3(.17,.22,.33),smoothstep(ap,.235,r));
    for(int i=0;i<9;i++){
      float q=float(i)*seg+rot+seg*.5;vec2 n=vec2(cos(q),sin(q));
      if(dot(p,vec2(-n.y,n.x))>0.) col+=vec3(.22,.38,.6)*band(dot(p,n),ap,.005);
    }
    if(d<ap) col=blue*(exp(-r*r*900.)*2.5+exp(-r*r*120.)*.25);
    col+=blue*1.5*band(d,ap,.007);
  }
  gl_FragColor=vec4(col,1.);
}`;

function Model({ still }) {
  const rig = useRef(), ball = useRef(), up = useRef(), down = useRef(), ticks = useRef(), arcs = useRef(), beam = useRef(), iris = useRef();
  const s = useRef({ t: 0, i: 0, until: 2.2, x: 0, y: 0, vx: 0, vy: 0, blink: -9, next: 3 }).current;
  const uniforms = useMemo(() => ({ t: { value: 0 }, ap: { value: 0.135 }, rot: { value: 0 } }), []);

  useFrame((_, delta) => {
    if (still) return;
    const dt = Math.min(delta, 1 / 30), t = (s.t += dt); // زمانِ خودمان؛ با توقفِ رندر صفر نمی‌شود
    if (t > s.until) { s.i = (s.i + 1) % LOOK.length; s.until = t + LOOK[s.i][1]; }
    const mouse = EYE.followMouse && performance.now() - MOUSE.at < 2000;
    const tx = (mouse ? MOUSE.x : LOOK[s.i][0]) * EYE.turn, ty = mouse ? MOUSE.y * 0.28 : 0;
    // فنر میراشونده: حرکت سریعِ سروو با ترمز ظریف
    s.vx += ((tx - s.x) * 70 - s.vx * 13) * dt; s.x += s.vx * dt;
    s.vy += ((ty - s.y) * 70 - s.vy * 13) * dt; s.y += s.vy * dt;
    ball.current.rotation.set(s.y, s.x, 0);
    rig.current.rotation.set(s.y * 0.15, s.x * 0.18, 0);
    if (t > s.next) { s.blink = t; s.next = t + 3.5 + Math.random() * 4; }
    const b = (t - s.blink) / 0.32, open = OPEN * (1 - (b > 0 && b < 1 ? Math.sin(PI * b) : 0));
    up.current.rotation.x = -open; down.current.rotation.x = open;
    ticks.current.rotation.z += dt * 0.08;
    arcs.current.rotation.z -= dt * 0.14;
    beam.current.rotation.z += dt * 0.6;
    const u = iris.current.uniforms; // باید روی خودِ متریال نوشت
    u.t.value = t;
    u.rot.value += dt * (0.15 + Math.abs(s.vx) * 1.2);
    u.ap.value += ((Math.abs(tx) < 0.1 ? 0.135 : 0.085) + 0.008 * Math.sin(t * 2.2) - u.ap.value) * (1 - Math.exp(-6 * dt));
  });

  return (
    <group ref={rig}>
      <Torus r={1.2} t={0.085}><Metal /></Torus>
      <Torus r={1.31} t={0.014}><Gold /></Torus>
      <group ref={ticks}>
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * PI * 2;
          return (
            <mesh key={i} position={[1.42 * Math.cos(a), 1.42 * Math.sin(a), 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[i % 5 ? 0.05 : 0.11, 0.012, 0.03]} /><Steel />
            </mesh>
          );
        })}
      </group>
      <group ref={arcs}>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * PI * 2) / 3]}>
            <Torus r={1.6} t={0.045} arc={1.5}><Metal /></Torus>
            <Torus r={1.68} t={0.008} arc={1.5}><Gold /></Torus>
            <mesh position={[1.6, 0, 0.05]}><sphereGeometry args={[0.06, 20, 20]} /><Gold /></mesh>
          </group>
        ))}
      </group>
      <group ref={beam}><Torus r={1.51} t={0.007} arc={1.8}><Glow /></Torus></group>

      {/* کره‌ی چشم */}
      <group ref={ball}>
        <mesh rotation={[PI / 2, 0, 0]}>
          <sphereGeometry args={[1, 96, 64, 0, PI * 2, 0.55, PI - 0.55]} />
          <Metal color="#55627c" rough={0.28} />
        </mesh>
        {[[0.56, 0.035, Gold], [0.86, 0.01, Steel], [1.04, 0.007, Glow], [1.28, 0.018, Metal]].map(([a, t, M]) => (
          <Torus key={a} r={Math.sin(a) * 1.002} t={t} position={[0, 0, Math.cos(a) * 1.002]}><M /></Torus>
        ))}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <group key={k} rotation={[0, 0, (k * PI) / 3 + PI / 6]}>
            <Torus r={1.002} t={0.008} arc={1.15} rotation={[PI / 2, 0, PI / 2 + 0.55]}><Metal color="#080b12" /></Torus>
          </group>
        ))}
        <mesh position={[0, 0, 0.8]}><circleGeometry args={[0.54, 96]} /><meshBasicMaterial color="#02040a" /></mesh>
        <mesh position={[0, 0, 0.83]}>
          <circleGeometry args={[0.47, 128]} />
          <shaderMaterial ref={iris} uniforms={uniforms} vertexShader={IRIS_V} fragmentShader={IRIS_F} />
        </mesh>
        <Torus r={0.475} t={0.018} position={[0, 0, 0.845]}><Steel /></Torus>
        {/* عدسیِ شیشه‌ای: فقط بازتاب نور */}
        <mesh position={[0, 0, 0.362]} rotation={[PI / 2, 0, 0]}>
          <sphereGeometry args={[0.72, 64, 24, 0, PI * 2, 0, 0.807]} />
          <meshStandardMaterial color="#7f9ccc" metalness={1} roughness={0.04} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>

      {/* پلک‌ها */}
      {[1, -1].map((d) => (
        <group key={d} ref={d > 0 ? up : down} rotation={[-d * OPEN, 0, 0]}>
          <mesh rotation={[d > 0 ? 0 : PI, 0, 0]}>
            <sphereGeometry args={[1.1, 96, 32, 0, PI * 2, 0, PI / 2]} />
            <Metal side={THREE.DoubleSide} />
          </mesh>
          <Torus r={1.1} t={0.024} arc={PI} rotation={[PI / 2, 0, 0]}><Gold /></Torus>
          <Torus r={1.067} t={0.008} arc={PI} rotation={[PI / 2, 0, 0]} position={[0, d * 0.275, 0]}><Steel /></Torus>
        </group>
      ))}
    </group>
  );
}

export default function MechEye() {
  const box = useRef();
  const [st, setSt] = useState({ mounted: false, seen: true, still: false });
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setSt((v) => ({ ...v, mounted: true, still }));
    const io = new IntersectionObserver(([e]) => setSt((v) => ({ ...v, seen: e.isIntersecting })));
    io.observe(box.current);
    const move = (e) => { MOUSE.x = (e.clientX / innerWidth) * 2 - 1; MOUSE.y = (e.clientY / innerHeight) * 2 - 1; MOUSE.at = performance.now(); };
    addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); removeEventListener("pointermove", move); };
  }, []);

  return (
    <div ref={box} className={`eye${EYE.fixed ? " fixed" : ""}`} style={{ width: EYE.size }} aria-hidden="true">
      {st.mounted && (
        <Canvas dpr={[1, 1.75]} resize={{ scroll: false }} frameloop={st.still ? "demand" : st.seen ? "always" : "never"}
          camera={{ position: [0, 0, 7.6], fov: 30 }} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <ambientLight intensity={0.25} />
          <directionalLight position={[-3, 3, 4]} intensity={2.2} color="#ffd9a0" />
          <directionalLight position={[4, -1, 3]} intensity={2} color="#4f8dff" />
          <Environment resolution={256} frames={1}>
            <Lightformer intensity={3} position={[0, 4, 3]} scale={[6, 2, 1]} color="#cfe0ff" target={[0, 0, 0]} />
            <Lightformer intensity={2.5} position={[-5, -1, 2]} scale={[2, 5, 1]} color="#ffb257" target={[0, 0, 0]} />
            <Lightformer intensity={3} position={[5, 1, 1]} scale={[2, 5, 1]} color="#2f6bff" target={[0, 0, 0]} />
            <Lightformer form="ring" intensity={4} position={[1.5, 1.8, 5]} scale={0.8} color="#ffffff" target={[0, 0, 0]} />
          </Environment>
          <Model still={st.still} />
        </Canvas>
      )}
    </div>
  );
}
