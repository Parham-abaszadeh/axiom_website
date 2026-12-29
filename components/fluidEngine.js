// موتور افکت: لایه‌ی تیره روی عکس؛ ماوس مثل آب لایه را کنار می‌زند.
// بدون وابستگی به React است (FluidReveal.jsx فقط صدایش می‌زند).
//
// اصل کار:
//  • زیر ماوس یک دایره‌ی نرم با نیم‌رخ و اندازه‌ی ثابت کشیده می‌شود (ریاضی، نه انباشتی)
//    → اندازه‌ی بازشدگی با سرعت ماوس یا ایستادن آن هیچ تغییری نمی‌کند.
//  • پشت ماوس یک «دنباله» روی شبکه‌ی سیال می‌ماند که همان نیم‌رخ را دارد، با جریان آب نرم و دودی می‌شود
//    و هم با زمان هم با مسافتِ طی‌شده محو می‌شود → با حرکت تند دنباله‌ی بلند نمی‌ماند.
import { CONFIG as DEFAULTS, HERO } from "./config.js";
import { HERO_STATE } from "./heroState.js";
import * as S from "./shaders.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export function createFluidReveal(canvas, options = {}) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const C = { ...DEFAULTS, ...(coarse ? DEFAULTS.touch : null), ...(options.config || {}) };
  const autoStart = options.autoStart !== false; // false = فریم‌ها را بیرون با tick() می‌دهند (برای تست)
  const overlay = hexToRgb(C.overlay);
  const glOpts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };

  let gl = canvas.getContext("webgl2", glOpts);
  const isGL2 = !!gl;
  if (!gl) gl = canvas.getContext("webgl", glOpts);
  if (!gl) return { dispose() {}, tick() {}, ready: Promise.resolve() }; // بدون WebGL فقط پس‌زمینه‌ی تیره دیده می‌شود

  const trash = []; // همه‌ی منابع GPU، برای آزاد کردن هنگام خروج
  const events = [];
  let raf, disposed = false, tick = () => {}, getState = () => null, resolveReady;
  const ready = new Promise((r) => (resolveReady = r));

  const fallback = () => {
    gl.clearColor(overlay[0], overlay[1], overlay[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  try {
    // ───────── آماده‌سازی GPU: بافر نیم‌اعشاری (half float) برای سرعت و رنگ ─────────
    let texType, linear;
    if (isGL2) {
      gl.getExtension("EXT_color_buffer_float");
      gl.getExtension("EXT_color_buffer_half_float");
      texType = gl.HALF_FLOAT;
      linear = true;
    } else {
      const half = gl.getExtension("OES_texture_half_float");
      if (!half) throw new Error("half float not supported");
      gl.getExtension("EXT_color_buffer_half_float");
      linear = !!gl.getExtension("OES_texture_half_float_linear");
      texType = half.HALF_FLOAT_OES;
    }
    const internal = isGL2 ? gl.RGBA16F : gl.RGBA;

    const makeFBO = (w, h, filter) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, texType, null);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw new Error("float framebuffer not supported");
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      trash.push(() => { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); });
      return { tex, fbo, w, h, texel: [1 / w, 1 / h] };
    };
    const makeDouble = (w, h, filter) => {
      let a = makeFBO(w, h, filter), b = makeFBO(w, h, filter);
      return { get read() { return a; }, get write() { return b; }, swap() { [a, b] = [b, a]; }, texel: a.texel, w, h };
    };

    // ───────── شیدرها ─────────
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, S.vertex);
    const program = (frag) => {
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag));
      gl.bindAttribLocation(p, 0, "p");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const { name } = gl.getActiveUniform(p, i);
        u[name] = gl.getUniformLocation(p, name);
      }
      trash.push(() => gl.deleteProgram(p));
      return { p, u };
    };
    const P = {
      splat: program(S.splat), stamp: program(S.stamp), advection: program(S.advection),
      divergence: program(S.divergence), curl: program(S.curl), vorticity: program(S.vorticity),
      pressure: program(S.pressure), gradient: program(S.gradient), clear: program(S.clear),
      field: program(S.field), display: program(S.display),
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);

    const use = (prog, texel) => {
      gl.useProgram(prog.p);
      if (texel) gl.uniform2f(prog.u.texel, texel[0], texel[1]);
      return prog.u;
    };
    const bind = (loc, tex, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(loc, unit);
    };
    const blit = (t) => {
      if (t) { gl.viewport(0, 0, t.w, t.h); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); }
      else { gl.viewport(0, 0, canvas.width, canvas.height); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // ───────── عکس پس‌زمینه ─────────
    let dirty = true;
    resolveReady();

    // ───────── اندازه‌ی بوم و شبکه‌ی شبیه‌سازی ─────────
    let sim = null; // { vel, dye, pressure, div, curl }
    const dims = (res) => {
      const a = canvas.width / canvas.height;
      return a >= 1 ? [Math.round(res * a), res] : [res, Math.round(res / a)];
    };
    const disposeSim = (s) => {
      const del = (x) => { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fbo); };
      [s.vel, s.dye, s.pressure].forEach((d) => { del(d.read); del(d.write); });
      del(s.div); del(s.curl); del(s.field);
    };
    const buildSim = () => {
      const [sw, sh] = dims(C.simResolution);
      const [dw, dh] = dims(C.dyeResolution);
      const [fw, fh] = dims(linear ? C.fieldResolution : C.dyeResolution);
      const f = linear ? gl.LINEAR : gl.NEAREST;
      const old = sim;
      sim = {
        vel: makeDouble(sw, sh, f), dye: makeDouble(dw, dh, f), pressure: makeDouble(sw, sh, gl.NEAREST),
        div: makeFBO(sw, sh, gl.NEAREST), curl: makeFBO(sw, sh, gl.NEAREST),
        field: makeFBO(fw, fh, f),
      };
      if (old) disposeSim(old);
    };

    const dpr = () => coarse ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr())), h = Math.max(1, Math.round(canvas.clientHeight * dpr()));
      if (sim && canvas.width === w && canvas.height === h) return; // تغییرِ اندازه‌ی بی‌مورد رد را پاک می‌کرد
      canvas.width = w; canvas.height = h;
      const [sw, sh] = dims(C.simResolution);
      if (!sim || Math.abs(sw - sim.vel.w) / sim.vel.w > 0.1 || Math.abs(sh - sim.vel.h) / sim.vel.h > 0.1) buildSim();
      dirty = true;
    };
    resize();

    // ───────── ماوس / لمس ─────────
    // target = جای واقعی ماوس، pos = جای دایره‌ی نرم که با فنر دنبالش می‌آید
    const target = { x: 0.5, y: 0.5 }, pos = { x: 0.5, y: 0.5 }, sp = { x: 0, y: 0 };
    let active = false, amp = 0;
    let auto = false, lastInput = -1e9, autoT = 0, since = 0, from = null, scale = 1; // amp: ۰ تا ۱، حضور نرم ماوس (برای باز و بسته شدن آرام)
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // مسیرِ خودکار: ترکیب چند موجِ آرام؛ منحنی نرمی که زود تکرار نمی‌شود
    const path = (t) => ({
      x: 0.5 + 0.30 * Math.sin(t * 0.42) + 0.08 * Math.sin(t * 1.07 + 2),
      y: 0.5 + 0.26 * Math.sin(t * 0.61 + 1.3) + 0.07 * Math.sin(t * 0.29),
    });
    // دایره‌ی فعلی همان‌جا می‌ماند و آرام محو می‌شود
    const drop = () => {
      if (amp > 0.05) { const k = canvas.width / canvas.height; stampWake(pos.x, pos.y, pos.x, pos.y, radius(k) * scale, k, 1); quietUntil = performance.now() + quietMs; }
      amp = 0;
    };
    const move = (e) => {
      lastInput = performance.now();
      if (auto) { auto = false; active = false; drop(); scale = 1; } // کنترل برمی‌گردد به کاربر
      target.x = e.clientX / canvas.clientWidth;
      target.y = 1 - e.clientY / canvas.clientHeight;
      if (!active) {
        // اگر دایره هنوز دیده می‌شود (ماوس تازه رفته و برگشته) نرم می‌لغزد؛ وگرنه همان‌جایی باز می‌شود که ماوس هست
        if (amp < 0.05) { pos.x = target.x; pos.y = target.y; sp.x = sp.y = 0; }
        active = true;
      }
    };
    const leave = () => { active = false; };
    // موبایل: به محض اینکه انگشت صفحه را اسکرول می‌کند، مرورگر pointer eventها را cancel می‌کند و فقط touchmove ادامه دارد.
    // پس لمس را از touch eventها می‌خوانیم تا موقعِ اسکرول هم لایه‌ی تیره کنار برود (نه فقط وقتی انگشت ثابت است)
    const isTouch = (e) => e.pointerType === "touch";
    const pMove = (e) => { if (!isTouch(e)) move(e); };
    const pUp = (e) => { if (e.pointerType === "pen") leave(); };
    const pLeave = (e) => { if (!isTouch(e)) leave(); };
    // کرومِ گوشی موقع اسکرول touchmove را کم‌تعداد می‌فرستد؛ بین دو رویداد، جای انگشت را از مقدار اسکرول حساب می‌کنیم
    let finger = null, glide = false, scrolledAt = -1e9;
    const tMove = (e) => { const t = e.touches[0]; if (!t) return; finger = { x: t.clientX, y: t.clientY, s: scrollY }; move(t); };
    const tStart = (e) => {
      if (e.touches.length === 1) { // لمسِ تازه: رد قبلی همان‌جا محو شود و خطی به جای جدید کشیده نشود
        drop(); auto = false; active = false; scale = 1; glide = false;
      }
      tMove(e);
    };
    const tEnd = (e) => { if (!e.touches.length) { finger = null; glide = true; lastInput = performance.now(); leave(); } };
    const onScroll = () => {
      scrolledAt = performance.now();
      if (finger) move({ clientX: finger.x, clientY: finger.y - (scrollY - finger.s) });
    };
    const root = document.documentElement, passive = { passive: true };
    events.push([window, "pointermove", pMove], [window, "pointerdown", pMove], [window, "pointerup", pUp],
      [window, "pointercancel", pLeave], [window, "blur", leave], [root, "pointerleave", pLeave], [window, "resize", resize],
      [window, "touchstart", tStart, passive], [window, "scroll", onScroll, passive], [window, "touchmove", tMove, passive],
      [window, "touchend", tEnd, passive], [window, "touchcancel", tEnd, passive]);
    events.forEach(([el, n, fn, o]) => el.addEventListener(n, fn, o));

    // ───────── کمک‌ها ─────────
    const edgeLow = Math.max(0.01, 0.32 - 0.4 * C.softness);
    const edgeHigh = Math.min(0.98, 0.32 + 0.4 * C.softness);
    const LN = Math.log(1 / 0.12);                    // «رنگ» از ۱ تا زیر ۰.۱۲ برسد، تقریباً دیده نمی‌شود (مستقل از softness)
    const kTime = LN / Math.max(C.fade, 0.05);        // نرخ محو شدن با زمان (۱/ثانیه)
    const kDist = LN / Math.max(C.trail, 0.2);        // نرخ محو شدن با مسافت (۱/شعاع)
    const quietMs = (Math.max(C.fade, C.autoFade, 0.1) + 1.2) * 1000; // بعد از آخرین حرکت، فیزیک این‌قدر ادامه دارد و بعد می‌خوابد

    // شعاع بازشدگی به واحد ارتفاع صفحه
    const radius = (aspect) => (canvas.clientWidth < 768 ? C.brushMobile : C.brush) * Math.min(1, aspect);

    // مسیر این فریم (a→b) را به سرعت آب می‌دهد
    const splatVelocity = (ax, ay, bx, by, dt, R, aspect) => {
      const { vel } = sim, vmax = 500;
      const vx = clamp(((bx - ax) * vel.w) / dt, -vmax, vmax) * C.swirl; // خانه در ثانیه
      const vy = clamp(((by - ay) * vel.h) / dt, -vmax, vmax) * C.swirl;
      const u = use(P.splat);
      bind(u.target, vel.read.tex, 0);
      gl.uniform2f(u.a, ax, ay); gl.uniform2f(u.b, bx, by);
      gl.uniform3f(u.color, vx, vy, 0);
      gl.uniform1f(u.aspect, aspect);
      gl.uniform1f(u.radius, (R * 1.6) * (R * 1.6));
      gl.uniform1f(u.rate, 1 - Math.exp(-dt * 14));
      blit(vel.write); vel.swap();
    };

    // مسیر این فریم (a→b) را روی دنباله ثبت می‌کند
    const stampWake = (ax, ay, bx, by, R, aspect, decay) => {
      const u = use(P.stamp);
      bind(u.target, sim.dye.read.tex, 0);
      gl.uniform2f(u.a, ax, ay); gl.uniform2f(u.b, bx, by);
      gl.uniform1f(u.aspect, aspect);
      gl.uniform1f(u.radius, R * R);
      gl.uniform1f(u.amount, amp);
      gl.uniform1f(u.cost, clamp(-Math.log(Math.max(decay, 1e-8)), 0, 20));
      blit(sim.dye.write); sim.dye.swap();
    };

    // ───────── یک قدم فیزیک آب ─────────
    const step = (dt, dyeDecay) => {
      const { vel, dye, pressure, div, curl } = sim;
      let u = use(P.curl, vel.texel);
      bind(u.uVel, vel.read.tex, 0);
      blit(curl);

      u = use(P.vorticity, vel.texel);
      bind(u.uVel, vel.read.tex, 0);
      bind(u.uCurl, curl.tex, 1);
      gl.uniform1f(u.curl, C.curl);
      gl.uniform1f(u.dt, dt);
      blit(vel.write); vel.swap();

      u = use(P.divergence, vel.texel);
      bind(u.uVel, vel.read.tex, 0);
      blit(div);

      u = use(P.clear, vel.texel);
      bind(u.uTex, pressure.read.tex, 0);
      gl.uniform1f(u.value, 0.8);
      blit(pressure.write); pressure.swap();

      u = use(P.pressure, vel.texel);
      bind(u.uDiv, div.tex, 1);
      for (let i = 0; i < C.pressureIterations; i++) {
        bind(u.uPressure, pressure.read.tex, 0);
        blit(pressure.write); pressure.swap();
      }

      u = use(P.gradient, vel.texel);
      bind(u.uPressure, pressure.read.tex, 0);
      bind(u.uVel, vel.read.tex, 1);
      blit(vel.write); vel.swap();

      // سرعت آب را جابه‌جا کن و آرام کن
      u = use(P.advection, vel.texel);
      gl.uniform2f(u.simTexel, vel.texel[0], vel.texel[1]);
      gl.uniform1f(u.dt, dt);
      bind(u.uVel, vel.read.tex, 0);
      bind(u.uSrc, vel.read.tex, 1);
      gl.uniform1f(u.decay, 1 / (1 + C.velocityDamping * dt));
      gl.uniform1f(u.cut, 0.0005);
      gl.uniform1f(u.blur, 0);
      blit(vel.write); vel.swap();

      // دنباله را با آب جابه‌جا کن، کمی نرم کن و محو کن
      bind(u.uVel, vel.read.tex, 0);
      bind(u.uSrc, dye.read.tex, 1);
      gl.uniform1f(u.decay, dyeDecay);
      gl.uniform1f(u.cut, 0.004);
      gl.uniform2f(u.srcTexel, dye.texel[0], dye.texel[1]);
      gl.uniform1f(u.blur, clamp(C.blur * dt * 60, 0, 0.9));
      blit(dye.write); dye.swap();
    };

    const render = (R, aspect, now) => {
      // ۱) میدان بازشدگی (روی بافر کوچک): دنباله + دایره‌ی ثابت، با هاله‌ی شناور
      let u = use(P.field);
      bind(u.dye, sim.dye.read.tex, 0);
      gl.uniform2f(u.head, pos.x, pos.y);
      gl.uniform1f(u.aspect, aspect);
      gl.uniform1f(u.headR2, R * R);
      gl.uniform1f(u.headAmp, amp);
      gl.uniform1f(u.R, R);
      gl.uniform1f(u.warpAmp, C.irregular * 1.6 * R);    // بیشترین جابه‌جایی هاله (به واحد ارتفاع صفحه)
      gl.uniform1f(u.warpFreq, 1 / (1.8 * R));           // اندازه‌ی پیچ‌وتاب‌ها حدود ۱.۸ برابر شعاع
      gl.uniform1f(u.time, (now / 1000) * C.flow);
      gl.uniform1f(u.halo, C.halo);
      blit(sim.field);

      // ۲) نمایش روی صفحه
      u = use(P.display);
      bind(u.field, sim.field.tex, 0);
      gl.uniform3f(u.overlay, overlay[0], overlay[1], overlay[2]);
      gl.uniform1f(u.aspect, aspect);
      gl.uniform1f(u.edgeLow, edgeLow);
      gl.uniform1f(u.edgeHigh, edgeHigh);
      // موجِ گذر از هیرو: حلقه‌ای که از وسط صفحه پخش می‌شود و لایه‌ی تیره را پشتش نازک می‌کند
      const hp = HERO_STATE.p, maxD = Math.hypot(aspect / 2, 0.5), W = HERO.waveWidth;
      const tw = clamp((hp - 0.04) / 0.9, 0, 1), eased = tw * tw * (3 - 2 * tw);
      gl.uniform1f(u.waveR, -W * 0.8 + eased * (maxD + W * 2.2));
      gl.uniform1f(u.waveW, W);
      gl.uniform1f(u.waveS, hp > 0.001 && hp < 0.999 ? HERO.wave * Math.sin(Math.PI * clamp((hp - 0.04) / 0.92, 0, 1)) ** 0.8 : 0);
      gl.uniform1f(u.wtime, now / 1000);
      blit(null);
    };

    // ───────── هر فریم ─────────
    let last = null, quietUntil = 0, lastHero = 0;
    const frame = (now) => {
      if (last === null) { last = now; return; }
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      if (dt <= 0) return;

      const aspect = canvas.width / canvas.height;
      if (HERO_STATE.p !== lastHero) { lastHero = HERO_STATE.p; dirty = true; } // هیرو در حال محو شدن است؛ حتی بدون ماوس باید دوباره رسم شود
      if (C.auto && !still && !finger && now - lastInput > C.autoDelay * 1000) {
        if (!auto) {
          auto = true; since = 0;
          if (amp < 0.05) { Object.assign(pos, path(autoT)); sp.x = sp.y = 0; }
          from = { x: pos.x, y: pos.y };
        }
        since += dt; autoT += dt * C.autoSpeed;
        const p = path(autoT), s = Math.min(1, since / 3), k = s * s * (3 - 2 * s); // نرم از جای فعلی وارد مسیر می‌شود
        target.x = from.x + (p.x - from.x) * k;
        target.y = from.y + (p.y - from.y) * k;
      }
      scale += ((auto ? C.autoBrush : 1) - scale) * (1 - Math.exp(-dt * 1.5));
      const R = radius(aspect) * scale;

      // ۱) دایره‌ی نرم با فنرِ میرای بحرانی ماوس را دنبال می‌کند (بدون پرش و بدون ضربه)
      const px = pos.x, py = pos.y;
      if (active || amp > 0) {
        const w = C.follow;
        sp.x += ((target.x - pos.x) * w * w - 2 * w * sp.x) * dt;
        sp.y += ((target.y - pos.y) * w * w - 2 * w * sp.y) * dt;
        pos.x += sp.x * dt;
        pos.y += sp.y * dt;
      }

      // ۲) حضور نرم: با آمدن ماوس آرام باز می‌شود، با رفتنش آرام بسته می‌شود
      const on = auto || active || (glide && now - scrolledAt < 120); // تا صفحه سُر می‌خورد، بازشدگی می‌ماند
      const prevAmp = amp, goal = on ? 1 : 0;
      amp += (goal - amp) * (1 - Math.exp(-dt * (3 / Math.max(auto ? 1.2 : on ? C.appear : C.vanish, 0.05))));
      if (Math.abs(goal - amp) < 0.003) amp = goal;

      const moved = Math.hypot((pos.x - px) * aspect, pos.y - py); // به واحد ارتفاع صفحه
      const moving = moved > 1e-5 && amp > 0.001;
      if (auto) window.dispatchEvent(new CustomEvent("axiom:auto", { detail: { x: pos.x * 2 - 1, y: pos.y * 2 - 1 } }));

      if (moving) {
        quietUntil = now + quietMs;
        splatVelocity(px, py, pos.x, pos.y, dt, R, aspect);
      }

      // ۳) فیزیک آب. دنباله با زمان و با مسافتِ طی‌شده محو می‌شود:
      //    حرکت تند → دنباله سریع‌تر می‌میرد و هیچ‌وقت بلندتر از «trail» نمی‌شود
      const physics = now < quietUntil;
      const dyeDecay = Math.exp(-(auto ? (LN / C.autoFade) * dt + (LN / C.autoTrail) * (moved / R) : kTime * dt + kDist * (moved / R)));
      if (physics) step(dt, dyeDecay);

      // ۴) مسیر این فریم را روی دنباله ثبت کن (بعد از محو شدن، تا تازه‌ترین بخش کامل بماند)
      if (moving) stampWake(px, py, pos.x, pos.y, R, aspect, dyeDecay);

      // ۵) تا وقتی دایره دیده می‌شود هاله شناور است، پس هر فریم رسم می‌شود؛ وقتی چیزی دیده نمی‌شود رسم نمی‌کنیم (صرفه‌جویی در باتری)
      if (amp > 0 || physics || amp !== prevAmp || dirty) { render(R, aspect, now); dirty = false; }
    };

    if (autoStart) {
      const loop = (now) => { raf = requestAnimationFrame(loop); frame(now); };
      raf = requestAnimationFrame(loop);
    }
    tick = frame;
    getState = () => ({ x: pos.x, y: pos.y, amp, active });
  } catch (err) {
    console.error(err);
    fallback();
  }

  return {
    ready,
    tick: (now) => tick(now),
    state: () => getState(), // فقط برای تست
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      events.forEach(([el, n, fn, o]) => el.removeEventListener(n, fn, o));
      trash.forEach((f) => f());
    },
  };
}
