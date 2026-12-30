// شبیه‌سازی سیال (Stable Fluids) + «رنگِ» دنباله‌ی ماوس
// جریان آب فقط دنباله را نرم و موج‌دار می‌کند؛ خودِ دایره‌ی زیر ماوس در شیدرِ نمایش به‌صورت ریاضی (ثابت) کشیده می‌شود
// تا اندازه‌اش هرگز به سرعت ماوس یا ایستادن آن بستگی نداشته باشد.

const head = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float; precision highp sampler2D;
#else
precision mediump float; precision mediump sampler2D;
#endif
varying vec2 vUv, vL, vR, vT, vB;
`;

export const vertex = `
precision highp float;
attribute vec2 p;
uniform vec2 texel;
varying vec2 vUv, vL, vR, vT, vB;
void main(){
  vUv = p * .5 + .5;
  vL = vUv - vec2(texel.x, 0.); vR = vUv + vec2(texel.x, 0.);
  vT = vUv + vec2(0., texel.y); vB = vUv - vec2(0., texel.y);
  gl_Position = vec4(p, 0., 1.);
}`;

// فاصله‌ی هر نقطه تا مسیرِ حرکت ماوس در این فریم (پاره‌خط a→b) به واحد ارتفاع صفحه
// مسیر یکپارچه رسم می‌شود، پس حتی با حرکت خیلی سریع هیچ «حبابِ جدا از هم» دیده نمی‌شود
// خروجی: x = فاصله تا مسیر، y = جای نزدیک‌ترین نقطه روی مسیر (۰ = ابتدا/قدیمی‌تر، ۱ = انتها/تازه)
const capsule = `
uniform vec2 a, b; uniform float aspect;
vec2 segDist(vec2 uv){
  vec2 k = vec2(aspect, 1.);
  vec2 p = uv * k, A = a * k, ab = b * k - A;
  float h = clamp(dot(p - A, ab) / max(dot(ab, ab), 1e-9), 0., 1.);
  return vec2(length(p - A - ab * h), h);
}`;

// سرعتِ آب نزدیکِ ماوس به‌آرامی به سرعتِ ماوس می‌رسد (نه اینکه جمع شود)؛ پس هیچ‌وقت منفجر نمی‌شود
export const splat = head + capsule + `
uniform sampler2D target; uniform vec3 color; uniform float radius, rate;
void main(){
  float d = segDist(vUv).x;
  float w = exp(-d * d / radius) * rate;
  gl_FragColor = vec4(mix(texture2D(target, vUv).xyz, color, w), 1.);
}`;

// ردِ ماوس روی «رنگ»: max می‌گیرد، نه جمع. پس شکل و اندازه‌ی رد همیشه همان نیم‌رخ است و با تکرار بزرگ نمی‌شود
// ابتدای مسیرِ این فریم یک فریم قدیمی‌تر از انتهاش است، پس کم‌رنگ‌تر ثبت می‌شود (هزینه‌ی سن: cost = -ln(decay)).
// برای هر پیکسل، بهترین نقطه‌ی روی مسیر را دقیق پیدا می‌کنیم (کمینه‌ی «فاصله² / R² + هزینه‌ی سن»، یک معادله‌ی درجه‌ی دو):
// همان نتیجه‌ی حرکتِ پیوسته. با این کار دنباله مستقل از فریم‌ریت است و لبه‌اش پله‌پله نمی‌شود.
export const stamp = head + capsule + `
uniform sampler2D target; uniform float radius, amount, cost;
void main(){
  vec2 k = vec2(aspect, 1.);
  vec2 p = vUv * k, A = a * k, ab = b * k - A;
  float t = clamp((dot(p - A, ab) + .5 * cost * radius) / max(dot(ab, ab), 1e-9), 0., 1.);
  vec2 q = p - A - ab * t;
  float f = cost * (1. - t) + dot(q, q) / radius;
  gl_FragColor = vec4(max(texture2D(target, vUv).x, exp(-f) * amount), 0., 0., 1.);
}`;

// جابه‌جایی با جریان آب + محو شدن (decay از بیرون می‌آید) + کمی پخش‌شدن
export const advection = head + `
uniform sampler2D uVel, uSrc; uniform vec2 simTexel, srcTexel; uniform float dt, decay, blur, cut;
void main(){
  vec2 coord = vUv - dt * texture2D(uVel, vUv).xy * simTexel;
  vec4 c = texture2D(uSrc, coord);
  if (blur > 0.) { // کمی پخش‌شدن، مثل غلظت آب: لبه‌ها نرم و روان می‌شوند
    vec2 o = srcTexel * 2.;
    vec4 n = texture2D(uSrc, coord + vec2(o.x, 0.)) + texture2D(uSrc, coord - vec2(o.x, 0.))
           + texture2D(uSrc, coord + vec2(0., o.y)) + texture2D(uSrc, coord - vec2(0., o.y));
    c = mix(c, n * .25, blur);
  }
  c *= decay;
  if (max(abs(c.x), abs(c.y)) < cut) c = vec4(0.); // مقدارهای ریز را صفر کن تا دنباله کاملاً تمام شود
  gl_FragColor = c;
}`;

export const divergence = head + `
uniform sampler2D uVel;
void main(){
  float L = texture2D(uVel, vL).x, R = texture2D(uVel, vR).x, T = texture2D(uVel, vT).y, B = texture2D(uVel, vB).y;
  vec2 C = texture2D(uVel, vUv).xy;
  if (vL.x < 0.) L = -C.x;
  if (vR.x > 1.) R = -C.x;
  if (vT.y > 1.) T = -C.y;
  if (vB.y < 0.) B = -C.y;
  gl_FragColor = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}`;

export const curl = head + `
uniform sampler2D uVel;
void main(){
  float L = texture2D(uVel, vL).y, R = texture2D(uVel, vR).y, T = texture2D(uVel, vT).x, B = texture2D(uVel, vB).x;
  gl_FragColor = vec4(.5 * (R - L - T + B), 0., 0., 1.);
}`;

// گردابه‌ها: چرخش‌های ریز آب را زنده نگه می‌دارد
export const vorticity = head + `
uniform sampler2D uVel, uCurl; uniform float curl, dt;
void main(){
  float L = texture2D(uCurl, vL).x, R = texture2D(uCurl, vR).x, T = texture2D(uCurl, vT).x, B = texture2D(uCurl, vB).x;
  float C = texture2D(uCurl, vUv).x;
  vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + 1e-4;
  f *= curl * C; f.y *= -1.;
  vec2 v = texture2D(uVel, vUv).xy + f * dt;
  gl_FragColor = vec4(clamp(v, -1000., 1000.), 0., 1.);
}`;

export const pressure = head + `
uniform sampler2D uPressure, uDiv;
void main(){
  float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x, T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
  gl_FragColor = vec4((L + R + B + T - texture2D(uDiv, vUv).x) * .25, 0., 0., 1.);
}`;

export const gradient = head + `
uniform sampler2D uPressure, uVel;
void main(){
  float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x, T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
  vec2 v = texture2D(uVel, vUv).xy - vec2(R - L, T - B);
  gl_FragColor = vec4(v, 0., 1.);
}`;

export const clear = head + `
uniform sampler2D uTex; uniform float value;
void main(){ gl_FragColor = value * texture2D(uTex, vUv); }`;

// «میدانِ بازشدگی» روی یک بافر کوچک (نه روی تک‌تک پیکسل‌های صفحه) ساخته می‌شود:
// بیشینه‌ی (دنباله‌ی آب، دایره‌ی ثابتِ زیر ماوس) که لبه‌اش با نویزِ سه‌بعدیِ در حال تکامل (زمان = بعد سوم) جابه‌جا می‌شود.
// هسته‌ی دایره‌ دست‌نخورده و ثابت می‌ماند (اندازه نمی‌پرد)؛ هاله‌ی اطرافش مثل آب/دود آرام شناور است.
export const field = head + `
uniform sampler2D dye;
uniform vec2 head;
uniform float aspect, headR2, headAmp, R, warpAmp, warpFreq, time, halo;

