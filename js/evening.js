/* The evening of 6 September 2022, as the grid itself wrote it down: what California drew from it every five minutes from three o'clock to eight, in megawatts,
   and what it had expected the day before, hour by hour. In between: what people gave back when they were asked to. */
const EVENING = (() => {
  const { clamp, mix, smooth } = G, box = document.getElementById('evening');
  const USED = [50135, 50149, 50178, 50365, 50563, 50776, 50919, 50981, 51128, 51237, 51316, 51352, 51300, 50939, 50808, 50633, 50745, 51034, 51142, 51179, 51250, 51338, 51366, 51426, 51424, 50959, 50564, 50428, 50384, 50415, 50418,
    50406, 50419, 50338, 50403, 49194, 48768, 48334, 48011, 47857, 47768, 47690, 47635, 47565, 47421, 47330, 47337, 47225, 47138, 46920, 46752, 46589, 46533, 46504, 46480, 46432, 46389, 46292, 46193, 46103, 45974];
  const DUE = [[15.5, 49584], [16.5, 50906], [17.5, 51145], [18.5, 49636], [19.5, 48058], [20.5, 45777]];      // each hour's figure stands in the middle of its hour
  const FROM = 15, TO = 20, TOP = 52200, LOW = 43800, FELL = 17 + 50 / 60;      // FELL: when the text began to tell
  const x = h => (h - FROM) / (TO - FROM), y = mw => (TOP - mw) / (TOP - LOW);
  // a smooth line through the hours, which never swings past them
  const slope = DUE.map(([, m], i) => { const a = i ? m - DUE[i - 1][1] : 0, b = i < DUE.length - 1 ? DUE[i + 1][1] - m : 0; return !i ? b : i === DUE.length - 1 ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  const due = h => { const i = clamp(Math.floor(h - 15.5), 0, 4), t = h - DUE[i][0], u = 1 - t; return (1 + 2 * t) * u * u * DUE[i][1] + t * u * u * slope[i] + t * t * (3 - 2 * t) * DUE[i + 1][1] - t * t * u * slope[i + 1]; };
  const real = h => { const s = clamp((h - FROM) * 12, 0, USED.length - 1), i = Math.min(USED.length - 2, Math.floor(s)); return mix(USED[i], USED[i + 1], s - i); };
  // had nobody answered, it would have gone the way that was expected
  const used = (h, v) => h <= FELL ? real(h) : mix(mix(real(FELL), due(h), smooth(FELL, FELL + .25, h)), real(h), v);

  const times = USED.map((_, i) => FROM + i / 12), line = (hs, f) => hs.map(h => `${(x(h) * 500).toFixed(1)} ${(y(f(h)) * 100).toFixed(2)}`).join('L');
  const [gap, dashed, solid] = box.querySelectorAll('path'), name = box.querySelector('.used-name'), read = box.querySelector('.read'); let v = 1, hour = TO, was = '';
  dashed.setAttribute('d', 'M' + line(times.filter(h => h >= 15.5), due));
  const might = () => v < .02 ? 'If nobody had answered' : v > .98 ? '' : 'If fewer had answered';
  const show = (v1, hour1) => {
    v = v1; hour = clamp(hour1, FROM, TO); const key = v.toFixed(3) + hour.toFixed(3); if (key === was) return; was = key;
    const past = [...times.filter(h => h < hour - 1e-6), hour], after = past.filter(h => h >= FELL - 1e-6);
    solid.setAttribute('d', 'M' + line(past, h => used(h, v))); gap.setAttribute('d', after.length > 1 ? 'M' + line(after, due) + 'L' + line(after.reverse(), h => used(h, v)) + 'Z' : '');
    for (const [k, to] of [['--at', x(hour)], ['--up', y(used(hour, v))], ['--v', v]]) box.style.setProperty(k, to.toFixed(4));
    const what = hour > FELL && might() || 'What California used'; if (name.textContent !== what) name.textContent = what;
  };
  // run a pointer along it, and it reads out the record, or what might have been
  const clock = h => { const m = Math.round(h * 60); return `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}\u00a0pm`; };
  box.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; const r = box.getBoundingClientRect(), i = Math.round(clamp((e.clientX - r.left) / r.width) * (USED.length - 1)), h = times[i], fact = h <= FELL || v > .98; if (h > hour + .01) return;
    read.textContent = `${clock(h)}, ${(fact ? USED[i] : Math.round(used(h, v) / 100) * 100).toLocaleString('en-US')} megawatts${fact ? '' : ', ' + might().replace('If', 'if')}`;
    box.style.setProperty('--here', x(h).toFixed(4)); box.style.setProperty('--there', y(used(h, v)).toFixed(4)); box.classList.add('reading');
  });
  box.addEventListener('pointerleave', () => box.classList.remove('reading'));
  show(v, hour); return { show };
})();
