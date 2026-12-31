// The sky over Seattle, for real. Scrolling points the camera; nothing about the stars is made up.
{
const { program, vao, fit, loop, story, clamp, mix, smooth, bytes, calm, test } = G, A = ASTRO, D = A.D;
const ZENITH = 0, SIGHT = 1, AWE = 2, SPECTRUM = 3, BELOW = 4, CITY = 5, LIGHT = 6, REACH = 7;
const LAT = 47.6062 * D, LON = -122.3321, ask = new URLSearchParams(location.search);
const clock = () => test ? Date.parse(ask.get('at') || '2026-12-22T05:20:00Z') : Date.now();
const compact = matchMedia('(max-width: 820px) and (max-aspect-ratio: 1/1)');   // as in style.css
const secs = [...document.querySelectorAll('main>section')];
const bg = document.getElementById('dusk'), fg = document.getElementById('sky'), holder = document.getElementById('labels');

/* ---------- unpack the catalogue, moved from J2000 to today ---------- */
const today = A.days(clock()), fix = A.precess(today);
const raw = bytes(SKY.stars), dv = new DataView(raw.buffer), n = raw.length / 6;
const STAR = 6, star = new Float32Array((n + 4) * STAR), vec = [];   // direction, magnitude, colour, and for Orion's stars how far off they are
const put = (i, v, mag, bv) => { vec[i] = v; star.set([...v, mag, bv, 0], i * STAR); };
for (let i = 0; i < n; i++) put(i, fix(A.dir(dv.getUint16(i * 6, true) / 65535 * 2 * Math.PI, dv.getInt16(i * 6 + 2, true) / 32767 * Math.PI / 2)), raw[i * 6 + 4] / 32 - 1.5, raw[i * 6 + 5] / 90 - .5);
const PLANETS = [['Venus', -2.6, .5], ['Mars', .2, 1.5], ['Jupiter', -2.1, .75], ['Saturn', .7, .95]];
PLANETS.forEach(([name, mag, bv], k) => put(n + k, fix(A.planet(name, today)), mag, bv));
// Voyager 1 went by one light-day in the middle of November 2026, and gets farther by three and a half times the distance from here to the Sun every year. HOME: where the Sun stands in its sky. FAROUT: how far off it is.
const HOME = fix(A.dir(79 * D, -12.37 * D)), FAROUT = 173.1 + 3.57 * (today - 9815) / 365.25;
const moon = fix(A.moon(today)), sun = fix(A.sun(today)), POLE = fix([0, -Math.sin(23.4393 * D), Math.cos(23.4393 * D)]);
let bright = 0; while (bright < n && star[bright * STAR + 3] < 5.1) bright++;
// the planets where they are now, and the way each goes round the Sun. Distances from the Sun, the Earth's being one.
const WORLDS = [['Mercury', 87.97, 2, .9], ['Venus', 224.7, 3, .5], ['Earth', 365.256, 4.4, -.3], ['Mars', 686.98, 2.6, 1.5], ['Jupiter', 4332.6, 5.4, .8], ['Saturn', 10759.2, 5, 1], ['Uranus', 30688.5, 3.4, -.1], ['Neptune', 60182, 3.4, -.3]].map(([name, year, wide, bv]) => { const at = d => fix(A.ecl(...A.helio(name, d))); return { name, wide, bv, at: at(today), ring: Array.from({ length: 145 }, (_, i) => at(today + year * i / 144)) }; }), EARTH = WORLDS[2].at;
const FROMFAR = A.unit(EARTH.map((x, c) => x + HOME[c] * FAROUT));                // where the Earth stands in Voyager's sky

// The six lights of the career, and how far out each of them is
const LIGHTS = YEARS.lights(A.moonFar(today) / 299792.458, A.au(today) * 499.005), LAST = LIGHTS.length - 1;

// Orion’s stars, each as far off as it really is
const HIS = ORION.STARS.map(([ra, dec, far, says]) => ({ far, says, v: fix(A.dir(ra * D, dec * D)) })), CLOUDS = ORION.GAS.map(([ra, dec, far, wide, kind, one, two, bright]) => ({ v: fix(A.dir(ra * D, dec * D)), far, wide, kind, one, two, bright })), same = (a, b, deg) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > Math.cos(deg * D);
for (const s of HIS) { const i = vec.findIndex((v, i) => i < n && star[i * STAR + 3] < 5.2 && same(v, s.v, .12)); star[i * STAR + 5] = s.far; s.mag = star[i * STAR + 3]; s.bv = star[i * STAR + 4]; s.v = vec[i]; }

// the lines of the constellations. His are kept apart: they go where his stars go.
const lraw = bytes(SKY.lines), ldv = new DataView(lraw.buffer), all1 = Array.from({ length: lraw.length / 9 }, (_, i) => {
  const at = o => fix(A.dir(ldv.getUint16(i * 9 + o, true) / 65535 * 2 * Math.PI, ldv.getInt16(i * 9 + o + 2, true) / 32767 * Math.PI / 2)); return { a: at(0), b: at(4), his: SKY.figures[lraw[i * 9 + 8]] === 'Ori' };
}), seg = new Float32Array(all1.filter(l => !l.his).flatMap(l => [...l.a, ...l.b, 0])), ln = seg.length / 7;
const HUNT = ORION.order(all1.filter(l => l.his).map(l => [l.a, l.b].map(v => HIS.findIndex(s => same(v, s.v, .2)))));

// The Big Dipper and the North Star: eight stars, one for each chapter
const DIPPER = [[206.885, 49.313], [200.981, 54.925], [193.507, 55.96], [183.857, 57.033], [178.458, 53.695], [165.46, 56.382], [165.932, 61.751], [37.955, 89.264]].map(([ra, dec]) => fix(A.dir(ra * D, dec * D)));
const PLOUGH = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3], [6, 7]];