float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
float fbm3(vec3 p){ return .65 * n3(p) + .35 * n3(p * 2.07 + vec3(3.1, 7.7, 1.9)); }

// جریانِ دودی: نویز که خودش را با نویز دیگری تاب می‌دهد (domain warping دو مرحله‌ای)
vec2 flow(vec2 p, float t){
  vec3 a = vec3(p, t);
  vec2 q = vec2(fbm3(a), fbm3(a + vec3(5.2, 1.3, 2.1))) - .5;
  vec3 b = vec3(p + 1.8 * q, t * .8 + 4.7);
  // فشرده‌ی نویز میانگین‌گیری‌شده فقط حدود ±۰.۱۵ نوسان دارد؛ برای اینکه جابه‌جایی واقعاً دیده شود بزرگش می‌کنیم
  return (vec2(fbm3(b + vec3(1.7, 9.2, 0.)), fbm3(b + vec3(8.3, 2.8, 3.3))) - .5) * 2.8;
}

void main(){
  vec2 q0 = vUv - head; q0.x *= aspect;
  float k = smoothstep(1.0 * R, 2.0 * R, length(q0));      // ۰ در هسته و روی خطِ «نیمه‌روشن»، ۱ در هاله و دنباله
  vec2 p = vec2(vUv.x * aspect, vUv.y) * warpFreq + .3 * vec2(cos(time * 1.3), sin(time * 1.1)); // تاب‌خوردنِ آرام
  vec2 w = clamp(flow(p, time), -.5, .5);                // جابه‌جایی بیش از حد بزرگ نشود تا هسته‌ی روشن به بیرون «پرت» نشود
  vec2 uv = vUv + w * warpAmp * k * vec2(1. / aspect, 1.);
  vec2 q = uv - head; q.x *= aspect;
  // دایره‌ی ثابت + یک هاله‌ی پهن و کم‌رنگ دورش (هرگز از نیمه‌روشن بالاتر نمی‌رود، پس اندازه‌ی اصلی را عوض نمی‌کند)
  float body = max(exp(-dot(q, q) / headR2), halo * exp(-dot(q, q) / (headR2 * 3.6)));
  float d = max(texture2D(dye, uv).x, body * headAmp);
  gl_FragColor = vec4(d, 0., 0., 1.);
}`;

// نمایش: داخل بازشدگی عکس، بیرونش لایه‌ی تیره. هیچ شکست نور، رنگ‌پراکنی یا هاله‌ای روی لبه نیست؛
// عکس فقط به‌اندازه‌ی «میدانِ بازشدگی» از زیر لایه‌ی تیره بیرون می‌آید (لبه‌ی پهن و دودی).
export const display = head + `
uniform sampler2D field;
uniform vec3 overlay;
uniform float edgeLow, edgeHigh, aspect, heroEdge, waveW, waveS, wtime;
// خروجی شفاف: هر جا ماوس باشد، صحنه‌ی سه‌بعدیِ زیرِ بوم دیده می‌شود
void main(){
  float a = 1. - smoothstep(edgeLow, edgeHigh, texture2D(field, vUv).x);
  // هیرو که با اسکرول بالا می‌رود، پشتِ لبه‌ی پایینش لایه‌ی تیره نازک می‌شود و فضای پشتش دیده می‌شود (فقط وقتی waveS > 0)
  if (waveS > 0.) {
    float wob = sin(vUv.x * 7. + wtime * .6) * .5 + sin(vUv.x * 17. - wtime * .9 + 1.3) * .3 + sin(vUv.x * 31. + wtime * 1.4) * .2;
    float d = vUv.y - (1. - heroEdge) + wob * .018;     // vUv.y از بالا به پایین است؛ d>0 یعنی زیرِ لبه‌ی پایینِ هیرو (بخشِ آزادشده)
    float glow = d > 0. ? exp(-d / waveW) : 0.;
    glow *= smoothstep(0., .035, d);                      // لبه‌ی بالایی نرم
    a *= 1. - waveS * glow;
  }
  float n = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  a = clamp(a + n, 0., 1.);
  gl_FragColor = vec4(overlay * a, a);
}`;
