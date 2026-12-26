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
#define IR .56
#define TAU 6.2831853
float hs(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float ln(float d,float w,float e){return 1.-smoothstep(max(w-e,0.),w+e,abs(d));}
// محیط بازتاب: نور طلایی از راست، آبی از چپ، نوار نرم بالا
vec3 env(vec3 d){
  float k=pow(max(dot(d,normalize(vec3(.7,.5,.45))),0.),14.),s=pow(max(dot(d,normalize(vec3(-.85,.1,.4))),0.),6.);
  float h=exp(-pow((d.y-.55-.15*d.x*d.x)*8.,2.))*(1.-smoothstep(.2,.9,abs(d.x+.15)));
  return vec3(.01,.015,.04)+vec3(1.,.66,.28)*k*1.6+vec3(.1,.38,1.)*s*1.1+vec3(.7,.8,1.)*h*.5+vec3(.05,.09,.2)*smoothstep(-.6,.8,d.y);
}
vec3 metal(vec3 n,vec3 L,vec3 tint,float g){
  vec3 rf=reflect(vec3(0.,0.,-1.),n);
  return tint*(.08+.35*max(dot(n,L),0.)+env(rf)*1.3)+mix(tint,vec3(1.),.4)*pow(max(dot(rf,L),0.),g)*.8;
}
void main(){
  float r=length(p),e=fwidth(p.x)*1.1;
  vec3 blue=vec3(.12,.5,1.),gold=vec3(1.,.68,.3),steel=vec3(.17,.22,.36);
  vec3 n=vec3(p,sqrt(max(1.-r*r,0.)));
  vec3 f=vec3(sin(gaze.x)*cos(gaze.y),sin(gaze.y),cos(gaze.x)*cos(gaze.y));
  vec3 a=normalize(cross(vec3(0.,1.,0.),f)),b=cross(f,a),o=vec3(dot(n,a),dot(n,b),dot(n,f));
  vec3 L=normalize(mix(vec3(.6,.55,.55),vec3(clamp(light,-1.4,1.4),.6),hov));
  float th=acos(clamp(o.z,-1.,1.)),ph=atan(o.y,o.x+1e-5);
  // زره‌ی چندتکه با شیار، لبه‌ی پخ و خطوط مدار
  float band=step(.78,th)+step(1.14,th)+step(1.62,th),cnt=4.+2.*band;
  float sec=ph/TAU*cnt+band*.37;
  vec2 id=vec2(mod(floor(sec),cnt),band);
  float gap=min((.5-abs(fract(sec)-.5))*TAU/cnt*sin(th),min(abs(th-.78),min(abs(th-1.14),abs(th-1.62))));
  vec3 np=normalize(n+.22*(vec3(hs(id),hs(id+7.),.5)-.5));
  vec3 col=metal(np,L,steel*(.6+.7*hs(id+3.)),40.)*(.85+.3*ns(vec2(th*110.,ph*5.)));
  col+=gold*.22*ln(fract(th*13.)-.5,.05,e*13.)*step(.66,hs(floor(vec2(ph*7.,th*13.))));
  col*=1.-.92*ln(gap,.008,e);
  col+=(vec3(.25,.4,.8)+env(reflect(vec3(0.,0.,-1.),n)))*ln(gap-.018,.004,e)*.5;
  col=mix(col,metal(n,L,gold,50.),max(ln(th-.78,.016,e),ln(th-1.14,.01,e)));
  float sl=ph/TAU*18.,on=step(.6,hs(vec2(mod(floor(sl),18.),3.))),pl=.8+.2*sin(t*2.+floor(sl));
  col+=(vec3(.45,.75,1.)*ln(th-1.38,.02,e)*ln(fract(sl)-.5,.34,e*3.)*1.3+blue*exp(-abs(th-1.38)*18.)*.35)*on*pl;
  col+=blue*pow(1.-n.z,2.5)*.55;
  // قاب گرد و برجسته‌ی لنز
  float bz=(th-IR)/(.74-IR);
  if(bz>0.&&bz<1.){
    vec3 rad=normalize(n-f*dot(n,f));
    vec3 nb=normalize(n-rad*cos(bz*3.14159)*.95);
    float mid=step(.3,bz)*step(bz,.7);
    vec3 bc=metal(nb,L,mix(gold,steel,mid),70.);
    bc*=1.-mid*.5*step(.55,fract(ph/TAU*72.));
    bc+=blue*ln(bz-.5,.04,e*5.)*step(.8,fract(ph/TAU*4.+t*.08))*1.4;
    bc*=1.-.8*max(ln(bz-.3,.025,e*5.),ln(bz-.7,.025,e*5.));
    col=bc;
  }
  // عنبیه‌ی عمیق و چندلایه زیر شیشه
  vec3 v=vec3(a.z,b.z,f.z);
  vec2 q=(o.xy-v.xy*(o.z-cos(IR)+.1)/v.z)/sin(IR);
  float m=1.-smoothstep(IR-.006,IR+.006,th);
  float k=length(q),g=atan(q.y,q.x+1e-5),seg=TAU/9.;
  vec2 dr=q/max(k,1e-4);
  float d=k*cos(mod(g+rot,seg)-seg*.5),fib=ns(dr*22.+k*3.+rot)*.65+ns(dr*55.-k*5.)*.35;
  vec3 c=mix(gold*.95,blue,smoothstep(ap+.03,ap+.24,k));
  c=mix(c,vec3(.008,.02,.09),smoothstep(.5,.74,k))*(.12+1.8*fib*fib);
  c+=blue*exp(-pow((k-.68)*28.,2.))*(.6+fib);
  c+=gold*exp(-pow((d-ap-.035)*38.,2.))*.9;
  float bl=fract((g+rot)/TAU*9.+(k-ap)*1.8),bm=smoothstep(.7,.72,k)*(1.-smoothstep(.93,.95,k));
  c=mix(c,metal(normalize(vec3(-dr*(.3+bl*.5),1.)),L,steel*(.5+bl),30.)*(.35+.65*bl),bm);
  c+=gold*ln(k-.715,.008,e*2.)*.8;
  c=mix(c,vec3(.002,.004,.012)+blue*.12*exp(-pow((k-ap*.6)*30.,2.)),1.-smoothstep(ap-e,ap+e,d));
  c+=vec3(.7,.85,1.)*exp(-k*k*1100.)+blue*exp(-k*k*120.)*.35;
  c*=1.-.75*smoothstep(.72,1.,k)*(1.-bm*.4);
  // شیشه‌ی محدب: بازتاب کشیده و هلالی، بدون نقطه‌ی کارتونی
  vec3 gn=normalize(n+(n-f*dot(n,f))*.6);
  c+=env(reflect(vec3(0.,0.,-1.),gn))*.45;
  vec2 lq=o.xy/sin(IR);
  float up=dot(normalize(lq+1e-4),normalize(vec2(.55,.83)));
  c+=vec3(.75,.85,1.)*exp(-pow((length(lq)-.76)*24.,2.))*smoothstep(.55,1.,up)*.55;
  c+=vec3(.35,.2,.8)*exp(-pow((length(lq+vec2(.12,.16))-.5)*12.,2.))*.1;
  col=mix(col,c,m);
  col*=1.-.7*ln(th-IR,.012,e);
  float s=1.-smoothstep(1.-e,1.+e,r);
  col=mix(blue,col,s);
  float alpha=mix(exp(-max(r-1.,0.)*9.)*.2*(1.-smoothstep(1.3,1.5,r)),1.,s);
  // دو حلقه‌ی مداری طلایی با مهره‌ی متحرک
  for(int i=0;i<2;i++){
    float j=float(i),R=i==0?1.32:1.43,sp=i==0?.09:-.06;
    vec3 N=normalize(i==0?vec3(.24,.82,.52):vec3(-.55,.36,.75));
    vec3 w=vec3(p,-dot(N.xy,p)/N.z),U=normalize(cross(N,vec3(0.,0.,1.))),V=cross(N,U);
    float x=(length(w)-R)/(.024-j*.009),re=fwidth(x);
    float am=(1.-smoothstep(1.-re,1.+re,abs(x)))*max(step(1.,r),step(n.z,w.z));
    float an=atan(dot(w,V),dot(w,U));
    vec3 rc=gold*(.18+.75*sqrt(max(1.-x*x,0.)))*(.6+.5*pow(abs(cos(an-.7)),4.))+vec3(1.,.9,.7)*pow(fract(an/TAU-t*sp),24.);
    col=mix(col,rc,am);alpha=max(alpha,am);
    float ba=t*sp*TAU+j*2.5;vec3 B=R*(cos(ba)*U+sin(ba)*V);
    vec2 bd=(p-B.xy)/.055;float bb=dot(bd,bd),be=(1.-smoothstep(.75,1.,bb))*max(step(1.,length(B.xy)),step(0.,B.z));
    col=mix(col,metal(vec3(bd,sqrt(max(1.-bb,0.))),L,gold,30.),be);alpha=max(alpha,be);
  }
  gl_FragColor=vec4(col,alpha);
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
    const d = Math.hypot(rx, ry) || 1, ang = EYE.turn * Math.tanh(d / 1.8); // هر سمتی که ماوس باشد، همان سمت را نگاه می‌کند
    const tx = follow ? (rx / d) * ang : LOOK[s.i][0] * EYE.turn, ty = follow ? (ry / d) * ang : 0;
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