/* ---------- camera: orthonormal rows (left, up, forward) kept as quaternions ---------- */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const look = (f, up) => {
  const u = A.unit(up.map((x, i) => x - f[i] * dot(up, f))), l = cross(u, f);
  const m = [l, u, f], tr = l[0] + u[1] + f[2];
  let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [s / 4, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; }
  else {
    const i = l[0] > u[1] ? (l[0] > f[2] ? 0 : 2) : (u[1] > f[2] ? 1 : 2), j = (i + 1) % 3, k = (i + 2) % 3;
    const s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2; q = [0, 0, 0, 0];
    q[0] = (m[k][j] - m[j][k]) / s; q[i + 1] = s / 4; q[j + 1] = (m[j][i] + m[i][j]) / s; q[k + 1] = (m[k][i] + m[i][k]) / s;
  }
  return q;
};
const slerp = (a, b, t) => {
  let d = a.reduce((s, x, i) => s + x * b[i], 0), g = 1; if (d < 0) { d = -d; g = -1; }
  if (d > .9995) return A4(a.map((x, i) => mix(x, b[i] * g, t)));
  const o = Math.acos(d), s = Math.sin(o); return a.map((x, i) => x * Math.sin((1 - t) * o) / s + b[i] * g * Math.sin(t * o) / s);
};
const A4 = q => { const l = Math.hypot(...q); return q.map(x => x / l); };
const rows = ([w, x, y, z]) => [
  [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
  [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
  [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];

/* ---------- where the reader is, and what the words leave free ---------- */
const $ = id => document.getElementById(id), tale = story(secs), root = document.documentElement;
const when = $('when'), said = when.firstElementChild, again = $('again'), mail = $('mail'), way = $('way'), map = $('map'), ways = [...map.children];
const lead = document.querySelector('.lead');
let charted = null, vw = 1, vh = 1, tops = [], holes = [], more = [], nooks = [], words = [], corners = [], foot = 0;
/* The career goes in six steps. One step is unfolded at a time, and a star slides down its line to it. Where there is no room for the whole list, the line lies under the words with a light on it for every step.
   head: where between two steps the words are. tour: where the picture is, which takes its time. */
const roll = (k, name, call, pace) => {
  const list = secs[k].querySelector('ol'), items = [...list.children], stops = [...secs[k].querySelectorAll('.stop')], last = items.length - 1, glows = document.createElement('nav'), r = { items, glows, last, head: 0, tour: 0, vel: 0 }, whole = h => h.textContent.replace(/\s+/g, ' ').trim(); let marks = [0], deeps = [0], lit = -1;
  glows.className = 'glows'; glows.setAttribute('aria-label', name); glows.style.setProperty('--n', last + 1);
  glows.append(...items.map(li => { const b = document.createElement('button'), h = li.querySelector('h3'); b.append(Object.assign(document.createElement('span'), { textContent: call(h) })); b.setAttribute('aria-label', whole(h)); return b; })); list.after(glows);
  for (const set of [items.map(li => li.querySelector('h3 button')), [...glows.children]]) set.forEach((b, j) => b.addEventListener('click', () => tale.glide(tops[k] + stops[j].offsetTop)));
  // where the lights sit on their line. Only the one we look at is unfolded, so the ones above it never are, and the list keeps its height.
  r.measure = () => {
    let y = 0; marks = items.map(li => { const b = li.querySelector('button').getBoundingClientRect(), r = li.getBoundingClientRect(), at = y + b.top - r.top + b.height / 2 + 1; y += r.height - li.lastElementChild.offsetHeight; return at; });
    deeps = items.map(li => li.lastElementChild.scrollHeight); list.style.setProperty('--all', Math.ceil(y + Math.max(...deeps)) + 'px'); list.style.setProperty('--y0', marks[0] + 'px'); lit = -1; glows.style.setProperty('--step', glows.firstElementChild.offsetWidth + 'px'); r.mark();
  };
  r.mark = () => {
    const j = Math.round(r.head); if (j !== lit) { lit = j; items.forEach((li, i) => { li.classList.toggle('on', i === j); for (const b of [li.querySelector('button'), glows.children[i]]) i === j ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); }); list.style.setProperty('--y1', marks[last] + (j < last ? deeps[j] : 0) + 'px'); }
    const a = Math.min(last - 1, Math.floor(r.head)); list.style.setProperty('--y', mix(marks[a], marks[a + 1], r.head - a).toFixed(1) + 'px'); glows.style.setProperty('--x', (r.head / last).toFixed(4));
  };
  // the list answers at once, the picture takes its time
  r.run = (dt, soft, here) => {
    const speed = pace * (r.pace?.[Math.floor(clamp(r.tour, 0, last - .001))] ?? 1);
    const leg = tale.leg(k), j = Math.floor(leg), to = calm.matches ? Math.round(leg) : j + smooth(.06, .94, leg - j); r.head += (to - r.head) * soft(12); if (Math.abs(to - r.head) < 4e-4) r.head = to; r.mark();
    if (!dt || calm.matches || !here) { r.tour = to; r.vel = 0; } else { const x = r.tour - to, v = r.vel + speed * x, d = Math.exp(-speed * dt); r.tour = to + (x + v * dt) * d; r.vel = (r.vel - speed * v * dt) * d; if (Math.abs(r.tour - to) < 2e-4 && Math.abs(r.vel) < 1e-3) { r.tour = to; r.vel = 0; } }
  };
  return r;
};
const jobs = roll(LIGHT, 'Career, one light at a time', h => h.lastElementChild.textContent, 3.1); jobs.pace = [.72, .56, .9, 1, 1];      // from the Sun to the next star is by far the longest way
const nowhere = [-9e4, -9e4, 1, 1];
const measure = () => {
  vw = root.clientWidth; vh = innerHeight; tops = secs.map(s => s.offsetTop);
  foot = when.offsetTop; secs[0].style.setProperty('--lift', compact.matches ? (foot + 40) / 2 - vh / 2 + 'px' : '0px');   // his name sits at the zenith
  const box = (el, s) => { const p = s.firstElementChild.getBoundingClientRect(), c = el.getBoundingClientRect(); return [c.left, c.top - p.top, c.width, c.height]; };
  holes = secs.map((s, j) => box(j === SPECTRUM ? lead : s.querySelector('.copy'), s));
  more = secs.map((s, j) => { if (j !== SPECTRUM) return nowhere; const [l, t, w, h] = box(s.querySelector('dl'), s); return [l, t - 44, w, h + 44]; });   // the names, and the star their light comes from
  words = [...secs[0].querySelector('.copy').children].map(el => { const r = document.createRange(); r.selectNodeContents(el); return box(r, secs[0]); });      // the first page's words, line by line
  { const r = document.createRange(), y0 = secs[0].firstElementChild.getBoundingClientRect().top; r.selectNodeContents(said); corners = [...r.getClientRects()].map(c => [c.right, c.top - y0]); }      // and where each line about the hour ends
  nooks = [mail, way].map(el => { const m = el.getBoundingClientRect(); return [m.left + 6, m.top + 6, m.width - 12, m.height - 12]; });
  for (const el of [...holder.children, ...ways]) el.w = 0; charted = null;
  jobs.measure(); BAND.measure();
};
// someone moving by keyboard always lands where the words can be read
secs.forEach((s, j) => s.addEventListener('focusin', e => requestAnimationFrame(() => requestAnimationFrame(() => {
  if (!e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect(), pin = s.firstElementChild, low = r.bottom - pin.getBoundingClientRect().top + 14 - vh;
  if (tale.ink(j) < .95 || r.top < 60 || r.bottom > vh - 8) { tale.land(); scrollTo({ top: s.offsetTop + (low > 0 ? s.offsetHeight - pin.offsetHeight + low : 0), behavior: 'instant' }); }
}))));

/* ---------- one line with one star on it for every picture ----------
   A picture plays by itself when the reader arrives. The star on the line moves with it, and can be taken hold of, on the line or on the sky itself. */
const rails = [], since = secs.map(() => test ? +(ask.get('p') ?? 99) : 0);   // seconds since the reader came to rest on each chapter
const rail = (k, id, scale, reach, auto, words = () => {}) => {
  const el = id && $(id), lo = el ? el.min / scale : 0, hi = el ? el.max / scale : 1, r = { k, el, reach, auto, hand: null, from: k, now: auto(since[k]), seen: null };
  r.put = v => { r.hand = clamp(v, lo, hi); r.from = near; idle = 0; };
  r.show = () => {
    if (r.now === r.seen) return; r.seen = r.now;
    if (el) { const at = x => ((x - lo) / (hi - lo)).toFixed(4), a = lo < 0 ? 0 : lo, x = r.now; el.value = Math.round(x * scale); el.style.setProperty('--a', at(Math.min(a, x))); el.style.setProperty('--b', at(Math.max(a, x))); }
    words(r.now, el);
  };
  el && el.addEventListener('input', () => { r.put(el.value / scale); wake(); });
  rails.push(r); return r;
};
const TURN = 23.9345;      // hours in one turn of the sky
let wake = () => {}, opening = 1, rewind = 2, near = 0;
const ease = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const dial = $('hour'), hour = rail(ZENITH, null, 60, 12, () => 0); hour.put = v => { hour.hand = clamp(v, 0, 24); hour.from = near; idle = 0; };
/* Orion: his stars go up out of the sky that has just tipped over, he can be looked at from the side for a while, and then we go round to where he lines up.
   And then he does it again, for as long as anybody looks: we stand, step aside, look, and come back, by another way each time. Whoever takes the star on the line has it, and when it has been let be for a while the show goes on from there.
   SHOW: when he first starts to line up and when he is in line, and then for how long we stand, step aside, look, and come back. let: for how long it waits for a hand. All in seconds. */
const SHOW = { from: 5.8, to: 10, stand: 4.2, go: 3.8, look: 4.6, back: 4.2, let: 6 }, WAYS = [0, 90, 40, 128].map(a => a * D), ROUND = SHOW.stand + SHOW.go + SHOW.look + SHOW.back;
const rounds = t => Math.max(0, Math.floor((t - SHOW.to) / ROUND) + 1), stood = calm.matches || test && !ask.has('p');
const show = t => {
  if (calm.matches || stood) return 1; if (t < SHOW.to) return ease(SHOW.from, SHOW.to, t);
  const u = (t - SHOW.to) % ROUND - SHOW.stand, back = SHOW.go + SHOW.look; return u < back ? 1 - ease(0, SHOW.go, u) : ease(back, back + SHOW.back, u);
};
// the moment on the way back into line, in the round we are in, when he is as far along as this
const resume = (t, s) => { const j = rounds(t); let a = j ? SHOW.to + j * ROUND - SHOW.back : SHOW.from, b = a + (j ? SHOW.back : SHOW.to - SHOW.from); if (s > .999) return b; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (show(m) < s) a = m; else b = m; } return a; };
let idle = 0, drift = 0;      // idle: for how long nobody has touched him. drift: how much of the sky behind him is there while he is in pieces
const lineup = rail(SIGHT, 'lineup', 1000, 0, show, (v, el) => el.setAttribute('aria-valuetext', v < .02 ? 'From the side' : v > .98 ? 'From where you stand, in line' : `${Math.round(v * 100)} percent of the way to where you stand`));
const lift = rail(SIGHT, null, 1, 0, t => lineup.hand !== null || stood ? 1 : ease(-.1, 2.3, t));
const bloom = rail(SIGHT, null, 1, 0, t => lineup.hand !== null || stood ? 1 : ease(1.5, 4.7, t));      // and then the hunter is drawn behind them
const turn = [0, 0], aim = (ask.get('turn') || '0,0').split(',').map(Number);      // and he can be turned in the hand. Let go, and he lines up again.
// The evening over the grid: the Sun goes down and the lights come on, the grid falls behind and they go brown and out, and then everyone answers and they come back
const answer = rail(CITY, 'answer', 1000, 0, t => ease(9.2, 12.2, t), (v, el) => { EVENING.show(v, dusk.now); el.setAttribute('aria-valuetext', v < .02 ? 'Nobody answers, and California goes dark' : v > .98 ? 'Everyone answers, and the lights stay on' : `${Math.round(v * 100)} percent of the way to everyone answering`); });
const dusk = rail(CITY, null, 1, 0, t => answer.hand !== null ? 20 : mix(16.4, 20, ease(.2, 6.4, t)), v => EVENING.show(answer.now, v));
const fall = rail(CITY, null, 1, 0, t => answer.hand !== null ? 1 : ease(5.6, 8.8, t));
const spread = rail(SPECTRUM, 'spread', 1000, 1, t => ease(.4, 3.6, t), (v, el) => { BAND.show(v); el.setAttribute('aria-valuetext', v > .98 ? 'Spread out' : v < .02 ? 'One white light' : `${Math.round(v * 100)} percent spread out`); });
const deep = rail(BELOW, null, 1, 0, t => calm.matches ? 0 : ease(.5, 4.1, t));
$('next').addEventListener('click', e => { e.preventDefault(); tale.step(1); });
addEventListener('resize', measure); document.fonts.ready.then(measure); measure();

/* ---------- finding the way: the page turns to the Big Dipper ---------- */
let open = ask.has('map') && test, chart = open ? 1 : 0, from = 0, page = 0;
const say = way.lastElementChild;
const toggle = (on, back = true) => {
  if (open === on) return; open = on; from = scrollY; root.classList.toggle('map', on); way.setAttribute('aria-expanded', on); say.textContent = on ? 'Back to the page' : 'Find your way';
  if (on) ways[page].focus({ preventScroll: true }); else if (back && map.contains(document.activeElement)) way.focus({ preventScroll: true });
  wake();
};
if (open) { root.classList.add('map'); say.textContent = 'Back to the page'; }
way.addEventListener('click', () => toggle(!open));
addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
addEventListener('wheel', e => { if (open && !e.ctrlKey) { e.preventDefault(); toggle(false); } }, { capture: true, passive: false });

const HOUR = 15 * D;
// a direction from compass bearing and altitude
const bearing = (L, az, alt) => L.Z.map((z, i) => z * Math.sin(alt * D) + Math.cos(alt * D) * (L.N[i] * Math.cos(az * D) + L.E[i] * Math.sin(az * D)));

const RIM = Math.tan(95.2 / 2 * D);   // N, E, S and W stand just outside the dome
// Point the camera at q and scale it so that these directions fill the box
const frame = (q, pts, [x0, y0, x1, y1], most) => {
  const R = q.length === 4 ? rows(q) : q, at = pts.map(v => { const c = R.map(r => dot(r, v)); return [-c[0] / (1 + c[2]), -c[1] / (1 + c[2])]; });
  const l = Math.min(...at.map(p => p[0])), r = Math.max(...at.map(p => p[0])), t = Math.min(...at.map(p => p[1])), b = Math.max(...at.map(p => p[1]));
  const k = Math.max(60, Math.min(most, (x1 - x0) / (r - l), (y1 - y0) / (b - t)));
  return { q, k, x: ((x0 + x1) / 2 - (l + r) / 2 * k) / vw, y: ((y0 + y1) / 2 - (t + b) / 2 * k) / vh };
};
// the Dipper turned by so many degrees. At 123 it stands on its handle and the page reads from top to bottom.
const plough = deg => {
  const f = A.unit([0, 1, 2].map(c => DIPPER.reduce((s, v) => s + v[c], 0))), north = DIPPER.at(-1), up = A.unit(north.map((x, c) => x - f[c] * dot(north, f))), side = cross(up, f), a = deg * D;
  return look(f, up.map((x, c) => x * Math.cos(a) + side[c] * Math.sin(a)));
};
/* The names on the map stand beside their stars, left or right and a little up or down, wherever they run into nothing: not each other, nor the lines, nor the edge, nor a star that has another name.
   The figure is turned, and drawn as large as it will go, until all of them find room. On a small screen the longer names may break in two. */
const chartOf = () => {
  if (charted) return charted;
  const small = compact.matches, top = 62, lifts = Array.from({ length: 19 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 5);
  const cut = ([ax, ay], [bx, by], [x0, y0, x1, y1]) => { let a = 0, b = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return 0; continue; } const s = (lo - p) / d, t = (hi - p) / d; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)); } return Math.max(0, b - a) * Math.hypot(bx - ax, by - ay); };      // how much of a line lies in a box
  const over = (a, b, m) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m), off = ([x, y], b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
  let best = null;
  for (const broken of small ? [false, true] : [false]) {
    map.classList.toggle('broken', broken); const size = ways.map(el => { const c = getComputedStyle(el); return [el.offsetWidth - 60, el.offsetHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)]; });
    for (let deg = small ? 104 : 108; deg <= (small ? 180 : 140); deg += 4) for (const inset of small ? [.08, .14, .2, .26, .32] : [.1, .16, .22]) {
      const c = frame(plough(deg), DIPPER, [Math.max(24, vw * inset), top + 34, vw - Math.max(24, vw * Math.min(inset, .22)), vh - 34], 1e5), R = rows(c.q), P = DIPPER.map(v => { const d = R.map(r => dot(r, v)); return [c.x * vw - d[0] / (1 + d[2]) * c.k, c.y * vh - d[1] / (1 + d[2]) * c.k]; });
      const boxes = P.map(([x, y], j) => { const [w, h] = size[j], all = []; for (const left of [false, true]) for (const up of lifts) { const x0 = left ? x - 22 - w : x + 22, b = [x0, y + up - h / 2, x0 + w, y + up + h / 2]; let cost = (Math.abs(up) / 7) ** 1.6 + (Math.max(0, 10 - b[0]) + Math.max(0, b[2] - vw + 10) + Math.max(0, top - b[1]) + Math.max(0, b[3] - vh + 10)) * 90;
        for (const [s, t] of PLOUGH) cost += cut(P[s], P[t], [b[0] - 3, b[1] + 1, b[2] + 3, b[3] - 1]) * .9; P.forEach((p, i) => { if (i !== j) { const d = off(p, b); cost += Math.max(0, 30 - d) * 1.2 + Math.max(0, 19 - d) * 14; } }); all.push({ b, cost, left, up }); } return all.sort((a, b) => a.cost - b.cost); });
      const pick = boxes.map(a => a[0]), price = (a, j) => pick.reduce((s, p, i) => i === j ? s : s + (over(a.b, p.b, 6) ? (small ? 170 : 60) + over(a.b, p.b, 6) * .3 : 0), a.cost);
      for (let round = 0, moved = true; moved && round < 12; round++) { moved = false; pick.forEach((p, j) => { let low = price(p, j) - .01, to = p; for (const a of boxes[j]) { if (a.cost > low) break; const s = price(a, j); if (s < low) { low = s; to = a; } } if (to !== p) { pick[j] = to; moved = true; } }); }
      const near1 = small ? P.reduce((s, p, i) => s + P.slice(i + 1).reduce((s, q) => s + Math.max(0, 44 - Math.hypot(p[0] - q[0], p[1] - q[1])) * 5, 0), 0) : 0;      // and the circles round the stars need room as well
      const total = pick.reduce((s, p, j) => s + (price(p, j) + p.cost) / 2, 0) + near1 - c.k / Math.min(vw, vh) * (small ? 26 : 6) + (small ? 0 : Math.abs(deg - 123) * .05); if (!best || total < best.total) best = { total, c, pick, broken };
    }
  }
  map.classList.toggle('broken', best.broken); best.pick.forEach((p, j) => { ways[j].classList.toggle('left', p.left); ways[j].style.setProperty('--up', p.up + 'px'); ways[j].w = 0; });
  return charted = best.c;
};

/* The Earth's own directions and the sky's: the Earth has turned so far under the stars. sunThen: where the Sun stood on the evening we look back at. */
const DOWN = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], spun = (ms, v, s = 1) => { const a = s * A.sidereal(A.days(ms), 0), c = Math.cos(a), t = Math.sin(a); return [v[0] * c - v[1] * t, v[0] * t + v[1] * c, v[2]]; };
const sunThen = fix(A.sun(A.days(ORBIT.at(18))));

const tags = new Float32Array(64), hush = new Float32Array(16);      // where the names stood a moment ago, and how plainly each could be read

/* One view per chapter. T: how much turning sky the trails show. earth: is the ground there. under: do stars show through it.
   The last three share the ground: the camera only ever tips up or down between them, so the horizon stays level. */
