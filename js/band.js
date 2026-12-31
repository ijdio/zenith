// Sunlight let down from a star and spread out. Every dark line is where it is in the Sun's own light, and the deep ones carry the names of skills.
const BAND = (() => {
  const { clamp, mix, smooth, bytes } = G, $ = q => document.querySelector(q);
  const c = $('#band'), made = c.parentElement, list = made.querySelector('dl'), x = c.getContext('2d'), wide = matchMedia('(min-width:1160px) and (min-height:690px)');   // as in style.css
  const groups = [...list.children], heads = groups.map(g => g.firstElementChild), names = groups.flatMap((g, k) => [...g.querySelectorAll('dd')].map((el, j) => ({ el, k, j, strong: !!el.querySelector('strong') })));
  const light = bytes(SUNLIGHT.data), { from, to } = SUNLIGHT, along = l => (l - from) / (to - from);
  // every dark line there is, and how much darker it is than the light around it
  const lines = []; { const N = light.length, s = i => (light[i - 1] + light[i] + light[i + 1]) / 3; for (let i = 3; i < N - 3; i++) { const v = s(i); if (v > s(i - 1) || v > s(i + 1) || v > s(i - 2) || v > s(i + 2)) continue; let top = 1; for (let j = Math.max(1, i - 60); j < Math.min(N - 1, i + 60); j++) top = Math.max(top, s(j)); lines.push({ u: (i + .5) / N, deep: 1 - v / top }); } }

  // the colour of one wavelength: the eye's three curves (Wyman, Sloan and Shirley, 2013), washed just enough to fit on a screen
  const bell = (l, m, a, b) => Math.exp(-.5 * ((l - m) / (l < m ? a : b)) ** 2);
  const colour = at => {
    const l = clamp(at, 412, 648), X = 1.056 * bell(l, 599.8, 37.9, 31) + .362 * bell(l, 442, 16, 26.7) - .065 * bell(l, 501.1, 20.4, 26.2), Y = .821 * bell(l, 568.8, 46.9, 40.5) + .286 * bell(l, 530.9, 16.3, 31.1), Z = 1.217 * bell(l, 437, 11.8, 36) + .681 * bell(l, 459, 26, 13.8);
    const v = [3.2406 * X - 1.5372 * Y - .4986 * Z, 1.8758 * Y - .9689 * X + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z], low = Math.min(...v, 0), top = Math.max(...v) - low + 1e-6, lift = (.10 + .72 * Math.pow(Y, .22)) * smooth(383, 412, at) * mix(1, .34, smooth(640, 706, at));
    return v.map(a => mix((a - low) / top, .42, .09) * lift);
  };
  const code = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055);

  const gauge = made.appendChild(document.createElement('i')); gauge.style.cssText = 'position:absolute;height:0;width:var(--band);visibility:hidden';
  const GREAT = [393.5, 430.9, 486.3, 518.5, 589.2, 656.5];      // the six dark lines Fraunhofer saw first: K, G, F, b, D and C. Where there is no room for a line to every name, they lead to the six groups.
  let great = [], W = 1, H = 1, px = 1, box = [0, 0, 1, 1], rich = false, strip = null, now = -1, lit = null;
  const measure = () => {
    prism(); const r = made.getBoundingClientRect(), l = list.getBoundingClientRect(); W = r.width; H = r.height; if (!W) return;
    px = Math.min(3, devicePixelRatio || 1); rich = wide.matches; c.width = Math.round(W * px); c.height = Math.round(H * px);
    const w = gauge.offsetWidth, snap = v => Math.round(v * px) / px;
    box = [snap(rich ? groups[0].getBoundingClientRect().right - r.left + (parseFloat(getComputedStyle(list).columnGap) - w) / 2 : 0), snap(l.top - r.top), w, snap(l.height)];
    // each side runs the whole length of the light. A group stands beside its own third of it, and gives way to its neighbours above and below.
    groups.forEach(g => { g.style.translate = ''; });
    if (rich) {
      const gap = Math.max(10, .026 * box[3]), sides = [0, 1].map(s => { const own = groups.filter((_, k) => k % 2 === s), high = own.map(g => g.offsetHeight); return { own, high, at: high.map((h, i) => clamp((i + .5) / 3 * box[3] - h / 2, 0, box[3] - h)) }; });
      const top = Math.min(...sides.map(s => s.at[0])), low = Math.max(...sides.map(s => s.at[2] + s.high[2]));      // both sides begin on one line and end on one line
      for (const { own, high, at } of sides) {
        at[0] = top; at[2] = low - high[2];
        for (let i = 1; i < 3; i++) at[i] = Math.max(at[i], at[i - 1] + high[i - 1] + gap);
        at[2] = Math.min(at[2], box[3] - high[2]); for (let i = 1; i >= 0; i--) at[i] = Math.min(at[i], at[i + 1] - high[i] - gap);
        own.forEach((g, i) => { g.style.translate = `0 ${at[i].toFixed(1)}px`; });
      }
    }
    great = heads.map((el, k) => { const b = el.getBoundingClientRect(); return { u: along(GREAT[k]), x: b.left - r.left, y: b.top - r.top + b.height / 2 }; });
    for (const n of names) { const b = n.el.getBoundingClientRect(); n.y = b.top - r.top + b.height / 2; n.left = !(n.k % 2); n.x = n.left ? b.right - r.left : b.left - r.left; }
    // a name takes the deepest line that is about level with it, so that the way from one to the other is short. A strong one may reach a little farther for its line.
    const taken = []; for (const left of [true, false]) { let last = -9; for (const n of names.filter(n => n.left === left).sort((a, b) => a.y - b.y)) {
      const want = clamp((n.y - box[1]) / box[3], .006, .994); let best = null, most = -9;
      for (const l of lines) { const off = Math.abs(l.u - want) * box[3], score = l.deep * (n.strong ? 1.5 : 1) - (off / (n.strong ? 24 : 17)) ** 2; if (score > most && (l.u - last) * box[3] > 6 && taken.every(t => Math.abs(t - l.u) * box[3] > 3.5)) { most = score; best = l; } }
      n.u = best ? best.u : want; last = n.u; taken.push(n.u);
    } }
    const named = rich ? names.map(n => ({ u: n.u, deep: n.strong ? .97 : .80, wide: n.strong ? 2.6 : .5 })) : GREAT.map(l => ({ u: along(l), deep: .86, wide: .62 }));
    // one row of light to one row of the screen
    const rows = Math.max(1, Math.round(box[3] * px)), img = new ImageData(1, rows), N = light.length, per = N / rows;
    for (let i = 0; i < rows; i++) {
      const a = i * per, b = Math.max(a + 1, a + per), l = from + (i + .5) / rows * (to - from); let s = 0, m = 0;
      for (let j = Math.floor(a); j < Math.min(N, Math.ceil(b)); j++) { s += light[j]; m++; }
      let out = Math.pow(s / m / 255, 1.5);
      for (const { u, deep, wide } of named) { const d = ((i + .5) / rows - u) * box[3]; if (Math.abs(d) < 5) out *= 1 - deep * Math.exp(-((d * d / wide) ** (wide > 1 ? 1.6 : 1))); }   // the ones with names are drawn a little heavier, and the strong ones heavier again
      colour(l).forEach((v, k) => { img.data[i * 4 + k] = code(clamp(v * out)); }); img.data[i * 4 + 3] = 255;
    }
    strip = document.createElement('canvas'); strip.width = 1; strip.height = rows; strip.getContext('2d').putImageData(img, 0, 0);
    now = -1;
  };

  // the line that spreads it, drawn as a prism: a thin white beam, a triangle of glass, and six colours for the six groups
  const glass = $('#glass'), knob = $('#spread'), drawn = [0, 1].map(() => glass.insertBefore(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), knob)); let bend = [0, 1, 1];
  const prism = () => {
    const w = glass.clientWidth, y = 42, sag = 11, mid = .45 * w, tall = 60, half = tall / Math.sqrt(3), top = y - .55 * tall, face = (v, s) => mid + s * half * (v - top) / tall, l = face(y, -1), r = face(y, 1), f = v => v.toFixed(1); bend = [l, r, w, sag];
    const bands = [640, 604, 578, 532, 486, 432].map((nm, k) => { const a = y - 4 + k * 1.75, b = a + 1.75, at = v => y + sag + (v - y - 1.25) * 3.5; return `<path fill="rgb(${colour(nm).map(v => Math.round(code(Math.min(1, v * 1.12)))).join()})" d="M${f(face(a, 1))} ${f(a)}L${f(w)} ${f(at(a))}V${f(at(b) + .3)}L${f(face(b, 1))} ${f(b + .15)}Z"/>`; }).join('');
    for (const el of drawn) el.innerHTML = `<path d="M0 ${y + sag}L${f(l)} ${y}" stroke="#fff" stroke-width="1.5"/><path fill="#ffffff70" d="M${f(l)} ${y}L${f(face(y - 4, 1))} ${y - 4}L${f(face(y + 6.5, 1))} ${y + 6.5}Z"/>${bands}<path d="M${f(mid)} ${f(top)}L${f(mid + half)} ${f(top + tall)}H${f(mid - half)}Z" fill="none" stroke="#dbe9f5" stroke-width="1.3" stroke-linejoin="round"/>`;
  };
  const move = s => { const [l, r, w, sag] = bend, at = s * w; glass.style.setProperty('--cut', at.toFixed(1) + 'px'); knob.style.setProperty('--dy', (at < l ? sag * (1 - at / l) : at > r ? sag * (at - r) / (w - r) : 0).toFixed(2) + 'px'); };

  const set = (el, o) => { o = Math.round(o * 25) / 25; if (el.shown !== o) { el.shown = o; el.style.opacity = o; } };
  const show = (s, force) => {
    if (s === now && !force || !strip) return; now = s; move(s);
    // a point of light is drawn out into a line, the line takes its colours, and opens into a ribbon wide enough to read
    const [x0, y0, w, h] = box, cx = x0 + w / 2, up = y0 - 27, L = h * (1 - Math.pow(1 - clamp(s / .6), 3)), lw = mix(1.6, w, smooth(.32, .82, s)), white = 1 - smooth(.1, .52, s);
    x.setTransform(px, 0, 0, px, 0, 0); x.clearRect(0, 0, W, H);
    if (L > .5) {
      x.imageSmoothingEnabled = L < h; x.drawImage(strip, 0, 0, 1, strip.height, lw < w ? cx - lw / 2 : x0, y0, lw, L);
      if (white > .004) { x.fillStyle = `rgba(255,255,255,${white.toFixed(3)})`; x.fillRect(cx - lw / 2, y0, lw, L); }
    }
    // from each dark line to its name
    for (const n of names) {
      x.lineWidth = Math.max(1 / px, n.strong ? 1.1 : .75);
      const o = smooth(n.u * .4 + .44, n.u * .4 + .58, s), y = y0 + n.u * L, on = lit === n;
      if (rich) {
        set(n.el, o * (lit && !on ? .55 : 1));
        if (o > .01) {
          const a = n.left ? n.x + 9 : n.x - 9, b = n.left ? x0 : x0 + w, d = n.left ? 1 : -1, bend = Math.min(16, Math.abs(b - a) * .28);
          x.strokeStyle = `rgba(226,235,245,${((on ? .95 : lit ? .2 : n.strong ? .8 : .3) * o).toFixed(3)})`; x.beginPath(); x.moveTo(a, n.y); x.lineTo(a + d * bend, n.y); x.lineTo(b - d * bend * .8, y); x.lineTo(b, y); x.stroke();
          if (on) { x.fillStyle = '#fff'; x.fillRect(x0, y - 1, w, 2); }
        }
      } else set(n.el, 1);
    }
    if (!rich) great.forEach((g, k) => {
      const o = smooth(k / 6 * .4 + .4, k / 6 * .4 + .54, s), y = y0 + g.u * L, b = x0 + w; if (o < .01) return;
      x.fillStyle = `rgba(4,7,12,${(.8 * o).toFixed(3)})`; x.fillRect(x0, y - 1, w, 2); x.strokeStyle = `rgba(226,235,245,${(.62 * o).toFixed(3)})`; x.beginPath(); x.moveTo(b, y); x.lineTo(b + 5, y); x.lineTo(g.x - 9, g.y); x.lineTo(g.x - 5, g.y); x.stroke();
    });
    heads.forEach((el, k) => { const g = Math.floor(k / 2) / 3; rich && set(el, smooth(g * .4 + .42, g * .4 + .56, s)); });
    groups.forEach((el, k) => set(el, rich ? 1 : smooth(k / 6 * .4 + .4, k / 6 * .4 + .54, s)));
    // where it comes from: the Sun, with the dark side of the Moon in front of it, and one bead of light let past
    const room = Math.min(cx, up) - 1, R = Math.min(mix(17, 9, smooth(.05, .6, s)), room / 1.9), out = Math.min(room, R * 2.7), g = x.createRadialGradient(cx, up, R * .9, cx, up, out);
    g.addColorStop(0, 'rgba(226,238,255,.80)'); g.addColorStop(.18, 'rgba(206,224,255,.36)'); g.addColorStop(.5, 'rgba(188,212,255,.11)'); g.addColorStop(1, 'rgba(188,212,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, up, out, 0, 7); x.fill();
    x.fillStyle = '#04060b'; x.beginPath(); x.arc(cx, up, R, 0, 7); x.fill();
    const bead = [cx, up + R], b0 = R * .42, h1 = x.createRadialGradient(...bead, 0, ...bead, b0 * 3); h1.addColorStop(0, 'rgba(255,255,255,.95)'); h1.addColorStop(.3, 'rgba(226,238,255,.42)'); h1.addColorStop(1, 'rgba(200,220,255,0)'); x.fillStyle = h1; x.beginPath(); x.arc(...bead, b0 * 3, 0, 7); x.fill();
    const ray = x.createLinearGradient(cx - R * 1.5, 0, cx + R * 1.5, 0); ray.addColorStop(0, 'rgba(240,246,255,0)'); ray.addColorStop(.5, 'rgba(240,246,255,1)'); ray.addColorStop(1, 'rgba(240,246,255,0)'); x.fillStyle = ray; x.fillRect(cx - R * 1.5, bead[1] - .4, R * 3, .8); x.fillStyle = 'rgba(240,246,255,.85)'; if (s > 0) x.fillRect(cx - .6, bead[1], 1.2, y0 - bead[1]);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(...bead, b0 * .72, 0, 7); x.fill();
  };

  // point at a name or at a line and the two find each other
  made.addEventListener('pointermove', e => {
    if (!rich || now < .97 || e.pointerType === 'touch') return; const r = made.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top, inside = X > box[0] - 6 && X < box[0] + box[2] + 6;
    const n = names.find(n => n.el.contains(e.target)) || (inside ? names.reduce((a, b) => Math.abs(b.u * box[3] + box[1] - Y) < Math.abs(a.u * box[3] + box[1] - Y) ? b : a) : null);
    if (n !== lit) { lit = n; show(now, true); }
  });
  made.addEventListener('pointerleave', () => { if (lit) { lit = null; show(now, true); } });
  measure(); show(1);
  return { measure: () => { const s = now; measure(); show(s < 0 ? 1 : s); }, show };
})();
