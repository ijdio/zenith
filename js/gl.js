// Small WebGL2 helpers, and the scrolling.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const test = /[?&]still\b/.test(location.search); // screenshots: no easing, fixed clock

  if (test) document.head.append(Object.assign(document.createElement('style'), { textContent: '*{transition:none!important}' }));

  // Browsers put programs together on threads of their own, as long as nobody asks how it went. So nobody asks, until a program is used for the first time.
  function program(gl, vs, fs) {
    const p = gl.createProgram(), side = gl.getExtension('KHR_parallel_shader_compile'); let u = null;
    const shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
      gl.compileShader(s); gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    const names = () => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(shaders.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p));
      const all = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
        all[name] = gl.getUniformLocation(p, name);
      }
      return all;
    };
    return { p, get u() { return u ||= names(); }, get ready() { return !!u || !side || gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR); } };
  }

  // attrs: [location, size, offset, divisor], all floats, stride in floats
  function vao(gl, sets) {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    for (const { data, stride, attrs, usage } of sets) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
      for (const [loc, size, off, div] of attrs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
        gl.vertexAttribDivisor(loc, div || 0);
      }
    }
    gl.bindVertexArray(null);
    return v;
  }

  // Lines, points of light and rings given in screen positions, gathered up and drawn together.
  function painter(gl) {
    const VS = `uniform vec2 res; uniform float px; vec4 clip(vec2 p){ return vec4(p*px/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`;
    const line = program(gl, VS + `
      layout(location=0) in vec4 ab; layout(location=1) in vec3 s; out float across, along; flat out vec3 S;       // s: width, and how bright at one end and at the other
      void main(){ vec2 d = ab.zw-ab.xy, u = d/max(length(d),1e-4); float side = float(gl_VertexID%2)*2.-1., w = s.x*.5+1./px; along = float(gl_VertexID/2); across = side*w; S = s; gl_Position = clip(mix(ab.xy,ab.zw,along)+vec2(-u.y,u.x)*side*w); }`, `
      in float across, along; flat in vec3 S; uniform float px; out vec4 o;
      void main(){ float w = max(S.x*px,1.), a = clamp(w*.5+.5-abs(across)*px,0.,1.)*min(1.,S.x*px)*min(1.,mix(S.y,S.z,along)); o = vec4(vec3(.80,.90,.97)*a,a); }`);
    const dot = program(gl, VS + `
      layout(location=0) in vec4 v; layout(location=1) in float al; out vec4 c4; out float core;                      // where, how wide, and its colour (B-V)
      vec3 tint(float bv){ float t = clamp((bv+.3)/2.,0.,1.); vec3 a=vec3(.62,.76,1.), b=vec3(.94,.97,1.), c=vec3(1.,.86,.66), d=vec3(1.,.64,.40); return t<.25?mix(a,b,t/.25):t<.6?mix(b,c,(t-.25)/.35):mix(c,d,(t-.6)/.4); }
      void main(){ core = max(v.z*px,1.); c4 = vec4(tint(v.w),al); gl_Position = clip(v.xy); gl_PointSize = core*5.+2.; }`, `
      in vec4 c4; in float core; uniform float px; out vec4 o;
      void main(){ float r = length(gl_PointCoord-.5)*(core*5.+2.), a = clamp(core*.5+.5-r,0.,1.)+(.36*exp(-r*r/(core*core*.7))+.13*exp(-r/(core*.85)))*smoothstep(1.6,4.5,core/px)*smoothstep(core*2.5,core*1.2,r); a = clamp(a,0.,1.)*c4.a; o = vec4(mix(c4.rgb,vec3(1.),.5*smoothstep(core*.5,0.,r))*a,a); }`);
    const ring = program(gl, VS + `
      layout(location=0) in vec4 v; layout(location=1) in float al; out vec2 q; flat out vec3 s;                      // where, its radius, its width
      void main(){ q = vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; float R = v.z+v.w+2.; q *= R; s = vec3(v.zw,al); gl_Position = clip(v.xy+q); }`, `
      in vec2 q; flat in vec3 s; uniform float px; out vec4 o; void main(){ float a = clamp(s.y*px*.5+.5-abs(length(q)-s.x)*px,0.,1.)*min(1.,s.y*px)*s.z; o = vec4(vec3(.93,.96,1.)*a,a); }`);
    const set = (stride, sizes) => { const v = gl.createVertexArray(), b = gl.createBuffer(); let off = 0; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); sizes.forEach(([n, div], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, div); off += n; }); gl.bindVertexArray(null); return { v, b, d: [] }; };
    const L = set(7, [[4, 1], [3, 1]]), P = set(5, [[4, 0], [1, 0]]), O = set(5, [[4, 1], [1, 1]]);
    const send = (s, prog, res, px, stride, go) => { if (!s.d.length) return; gl.useProgram(prog.p); gl.uniform2f(prog.u.res, ...res); gl.uniform1f(prog.u.px, px); gl.bindVertexArray(s.v); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.d), gl.DYNAMIC_DRAW); go(s.d.length / stride); s.d.length = 0; };
    return {
      line: (a, b, w, a0, a1 = a0) => { if (a0 > .003 || a1 > .003) L.d.push(a[0], a[1], b[0], b[1], w, a0, a1); },
      dot: (p, wide, bv, a) => { if (a > .003) P.d.push(p[0], p[1], wide, bv, a); },
      ring: (p, r, a, w = 1) => { if (a > .003) O.d.push(p[0], p[1], r, w, a); },
      show: (res, px) => { send(L, line, res, px, 7, n => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)); send(O, ring, res, px, 5, n => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)); send(P, dot, res, px, 5, n => gl.drawArrays(gl.POINTS, 0, n)); },
    };
  }

  // Match the drawing buffer to the element. Returns the pixel ratio in use.
  function fit(canvas, cap) {
    const r = Math.min(cap, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return r;
  }

  // draw(time, dt, real): real is what the frame truly took, which on a slow machine is longer than dt. With reduced motion the clock stands still and we draw only when asked.
  function loop(draw) {
    let last = 0, t = test ? Number(new URLSearchParams(location.search).get('t') || 9) : 0, queued = false;
    window.__frames = 0;
    const step = now => {
      queued = false;
      const real = last ? Math.min(.25, (now - last) / 1000) : 0, dt = Math.min(.05, real);
      last = now;
      const frozen = calm.matches || test;
      if (!frozen) t += dt;
      draw(t, frozen ? 0 : dt, real);
      window.__frames++;
      if (!frozen) ask();
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(step); } };
    for (const e of ['scroll', 'resize', 'pointermove', 'pointerup']) addEventListener(e, ask, { passive: true });
    calm.addEventListener('change', ask);
    document.fonts?.ready.then(ask);
    ask();
    return ask;
  }

  /* One chapter to a screen. A swipe, a push of the wheel or a key carries the page to the next resting place, and it settles there by itself.
     Under a finger the browser does the settling (scroll-snap, in the stylesheet). The wheel and the keys are handled here.
     Returns where the reader is (2.4 is 40% of the way from chapter 2 to 3) and fades the words in and out around it. */
  function story(secs, from = .08, to = .92) {
    const root = document.documentElement;
    let tops = [], ends = [], rests = [], vh = 1, was = [];
    // a chapter too tall for the screen scrolls freely until its last words are in view
    const spills = pin => {
      const b = pin.getBoundingClientRect(), c = getComputedStyle(pin);
      return [...pin.children].some(e => {
        const r = e.getBoundingClientRect();
        return getComputedStyle(e).position !== 'absolute' && (r.top < b.top + parseFloat(c.paddingTop) - 1 || r.bottom > b.bottom - parseFloat(c.paddingBottom) + 1);
      });
    };
    // a phone hiding its address bar changes innerHeight but not this box, so the page never reflows under a thumb
    const probe = document.body.appendChild(document.createElement('div')); let size = '';
    probe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100svh;visibility:hidden;pointer-events:none;z-index:-1';
    const measure = () => {
      vh = innerHeight;
      const now = [probe.offsetWidth, probe.offsetHeight, document.fonts.status].join();
      if (now !== size) { size = now; for (const s of secs) { s.classList.remove('loose'); s.classList.toggle('loose', spills(s.firstElementChild)); } }
      tops = secs.map(s => s.offsetTop); ends = secs.map((s, k) => Math.max(tops[k], tops[k] + s.offsetHeight - vh));
      rests = secs.flatMap((s, k) => { const stops = [...s.querySelectorAll('.stop')].map(e => tops[k] + e.offsetTop); return stops.length ? stops.map((y, j) => ({ k, y, end: j === stops.length - 1 ? Math.max(y, ends[k]) : y })) : [{ k, y: tops[k], end: ends[k] }]; });
    };
    addEventListener('resize', measure); document.fonts.ready.then(measure); measure();

    // The glide: a spring without a bounce. A second push while it is moving only moves its end.
    let aim = null, pos = 0, vel = 0, last = 0, put = 0, stiff = 7;
    const jump = y => scrollTo({ top: y, behavior: 'instant' });
    const land = () => { aim = null; root.classList.remove('glide'); };
    const move = now => {
      if (aim === null) return;
      if (Math.abs(scrollY - put) > 3) return land();                          // someone has taken hold of the page
      const dt = Math.min(.034, Math.max(.004, (now - last) / 1000)), x = pos - aim, j = vel + stiff * x, e = Math.exp(-stiff * dt); last = now;
      pos = aim + (x + j * dt) * e; vel = (vel - stiff * j * dt) * e;
      if (Math.abs(pos - aim) < .5 && Math.abs(vel) < 14) { jump(aim); land(); } else { jump(pos); put = scrollY; requestAnimationFrame(move); }
    };
    const glide = (y, firm = 7) => {
      y = clamp(y, 0, root.scrollHeight - vh); stiff = firm;
      if (calm.matches) { root.classList.add('glide'); jump(y); root.classList.remove('glide'); return; }
      if (aim === null) { if (Math.abs(y - scrollY) < 1) return; pos = put = scrollY; vel = 0; last = performance.now(); root.classList.add('glide'); requestAnimationFrame(move); }
      aim = y;
    };
    // one resting place on or back, or a little further inside a chapter that is taller than the screen
    const resting = y => { let i = 0; rests.forEach((r, j) => { if (r.y <= y + 2) i = j; }); return i; };
    const step = (dir, by = vh * .8) => {
      const y = aim ?? scrollY, i = resting(y), r = rests[i], next = rests[i + dir];
      if (dir > 0 ? y < r.end - 2 : y > r.y + 2) glide(clamp(y + dir * (r.end > r.y ? by : vh), r.y, r.end), 14);
      else if (next) glide(dir > 0 ? next.y : next.end);
    };
    addEventListener('touchstart', land, { passive: true });

    /* The wheel. A wheel sends notches and a trackpad sends a stream that goes on after the fingers have left it,
       so one push is one step: a new one starts after a pause, when the direction turns, when the stream swells again, or when it simply doesn't let up. */
    const w = { at: 0, dir: 0, went: 0, top: 0, low: 0, sum: 0 };
    addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const d = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? vh : 1), dir = Math.sign(d), much = Math.abs(d), t = e.timeStamp; if (!dir) return;
      e.preventDefault();
      if (t - w.at > 170 || dir !== w.dir) Object.assign(w, { dir, top: 0, low: 1e4, sum: 0, went: 0 });
      w.at = t; w.top = Math.max(w.top, much); w.low = Math.min(w.low, much); w.sum += much;
      const y = aim ?? scrollY, r = rests[resting(y)], since = t - w.went;
      if (r.end > r.y + 2 && (dir > 0 ? y < r.end - 1 : y > r.y + 1)) { w.went = t; w.top = much; w.low = 1e4; return glide(clamp(y + d, r.y, r.end), 16); }   // inside a tall chapter
      const swells = since > 420 && much > w.low * 1.9 + 9, keeps = since > 760 && much > 30 && much > w.top * .7;
      if (w.went && !swells && !keeps || w.sum < 24) return;                          // less than that is a hand resting on the trackpad
      w.went = t; w.low = 1e4; w.top = much; step(dir);
    }, { passive: false });
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.target.matches('input,textarea,select')) return;
      const press = e.target.matches('a,button'), dir = e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === ' ' && !e.shiftKey && !press ? 1 : e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === ' ' && !press ? -1 : 0;
      if (dir) { e.preventDefault(); step(dir, /Arrow/.test(e.key) ? 90 : undefined); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); land(); root.classList.add('glide'); jump(e.key === 'Home' ? 0 : ends.at(-1)); root.classList.remove('glide'); }
    });

    const at = () => {
      const y = scrollY, enter = tops.map((t, k) => k ? clamp((y - t + vh) / vh) : 1); let here = 0;
      enter.forEach((e, k) => { if (k && e > 0) here = k - 1 + smooth(from, to, e); });
      secs.forEach((s, k) => {
        const o = smooth(.5, .92, enter[k]) * (1 - smooth(.04, .42, enter[k + 1] || 0));
        if (o !== was[k]) { was[k] = o; s.firstElementChild.style.opacity = o; }
      });
      return here;
    };
    // ink: how visible a chapter's words are. leg: which of a chapter's own stops the page is at. shift: how far a tall chapter has scrolled.
    const leg = k => { const own = rests.filter(r => r.k === k), n = own.length - 1; return n ? clamp((scrollY - own[0].y) / (own[n].y - own[0].y)) * n : 0; };
    const shift = k => { const own = rests.filter(r => r.k === k).at(-1); return own ? -clamp(scrollY - own.y, 0, own.end - own.y) : 0; };
    return { at, ink: k => was[k] ?? 1, leg, shift, glide, step, land, moving: () => aim !== null };
  }

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  window.G = { program, vao, painter, fit, loop, story, clamp, mix, smooth, bytes, calm, test };
})();