const views = L => {
  const wide = !compact.matches, to = (ra, dec) => look(A.dir(ra * D, dec * D), [0, 0, 1]);
  // the part of the screen that a chapter's words leave free
  const free = (j, side, edge) => { const [x, y, w] = holes[j]; return wide ? [x + w + side, Math.max(edge, 60), vw - side, vh - edge] : [side, Math.max(edge, 62), vw - side, y - edge]; };
  const open = (vh < 480 ? .4 : .438) * Math.min(vw, vh), dome = { q: look(L.Z, L.N), T: 2 * HOUR, lines: 0, milky: 1, earth: 1, under: 0, ring: 1, dim: 1, veil: .5, k: wide ? Math.max(.24 * Math.min(vw, vh), Math.min(open, ...corners.map(([x, y]) => Math.hypot(vw / 2 - x, y - vh / 2) - 16))) : Math.min(.57 * vw, ((foot - 40) / 2 - 14) / RIM), x: .5, y: wide ? .5 : (foot + 40) / 2 / vh };
  // looking out over the city at a bearing, and up or down from there
  const toward = az => { const flat = bearing(L, az, 0); return alt => { const c = Math.cos(alt * D), s = Math.sin(alt * D); return look(flat.map((x, i) => x * c + L.Z[i] * s), flat.map((x, i) => L.Z[i] * c - x * s)); }; };

  // experience design: Orion, and the room he has to stand in
  const side = free(SIGHT, wide ? 40 : 34, wide ? 48 : vh > 740 ? 34 : 22), home = rows(to(83.6, -1)), inPx = f => ({ k: f.k, x: f.x * vw, y: f.y * vh });
  if (wide) { side[1] = Math.max(side[1], nooks[0][1] + nooks[0][3] + 14); side[2] = nooks[0][0] + nooks[0][2] - 6; }      // he stands under the address, and ends where it ends
  const small0 = tight(), pads = small0 ? [14, 4, wide ? 104 : 62, 26] : [70, 12, 90, 34], tray = [side[0] + pads[0], side[1] + pads[1], side[2] - pads[2], side[3] - pads[3]];      // from the side he needs room for what is said of his stars
  const fit = (R, eye) => inPx(frame(R, ORION.marks(home, eye, HIS), tray, 1e4)), standing = { R: home, eye: [0, 0, 0], ...inPx(frame(home, HIS.map(s => s.v), side, 4 * vh)) }, lying = ORION.aside(home, fit), ring1 = ORION.ringOf(home, lying), way = WAYS[rounds(since[SIGHT]) % WAYS.length];
  // where the dome comes down when it has tipped over
  const disc = { x: ring1.x, y: mix(side[1], side[3], wide ? .56 : .6), size: Math.min(.47 * (side[2] - side[0]) / ORION.OUT, .38 * vh), tip: 74 * D, above: 0, far: ORION.HELD * ORION.RING };
  /* come: how far the page has come to this chapter. leave: how far it has gone on from it. Whoever is in a hurry finds him in line on the way out, and sees all of it backwards on the way back. */
  const sight = (come, leave = 0) => {
    const up = Math.max(lift.now * smooth(.2, .62, come), smooth(0, .14, leave)), s = Math.max(lineup.now * smooth(.62, 1, come), smooth(.1, .4, leave)), shift = wide ? 0 : tale.shift(SIGHT), way1 = way * smooth(.62, 1, come);      // on the way back to the dome he has to lie where he came up
    const g = smooth(0, .9, come), ring = up < 1 ? ORION.between({ ...disc, x: mix(dome.x * vw, disc.x, g), y: mix(dome.y * vh, disc.y, g), size: Math.exp(mix(Math.log(dome.k), Math.log(disc.size), g)), tip: disc.tip * ease(.04, .97, come) }, ring1, up) : null;
    const S = ORION.turned(home, ring ? ORION.byRing(home, ring) : ORION.swing(home, way1 ? ORION.aside(home, fit, way1) : lying, standing, s, way1), turn.map(x => x * up * smooth(.62, 1, come) * (1 - smooth(0, .3, leave))), fit), out = Math.hypot(...S.eye), nigh = ring ? 0 : 1 - smooth(.03, .5, out);
    S.y += shift; const his = { ...S, home, up, out, come, rise: up < 1 ? 1.34 * up + 4 * up ** 9 : 9, lined: s, tipping: !!ring, bloom: Math.max(bloom.now, smooth(0, .14, leave)) };
    if (ring) return { ...dome, x: ring.x / vw, y: (ring.y + shift) / vh, k: ring.size, flip: ring.tip, ring: 1 - smooth(0, .16, come), pool: 1 - smooth(.04, .6, up), T: dome.T * (1 - smooth(0, .5, up)), veil: mix(.5, .12, g), others: 1, his };
    return { q: look(S.R[2], S.R[1]), k: S.k, x: S.x / vw, y: S.y / vh, T: 0, lines: nigh, milky: mix(.62 * drift, .6, nigh), earth: 0, under: 0, ring: 0, dim: 1, veil: .12, flip: 0, pool: 1, others: mix(.42, .55, nigh), his };
  };

  // energy: the West from low orbit, looking into the sunset
  const { VIEW } = ORBIT, hung = ORBIT.pose(), core = ORBIT.middle(hung.R, hung.U, VIEW.far), brow = Math.asin(1 / VIEW.far) - Math.acos(core[2] / VIEW.far), [ox, oy] = holes[CITY], then = ORBIT.at(dusk.now);
  const globe = { ...frame(DOWN, [...VIEW.fit.map(v => ORBIT.sight(hung.R, core, v).c), [0, Math.sin(brow), Math.cos(brow)], hung.R.map(r => dot(r, spun(ORBIT.at(VIEW.sun), sunThen, -1)))], wide ? [Math.max(26, .024 * vw), Math.max(108, .15 * vh), ox - 30, vh + 6] : [6, 92, vw - 6, Math.max(oy - 6, 92 + .62 * vw)], 3 * vh), q: look(spun(then, hung.R[2]), spun(then, hung.R[1])) };

  // career: the map of old light, seen from above. The sky behind it hardly moves, and we don't move at all.
  const room1 = free(LIGHT, wide ? 40 : 14, wide ? 44 : 12); if (wide) room1[1] = Math.max(room1[1], nooks[0][1] + nooks[0][3] + 12);
  const years = YEARS.plan(room1, wide, LIGHTS), ra1 = (200 - 5 * jobs.tour) * D, table = { q: look([Math.cos(YEARS.LEAN) * Math.cos(ra1), Math.cos(YEARS.LEAN) * Math.sin(ra1), YEARS.UP], [0, 0, -1]), k: 1.25 * Math.max(vh, .7 * vw), x: .5, y: .5, years };

  // philosophy: the whole sky goes round the words, an hour of it in half a minute
  const [kx, ky, kw, kh] = holes[AWE], wheel = calm.matches || test ? L : here(clock() + since[AWE] * 12e4);

  // the ground. Down: the horizon bends and closes into a small planet around the words. Up: it bends the other way and closes into a ring around the sky.
  const facing = toward(wide ? 156 : 146);
  const [hx, hy, hw, hh] = holes[BELOW], half = Math.hypot(hw, hh) / 2, mx = hx + hw / 2, tall = wide ? vh - hy + .15 * vh : vh - hy - hh / 2, apart = Math.max(mx, vw - mx);      // and it is large enough to fill both lower corners of the screen
  const rim = wide ? Math.max(half + 60, .56 * vw, (apart * apart + tall * tall) / (2 * tall) + 12) : Math.max(half + 14, Math.hypot(apart, tall) + 12), k0 = wide ? 1.75 * vw : 3.1 * Math.min(vw, 520), crest = hy - Math.max((wide ? .085 : .055) * vh, wide ? rim - Math.sqrt(Math.max(0, rim * rim - (hw / 2 + 14) ** 2)) + 10 : 0);      // high enough for the words to stand inside its curve
  const down = s => {
    const k = Math.exp(mix(Math.log(k0), Math.log(rim), s)), top = wide ? crest : mix(crest, hy + hh / 2 - rim, smooth(0, 1, s));
    return { q: facing(-90 * s), k, x: mix(.5, (hx + hw / 2) / vw, s), y: (top + k * Math.tan(45 * s * D)) / vh, T: .5 * HOUR, lines: 0, milky: .7, earth: 1, under: mix(.5, .92, s), ring: 0, dim: 1, veil: 0 };
  };
  const up = (e, far) => {
    const k = Math.exp(mix(Math.log(k0), Math.log(far.k), e)), rim = mix(crest, far.y * vh + far.k * Math.tan(far.alt / 2 * D), e);
    return { ...blend(down(0), far, e), q: facing(far.alt * e), k, y: (rim - k * Math.tan(far.alt * e / 2 * D)) / vh };
  };
  const tilt = (a, far) => a < 0 ? up(-a / far.alt, far) : down(a / 90);   // a: degrees below the horizon

  // contact: the planets as Voyager sees them, going round the Sun on the level
  const [rx, ry] = holes[REACH], unit1 = wide ? clamp(.105 * Math.min(rx, 1.15 * vh), 56, 110) : clamp(.12 * vw, 40, 62), voyager = { q: look(HOME, POLE), k: 2 * FAROUT * unit1, unit: unit1, x: wide ? .52 * rx / vw : .5, y: wide ? .5 : (70 + ry) / 2 / vh };

  const V = [
    dome, sight(1),
    { q: look([0, 0, 1], wheel.Z), k: .5 * Math.max(vw, vh), T: 8 * HOUR, x: (kx + kw / 2) / vw, y: (ky + kh / 2) / vh, still: Math.hypot(kw, kh) / 2 + (wide ? 10 : 2), lines: 0, milky: 0, earth: 0, under: 0, ring: 0, dim: 1, veil: 0 },
    { q: facing(52), alt: 52, k: 1.15 * Math.max(vw, vh), x: .5, y: .5, T: 0, lines: 0, milky: .5, earth: 0, under: 0, ring: 0, dim: 1, veil: .05 },
    down(deep.now),
    { ...globe, T: 0, lines: 0, milky: .8, earth: 0, under: 0, ring: 0, dim: 1, veil: .05 },
    { ...table, T: 0, lines: 0, milky: .35, earth: 0, under: 0, ring: 0, dim: .8, veil: .05 },
    { ...voyager, T: 0, lines: 0, milky: .3, earth: 0, under: 0, ring: 0, dim: 1, veil: .06 },
  ].map((v, j) => ({ flip: 0, pool: 1, others: 1, ...v, y: v.y + (wide || j === SIGHT ? 0 : tale.shift(j) / vh) }));      // on a phone the sky scrolls with a tall chapter
  return { V, tilt, down, sight, nadir: L.Z.map(x => -x) };
};
const blend = (a, b, f) => Object.fromEntries(['x', 'T', 'lines', 'milky', 'earth', 'under', 'ring', 'dim', 'veil', 'flip', 'pool', 'others'].map(key => [key, mix(a[key], b[key], f)]));
// what the camera sees between chapter i and the next
/* The way home, from the farthest light to the last page. Everything goes the same way at the same speed: outward, from the one point where we are.
   DIVE: how much nearer we come, as a power of e. PACE: how many chapters a second, at most. The stars behind it all are two skies, and one is gone before the other has settled. */
const DIVE = 8, PACE = .8, dive = f => smooth(0, 1, f), homeward = (V, f) => { const { q, unit, x, y } = V[REACH], M = rows(q), to = [x * vw - dot(M[0], EARTH) * unit, y * vh - dot(M[1], EARTH) * unit]; return { to, at: V[LIGHT].years.home.map((p, c) => mix(p, to[c], ease(0, .9, f))) }; };
const scene = ({ V, tilt, down, sight, nadir }, i, f) => {
  const a = i === SIGHT && f > 0 && f < 1 ? sight(1, f) : V[i], b = V[i + 1];
  if (f <= 0) return a; if (f >= 1) return b;
  if (i === ZENITH) return sight(f);                                           // the dome tips over like a coin, and Orion comes up out of it
  if (i === SPECTRUM) return tilt(mix(-a.alt, deep.now * 90, f), a);
  if (i === BELOW) { const g = ease(.06, 1, f), k = Math.exp(mix(Math.log(a.k), Math.log(b.k), g)); return { ...blend(a, b, g), q: slerp(a.q, b.q, g), k, y: mix(a.y, b.y, g), earth: 1 - smooth(0, .42, f), under: mix(a.under, 1, smooth(0, .42, f)) }; }      // the ground goes, and the whole Earth comes up in its place
  if (i === LIGHT) {
    const g = dive(f), { to, at } = homeward(V, f), sky = (v, from, s, faint) => ({ q: v.q, k: v.k * s, x: (at[0] + (v.x * vw - from[0]) * s) / vw, y: (at[1] + (v.y * vh - from[1]) * s) / vh, faint });
    const old = sky(a, a.years.home, Math.exp(2.2 * g), 1 - smooth(.2, .62, f)), next = sky(b, to, Math.exp(-2.2 * (1 - g)), smooth(.34, .9, f)), part = +(f >= .62);
    return { ...blend(a, b, f), ...(part ? next : old), milky: part ? b.milky * smooth(.62, 1, f) : a.milky * old.faint, part, twin: part ? null : next };
  }
  const k = Math.exp(mix(Math.log(a.k), Math.log(b.k), f)), v = { ...blend(a, b, f), q: slerp(a.q, b.q, f), k, y: mix(a.y, b.y, f) };
  if (a.his) v.his = { ...a.his, R: rows(v.q), k, x: v.x * vw, y: v.y * vh };      // he goes with the sky he is in
  return v;
};

/* ---------- the horizon as seen from Kerry Park, in degrees: mountains far off, then hill, firs and towers ---------- */
const LW = 4096, land = new Uint8Array(LW * 2);
{
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, far = new Float32Array(LW), near = new Float32Array(LW);
  const away = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180), waves = Array.from({ length: 9 }, (_, i) => [Math.round(9 * 1.75 ** i), rnd() * 6.28, .62 ** i]);
  const ridge = az => waves.reduce((s, [f, p, a]) => s + a * (1 - Math.abs(Math.sin(f * az * D / 2 + p))), 0) / 2.4;
  const hump = (az, c, w) => smooth(w, w * .45, away(az, c));
  const stamp = (arr, az, w, f) => { for (let i = Math.floor((az - w) / 360 * LW); i <= (az + w) / 360 * LW; i++) { const j = (i % LW + LW) % LW; arr[j] = Math.max(arr[j], f(i / LW * 360 - az)); } };
  // Rainier from the north-north-west: Little Tahoma on the left shoulder, then the long dome of the summit
  const RAINIER = [[-9, .25], [-5.4, .62], [-3.5, 1.02], [-2.75, 1.4], [-2.5, 1.55], [-2.2, 1.36], [-1.2, 1.86], [-.6, 2.11], [-.1, 2.17], [.35, 2.13], [.8, 2.0], [1.7, 1.58], [2.9, 1.12], [4.6, .74], [7.4, .42], [9.5, .25]];
  for (let i = 0; i < LW; i++) {
    const az = i / LW * 360, r = ridge(az);
    far[i] = .3 + 1.5 * r * hump(az, 281, 62) + 1.05 * r * hump(az, 72, 74) + .3 * r;
    const m = az - 154, j = RAINIER.findIndex(q => q[0] > m);
    if (j > 0) { const [a, h] = RAINIER[j - 1], [b, g] = RAINIER[j]; far[i] = Math.max(far[i], mix(h, g, (m - a) / (b - a)) * 1.12 + .1 * (r - .5)); }
    near[i] = .22 + .12 * r + 1.5 * hump(az, 350, 118) + .5 * hump(az, 225, 34);
  }
  for (let i = 0; i < 230; i++) {                                              // firs, thickest up the hill to the north
    const az = 350 + (rnd() + rnd() - 1) * 122, h = (1.6 + 3.6 * rnd() ** 1.6) * (1 - .62 * away(az, 350) / 122), jag = 5 + rnd() * 4;
    stamp(near, az, h * .2, d => { const u = Math.abs(d) / (h * .2); return .9 + h * (1 - u) * (.86 + .14 * Math.cos(u * jag * 6.28)); });
  }
  for (let i = 0; i < 46; i++) { const az = Math.min(148.6, 141.5 + 9.5 * (rnd() + rnd() + rnd() - 1.5)), w = .22 + .34 * rnd(), h = .7 + 2.3 * rnd() * smooth(12, 1, Math.abs(az - 143.5)); stamp(near, az, w, () => h); }
  stamp(near, 143.6, .4, d => d > .2 ? 3.35 : 3.65); stamp(near, 146, .33, d => 2.75 + .35 * (1 - Math.abs(d) / .33)); stamp(near, 141.7, .3, () => 2.85);
  for (let i = 0; i < LW; i++) { land[i * 2] = clamp(far[i] / 10) * 255; land[i * 2 + 1] = clamp(near[i] / 10) * 255; }
}

/* ---------- labels ---------- */
const labels = [];
// sure: 0 gives way to words and to other names, 1 gives way to words, 2 always shows
const label = (v, text, on, cls = '', sure = 0) => { const el = document.createElement('i'); el.textContent = text; el.className = cls; holder.append(el); const s = { v, el, on, cls, sure }; labels.push(s); return s; };
label(sun, 'Sun', [ZENITH], 'moon sun'); label(moon, 'Moon', [ZENITH], 'moon'); for (const name of [...new Set(['Venus', 'Jupiter', ...PLANETS.map(p => p[0])])]) { const k = PLANETS.findIndex(p => p[0] === name); if (k >= 0) label(vec[n + k], name, [ZENITH]); }      // those that wander are named before the stars they pass, the brightest first
for (const [i, name] of SKY.names) if (star[i * STAR + 3] < 1.62 || name === 'Polaris') label(vec[i], name, [ZENITH]);
const earth1 = label([0, 0, 0], 'You are here', [REACH], 'home', 2), sun1 = label([0, 0, 0], 'The Sun', [REACH], 'far', 1), worlds1 = [4, 5].map(j => label([0, 0, 0], WORLDS[j].name, [REACH], 'far', 1));
// Orion from the side: how far off some of his stars are, and where we stand
const you0 = Object.assign(label([0, 0, 0], 'You are here', [SIGHT], 'body low', 2), { low: true, pinned: true }), fars = HIS.flatMap((s, i) => s.says ? Object.assign(label([0, 0, 0], s.says, [SIGHT], 'body'), { i, left: i > 2 && ORION.STARS[i][0] > 84, pinned: true }) : []);
// energy: a few cities, to find your way by
const towns = ORBIT.TOWNS.map(({ name }, j) => Object.assign(label([0, 0, 0], name, [CITY], 'town', 1), { left: j < 2 }));      // the two on the coast have their names on the water
const log = Object.assign(label([0, 0, 0], '', [LIGHT], 'body low', 2), { low: true, pinned: true });      // log: whose light it is, and how far it has to come
const you1 = label([0, 0, 0], 'You, now', [LIGHT], 'you', 2), past1 = LIGHTS.map(({ d }) => label([0, 0, 0], d < 1 ? '' : String(new Date(clock() - d * YEARS.YEAR * 1e3).getFullYear()), [LIGHT], 'far', 1)), marks1 = LIGHTS.map(l => YEARS.marks(l.d, clock())), ticks1 = Array.from({ length: Math.max(...marks1.map(m => m.length)) }, () => Object.assign(label([0, 0, 0], '', [LIGHT], 'tick', 1), { low: true, drop: 0, name: '' })), scale1 = YEARS.NAMED.map(([sec, name]) => Object.assign(label([0, 0, 0], name, [LIGHT], 'tick', 1), { low: true, drop: 0, far: sec / YEARS.YEAR })); you1.low = true;

