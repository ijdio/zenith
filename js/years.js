/* Old light, as a map. We stay where we are. Every light stands at its true distance from us, with a ring for each second, minute or year its light has been on the way,
   and what it sent out then arrives now. Only the directions are chosen, so that all of them can be seen together. */
const YEARS = (() => {
  const { program, clamp, mix, smooth } = G, D = Math.PI / 180, YEAR = 31557600, LEAN = 33 * D, UP = Math.sin(LEAN);      // LEAN: how steeply we look down on the map
  const lights = (moon, sun) => [['The Moon', moon / YEAR, 27, .9], ['The Sun', sun / YEAR, 8, .65], ['Alpha Centauri', 4.34, 64, .71], ['Sirius', 8.6, 43, 0], ['Epsilon Eridani', 10.48, 20, .88], ['Procyon', 11.46, -9, .42]].map(([name, d, a, bv]) => ({ name, d, bv, dir: [Math.cos(a * D), Math.sin(a * D)] }));
  const say = ({ name, d }) => { const s = d * YEAR, [x, unit] = s < 90 ? [s, 'second'] : s < 5400 ? [s / 60, 'minute'] : [d, 'year']; return [name + ',', `${x.toFixed(1)} light-${unit}s`]; };
  // the rings that get a name: how far out, and what it says there
  const marks = (d, now) => { const s = d * YEAR; return s < 90 ? [[1 / YEAR, '1 second']] : s < 5400 ? Array.from({ length: Math.floor(s / 60) }, (_, i) => [(i + 1) * 60 / YEAR, `${i + 1} min`]) : Array.from({ length: Math.floor(d) }, (_, i) => [i + 1, String(new Date(now - (i + 1) * YEAR * 1e3).getFullYear())]); };

  /* Where everything goes. The light is a point at the end of its path, and a lens beside it shows it close to. Each path is as long as the room allows,
     and the lens hangs, with its name under it, where it covers neither the path, nor its years, nor anyone we have met before. */
  let last = {};
  const plan = (stage, wide, all) => {
    const key = [...stage, wide].join(); if (last.key === key) return last;
    const [x0, y0, x1, y1] = stage, w = x1 - x0, h = y1 - y0, low = wide && h < 440, cell = low ? clamp(Math.min(w * .15, h * .135), 34, 54) : wide ? clamp(Math.min(w * .195, h * .205), 54, 160) : clamp(Math.min(w * .175, h * .215), 32, 76), home = [x0 + (low ? 40 : wide ? Math.max(84, .1 * w) : 34), y0 + h * (wide ? .57 : .6)];
    const flat = l => [l.dir[0], -l.dir[1] * UP], meets = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m, off = (x, y, C) => Math.hypot(x - C[0], y - C[1]);
    const seats = all.map((l, j) => {
      const dir = flat(l), long = Math.hypot(...dir), side = beside(dir, wide), us = [home[0] - 34, home[1] - 15, home[0] + 34, home[1] + 33], met = all.slice(2, Math.max(2, j)), said = say(l).map(s => s.length), gap = wide ? 4 : 2; let best = null;
      for (const two of low || w < 400 ? [false, true] : [false]) for (let arm = 1.3 * w, half = (wide ? 3.7 : 3.4) * (two ? Math.max(...said) : said[0] + 1 + said[1]), foot = two ? 45 : 23; arm > 30; arm -= 4) {      // on a small screen the name may stand on two lines, where that makes the path longer
        if (best && arm * long < best.score + (two && !best.two ? 14 : 0)) break; const P = home.map((x, c) => x + dir[c] * arm); if (P[0] > x1 - 5 || P[1] < y0 || P[1] > y1) continue;
        const way = [.12, .25, .38, .5, .62, .74, .86, .95].map(s => [mix(home[0], P[0], s), mix(home[1], P[1], s)]), notes = way.map(([x, y], i) => i === 7 ? [x - 4, y - 4, x + 4, y + 4] : [x + side[0] - 17, y + side[1] - 9, x + side[0] + 17, y + side[1] + 9]), others = met.map(o => { const d = flat(o), r = arm * o.d / l.d; return [home[0] + d[0] * r, home[1] + d[1] * r]; });
        for (const reach of wide ? [11, 24, 38] : [9, 18, 28, 44, 64]) for (let b = 0; b < 360; b += 15) {
          const to = [Math.cos(b * D), -Math.sin(b * D)], C = P.map((x, c) => x + to[c] * (cell + reach)); if (C[0] - cell < x0 || C[0] + cell > x1 || C[1] - cell < y0 || C[1] + cell + gap + foot + 1 > y1 || C[0] - half < x0 - 4) continue;
          const name = [Math.min(C[0], x1 + 8 - half) - half, C[1] + cell + gap, Math.min(C[0], x1 + 8 - half) + half, C[1] + cell + gap + foot];
          if (meets(us, name, 2) || way.some(([x, y]) => off(x, y, C) < cell + 6 || meets([x, y, x, y], name, 6)) || meets([P[0] - 7, P[1] - 7, P[0] + 7, P[1] + 7], name, 2)) continue;
          if ([4, .5 * reach, reach].some(d => meets([P[0] + to[0] * d, P[1] + to[1] * d, P[0] + to[0] * d, P[1] + to[1] * d], name, 3))) continue;      // the lens hangs by a thread, and that has to stay clear too
          if (notes.some(n => off(clamp(C[0], n[0], n[2]), clamp(C[1], n[1], n[3]), C) < cell + 4 || meets(n, name, 7))) continue;
          if (others.some(([x, y]) => off(x, y, C) < cell + 12 || meets([x - 9, y - 9, x + 9, y + 9], name, 2))) continue;
          const score = arm * long - reach * .6 + 18 * (to[0] * dir[0] + to[1] * dir[1]) / long; if (!best || score > best.score + (two && !best.two ? 14 : 0)) best = { score, arm, to, reach, C, name, notes, others, two };
        }
      }
      best ||= { arm: Math.min(.45 * w, .7 * h), to: [1, 0], score: 0, reach: 11, C: [1e4, 0], name: [1e4, 0, 1e4, 0], notes: [], others: [] };
      // the years of the ones we have met stand to the right of them, or to the left where there is something in the way
      best.left = best.others.map(([x, y], i) => { const cost = box => (off(clamp(best.C[0], box[0], box[2]), clamp(best.C[1], box[1], box[3]), best.C) < cell + 4 ? 9 : 0) + (meets(box, best.name) ? 9 : 0) + best.notes.filter(n => meets(box, n, 1)).length + best.others.filter((o, q) => q !== i && meets(box, [o[0] - 7, o[1] - 7, o[0] + 7, o[1] + 7], 1)).length * 3 + (box[0] < x0 - 6 ? 9 : 0); return cost([x - 52, y - 9, x - 10, y + 9]) < cost([x + 10, y - 9, x + 52, y + 9]); });
      return best;
    });
    return last = { key, home, cell, seats };
  };
  // what is written along a path stands just off it, on its lower side
  const beside = ([dx, dy], wide) => { const l = Math.hypot(dx, dy), n = [-dy / l, dx / l], far = 15 * Math.abs(n[0]) + 7 * Math.abs(n[1]) + (wide ? 6 : 4); return [n[0] * far, n[1] * far]; };
  // how many pixels a light-year is long, and which two lights we are between
  const scale = ({ seats }, all, u) => { const j = Math.min(all.length - 2, Math.floor(u)), s = u - j, per = i => Math.log(seats[i].arm / all[i].d), g = smooth(.04, .96, s); return { j, s, S: Math.exp(mix(per(j), per(j + 1), g)), ref: Math.exp(mix(Math.log(all[j].d), Math.log(all[j + 1].d), g)) }; };

  const NAMED = [[10, '10 seconds'], [60, '1 minute'], [600, '10 minutes'], [3600, '1 hour'], [21600, '6 hours'], [86400, '1 day'], [604800, '1 week'], [2629800, '1 month'], [YEAR, '1 year']];
  const EVERY = [.1, 1, 10, 60, 600, 3600, 21600, 86400, 604800, 2629800, YEAR, 10 * YEAR];      // the rings, in light-seconds
  const make = (gl, COMMON) => {
    const rings = program(gl, `void main(){ gl_Position = vec4(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1., 0., 1.); }`, COMMON + `
      uniform vec2 home; uniform mat2 inv; uniform float every[12], on, wave, lit; uniform vec3 lens; out vec4 o;      // inv: from the screen to the map, where the light we look at is one away. wave: how far off the light still is that will reach us next
      void main(){
        vec2 at = vec2(gl_FragCoord.x,res.y-gl_FragCoord.y), q = inv*(at-home); float r = max(length(q),1e-6), g = length((q/r)*inv), a = 0.;
        for(int j=0;j<12;j++){ float gap = every[j]/(g*px); if(gap<9.||gap>4e4) continue; float n = max(floor(r/every[j]+.5),1.); a = max(a, clamp(.5*px+.5-abs(r-n*every[j])/g,0.,1.)*smoothstep(9.,40.,gap)); }
        a *= mix(.46,.17,smoothstep(1.,1.12,r))*mix(1.,.66,smoothstep(-.6,.8,q.y/r));      // brighter where the light has already been, and nearer to us
        float w = (r-wave)/(g*px); a = max(a, lit*(clamp(1.1-abs(w)*1.05,0.,1.)*.80+step(0.,w)*exp(-w/30.)*.13));
        float e = length(at-lens.xy)-lens.z, dark = lens.z>0. ? clamp(.5-e,0.,1.) : 0.; for(int j=0;j<4;j++){ vec2 e2 = max(max(hole[j].xy-at,at-hole[j].xy-hole[j].zw),0.); a *= mix(1.,smoothstep(10.,150.,length(e2)/px),ink[j]); } a *= clear(at)*(1.-dark);      // it fades well before it comes to the words
       
        o = vec4(vec3(.80,.90,.97)*a, max(a,dark*.9))*on;
      }`), none = gl.createVertexArray();
    // m: where we are, how far a step to the right and a step away from us go on the screen, and how large it is all drawn
    return (use, px, { home, ex, ey, S, ref, on, wave, lit, lens }) => {
      const f = S * ref * px, [a, c, b, d] = [ex[0] * f, ex[1] * f, ey[0] * f, ey[1] * f], det = a * d - b * c, plain = smooth(.04, .16, Math.abs(det) / (f * f)); if (on * plain < .004) return;
      const u = use(rings); gl.uniform2f(u.home, home[0] * px, home[1] * px); gl.uniformMatrix2fv(u.inv, false, [d / det, -c / det, -b / det, a / det]); gl.uniform1fv(u.every, EVERY.map(x => x / YEAR / ref)); gl.uniform1f(u.on, on * plain);
      gl.uniform1f(u.wave, wave); gl.uniform1f(u.lit, lit); gl.uniform3f(u.lens, ...lens.map(x => x * px)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    };
  };
  return { lights, say, marks, plan, beside, scale, make, NAMED, UP, LEAN, YEAR, EARTH: 6371 / 299792.458 / YEAR };
})();
