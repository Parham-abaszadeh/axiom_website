"use client";
// شیشه‌ی سه‌بعدیِ پنل‌ها. محتوای برداری (DOM) با همین دوربین و همین تبدیل‌ها روی وجهِ جلو می‌نشیند.
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { HERO_STATE } from "./heroState";

const DEG = Math.PI / 180, W = 1516, H = 836, OX = 1000, OY = 400, DIST = 1400, R = 22;
const VERT = `varying vec3 vN, vW; varying vec2 vL; varying float vS;
void main() { vL = position.xy; vS = normal.z; vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const COMMON = `uniform vec2 size, hover; uniform float glow, time; varying vec3 vN, vW; varying vec2 vL; varying float vS;
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b + ${R}.; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ${R}.; }`;
const GLASS = COMMON + `
uniform sampler2D art;
vec2 uvOf(vec2 p) { return vec2(p.x / ${W}., 1. + p.y / ${H}.); }
vec3 env(vec3 r) { // سیاره (راست)، نورِ نرم (بالا)، مدارِ طلایی (پایین‌چپ)
  return vec3(.22,.58,1.) * pow(max(dot(r, normalize(vec3(.9,.2,.38))), 0.), 7.) * 1.4
    + vec3(.82,.92,1.) * pow(max(dot(r, normalize(vec3(-.32,.62,.72))), 0.), 38.)
    + vec3(1.,.7,.3) * pow(max(dot(r, normalize(vec3(-.75,-.6,.28))), 0.), 14.) * .9; }
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), bend = refract(-V, N, .69) + V;
  vec2 o = vec2(${OX}., -${OY}.), sc = o + (vW.xy - o) * ${DIST}. / (${DIST}. - vW.z);
  vec3 col = vec3(0.);
  for (int i = 0; i < 16; i++) { // شیشه‌ی مات + شکستِ نور
    float a = float(i) * 2.39996, r = 16. * sqrt((float(i) + .5) / 16.);
    col += textureLod(art, uvOf(sc + vec2(cos(a), sin(a)) * r + bend.xy * 104.), 2.).rgb;
  }
  col *= vec3(1. + bend.x * .25, 1., 1. - bend.x * .25) / 16.;
  vec2 n = vL / size; float sd = box(vL, size * .5), lit = smoothstep(-.6, .8, n.x + n.y);
  col = mix(col, vec3(.018,.06,.18), .46) + vec3(.08,.24,.6) * lit * .16;
  col += vec3(.25,.55,1.) * exp(sd / 30.) * .17;
  vec3 refl = env(reflect(-V, N));
  col += refl * (.1 + pow(1. - max(dot(N, V), 0.), 3.));
  col += vec3(.7,.86,1.) * smoothstep(-5., -1.5, sd) * (.12 + .6 * lit);
  col += vec3(.75,.87,1.) * .045 * smoothstep(-.004, .004, n.y + n.x * .55 - .2) * (.4 + n.y);
  col += vec3(.75,.88,1.) * exp(-pow((dot(n, vec2(.8,-.6)) - mod(time * .07, 3.) + 1.3) * 11., 2.)) * .07;
  col += vec3(.45,.7,1.) * glow * exp(-dot(n - hover, n - hover) * 16.) * .17;
  col = mix(col, vec3(.07,.2,.55) * (.6 + lit) + refl, (1. - smoothstep(.1, .85, vS)) * .85);
  gl_FragColor = vec4(col, .96);
}`;
const HALO = COMMON + `
void main() { float g = exp(-max(box(vL, size * .5), 0.) / 28.); g *= g;
  float s = exp(-max(box(vL - vec2(-24., -50.), size * .5 - 14.), 0.) / 40.);
  float ga = g * (.28 + .18 * glow);
  gl_FragColor = vec4(mix(vec3(0.,.01,.06), vec3(.18,.48,1.), ga / max(ga + s * .5, .001)), max(s * .5, ga)); }`;

function Panel({ it, i, art }) {
  const group = useRef(), state = useRef({ el: null, lift: 0 });
  const calm = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const { geo, halo, glass, u } = useMemo(() => {
    const x = it.w / 2, y = it.h / 2, s = new THREE.Shape(), q = Math.PI / 2;
    s.moveTo(-x + R, -y).absarc(x - R, -y + R, R, -q, 0).absarc(x - R, y - R, R, 0, q).absarc(-x + R, y - R, R, q, 2 * q).absarc(-x + R, -y + R, R, 2 * q, 3 * q);
    const e = new THREE.ExtrudeGeometry(s, { depth: 20, bevelSize: 6, bevelOffset: -6, bevelThickness: 6, bevelSegments: 8, curveSegments: 24 });
    e.translate(0, 0, -26);
    const u = { art: { value: art }, size: { value: new THREE.Vector2(it.w, it.h) }, hover: { value: new THREE.Vector2() }, glow: { value: 0 }, time: { value: i * 11 } };
    const make = (fragmentShader, extra) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: u, transparent: true, ...extra });
    return { geo: toCreasedNormals(e, 0.7), halo: make(HALO, { depthWrite: false }), glass: make(GLASS), u };
  }, [it, i, art]);

  useFrame(({ clock }, dt) => {
    const seen = HERO_STATE.p <= 0.99;
    group.current.visible = seen;
    if (!seen) return;
    const st = state.current, el = (st.el ||= document.querySelector(`.pw-${it.id}`));
    if (!el) return;
    const on = el.hasAttribute("data-h");
    st.lift = THREE.MathUtils.damp(st.lift, on ? 1 : 0, 2.2, dt);
    const dy = (calm ? 0 : Math.sin(clock.elapsedTime * 0.45 + i * 1.7) * 2.6) - 4 * st.lift, dz = 14 * st.lift;
    el.style.transform = `translate3d(0, ${dy}px, ${dz}px) rotateZ(8deg) rotateY(22deg) rotateX(2deg) scale(${it.s})`;
    group.current.position.set(it.cx, -(it.cy + dy), dz);
    u.glow.value = st.lift;
    if (!calm) u.time.value += dt;
    if (on) u.hover.value.set(parseFloat(el.style.getPropertyValue("--px")) / 100 - 0.5, 0.5 - parseFloat(el.style.getPropertyValue("--py")) / 100);
  });

  return (
    <group ref={group} position={[it.cx, -it.cy, 0]} rotation={[-2 * DEG, 22 * DEG, -8 * DEG, "ZYX"]} scale={it.s}>
      <mesh position={[0, 0, -34]} material={halo}><planeGeometry args={[it.w + 260, it.h + 260]} /></mesh>
      <mesh geometry={geo} material={glass} renderOrder={1} />
    </group>
  );
}

function Panels({ items }) {
  const art = useMemo(() => new THREE.TextureLoader().load("/hero/hero-desktop-1920.webp"), []);
  return items.map((it, i) => <Panel key={it.id} it={it} i={i} art={art} />);
}

export default function GlassPanels({ items }) {
  return (
    <Canvas style={{ position: "absolute", left: 0, top: 0, width: W, height: H, pointerEvents: "none" }}
      resize={{ offsetSize: true }} dpr={[1.5, 2]} camera={{ manual: true, position: [OX, -OY, DIST], rotation: [0, 0, 0] }}
      onCreated={({ camera }) => { // همان پرسپکتیوِ CSS: نقطه‌ی دید در (OX, OY)
        camera.projectionMatrix.makePerspective(-OX / DIST, (W - OX) / DIST, OY / DIST, (OY - H) / DIST, 1, 4000);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }}>
      <Panels items={items} />
    </Canvas>
  );
}