const tight = () => compact.matches || vh < 560;      // the Earth is small on such a screen: fewer names, and smaller marks
for (const [c, az] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) label(L => bearing(L, az, -5.2), c, [ZENITH], 'card', 2);

for (const s of document.querySelectorAll('[data-ly]')) {
  const y = new Date(clock() - s.dataset.ly * 365.25 * 864e5).getFullYear(), b = jobs.glows.children[jobs.items.indexOf(s.closest('li'))];
  s.textContent = b.firstElementChild.textContent = y; b.setAttribute('aria-label', s.closest('h3').textContent.replace(/\s+/g, ' ').trim());
}

const altitude = L => Math.asin(dot(sun, L.Z)) / D, here = ms => A.local(A.sidereal(A.days(ms), LON), LAT);
const face = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' });
const oclock = ms => face.format(ms).toLowerCase().replace(/\s/, '\u00a0');      // the hour and its am or pm stay on one line
let last = '', dark = 0;                             // dark: hours until the stars are out, when they aren't
const tell = (ms, sunAlt, moved) => {
  const day = sunAlt > -5, key = [Math.floor(ms / 6e4), day, moved].join(); if (key === last) return; last = key;
  const time = oclock(ms);
  said.innerHTML = `The real sky over Seattle, <br>looking straight&nbsp;up at&nbsp;${time}. <small>${!moved ? '(Go on, give it a&nbsp;spin.)' : day ? '(Never mind the&nbsp;Sun.)' : '&nbsp;'}</small>`;      // always three lines, so that nothing moves when the hour does
  dial.setAttribute('aria-valuetext', time);
  again.hidden = !moved && !day; again.textContent = moved ? 'Back to now' : 'See tonight';
};
{ // on arrival the sky runs from the last dawn, or the last dusk, up to now
  const up = h => altitude(here(clock() + h * 36e5)), night = up(0) < -6;
  for (let h = 0; h < 12; h += .1) { rewind = h; const a = up(-h); if (night ? a > 0 : a < -14) break; }
  while (dark < 12 && up(dark) > -14) dark += .1;
}
tell(clock(), altitude(here(clock())), false);


// the map's button carries the Dipper itself, with the section you are in lit
const pips = (() => {
  const R = rows(plough(27)), at = DIPPER.map(v => { const c = R.map(r => dot(r, v)); return [-c[0] / (1 + c[2]), -c[1] / (1 + c[2])]; }), xs = at.map(p => p[0]), left = Math.min(...xs), k = 41 / (Math.max(...xs.slice(0, 7)) - left), low = Math.max(...at.map(p => p[1]));
  const P = at.map(([x, y]) => [4 + (x - left) * k, 33 + (y - low) * k]);
  P[7] = [0, 1].map(c => mix(P[6][c], P[7][c], .44));                              // the North Star is brought closer, to fit on a button
  way.firstElementChild.innerHTML = PLOUGH.map(([a, b]) => `<path d="M${[a, b].map(j => P[j].map(x => x.toFixed(1)).join(' ')).join('L')}"/>`).join('') + P.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.5"/>`).join('');
  return [...way.querySelectorAll('circle')];
})();
// every chapter that has been read lights its star, and the lines between them
const visited = new Set(), arcs1 = [...way.querySelectorAll('path')], visit = j => { if (visited.has(j)) return; visited.add(j); pips[j].classList.add('seen'); ways[j].classList.add('seen'); PLOUGH.forEach(([a, b], i) => arcs1[i].classList.toggle('seen', visited.has(a) && visited.has(b))); };
if (test) for (const j of (ask.get('seen') || '').split('.')) if (j) visit(+j);

