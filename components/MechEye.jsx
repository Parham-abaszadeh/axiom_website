"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { hh } from "./sceneLayout";
import { EYE } from "./config";

// چشم مکانیکی: یکی از اجسامِ صحنه، زیر لایه‌ی تیره. کلِ شکل با شیدر کشیده می‌شود. تنظیمات در EYE داخل config.js
// ترتیب نگاه: [جهت (۱- چپ، ۰ روبه‌رو، ۱ راست)، مکث به ثانیه]
const LOOK = [[0, 2.2], [-1, 1.7], [0, 1.1], [1, 1.7]];
const { damp, clamp, smoothstep } = THREE.MathUtils;
const _v = new THREE.Vector3();

const VERT = `varying vec2 p;void main(){p=(uv-.5)*3.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FRAG = `uniform float t,ap,rot,hov;uniform vec2 gaze,light;varying vec2 p;
#define IR .58
float ln(float d,float w,float e){return 1.-smoothstep(w-e,w+e,abs(d));}
void main(){
  float r=length(p),e=fwidth(p.x)*1.2;
  vec3 blue=vec3(.16,.55,1.),gold=vec3(1.,.75,.4);
  vec3 n=vec3(p,sqrt(max(1.-r*r,0.)));
  // محور نگاه
  vec3 f=vec3(sin(gaze.x)*cos(gaze.y),sin(gaze.y),cos(gaze.x)*cos(gaze.y));
  vec3 a=normalize(cross(vec3(0.,1.,0.),f)),b=cross(f,a);
  vec3 o=vec3(dot(n,a),dot(n,b),dot(n,f));
  // بدنه‌ی صیقلی؛ وقتی ماوس روی چشم است نور از سمت ماوس می‌آید
  vec3 Ld=normalize(mix(vec3(-.55,.6,.6),vec3(clamp(light,-1.4,1.4),.55),hov));
  float dif=max(dot(n,Ld),0.),spc=pow(max(dot(n,normalize(Ld+vec3(0.,0.,1.))),0.),60.);
  vec3 rf=reflect(vec3(0.,0.,-1.),n);
  float soft=(1.-smoothstep(0.,.15,abs(rf.y-.6)))*(1.-smoothstep(.2,.8,abs(rf.x+.2)));
  vec3 col=vec3(.03,.04,.07)+vec3(.12,.16,.26)*dif+blue*pow(1.-n.z,3.)*.8
    +vec3(.75,.84,1.)*(spc*.7+soft*.18)+gold*pow(max(dot(n,vec3(.7,-.65,.3)),0.),5.)*.22;
  float th=acos(clamp(o.z,-1.,1.)),ph=atan(o.y,o.x);
  float seam=max(ln(th-1.12,.008,e),ln(sin(1.5*(ph-1.5708))*.667*sin(th),.006,e)*step(1.12,th));
  col*=1.-.8*seam;
  col+=blue*ln(th-1.14,.003,e)*.45+gold*ln(th-.7,.007,e)*(.35+.6*dif+spc);
  // عنبیه‌ی گودرفته با دیافراگم
  vec3 v=vec3(a.z,b.z,f.z);
  vec2 q=(o.xy-v.xy*(o.z-cos(IR)+.06)/v.z)/sin(IR);
  float m=1.-smoothstep(IR-.006,IR+.01,th);
  float k=length(q),g=atan(q.y,q.x),seg=.7853982;
  float d=k*cos(mod(g+rot,seg)-seg*.5);
  vec3 c=mix(blue,vec3(.01,.03,.12),smoothstep(ap,.86,k));
  c*=.8+.2*sin(g*84.+sin(k*22.)*2.)*sin(g*31.-t*.6);
  c*=1.-.55*smoothstep(.43,.5,abs(fract((g+rot)/6.2831853*8.+k*1.3)-.5));
  c+=blue*(ln(k-.7,.006,e)*.9+ln(d-ap-.025,.012,e)*1.7);
  c=mix(c,vec3(.003,.005,.014),1.-smoothstep(ap-e,ap+e,d));
  c+=vec3(.55,.8,1.)*(exp(-k*k*700.)*1.8+exp(-k*k*90.)*.2);
  c=mix(c,vec3(.004,.006,.012),smoothstep(.86-e,.86+e,k));
  c+=gold*ln(k-.95,.028,e*1.5)*(.35+.65*dif+spc*2.);
  col=mix(col,c,m);
  vec2 h1=p-vec2(-.19,.21),h2=p-vec2(.17,-.18);
  col+=vec3(.85,.92,1.)*(exp(-dot(h1,h1)*260.)*.85+exp(-dot(h2,h2)*500.)*.3);
  float s=1.-smoothstep(1.-e,1.+e,r),halo=exp(-max(r-1.,0.)*11.)*.2;
  col=mix(blue,col,s);
  float alpha=mix(halo,1.,s);
  // حلقه‌ی مداریِ باریک: پشتش پنهان، جلویش از پایین رد می‌شود
  vec3 N=vec3(.2,.82,.54);
  vec3 w=vec3(p,-(N.x*p.x+N.y*p.y)/N.z);
  float rd=length(w)-1.34,re=fwidth(rd);
  float ring=(1.-smoothstep(.004,.004+re,abs(rd)))*max(step(1.,r),step(n.z,w.z));
  float glint=.45+.75*pow(fract(atan(w.z,w.x)/6.2831853+t*.07),12.);
  col=mix(col,gold*glint,ring);
  gl_FragColor=vec4(col,max(alpha,ring));
}`;

export default function MechEye({ p, r, live, pointer }) {
  const group = useRef(), mat = useRef();
  const s = useRef({ t: 0, i: 0, until: 2.2, x: 0, vx: 0, y: 0, ap: 0.34, h: 0, lx: 0, ly: 0, blink: 4 }).current;
  const uniforms = useMemo(() => ({
    t: { value: 0 }, ap: { value: 0.34 }, rot: { value: 0 }, hov: { value: 0 },
    gaze: { value: new THREE.Vector2() }, light: { value: new THREE.Vector2() },
  }), []);

  useFrame(({ camera, size }, delta) => {
    if (!live) return;
    const dt = Math.min(delta, 1 / 30), t = (s.t += dt), u = mat.current.uniforms; // باید روی خودِ متریال نوشت
    group.current.position.y = p[1] + Math.sin(t * 0.4) * 0.08; // شناوریِ آرام مثل بقیه
    // جای ماوس نسبت به چشم (۱ = لبه‌ی کره)
    _v.copy(group.current.position).project(camera);
    const hy = r / hh(p[2]), hx = hy / (size.width / size.height);
    const rx = (pointer.x - _v.x) / hx, ry = (pointer.y - _v.y) / hy;
    s.h = damp(s.h, pointer.on ? 1 - smoothstep(Math.hypot(rx, ry), 0.8, 1.4) : 0, 2.2, dt);
    s.lx = damp(s.lx, clamp(rx, -1.5, 1.5), 6, dt); s.ly = damp(s.ly, clamp(ry, -1.5, 1.5), 6, dt);
    if (t > s.until) { s.i = (s.i + 1) % LOOK.length; s.until = t + LOOK[s.i][1]; }
    const follow = EYE.followMouse && pointer.on;
    const tx = (follow ? clamp(rx * 0.4, -1, 1) : LOOK[s.i][0]) * EYE.turn, ty = follow ? clamp(ry * 0.4, -1, 1) * 0.3 : 0;
    s.vx += ((tx - s.x) * 60 - s.vx * 12) * dt; s.x += s.vx * dt; // حرکت سروویی با ترمز نرم
    s.y = damp(s.y, ty, 6, dt);
    // پلک‌زدنِ مکانیکی: دیافراگم لحظه‌ای بسته می‌شود
    const b = (t - s.blink) / 0.35;
    if (b > 1) s.blink = t + 3.5 + Math.random() * 4;
    s.ap = damp(s.ap, Math.abs(tx) > 0.05 ? 0.26 : 0.34, 6, dt);
    u.ap.value = s.ap * (1 - 0.92 * (b > 0 && b < 1 ? Math.sin(Math.PI * b) : 0));
    u.t.value = t; u.rot.value += dt * (0.12 + Math.abs(s.vx) * 0.8); u.hov.value = smoothstep(s.h, 0, 1);
    u.gaze.value.set(s.x, s.y); u.light.value.set(s.lx, s.ly);
  });

  return (
    <group ref={group} position={p}>
      {/* renderOrder: بعد از ستاره‌ها کشیده شود تا از پشتش دیده نشوند */}
      <mesh scale={[r * 3, r * 3, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