/* ---------- drawing ---------- */
const g0 = bg.getContext('webgl2', { antialias: false, alpha: false }), gl = fg.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
if (g0 && gl) {
  const texture = (g, w, h, one, data, wrap) => {
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texImage2D(g.TEXTURE_2D, 0, one ? g.R8 : g.RG8, w, h, 0, one ? g.RED : g.RG, g.UNSIGNED_BYTE, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return t;
  };
  const back = program(g0, `
    void main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position = vec4(p,0.,1.); }`, `
    uniform vec2 res, ctr, cg, lid; uniform vec3 coin; uniform float k, kg, air, pale, earth, milky, dim, sunAlt, pool; uniform mat3 C, Cg, H; uniform vec3 sun; uniform sampler2D mw, land; out vec4 o;
    float h(uvec3 q){ q = q*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; return float(n)*(1./4294967295.); }
    float vn(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); uvec3 u=uvec3(ivec3(i)+4096);
      return mix(mix(mix(h(u),h(u+uvec3(1,0,0)),f.x),mix(h(u+uvec3(0,1,0)),h(u+uvec3(1,1,0)),f.x),f.y),
                 mix(mix(h(u+uvec3(0,0,1)),h(u+uvec3(1,0,1)),f.x),mix(h(u+uvec3(0,1,1)),h(u+uvec3(1,1,1)),f.x),f.y),f.z); }
    float needle(vec2 p, float w){
      float y = p.y, x = abs(p.x), leg = y<2.3 ? mix(.95,.25,smoothstep(-3.4,2.3,y)) : mix(.25,.44,(y-2.3)/2.), d = 9.;
      if(y<4.35) d = min(abs(x-leg*.86)-.075, x-.095);
      d = min(d, max(x-1.02*sqrt(max(0.,1.-pow((y-4.42)/.17,2.))), abs(y-4.42)-.17));
      d = min(d, max(x-mix(.62,.16,clamp((y-4.5)/.5,0.,1.)), max(4.5-y,y-5.)));
      d = min(d, max(x-.04, max(4.9-y, y-5.75)));
      return smoothstep(w,-w,d);
    }
    // cg, kg, Cg: the ground's own place, size and turn, for when we leave it
    vec3 aim(vec2 p, mat3 M){ float r2 = dot(p,p), g = 2./(1.+r2); return vec3(-p.x*g, p.y*g, (1.-r2)/(1.+r2))*M; }
    void main(){
      vec3 open = vec3(.020,.038,.084);
      if(pool<=0.){ o = vec4(open+(h(uvec3(gl_FragCoord.xy,7u))+h(uvec3(gl_FragCoord.xy,9u))-1.)/255., 1.); return; }      // pool: the light left in the dome, once it has tipped over
      vec2 s0 = vec2(gl_FragCoord.x-ctr.x, gl_FragCoord.y-(res.y-ctr.y)); float py = s0.y/(coin.x+s0.y*coin.y); vec2 p = vec2(s0.x*(1.-py*coin.y), py)/k;      // coin: the dome turning over
      vec2 pg = coin.y==0. ? vec2(gl_FragCoord.x-cg.x, gl_FragCoord.y-(res.y-cg.y))/kg : p; float r2 = dot(pg,pg);
      vec3 v = aim(p,C), l = aim(pg,Cg)*H;      // l: east, north, up
      float alt = asin(clamp(l.z,-1.,1.))*57.29578, up = max(alt,0.);
      vec3 su = sun*H; float toward = .5+.5*dot(normalize(l.xy+1e-6), normalize(su.xy+1e-6));
      float day = smoothstep(-9.,8.,sunAlt), dusk = smoothstep(-18.,-5.,sunAlt)*(1.-smoothstep(3.,16.,sunAlt));

      vec3 night = mix(vec3(.052,.150,.205), vec3(.024,.046,.108), smoothstep(8.,55.,up));
      night = mix(night, vec3(.020,.030,.080), smoothstep(40.,90.,up));
      night += exp(-up/5.2)*vec3(.27,.40,.355)*mix(.62,1.,toward) + exp(-up/17.)*vec3(.020,.075,.085);
      vec3 noon = mix(vec3(.17,.36,.47), vec3(.030,.085,.185), smoothstep(0.,60.,up));
      vec3 sky = mix(night, noon+exp(-up/9.)*vec3(.24,.30,.30), day*.8);
      sky += dusk*pow(toward,4.)*(exp(-up/6.)*vec3(.42,.17,.09)+exp(-up/20.)*vec3(.09,.035,.07));
      float near = acos(clamp(dot(l,su),-1.,1.))*57.29578;
      if(su.z>-.1) sky += vec3(1.,.93,.80)*(smoothstep(1.9,1.4,near)*2.+exp(-near/3.2)*mix(.55,1.5,smoothstep(20.,55.,sunAlt))+exp(-near/16.)*.22)*day;

      vec3 c = mix(open, sky, earth*smoothstep(-3.,0.,alt)*(1.-smoothstep(air*.25,air,alt)));      // no glow shines through a ground that is fading, and from far away the air is a thin shell
      if(milky>0.){
        float m = texture(mw, vec2(atan(v.y,v.x)/6.2831853+.5, .5-asin(clamp(v.z,-1.,1.))/3.14159265)).r;
        if(m>.015){
          float f = vn(v*7.)*.5+vn(v*15.)*.27+vn(v*33.)*.15+vn(v*70.)*.08;
          c += m*smoothstep(.16,.82,f+m*.34)*milky*mix(vec3(.12,.17,.24), vec3(.27,.26,.27), m*m)*mix(1.,smoothstep(0.,16.,alt),earth)*(1.-day*earth*.8);
        }
      }
      if(earth>0.){
        float w = 57.29578/kg*.8*mix(1.,2.,smoothstep(20.,-1.,alt)*step(r2,.7));
        float turn = atan(l.x,l.y)/6.2831853; vec2 ground = vec2(texture(land, vec2(turn,.5)).r, texelFetch(land, ivec2(int(fract(turn)*4096.),0), 0).g)*10.;
        vec3 soil = mix(vec3(.019,.036,.044), vec3(.014,.022,.032), clamp(-alt/14.,0.,1.));
        float peak = smoothstep(-w,w,alt-ground.x), hill = smoothstep(-w,w,alt-ground.y);
        soil = mix(soil, vec3(.36,.60,.72), pale);                              // from far enough away, all of this is one pale blue dot
        vec3 far = mix(vec3(.045,.105,.125), c, .30+.22*smoothstep(.9,2.2,alt));
        vec3 e = mix(soil, mix(far, c, peak), hill);
        vec2 n = vec2((atan(l.x,l.y)*57.29578-138.6)*cos(alt/57.29578), alt);
        if(abs(n.x)<1.2&&n.y<6.&&n.y>-3.) e = mix(e, soil, needle(n,w)*smoothstep(-1.,.2,alt));
        c = mix(c, e, earth);
      }
      if(coin.z>0.){ float d = length(p), a = max(fwidth(d),1e-4); c = mix(c, open, coin.z*smoothstep(-a,a,d-1.004)); }
      c *= mix(.5,1.,dim)*(1.-lid.x*smoothstep(3.4,.5,(res.y-gl_FragCoord.y)/lid.y));      // lid: a bright day darkens toward the top of the window, where the address stands
      c = mix(open, c, pool); o = vec4(c+(h(uvec3(gl_FragCoord.xy,7u))+h(uvec3(gl_FragCoord.xy,9u))-1.)/255., 1.);
    }`);
  texture(g0, SKY.milky.w, SKY.milky.h, true, bytes(SKY.milky.data));
  g0.activeTexture(g0.TEXTURE1); texture(g0, LW, 1, false, land);
  g0.useProgram(back.p); g0.uniform1i(back.u.mw, 0); g0.uniform1i(back.u.land, 1);
  const empty = g0.createVertexArray();

  const COMMON = `
    uniform mat3 C, H; uniform vec2 res, ctr, coin; uniform float ink[6]; uniform float k, px, earth, under, veil; uniform vec4 hole[6], tag[16]; uniform float hush[16]; uniform vec3 still, orb; uniform sampler2D land;
    vec2 spot(vec3 c){ vec2 d = vec2(-c.x,-c.y)/max(1.+c.z,.05)*k; return ctr+vec2(d.x,d.y*coin.x)/(1.+d.y*coin.y); }
    float inside(vec2 p, vec4 h){ vec2 d = abs(p-h.xy-h.zw*.5)-h.zw*.5; float e = length(max(d,0.))+min(max(d.x,d.y),0.); return smoothstep(-10.*px,56.*px,e); }
    float room(vec2 p){ float m = still.z>0. ? smoothstep(0.,.22,length(p-still.xy)/still.z-1.) : 1.; for(int j=0;j<6;j++) m = min(m, mix(1.,inside(p,hole[j]),ink[j])); return m; }
    float quiet(vec2 p){ float m = 1.; for(int j=0;j<16;j++) if(hush[j]>0.){ vec2 d = abs(p-tag[j].xy)-tag[j].zw; m = min(m, mix(1., smoothstep(-2.*px,6.*px,length(max(d,0.))+min(max(d.x,d.y),0.)), hush[j])); } return m; }      // tag: where a name stands. The sky makes way for it.
    float clear(vec2 p){ return mix(veil,1.,room(p))*quiet(p)*(orb.z>0. ? smoothstep(-1.,1.,(length(p-orb.xy)-orb.z)/px) : 1.); }      // orb: the planet we have just left stands in front of the stars
    float above(vec3 v){ vec3 l = v*H; float alt = asin(clamp(l.z,-1.,1.))*57.29578; vec2 g = textureLod(land, vec2(atan(l.x,l.y)/6.2831853,.5),0.).rg*10.; return mix(1., mix(under,1.,smoothstep(-.1,.35,alt-max(g.x,g.y))), earth); }

    vec4 clip(vec2 p){ return vec4(p/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }
    vec3 tint(float bv){ float t = clamp((bv+.3)/2.,0.,1.);
      vec3 a=vec3(.62,.76,1.), b=vec3(.94,.97,1.), c=vec3(1.,.86,.66), d=vec3(1.,.64,.40);
      return t<.25?mix(a,b,t/.25):t<.6?mix(b,c,(t-.25)/.35):mix(c,d,(t-.6)/.4); }`;
  const strip = data => vao(gl, [{ data, stride: 7, attrs: [[0, 3, 0, 1], [1, 3, 3, 1], [2, 1, 6, 1]] }]);
  const points = vao(gl, [{ data: star, stride: STAR, attrs: [[0, 3, 0, 0], [1, 2, 3, 0], [2, 1, 5, 0]] }]);
  const arcs = vao(gl, [{ data: star, stride: STAR, attrs: [[0, 3, 0, 1], [1, 2, 3, 1]] }]);

  const figures = strip(seg), bare = gl.createVertexArray();
  const dipper = strip(new Float32Array(PLOUGH.flatMap(([a, b]) => [...DIPPER[a], ...DIPPER[b], +(b < 7)])));
  const ticks = new Float32Array(72 * 7);
  for (let i = 0; i < 72; i++) { const a = i * 5 * D, at = d => [Math.cos(d * D) * Math.sin(a), Math.cos(d * D) * Math.cos(a), Math.sin(d * D)]; ticks.set([...at(-1.3), ...at(i % 6 ? -2.1 : -3), 0], i * 7); }
  const compass = strip(ticks);
  texture(gl, LW, 1, false, land);

  const pStar = program(gl, COMMON + `
    layout(location=0) in vec3 v; layout(location=1) in vec2 mb; layout(location=2) in float own; uniform float t, dim, zoom, others, solo, rise; uniform vec3 eye; out vec4 c4; out float core;
    // own: for one of Orion's stars, how far off it is. solo: how much of him is drawn by himself. rise: if this is that drawing, how far out his stars have come, as seen from the eye
    void main(){
      bool him = own>0.; vec3 c = C*(rise>0. ? normalize(v*min(own,rise)-eye+1e-7) : v); vec2 p = spot(c); float m = mb.x, d = max(1.2, 6.4*exp2(-.36*(m+1.))*zoom)*px;     // diameter of the disc
      if(!him) d *= mix(.7,1.,others);
      float a = clamp(1.34-.165*m,.2,1.), low = earth*(1.-smoothstep(.05,.6,(v*H).z));
      a *= 1.-(.10+.35*low)*(.5+.5*sin(t*(2.2+fract(v.x*91.7)*3.)+v.y*173.));   // air makes low stars twinkle more
      a *= above(v)*dim*clear(p)*(rise>0. ? him ? solo : 0. : him ? 1.-solo : others)*smoothstep(8.6,6.6,m);
      c4 = vec4(tint(mb.y),a); core = d;
      gl_Position = c.z<-.93||a<.004 ? vec4(2.,2.,0.,1.) : clip(p); gl_PointSize = d*5.+2.;
    }`, `
    in vec4 c4; in float core; uniform float px; out vec4 o;
    void main(){
      float r = length(gl_PointCoord-.5)*(core*5.+2.), s = core/px;
      float a = clamp(core*.5+.5-r,0.,1.) + (.36*exp(-r*r/(core*core*.7))+.13*exp(-r/(core*.85)))*smoothstep(1.6,4.5,s)*smoothstep(core*2.5,core*1.2,r);
      a = clamp(a,0.,1.)*c4.a; o = vec4(mix(c4.rgb, vec3(1.), .5*smoothstep(core*.5,0.,r))*a,a);
    }`);

  const K = 48;
  const pArc = program(gl, COMMON + `
    layout(location=0) in vec3 v; layout(location=1) in vec2 mb; uniform float T, dim; out vec4 c4; out float across, half_;
    vec3 back(float d){ float c=cos(d), s=sin(d); return vec3(v.x*c-v.y*s, v.x*s+v.y*c, v.z); }
    void main(){
      float s = float(gl_VertexID/2)/${K}., side = float(gl_VertexID%2)*2.-1.;
      vec3 a = back(s*T), c0 = C*a, c1 = C*back(s*T+.004);
      vec2 p0 = spot(c0), p1 = spot(c1), d = p1-p0; float L = length(d); vec2 nrm = L>1e-5?vec2(-d.y,d.x)/L:vec2(0.);
      float m = mb.x; half_ = px*clamp(1.75-.24*m,.5,2.1)*.5;
      float al = clamp(1.05-.150*m,.10,1.)*pow(max(1.-s,1e-5),.85)*step(s,.999);
      vec2 p = p0+nrm*side*(half_+1.);
      al *= above(a)*dim*clear(p0)*step(-.93,c0.z);
      c4 = vec4(tint(mb.y),al); across = side*(half_+1.);
      gl_Position = clip(p);
    }`, `
    in vec4 c4; in float across, half_; out vec4 o;
    void main(){ float e = max(half_,.5), a = clamp(e+.5-abs(across),0.,1.)*min(1.,half_/.5)*c4.a; o = vec4(c4.rgb*a,a); }`);
  const pLine = program(gl, COMMON + `
    layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in float own; uniform float ground, on, trim; out float al, across; out vec2 here;      // own: a line of the Dipper, which stands out
    void main(){
      vec3 ca = C*a, cb = C*b; vec2 p = spot(ca), q = spot(cb), d = q-p; float L = length(d); vec2 u = d/max(L,1e-4);
      float gap = min(L*.22, 12.*px)*trim; p += u*gap; q -= u*gap;
      float along = float(gl_VertexID/2), side = float(gl_VertexID%2)*2.-1.;
      vec2 at = mix(p,q,along)+vec2(-u.y,u.x)*side*1.6*px;
      across = side*1.6; here = at; al = (own>.5?1.:.30)*on*(ground>0.?above(mix(a,b,float(gl_VertexID/2))):1.);
      gl_Position = min(ca.z,cb.z)<-.2 ? vec4(2.,2.,0.,1.) : clip(at);
    }`, COMMON + `
    in float al, across; in vec2 here; uniform float trim; out vec4 o; void main(){ float a = clamp(.5+.6*px-abs(across)*px,0.,1.)*al*(trim>.5?clear(here):1.); o = vec4(vec3(.80,.90,.97)*a,a); }`);      // a line makes way for words wherever it meets them, not only at its ends
  // Whenever we move, each star leaves a streak: from where it stands now to where it stood a moment ago, when the camera was C0 and c0
  const pDash = program(gl, COMMON + `
    layout(location=0) in vec3 v; layout(location=1) in vec2 mb; uniform mat3 C0; uniform vec3 c0; uniform float on; out vec4 c4; out float across, half_;
    void main(){
      float s = float(gl_VertexID/2), side = float(gl_VertexID%2)*2.-1.; vec3 a = C*v, b = C0*v;
      vec2 p = spot(a), q = c0.xy+vec2(-b.x,-b.y)/max(1.+b.z,.05)*c0.z, d = q-p; float L = length(d); vec2 u = d/max(L,1e-4); half_ = px*clamp(1.6-.24*mb.x,.45,1.7)*.5;
      c4 = vec4(tint(mb.y), clamp(1.-.16*mb.x,.1,1.)*(1.-s)*on*clear(p)*smoothstep(2.*px,9.*px,L)*step(-.6,min(a.z,b.z))); across = side*(half_+1.);
      gl_Position = clip(p+u*min(L,170.*px)*s+vec2(-u.y,u.x)*across);
    }`, `
    in vec4 c4; in float across, half_; out vec4 o; void main(){ float e = max(half_,.5), a = clamp(e+.5-abs(across),0.,1.)*min(1.,half_/.5)*c4.a; o = vec4(c4.rgb*a,a); }`);
  // The Moon itself, from NASA's maps of it: how bright the ground is, and how it slopes, lit by the Sun from where the Sun is now
  const pMoon = program(gl, COMMON + `
    uniform vec3 M; uniform float r, dim, bare; out vec2 q; out float al;
    void main(){ q = vec2(gl_VertexID%2, gl_VertexID/2)*2.-1.; vec2 c = spot(C*M); al = dim*(bare>0. ? 1. : above(M)*smoothstep(.8,1.,room(c))*clear(c)); gl_Position = (C*M).z<-.5 ? vec4(2.,2.,0.,1.) : clip(c+vec2(q.x,-q.y)*(r*3.4)); q *= 3.4; }`, `
    in vec2 q; in float al; uniform mat3 C; uniform vec3 M, U, P; uniform float r; uniform sampler2D face; out vec4 o;
    void main(){
      vec3 m = C*M, s = C*U, tx = normalize(vec3(-1.,0.,0.)+m*m.x), ty = normalize(vec3(0.,1.,0.)-m*m.y);
      float d = length(q), disc = clamp((1.-d)*r+.5,0.,1.), glow = exp(-max(d-1.,0.)*2.1)*.15*(1.-disc); vec2 e = q*min(1.,.998/max(d,1e-4));
      vec3 n = tx*e.x+ty*e.y-m*sqrt(max(0.,1.-dot(e,e))), X = -m, pole = C*P, Z = normalize(pole-X*dot(pole,X)), Y = cross(Z,X), b = vec3(dot(n,X),dot(n,Y),dot(n,Z)), L = vec3(dot(s,X),dot(s,Y),dot(s,Z));
      vec3 t = texture(face, vec2(.5+b.y*.498,.5-b.z*.498)).rgb; vec2 g = (t.gb-.5)*2.; vec3 slope = vec3(0.,g*abs(g)*.34); slope -= b*dot(b,slope); n = normalize(b-slope*1.25);
      float up = dot(n,L), lit = clamp(2.*up/(max(up,0.)+b.x+.06),0.,1.3)*clamp((dot(b,L)+.02)/.07,0.,1.);
      o = vec4(vec3(.98,.965,.935)*(disc*t.r*(lit*.97+.018)+glow*(.25+.75*max(L.x*.5+.5,0.)))*al, (disc+glow)*al);
    }`);
  const face = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, face); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([190, 128, 128, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
  { // three grey pictures side by side, packed into one
    const im = new Image(); im.src = 'data:image/webp;base64,' + MOON;
    im.decode().then(() => {
      const S = im.naturalHeight, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 3 * S; c.height = S; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, 3 * S, S).data, o = new Uint8Array(S * S * 4);
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const k = (i * S + j) * 4, r = i * 3 * S + j; o[k] = d[r * 4]; o[k + 1] = d[(r + S) * 4]; o[k + 2] = d[(r + 2 * S) * 4]; o[k + 3] = 255; }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, face); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); wake();
    }, () => {});
  }

  const pSun = program(gl, COMMON + `
    uniform vec3 M, at; uniform float r, a, wide; out vec2 q; void main(){ q = vec2(gl_VertexID%2, gl_VertexID/2)*2.-1.; vec3 c = C*M; vec2 p = (at.z>0. ? at.xy : spot(c))+vec2(q.x,-q.y)*r*7.*wide; q *= 7.*wide; gl_Position = at.z<=0.&&c.z<-.5 ? vec4(2.,2.,0.,1.) : clip(p); }`, `
    in vec2 q; uniform float r, a, wide; out vec4 o;      // wide: from very far off it is all glare
    void main(){
      float d = length(q), mu = sqrt(max(0.,1.-d*d)), disc = clamp((1.-d)*r+.5,0.,1.), x = max(d-1.,0.);      // it darkens and reddens toward its edge, as the real one does
      vec3 c = mix(vec3(.99,.60,.24), vec3(1.,.97,.87), pow(vec3(mu),vec3(.5,.62,.8))); float g = (.40*exp(-x*3.4)+.20*exp(-x*.8))*smoothstep(7.,3.,d);
      if(wide>1.){ c = vec3(1.,.985,.95); g = (.62*exp(-x*1.05)+.30*exp(-x*.33))*smoothstep(7.*wide,3.*wide,d); }
      o = vec4(mix(wide>1.?vec3(1.,.90,.74)*g:vec3(1.,.74,.44)*g, c, disc), max(disc,g))*a;
    }`);
  const paint = G.painter(gl), hoop = ORION.make(gl, COMMON), mist = ORION.mist(gl, COMMON); let suns = null, lag = null, part0 = 0, beat0 = 0, hold0 = 0;      // hoop: the ring we stand in. beat0: seconds since Orion fell into line. hold0: whether he is still in it, or how much of his light is left
  let planet = null; if (!window.CITIES || !window.RELIEF) addEventListener('load', () => wake());      // the lights come after the first picture is up
  let eased = null, born = null, mx = 0, my = 0, sx = 0, sy = 0, held = null, sharp = 1, span = 0, count = 0, tried = false, swiped = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5; } }, { passive: true });

  // the sky can be taken hold of too: sideways moves the star on the line, and Orion turns in the hand
  const pull = (x, y = 0) => {
    if (near === LIGHT) { swiped += x; if (Math.abs(swiped) > .12) { tale.step(swiped < 0 ? 1 : -1); swiped = -1e3 * Math.sign(swiped); } return; }
    const r = rails.find(r => r.k === near && r.reach) || hour;
    if (near === CITY) { [-x * 12, y * 9].forEach((d, c) => { world[c] = clamp(world[c] + d, -9, 9); shove[c] = mix(shove[c], d * 60, .3); }); return; }      // and the Earth can be turned: it goes where the hand goes
    if (near === SIGHT) { if (lift.now > .98) { aim[0] = clamp(aim[0] + x * 2.9 * Math.min(vw, 900) / Math.min(vw, 620), -1.75, 1.75); aim[1] = clamp(aim[1] + y * 2, -.8, .8); } return; }
    r.put((r.hand ?? r.now) + x * r.reach);
  };
  // the first sky is spun about the pole, and stays under the hand. A day is a ring: behind now is this time tomorrow.
  let hub = [0, 0]; const whirl = h => { let v = (hour.hand ?? hour.now) + h; const lap = v < 0 ? TURN : v > 24 ? -TURN : 0; if (lap) { v += lap; hour.now += lap; } hour.put(v); };
  // the star on the line turns the sky and then goes back to the middle, so there is always as much line on both sides of it
  { let was = 0, back = 0; const rest = () => { cancelAnimationFrame(back); const from = +dial.value, t0 = performance.now(), go = now => { const x = calm.matches ? 1 : clamp((now - t0) / 520); dial.value = was = Math.round(from * (1 - x) ** 3); if (x < 1) back = requestAnimationFrame(go); }; if (from) go(t0); };
    dial.addEventListener('input', () => { cancelAnimationFrame(back); const v = +dial.value; whirl((v - was) / 60); was = v; wake(); });
    for (const e of ['change', 'pointerup', 'pointercancel']) dial.addEventListener(e, () => setTimeout(rest));
    dial.addEventListener('keydown', e => { const d = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, PageUp: 2, PageDown: -2 }[e.key]; if (!d) return; e.preventDefault(); whirl(d); wake(); }); }
  const about = (a, b) => { const p = [a[0] - hub[0], a[1] - hub[1]], q = [b[0] - hub[0], b[1] - hub[1]], r = Math.max(110, Math.hypot(...p)) * Math.max(110, Math.hypot(...q)); return Math.asin(clamp((q[0] * p[1] - q[1] * p[0]) / r, -1, 1)) / Math.PI * 12; };      // how many hours a hand has turned it
  fg.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; swiped = 0; if (open) toggle(false); });
  addEventListener('pointermove', e => { if (!held) return; const dx = e.clientX - held[0], dy = e.clientY - held[1], was = held; held = [e.clientX, e.clientY]; if (near === ZENITH) return whirl(about(was, held)); pull(dx / Math.min(vw, 900), dy / 620); }, { passive: true });
  for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { held = null; aim.fill(0); });

  // a phone knows which way is down, so the horizon can too. Without a sensor the button gives the world a push and lets it settle.
  const feel = e => {
    if (e.gamma == null) return; const b = e.beta * D, g = e.gamma * D, x = Math.cos(b) * Math.sin(g), y = Math.sin(b);
    if (Math.hypot(x, y) > .3) plumb = Math.atan2(x, y) + (screen.orientation?.angle || 0) * D;
  };
  let roll = 0, spin = 0, plumb = null, sensing = false;
  const level = $('level');
  if (calm.matches) level.replaceWith(level.textContent);
  else level.addEventListener('click', () => { spin += 5; wake(); if (plumb === null) window.DeviceOrientationEvent?.requestPermission?.().then(() => { sensing = false; }, () => {}); });

  // how far we have been moved over the Earth, in degrees
  const world = [0, 0], shove = [0, 0];
  const around = (k, a, b) => smooth(k - a, k - b, eased) * smooth(k + a, k + b, eased);

  // Each of them, close to, as the lens shows it. at: the middle of the lens, r: its size, s: how far it has opened
  const close = (j, at, r, s, a, t, px) => {
    const S = 1.86 * r, res = [fg.width, fg.height]; if (j) suns ||= SUNS.make(gl);
    const one = (kind, dx, dy, w, more) => suns.star(kind, { res, mid: [(at[0] + dx * s) * px, (at[1] + dy * s) * px], r: w * s * px, rest: w * px, a, t, aura: Math.min(w, .34 * r) * s * px, ...more });
    if (j === 0) { const R = rows(look(moon, POLE)), u = use1(pMoon, [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]]); gl.uniform2f(u.ctr, at[0] * px, at[1] * px); gl.uniform3fv(u.M, moon); gl.uniform3fv(u.U, sun); gl.uniform3fv(u.P, POLE); gl.uniform1i(u.face, 1); gl.uniform1f(u.dim, a); gl.uniform1f(u.bare, 1); gl.uniform1f(u.r, .72 * r * s * px); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return; }
    if (j === 1) one('sun', 0, 0, .66 * r);
    if (j === 2) { one('proxima', .10 * S, .345 * S, .0235 * S, { aura: .03 * S * s * px }); one('toliman', .215 * S, -.15 * S, .131 * S); one('rigil', -.165 * S, .035 * S, .186 * S); }      // three suns, to one scale
    if (j === 3) { one('sirius', -.08 * r, -.06 * r, .56 * r, { aura: .3 * r * s * px }); paint.dot([at[0] + .62 * r * s, at[1] + .52 * r * s], 6, -.3, a * smooth(.3, .9, s)); }      // and the white dwarf that goes round it
    if (j === 4) { const k = .93 * r / 68; suns.rubble({ res, mid: [at[0] * px, at[1] * px], k: k * s * px, px, a: a * smooth(.02, .3, s), t, share: clamp(.45 * (k / 5) ** 1.6, .16, 1) }); one('ran', 0, 0, Math.max(5, .055 * r), { aura: .14 * r * Math.sqrt(s) * px, glow: 1.25 }); }
    if (j === 5) {                                                                       // a year of theirs goes by in every second
      const k = S * .37, [x, y] = SUNS.pair(2000 + today / 365.25 + t), big = p => [at[0] - p[0] * k * SUNS.share * s, at[1] - p[1] * k * SUNS.share * s], little = p => [at[0] + p[0] * k * (1 - SUNS.share) * s, at[1] + p[1] * k * (1 - SUNS.share) * s];
      for (let i = 1; i < SUNS.path.length; i++) { paint.line(little(SUNS.path[i - 1]), little(SUNS.path[i]), 1, .34 * a * s); paint.line(big(SUNS.path[i - 1]), big(SUNS.path[i]), 1, .34 * a * s); }
      paint.show(res, px); const [bx, by] = big([x, y]); one('procyon', (bx - at[0]) / Math.max(s, 1e-6), (by - at[1]) / Math.max(s, 1e-6), S * .145); paint.dot(little([x, y]), clamp(.055 * r, 4, 8), -.15, a * smooth(.2, .8, s));
    }
    paint.show(res, px); gl.bindVertexArray(bare);
  };
  let use1 = null, years1 = null, flight = 0, glow1 = 0;      // flight: for how long the light has been on its way

  let masked = '';
  const draw = loop((t, dt, real = dt) => {
    const y = scrollY, want = tale.at(), soft = s => dt ? 1 - Math.exp(-dt * s) : 1;
    if (open && Math.abs(y - from) > 40) toggle(false);
    { let step = eased === null ? 0 : (want - eased) * soft(tale.moving() ? 14 : 9); if (dt && want >= LIGHT && Math.max(eased, want) > LIGHT && eased >= LIGHT) step = clamp(step, -1.7 * PACE * dt, PACE * dt); eased = eased === null ? want : eased + step; }
    if (Math.abs(eased - want) < .0004) eased = want;
    const i = Math.min(secs.length - 2, Math.floor(eased)), f = eased - i;
    near = Math.round(eased);
    if (near !== page || !draw.lit) {
      page = near; draw.lit = true; const now = (el, on) => on ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current');
      pips.forEach((c, j) => c.classList.toggle('on', j === page)); ways.forEach((a, j) => now(a, j === page));
      mail.inert = page === REACH; mail.style.opacity = mail.inert ? 0 : 1;
    }
    if (Math.abs(eased - near) < .02 && !tale.moving()) visit(near);
    // as sharp as the machine can keep up with: start in the middle, try the top once, and step down if frames come late
    if (dt) { span += dt; if (++count === 40) { const ms = span / count * 1e3; if (ms > 24 && sharp > 0) { sharp--; tried = true; } else if (ms < 18 && sharp < 2 && !tried && t > 6) { sharp++; } span = count = 0; } }

    // where the words are on screen right now, so the stars can make room
    const hole = (j, set = holes) => {
      const h = set[j], end = tops[j] + secs[j].offsetHeight - vh, dy = y < tops[j] ? tops[j] - y : y > end ? end - y + tale.shift(j) : tale.shift(j); let top = h[1] + dy;
      if (j === SPECTRUM && set === holes && dy < 0 && !compact.matches) top = Math.max(top, Math.min(84, more[j][1] + more[j][3] + dy - h[3]));      // beside a tall list of skills these words stay where they are
      return [h[0], top, h[2], h[3]];
    };
    root.classList.toggle('long', !open && [i, i + 1].some(j => tale.ink(j) > .02 && [hole(j), hole(j, more)].some(h => h[1] + h[3] > 0 && (h[1] < 50 && h[0] < 230 || h[1] < 14 && h[0] + h[2] > vw - 120))));   // words are passing under the header

    // how long the reader has been here, and what the picture does with it
    born ??= t; const e0 = clamp((t - born) / 5.5); opening = calm.matches || test || eased > .5 ? 1 : 1 - Math.pow(1 - e0, 3);
    const taken1 = lineup.hand !== null || held && near === SIGHT;
    if (!taken1 || held || lineup.el.matches(':active,:focus-visible')) idle = 0; else if ((idle += real) > SHOW.let && !test) { since[SIGHT] = resume(since[SIGHT], lineup.hand); lineup.hand = null; idle = 0; }
    if (!test) since.forEach((_, j) => { const d = Math.abs(eased - j); if (d > .97) since[j] = j === SIGHT && eased > j ? SHOW.to : 0; else if (calm.matches) since[j] = 99; else if (d < .16 && !(j === SIGHT && taken1)) since[j] += real; });
    for (const r of rails) {
      if (r.hand !== null && Math.abs(eased - r.from) > .97) r.hand = null;

      const to = r.hand ?? r.auto(since[r.k]); r.now += (to - r.now) * soft(r.hand === null ? 9 : 14); if (Math.abs(to - r.now) < 2e-4) r.now = to;
    }
    if (hour.hand === null && opening < 1) hour.now = (opening - 1) * rewind;
    for (const r of rails) if (Math.abs(eased - r.k) < 1.2) r.show();
    if (near !== SIGHT && !test) aim.fill(0); for (const c of [0, 1]) { turn[c] += (aim[c] - turn[c]) * soft(held ? 9 : 2.6); if (Math.abs(aim[c] - turn[c]) < 2e-4) turn[c] = aim[c]; }
    jobs.run(dt, soft, Math.abs(eased - LIGHT) < .6);
    const ms = clock() + hour.now * 36e5, L = here(ms), sunAlt = altitude(L); tell(ms, sunAlt, Math.abs(hour.hand ?? 0) > .02);

    chart = dt ? clamp(chart + (open ? 1 : -1) * dt / 1.1) : +open; const e = smooth(0, 1, chart), rest = 1 - e;
    const touring = around(LIGHT, .55, .05) * rest, below = around(BELOW, .4, .02) * rest;

    drift += ((lift.now > .995 ? 1 : 0) - drift) * soft(lift.now > .995 ? .55 : 6);
    const all = views(L), V = all.V, v = scene(all, i, f), at = key => v[key];
    let k = v.k, q = v.q, X0 = v.x, Y0 = v.y;
    if (e) { const c = chartOf(); q = slerp(q, c.q, e); k = Math.exp(mix(Math.log(k), Math.log(c.k), e)); X0 = mix(X0, c.x, e); Y0 = mix(Y0, c.y, e); }
    let R = rows(q);
    // the Earth: it comes up as we turn away from Orion, and falls behind when we leave for the Moon
    if (!(held && near === CITY)) for (const c of [0, 1]) { world[c] += shove[c] * dt; shove[c] *= Math.exp(-dt * 2.6); world[c] *= Math.exp(-dt * .7); if (!dt || Math.abs(world[c]) < 1e-3) world[c] = 0; }
    // level
    if (sensing !== below > 0) { sensing = below > 0; plumb = null; removeEventListener('deviceorientation', feel); if (sensing) addEventListener('deviceorientation', feel); }
    if (dt) { const to = plumb === null ? 0 : -plumb, off = Math.atan2(Math.sin(roll - to), Math.cos(roll - to)); spin += (-30 * off - 3.6 * spin) * dt; roll += spin * dt; if (!below) roll = spin = 0; }
    const level1 = R => { if (!roll || !below) return R; const c = Math.cos(roll * below), s = Math.sin(roll * below); return [R[0].map((x, j) => c * x - s * R[1][j]), R[1].map((x, j) => s * R[0][j] + c * x), R[2]]; }; R = level1(R);

    sx += (mx - sx) * (1 - Math.exp(-dt * 3)); sy += (my - sy) * (1 - Math.exp(-dt * 3));
    const flip = at('flip') * rest, coin = [Math.cos(flip), Math.sin(flip) / (ORION.HELD * k)], sway = 26 * (1 - at('ring')) * (1 - below) * smooth(ZENITH, SIGHT, eased) * rest, cx = X0 * vw - sx * sway, cy = Y0 * vh - sy * sway, pool = mix(at('pool'), 1, e), T = at('T') * opening * rest, dim = mix(at('dim'), 1, e), orb = v.orb, earth = at('earth') * rest, ring = at('ring') * rest, lines = at('lines') * rest;
    // Orion has an eye of his own, which is not where the rest of the sky is seen from until he is in line. solo: how much of him is drawn that way
    const his = v.his && rest > .01 ? v.his : null, solo = his ? smooth(0, .12, his.up) * rest : 0; if (his) { his.x -= sx * sway; his.y -= sy * sway; }
    const flat = m => [m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]];
    const C = flat(R), H = [...L.E, ...L.N, ...L.Z], out = 1 - smooth(0, .8, Math.abs(eased - LIGHT));

    const fine = (lo, hi, dots) => clamp(Math.sqrt(dots / vw / vh), lo, hi);      // a small screen can afford a finer picture
    const p0 = fit(bg, [fine(1, 1.5, 8e5), fine(1.25, 2, 16e5), 2][sharp]), bu = back.u;
    g0.viewport(0, 0, bg.width, bg.height); g0.useProgram(back.p); g0.bindVertexArray(empty);
    { // the ground goes with the sky, until we leave it
      const o = orb ? [flat(level1(rows(orb.q))), orb.x * vw, orb.y * vh, Math.max(orb.k, 1.7), orb.air] : [C, cx, cy, k, 400]; g0.uniform1f(bu.pale, orb ? smooth(34, 6, orb.k) : 0); g0.uniformMatrix3fv(bu.Cg, false, o[0]); g0.uniform2f(bu.cg, o[1] * p0, o[2] * p0); g0.uniform1f(bu.kg, o[3] * p0); g0.uniform1f(bu.air, o[4]);
    }
    g0.uniformMatrix3fv(bu.C, false, C); g0.uniformMatrix3fv(bu.H, false, H); g0.uniform3fv(bu.sun, sun); g0.uniform1f(bu.sunAlt, sunAlt);
    g0.uniform2f(bu.lid, .36 * smooth(-6, 6, sunAlt) * around(BELOW, .8, .35) * rest, 50 * p0); g0.uniform2f(bu.res, bg.width, bg.height); g0.uniform2f(bu.ctr, cx * p0, cy * p0);
    g0.uniform1f(bu.pool, pool); g0.uniform3f(bu.coin, coin[0], coin[1] / p0, smooth(.02, .3, flip)); g0.uniform1f(bu.k, k * p0); g0.uniform1f(bu.earth, orb ? orb.on * rest : earth); g0.uniform1f(bu.milky, mix(at('milky'), .4, e)); g0.uniform1f(bu.dim, dim);
    g0.drawArrays(g0.TRIANGLES, 0, 3);

    const px = fit(fg, [fine(1.25, 2, 12e5), fine(2, 3, 3e6), 3][sharp]);
    gl.viewport(0, 0, fg.width, fg.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const H6 = [hole(i), hole(i + 1), hole(i, more), hole(i + 1, more), ...nooks].flat().map(x => x * px), inks = [tale.ink(i), tale.ink(i + 1), tale.ink(i), tale.ink(i + 1)].map(x => x * rest).concat(1, 1);
    const use = ({ p, u }, frame = C) => {
      gl.useProgram(p); gl.uniformMatrix3fv(u.C, false, frame); if (u.H) gl.uniformMatrix3fv(u.H, false, H);
      gl.uniform2f(u.res, fg.width, fg.height); gl.uniform2f(u.ctr, cx * px, cy * px); gl.uniform2f(u.coin, coin[0], coin[1] / px); gl.uniform1f(u.k, k * px);
      const set = (key, x) => u[key] && gl.uniform1f(u[key], x);
      set('px', px); set('earth', earth); set('under', at('under')); set('veil', mix(at('veil'), 1, e)); set('dim', dim * pool);
      if (u.still) { gl.uniform3f(u.still, pole[0] * px, pole[1] * px, V[AWE].still * around(AWE, .9, .1) * rest * px); gl.uniform3f(u.orb, ...(orb ? [orb.x * vw, orb.y * vh, Math.max(.01, orb.k * smooth(0, .08, f))] : [0, 0, 0]).map(x => x * px)); }
      if (u.hole) gl.uniform4fv(u.hole, H6); if (u.ink) gl.uniform1fv(u.ink, inks); if (u.tag) { gl.uniform4fv(u.tag, tags); gl.uniform1fv(u.hush, hush); } return u;
    };
    use1 = use;
    const pole = (c => [cx - c[0] / (1 + c[2]) * k, cy - c[1] / (1 + c[2]) * k])(R.map(r => r[2]));      // where the sky stands still
    const strokes = (set, n, on, trim = 1, frame) => { const u = use(pLine, frame); gl.uniform1f(u.trim, trim); gl.uniform1f(u.ground, +(set === figures)); gl.uniform1f(u.on, on); gl.bindVertexArray(set); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
    hub = pole; const spot = v => { const c = R.map(r => dot(r, v)); return [cx - c[0] / (1 + c[2]) * k, cy - c[1] / (1 + c[2]) * k, c[2]]; };
    let u;
    if (T > .004) { u = use(pArc); gl.uniform1f(u.T, T); gl.bindVertexArray(arcs); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (K + 1), bright); }
    if (lines > .01) strokes(figures, ln, lines);

    if (ring > .01) strokes(compass, 72, ring * 1.5, 0, [0, 1, 2].flatMap(c => R.map(r => dot(r, [L.E, L.N, L.Z][c]))));
    if (e > .01) { strokes(dipper, PLOUGH.length, .5 * e); for (const [a, b] of PLOUGH) if (visited.has(a) && visited.has(b)) { const p = spot(DIPPER[a]), q = spot(DIPPER[b]), g = Math.min(.22, 12 / Math.hypot(q[0] - p[0], q[1] - p[1])); paint.line([mix(p[0], q[0], g), mix(p[1], q[1], g)], [mix(q[0], p[0], g), mix(q[1], p[1], g)], 1.35, e); } paint.show([fg.width, fg.height], px); gl.bindVertexArray(bare); }
    { // streaks, while the camera is on its way
      const faint = v.faint ?? 1, now = { q, k, cx, cy }, g = dt ? soft(17) : 1; if ((v.part || 0) !== part0) { part0 = v.part || 0; lag = null; } lag = lag && dt ? { q: slerp(lag.q, q, g), k: mix(lag.k, k, g), cx: mix(lag.cx, cx, g), cy: mix(lag.cy, cy, g) } : now;
      const speed = smooth(.004, .03, Math.acos(clamp(dot(rows(lag.q)[2], rows(q)[2]), -1, 1)) + Math.abs(Math.log(lag.k / k)));
      if (speed > .01 && earth < .01 && !orb && flip === 0 && dim > .3) { u = use(pDash); gl.uniformMatrix3fv(u.C0, false, flat(rows(lag.q))); gl.uniform3f(u.c0, lag.cx * px, lag.cy * px, lag.k * px); gl.uniform1f(u.on, .8 * (1 - smooth(.02, .3, T)) * speed * faint * dim * pool * mix(at('others'), 1, e)); gl.bindVertexArray(arcs); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bright); }
      if (flip > 0) lag = null;      // the dome and the sky round Orion are not seen by the same eye
    }
    const stars = (k, all = v.part ?? !(eased > BELOW + .5 && eased < LIGHT + .5)) => { gl.uniform1f(u.t, t); gl.uniform1f(u.others, mix(at('others'), 1, e)); gl.uniform1f(u.solo, solo); gl.uniform1f(u.zoom, clamp(Math.sqrt(k / 640), .85, 2.1)); gl.bindVertexArray(points); gl.drawArrays(gl.POINTS, 0, n + (all ? 4 : 0)); };      // that evening the planets stood elsewhere
    if (dim * pool > .003) {
      u = use(pStar); gl.uniform1f(u.rise, 0); gl.uniform1f(u.dim, dim * pool * mix(v.faint ?? 1, 1, e)); stars(k);
      if (v.twin && v.twin.faint * rest > .003) { const w = v.twin; u = use(pStar, flat(rows(w.q))); gl.uniform1f(u.rise, 0); gl.uniform2f(u.ctr, (w.x * vw - sx * sway) * px, (w.y * vh - sy * sway) * px); gl.uniform1f(u.k, w.k * px); gl.uniform1f(u.dim, dim * w.faint * rest); stars(w.k, true); }
    }
    u = use(pMoon); gl.uniform3fv(u.M, moon); gl.uniform3fv(u.U, sun); gl.uniform3fv(u.P, POLE); gl.uniform1i(u.face, 1); { const o = dim * pool * (his ? at('others') * mix(drift, 1, i === SIGHT ? smooth(.3, 1, f) : 0) : 1) * rest * (1 - around(CITY, .9, .4)) * (1 - around(LIGHT, .9, .3)); gl.uniform1f(u.dim, o); gl.uniform1f(u.bare, 0); gl.uniform1f(u.r, 11 * px); gl.bindVertexArray(bare); if (o > .003) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (his) {
      const S = his, small = tight(), apart = smooth(.02, .55, S.out), clear1 = 1 - ease(.02, .22, S.lined) * (1 - smooth(.94, 1, S.lined)), front = dot(S.eye, S.home[2]) > 0;      // front: we are on his side of the ring, so he stands before it
      const brass = () => { const on = rest * smooth(.04, .5, S.up > 0 ? 9 : flip); if (S.out > .02 && on > .01) hoop(use, px, S.home, S, on); };
      if (front) brass();
      if (solo > .003) {
        const fade = solo * smooth(SIGHT + .5, SIGHT + .06, eased), lined = S.lined > .995 && S.out < .004; hold0 = clamp(hold0 + (lined ? dt / .1 : -dt / .5)); beat0 = hold0 ? beat0 + dt : 0;
        { const on = fade * smooth(.55, 1, S.up) * smooth(.1, .9, S.bloom) * mix(1, .72, 1 - apart); if (on > .01) mist(use, px, S.home, S, CLOUDS, on); }
        const { at, here, his: him } = ORION.draw(paint, S, { stars: HIS, lines: HUNT, rise: S.rise, on: fade, apart, threads: smooth(.12, .7, S.out), flat: smooth(.2, .8, S.out) * smooth(.75, 1, S.up), bloom: S.bloom, small, beat: calm.matches || test ? null : beat0, hold: hold0, t: calm.matches ? 0 : t }); paint.show([fg.width, fg.height], px);
        u = use(pStar, flat(S.R)); gl.uniform2f(u.ctr, S.x * px, S.y * px); gl.uniform2f(u.coin, 1, 0); gl.uniform1f(u.k, S.k * px); gl.uniform1f(u.earth, 0); gl.uniform1f(u.dim, 1); gl.uniform1f(u.rise, S.rise); gl.uniform3fv(u.eye, S.eye); stars(S.k);
        if (S.tipping) { gl.uniform1f(u.rise, 0); gl.uniform1f(u.solo, 1); gl.uniform1f(u.others, .42 * smooth(.12, .95, S.up)); gl.drawArrays(gl.POINTS, 0, n + 4); }      // the sky that was in the ring is all round it before the ring has settled
        // what is said of him while he is in pieces. The names stand beside their stars, or over and under them when he lies on his side.
        const shown = smooth(.62, .98, S.out) * clear1 * smooth(.8, 1, S.up) * smooth(.5, .95, S.bloom), arm = small ? 9 : 14;
        for (const s of fars) { const [x, y] = at[s.i], lies = Math.abs(x - here[0]) > 1.2 * Math.abs(y - here[1]), high = HIS[s.i].v[2] > S.home[2][2] - .03; s.low = lies; s.el.classList.toggle('low', lies); s.at = lies ? [x, y + (high ? -34 : 4)] : [x + (s.left ? -arm : arm), y]; s.show = shown;
          if (s.i === 2) { const feet = [him[5], him[6]]; s.at = lies ? [x, Math.max(...feet.map(p => p[1])) + (small ? 20 : 12)] : [Math.max(x, ...feet.map(p => p[0])) + arm, y]; } }      // the belt is so near the hunter that its name stands clear of him
        const low = ORION.rim(S.home).map(p => ORION.seat(S, p)).reduce((a, b) => b[1] > a[1] ? b : a); you0.at = [Math.min(mix(here[0], low[0], .8), vw - 54), low[1] + 3];      // under the ring
         you0.show = shown; paint.ring(here, 5, .9 * apart * smooth(.2, .6, S.up) * fade); paint.dot(here, 3.4, -.2, apart * smooth(.2, .6, S.up) * fade); paint.show([fg.width, fg.height], px);
      }
      if (!front) brass();
    }
    gl.bindVertexArray(bare);
    const away = clamp((eased - LIGHT - .3) / .6) * rest, homing = i === LIGHT ? f : eased >= REACH ? 1 : 0;
    // where the Earth stands while we close in on it: at first where the map has it, and then where Voyager sees it
    const nest = g => { const { q: Q, unit, x, y } = V[REACH], M = rows(Q), to = [x * vw - dot(M[0], EARTH) * unit - sx * sway, y * vh - dot(M[1], EARTH) * unit - sy * sway]; return V[LIGHT].years.home.map((p, c) => mix(p, to[c], g)); };
    if (homing > 0 && rest > .01) {                                                                    // home, from a day away. While we leave, the Earth's own path is so near that it looks straight. Then it bends, and closes round the Sun.
      const { q: Q, unit } = V[REACH], M = rows(Q), on = p => [-dot(M[0], p), -dot(M[1], p)], e0 = on(EARTH), S = unit * Math.exp(-DIVE * (1 - dive(homing))), at0 = nest(ease(0, .9, homing)), put = p => { const a = on(p); return [at0[0] + (a[0] - e0[0]) * S, at0[1] + (a[1] - e0[1]) * S]; };
      const said1 = [REACH, LIGHT].map(j => [hole(j), tale.ink(j)]), clear = ([x, y]) => said1.reduce((a, [words, ink]) => a * (1 - ink * (1 - smooth(4, 60, Math.hypot(Math.max(words[0] - x, 0, x - words[0] - words[2]), Math.max(words[1] - y, 0, y - words[1] - words[3]))))), 1), show = smooth(0, .5, away), out = ([x, y]) => x < -60 || y < -60 || x > vw + 60 || y > vh + 60;
      for (const w of WORLDS) { let p = put(w.ring[0]), a = clear(p); for (let i = 1; i < w.ring.length; i++) { const q = put(w.ring[i]), b = clear(q), deep = dot(M[2], w.ring[i]) / Math.hypot(...w.ring[i]), g = show * (w.at === EARTH ? .62 : .34) * (.72 - .28 * deep / .82); if (!(out(p) && out(q))) paint.line(p, q, 1, g * a, g * b); p = q; a = b; } }
      const star0 = put([0, 0, 0]); u = use(pSun); gl.uniform3f(u.at, star0[0] * px, star0[1] * px, 1); gl.uniform3fv(u.M, HOME); gl.uniform1f(u.a, show * clear(star0)); gl.uniform1f(u.r, 4.4 * px); gl.uniform1f(u.wide, 1.7); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      for (const w of WORLDS) { const p = put(w.at); if (w.at === EARTH) paint.dot(p, mix(5.6, w.wide, smooth(.1, .9, homing)), w.bv, smooth(0, .16, homing) * rest * clear(p)); else if (!out(p)) paint.dot(p, w.wide, w.bv, show * clear(p) * .95); }
      const beat = calm.matches || test ? 0 : (t * .22) % 1; paint.ring(at0, 11, smooth(.9, 1, away) * .9); if (beat) paint.ring(at0, 11 + 26 * beat, smooth(.9, 1, away) * .4 * (1 - beat) ** 2);
      paint.show([fg.width, fg.height], px); gl.bindVertexArray(bare); earth1.at = at0; sun1.at = star0; worlds1.forEach((s, j) => { s.at = put(WORLDS[j + 4].at); });
    }


    // the Earth on that evening, in front of every star, and the Sun behind it. Then we back away from it, and it is the place on the map where we are.
    const climb = i === BELOW ? 1 - ease(.12, 1, f) : 0, leave = i === CITY ? f : 0, came = i === CITY ? f : i === LIGHT ? 1 : 0, left = i === LIGHT ? f : 0;
    const plan = V[LIGHT].years, zoom1 = YEARS.scale(plan, LIGHTS, jobs.tour), lean1 = YEARS.UP, here1 = nest(ease(0, .9, left)); let S1 = zoom1.S * Math.exp(DIVE * dive(left)), ball = S1 * YEARS.EARTH;
    const shown = rest * (i === BELOW ? smooth(.1, .34, f) : i === CITY ? 1 : i === LIGHT ? smooth(.8, 2, ball) * (1 - smooth(0, .2, left)) : 0);
    const earthly = () => {
      planet ||= ORBIT.make(gl, COMMON, () => wake());
      const idle = calm.matches || test ? 0 : .5 * Math.sin(t * .07), h = ORBIT.pose(world[0] + sx * 1.1 + idle, world[1] - sy * .9), R1 = ORBIT.tip(h.R, 74 * climb), small = tight(), far1 = 1 / Math.sin(2 * Math.atan(ball / (came === 1 ? k : V[LIGHT].k))); let mid = ORBIT.middle(R1, h.U, ORBIT.VIEW.far), lamp = spun(ORBIT.at(dusk.now), sunThen, -1);
      if (came) {
        const c0 = mid.map(x => x / ORBIT.VIEW.far), v0 = V[CITY], p0 = [v0.x * vw - c0[0] / (1 + c0[2]) * v0.k, v0.y * vh - c0[1] / (1 + c0[2]) * v0.k], D1 = Math.exp(mix(Math.log(ORBIT.VIEW.far), Math.log(far1), ease(0, .97, came))), wide1 = (D, k) => k * Math.tan(Math.asin(Math.min(1, 1 / D)) / 2), r0 = wide1(ORBIT.VIEW.far, v0.k), r1 = came < 1 ? wide1(D1, k) : ball, g = came < 1 ? clamp((r1 - ball) / (r0 - ball)) ** .86 : 0, at = p0.map((x, c) => mix(here1[c], x, g));      // it shrinks toward its place on the map, as things do that we leave behind
        const p = [(cx - at[0]) / k, (cy - at[1]) / k], n2 = p[0] * p[0] + p[1] * p[1]; mid = [2 * p[0] / (1 + n2) * D1, 2 * p[1] / (1 + n2) * D1, (1 - n2) / (1 + n2) * D1];
        const [dx, dy] = LIGHTS[1].dir, was = R1.map(r => dot(r, lamp)), w = ease(.06, .8, came), now = A.unit([mix(was[0], -dx, w), mix(was[1], dy * YEARS.UP, w), mix(was[2], dy * Math.cos(YEARS.LEAN), w)]); lamp = [0, 1, 2].map(c => R1[0][c] * now[0] + R1[1][c] * now[1] + R1[2][c] * now[2]);      // on the map the Sun has a place of its own
        if (came < 1) { S1 *= r1 / ball; ball = r1; here1.splice(0, 2, ...at); }
      }
      if (shown < .003) return;
      { const s = R1.map(r => dot(r, spun(ORBIT.at(dusk.now), sunThen, -1))), o = shown * (1 - smooth(.02, .3, came)); if (s[2] > -.2 && o > .003) { u = use(pSun); gl.uniform3f(u.at, (cx - s[0] / (1 + s[2]) * k) * px, (cy - s[1] / (1 + s[2]) * k) * px, 1); gl.uniform3fv(u.M, sunThen); gl.uniform1f(u.a, o); gl.uniform1f(u.r, 7.5 * px); gl.uniform1f(u.wide, 2.4); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      if (came && ball < 160) { const m = 1.4 * ball + 6; gl.enable(gl.SCISSOR_TEST); gl.scissor((here1[0] - m) * px, fg.height - (here1[1] + m) * px, 2 * m * px, 2 * m * px); }
      planet(use, { R: R1, mid, sun: lamp, on: shown, small, t: calm.matches || test ? 3 : t, behind: fall.now * (1 - answer.now) }); gl.disable(gl.SCISSOR_TEST);
      const put = c => [cx - c[0] / (1 + c[2]) * k, cy - c[1] / (1 + c[2]) * k];
      towns.forEach((s, j) => { const g = ORBIT.sight(R1, mid, ORBIT.TOWNS[j].v); s.at = put(g.c); s.show = small && j > 1 ? 0 : smooth(.07, .14, g.mu); });
    };
    if ((shown > .003 || came > 0 && came < 1) && window.CITIES && window.RELIEF) earthly();

    /* old light: every light at its true distance, and what it sent out then, on its way to us */
    const onmap = rest * smooth(.5, .94, came) * (1 - smooth(.3, .72, left)), near1 = rest * smooth(.9, 1, came) * (1 - smooth(0, .16, left)) * (compact.matches ? smooth(84, 14, Math.abs(hole(LIGHT)[1] - holes[LIGHT][1])) : 1);      // on a phone the words come over the map as they go
    const fly = rest * (1 - smooth(.3, .62, left)) * (compact.matches ? smooth(84, 14, Math.abs(hole(LIGHT)[1] - holes[LIGHT][1])) : 1);      // the lights themselves go past us, on every side
    if (onmap > .003) {
      const { cell, seats } = plan, { j, s, ref } = zoom1, cur = s < .5 ? j : j + 1, L1 = LIGHTS[cur], put = (d, dir) => [here1[0] + S1 * d * dir[0], here1[1] - S1 * d * dir[1] * lean1], opened = q => near1 * (q === j ? 1 - smooth(.02, .3, s) : q === j + 1 ? smooth(.74, .99, s) : 0), open1 = opened(cur), still1 = calm.matches || !!test, wide1 = !compact.matches;
      const stay = near1 > .9 && Math.abs(jobs.tour - cur) < .02; flight = stay ? flight + dt : 0; glow1 += ((stay ? 1 : 0) - glow1) * soft(8);
      const trip = 3.6, ph = still1 ? .56 : Math.max(0, flight - .35) % (trip + 1.9) / trip, wave = clamp(1 - ph), lit = glow1 * smooth(0, .04, ph) * (1 - smooth(.985, 1.03, ph)), beat = still1 || ph < 1 ? 0 : (ph - 1) * trip / 1.6;
      const P = put(L1.d, L1.dir), lens = P.map((x, c) => x + seats[cur].to[c] * (cell + seats[cur].reach)); years1 ||= YEARS.make(gl, COMMON);
      years1(use, px, { home: here1, ex: [1, 0], ey: [0, -lean1], S: S1, ref: ref * Math.exp(-DIVE * dive(left)), on: onmap, wave: wave * L1.d / ref, lit, lens: open1 > .01 ? [...lens, cell * open1] : [0, 0, 0] });
      const inside = ([x, y]) => x > -40 && y > -40 && x < vw + 40 && y < vh + 40, toYou = (p, a0, a1, from = 1) => { const L = Math.hypot(p[0] - here1[0], p[1] - here1[1]), g = Math.min(.9, (ball + 13) / L); paint.line([mix(here1[0], p[0], from), mix(here1[1], p[1], from)], [mix(here1[0], p[0], g), mix(here1[1], p[1], g)], 1, a0, a1); };
      LIGHTS.forEach((l, q) => {
        if (q > j + 1 || q > cur && s < .3 || q < 2 && q !== j && q !== cur) return; const p = put(l.d, l.dir), out = Math.hypot(p[0] - here1[0], p[1] - here1[1]), a = (left ? fly : near1) * (q < 2 && q !== cur ? smooth(6, 60, out) : 1), now = q === cur ? open1 : 0;
        const far = Math.min(1, 1.5 * vw / out), end = [mix(here1[0], p[0], far), mix(here1[1], p[1], far)]; toYou(end, a * mix(.13, .34, now), a * mix(.13, .34, now)); if (inside(p)) paint.dot(p, mix(4.4, 6.6, now), l.bv, a);
        past1[q].at = p; past1[q].left = seats[cur].left[q - 2] ?? false; past1[q].show = q < cur || q === j && s > .3 ? smooth(24, 46, out) * (q === j ? smooth(.3, .6, s) : 1) : 0;
      });
      for (const q of past1.slice(j + 2)) q.show = 0;
      if (lit > .01) { const at = put(L1.d * wave, L1.dir); paint.line(P, at, 1.5, .12 * lit, .95 * lit); paint.dot(at, 6.2, -.1, lit); }      // the light on its way
      if (open1 > .01) { const [tx, ty] = seats[cur].to; paint.line([P[0] + tx * 5, P[1] + ty * 5], [P[0] + tx * seats[cur].reach, P[1] + ty * seats[cur].reach], 1, .6 * open1); paint.ring(lens, cell * open1, .62 * open1); }
      const rim1 = Math.max(9, ball + 6); paint.dot(here1, 5.6, -.05, near1 * (1 - smooth(1.5, 3.5, ball))); paint.ring(here1, rim1, .85 * near1); if (beat > 0 && beat < 1) paint.ring(here1, rim1 + 26 * beat, .8 * near1 * (1 - beat) ** 2, 1.3);
      paint.show([fg.width, fg.height], px); gl.bindVertexArray(bare); if (open1 > .01) close(cur, lens, cell, open1, near1, t, px);
      // what is written on the map
      you1.at = [here1[0], here1[1] + rim1]; you1.show = near1; log.at = [lens[0], lens[1] + cell * open1]; log.show = smooth(.7, 1, open1); if (log.name !== L1 || log.two !== seats[cur].two) { log.name = L1; log.two = seats[cur].two; const [a, b] = YEARS.say(L1); log.el.replaceChildren(a, log.two ? document.createElement('br') : ' ', b); log.el.w = 0; }
      const M1 = marks1[cur], gap = M1.length > 1 ? S1 * (M1[1][0] - M1[0][0]) * Math.hypot(L1.dir[0], L1.dir[1] * lean1) : 1e3, every = [1, 2, 3, 5].find(e => gap * e > 44) || 9;
      ticks1.forEach((el, q) => { const m = M1[q]; el.show = 0; if (!m || (q + 1) % every) return; if (el.name !== m[1]) { el.name = el.el.textContent = m[1]; el.el.w = 0; } { const p = put(m[0], L1.dir), n = YEARS.beside([L1.dir[0], -L1.dir[1] * lean1], wide1); el.at = [p[0] + n[0], p[1] + n[1]]; } const past = smooth(-.12, .12, (m[0] - wave * L1.d) / (M1[1] ? M1[1][0] - M1[0][0] : .4 * L1.d)) * lit; el.show = open1 * mix(.66, 1, past) * smooth(48, 60, Math.hypot(el.at[0] - here1[0], el.at[1] - here1[1])); });      // the years light up as the light goes by
      scale1.forEach(el => { const at = put(el.far, LIGHTS[j + 1].dir), r = Math.hypot(at[0] - here1[0], at[1] - here1[1]), arm = seats[j + 1].arm; { const n = YEARS.beside([LIGHTS[j + 1].dir[0], -LIGHTS[j + 1].dir[1] * lean1], wide1); el.at = [at[0] + n[0] * 1.6, at[1] + n[1] * 1.3]; } el.show = near1 * smooth(.03, .2, s) * smooth(.93, .72, s) * smooth(46, 96, r) * smooth(1.06 * arm, .8 * arm, r); });
    } else flight = 0;

    // names
    let spoken = 0; const taken = [], show = (1 - clamp(Math.abs(eased - near) * 5)) * rest, busy = [hole(near), hole(near, more)];
    fg.style.cursor = near === BELOW ? 'auto' : '';
    for (const s of labels) {
      let o = 0;
      if (s.on.includes(near) && show > 0) {
        const v = typeof s.v === 'function' ? s.v(L) : s.v; let [X, Y, z] = s.at ? [...s.at, 1] : spot(v); if (s.cls === 'card' && X > 0 && X < vw) X = clamp(X, 13, vw - 13);
        if (s.at || z > -.2 && (s.cls === 'card' || V[near].earth === 0 || dot(v, L.Z) > .09)) {
          const hit = busy.some(b => X > b[0] - 90 && X < b[0] + b[2] + 14 && Y > b[1] - 28 && Y < b[1] + b[3] + 18);
          const { pinned = false, low = false } = s, w = s.el.w ||= s.el.offsetWidth, dome = V[near].ring && s.cls !== 'card'; let flip = !low && (s.left ?? false) || !pinned && !low && X > (V[near].ring ? cx + .66 * k : vw - w - 8);      // pinned: we have chosen a place for it
          if (low) X = clamp(X, w / 2 + 8, vw - w / 2 - 8);
          // in the dome a name stands on whichever side of its star keeps it off the words, off the other names and clear of the trees. It stays on that side while it can.
          const meets = (a, b, m) => a[0] < b[0] + b[2] + m && b[0] < a[0] + a[2] + m && a[1] < b[1] + b[3] + 4 && b[1] < a[1] + a[3] + 4, spare = f => {
            const r = [f ? X - w : X, Y, w, 22], h0 = hole(near), dy = h0[1] - holes[near][1], far = Math.max(...[0, w].flatMap(x => [4, 18].map(y => Math.hypot(r[0] + x - cx, Y + y - cy))));
            return far < .955 * k && r[0] > 6 && r[0] + w < vw - 6 && !words.some(q => meets(r, [q[0], q[1] + dy, q[2], q[3]], 12)) && !taken.some(q => meets(r, q, 8)) && !(X > h0[0] - 6 && X < h0[0] + h0[2] + 6 && Y > h0[1] - 10 && Y < h0[1] + h0[3] + 6);
          };
          let lost = false; if (dome) { flip = s.side ?? false; if (!spare(flip)) { if (spare(!flip)) flip = !flip; else lost = true; } s.side = flip; }
          const box = dome ? [flip ? X - w : X, Y, w, 22] : low ? [X - w / 2, Y + (s.drop ?? 10) - 10, w, 20] : [flip ? X - w : X, Y - 10, w, 26];
          const under = nooks.some(q => box[0] < q[0] + q[2] + 8 && q[0] < box[0] + box[2] + 8 && box[1] < q[1] + q[3] && q[1] < box[1] + box[3]);
          const clash = taken.some(q => box[0] < q[0] + q[2] + 8 && q[0] < box[0] + box[2] + 8 && box[1] < q[1] + q[3] && q[1] < box[1] + box[3]);
          const cut = !pinned && !low && s.cls !== 'card' && (X < 4 || X > vw - 4 || box[0] < 2 || box[0] + box[2] > vw - 2);      // a name that would run off the screen is left out
          if (dome ? !lost && !under : !under && !cut && (s.sure > 1 || s.sure && !hit || !clash && !hit)) { o = show * (s.cls ? 1 : .85) * opening * (pinned ? s.show || 0 : s.show ?? 1); if (o > .01) taken.push(box); }
          s.el.classList.toggle('flip', flip && s.cls !== 'card');
          s.el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`;
        }
      }
      s.el.style.opacity = o; s.hush = (s.hush || 0) + ((s.v === moon || s.v === sun || s.cls === 'card' ? 0 : o) - (s.hush || 0)) * soft(9);
      if (s.hush > .02 && spoken < 16) { const w = s.el.w || 0, m = s.el.style.transform.match(/-?[\d.]+/g), low = s.low, X = +m[0] + (low ? 0 : (w / 2 + 5) * (s.el.classList.contains('flip') ? -1 : 1)); tags.set([X * px, (+m[1] + (low ? s.drop ?? 17 : 3)) * px, (w / 2 - (low ? -4 : 3)) * px, 7 * px], spoken * 4); hush[spoken++] = s.hush; }
    }
    if (e) ways.forEach((el, j) => {
      const [X, Y] = spot(DIPPER[j]); el.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`;
      const w = el.w ||= (() => { const r = el.getBoundingClientRect(), c = getComputedStyle(el), [l, t, n, b] = ['Left', 'Top', 'Right', 'Bottom'].map(x => parseFloat(c['padding' + x])); return [(r.left + l + r.right - n) / 2 - X, (r.top + t + r.bottom - b) / 2 - Y, (r.width - l - n) / 2, (r.height - t - b) / 2 - 4]; })();
      if (spoken < 16) { tags.set([(X + w[0]) * px, (Y + w[1]) * px, w[2] * px, w[3] * px], spoken * 4); hush[spoken++] = e; }      // and the sky makes way for the map's names
    });
    hush.fill(0, spoken);
    if (!dt) { const now1 = [...hush, ...tags.subarray(0, spoken * 4)].map(Math.round).join(); if (now1 !== masked) { masked = now1; draw(); } }      // where nothing moves by itself, one more frame, so that the sky makes way for the names of now and not of a moment ago
  });
  wake = draw;
  // the Earth is got ready while nobody is moving the page, so that it is there the moment it is wanted
  if (!test) { let was = -1; const ready = () => {
    const still = scrollY === was; was = scrollY; if (planet) return; if (!still || !window.CITIES || !window.RELIEF) return setTimeout(ready, 500); planet = ORBIT.make(gl, COMMON, () => wake());
  }; setTimeout(ready, 3000); }

  again.addEventListener('click', () => { const back = hour.hand !== null && Math.abs(hour.hand) > .02; hour.put(back ? 0 : dark); if (back) hour.hand = null; draw(); });
  map.addEventListener('click', e => {
    const j = ways.indexOf(e.target.closest('a')); if (j < 0) return; e.preventDefault();
    for (const r of rails) r.hand = null; tale.land();
    scrollTo({ top: tops[j], behavior: 'instant' }); eased = j; since.fill(0); toggle(false, false);
    const h = secs[j].querySelector('h1,h2'); h.tabIndex = -1; h.focus({ preventScroll: true });
  });
  addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || open || e.target.matches('input')) return;
    if (near === LIGHT) return tale.step(d); if (near === SIGHT) { lineup.put((lineup.hand ?? lineup.now) + d * .1); return draw(); }
    const r = rails.find(r => r.k === near && r.reach) || hour; if (near === CITY) { answer.put((answer.hand ?? answer.now) + d * .1); return draw(); } if (r === hour) whirl(d / 2); else pull(d * .1 * Math.sign(r.reach)); draw();
  });
} else root.classList.add('plain');   // no WebGL2: the words stand on their own
}
