/* Orion in the round. His stars hang at their true distances, and there is one place where they make a hunter: here.
   A brass ring marks the spot. It is the rim of the sky we were looking up into a moment ago. That sky tips over, and his stars go up out of it,
   each along the line we see it by, until it is as far off as it really is. Then the eye goes back under the ring and up through it, and he falls into line.
   Behind his stars hangs the hunter himself, flat, as we see him: every line of sight runs from the ring through a star and on to its place in him.
   From where we stand the two are one and the same. The eye goes on stepping aside to look at that, by another way every time, and coming back.
   Distances are in thousands of light-years. */
const ORION = (() => {
  const { program, clamp, mix, smooth } = G, D = ASTRO.D, { sin, cos, tan, atan, atan2, hypot, exp, log, PI } = Math;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ease = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };

  // where each star stands in our sky, how far off it is, and what is said of it, if anything. The belt comes first, then the rest of his body, his club, and his shield.
  const STARS = [[84.05, -1.2, 1.25], [85.19, -1.94, 1.26], [83, -.3, 1.25, 'The belt, 1,250 light-years'],
    [88.79, 7.41, .55, 'Betelgeuse 550'], [81.28, 6.35, .25, 'Bellatrix 250'], [78.64, -8.2, .85, 'Rigel 850'], [86.94, -9.67, .65, 'Saiph 650'], [83.78, 9.93, 1.3], [81.12, -2.4, 1],
    [90.59, 9.65, .152], [91.89, 14.77, .52], [92.98, 14.21, .61], [88.6, 20.28, .028], [90.98, 20.14, 4.3],
    [73.72, 10.15, .121], [72.65, 8.9, .194], [72.46, 6.96, .026], [72.8, 5.61, 1.05], [73.57, 2.44, 1.3], [74.64, 1.71, .95], [74.09, 13.51, .169], [76.14, 15.4, .4], [77.43, 15.6, .318]], BODY = 9, SPEED = 17, LIGHT = .15, EVERY = .55;      // SPEED: degrees in a second. LIGHT: how far the light on the threads goes in a second, all of it equally fast. EVERY: how far apart it comes
  // The gas he hangs in, where it really is: right ascension, declination, how far off, and how wide in degrees. kind: 0 a cloud, 1 a bubble, 2 a bubble that shines on its eastern side. Then its two colours, and how bright it is.
  const GAS = [[83.6, -2.4, 1.38, 7.4, 2, [.62, .20, .34], [.34, .24, .62], .62], [83.8, 9.9, 1.3, 5, 1, [.50, .20, .38], [.26, .28, .66], .42],      // Barnard's Loop, and the ring round his head
    [83.9, -6.2, 1.34, 4.6, 0, [.66, .24, .38], [.32, .34, .80], .62], [83.82, -5.39, 1.34, 1.5, 0, [1, .56, .62], [.62, .58, .96], .95], [85.4, -2, 1.3, 3, 0, [.64, .26, .34], [.38, .32, .74], .5]];      // the clouds he was born in, the nebula in his sword, and the Flame beside his belt
  // his lines, given as pairs of stars, the way light runs through them: out from the belt, at the same speed everywhere. from, to: when it sets out along a line, and when it gets to the end of it, in seconds
  const order = pairs => {
    const when = STARS.map((_, i) => i < 3 ? 0 : 99), takes = (a, b) => hypot((STARS[a][0] - STARS[b][0]) * cos(STARS[a][1] * D), STARS[a][1] - STARS[b][1]) / SPEED;
    for (const _ of STARS) for (const [a, b] of pairs) { when[a] = Math.min(when[a], when[b] + takes(a, b)); when[b] = Math.min(when[b], when[a] + takes(a, b)); }
    return pairs.map(([a, b]) => { const [p, q] = when[a] <= when[b] ? [a, b] : [b, a]; return { a: p, b: q, from: when[p], to: when[p] + takes(p, q), outer: p >= BODY || q >= BODY }; });
  };

  /* The eye. It goes round the middle of him, MID away from us, and looks at that all the time.
     home: the rows (left, up, forward) of an eye that stands where we stand. SIDE: how far over it goes, and OFF: how far away it is then. By which way it goes is an angle too: 0 is over his head, a quarter turn is past his side. FLAT: how far off the hunter hangs. */
  const MID = .63, OFF = 1.32, SIDE = 47 * D, FLAT = 1.5, RING = .26, OUT = 1.168, HELD = 5.2;      // RING: how wide the ring is. HELD: from how many ring widths away it is seen while it tips over
  const over = (home, a, way = 0) => {
    const [l, u, f] = home, cw = cos(way), sw = sin(way), d = u.map((x, c) => x * cw + l[c] * sw), e = l.map((x, c) => x * cw - u[c] * sw), d1 = d.map((x, c) => x * cos(a) + f[c] * sin(a));
    return [e.map((x, c) => x * cw + d1[c] * sw), d1.map((x, c) => x * cw - e[c] * sw), f.map((x, c) => x * cos(a) - d[c] * sin(a))];
  };
  const from = (home, R, r) => home[2].map((x, c) => x * MID - R[2][c] * r), toward = (p, eye) => ASTRO.unit(p.map((x, c) => x - eye[c]));
  const rim = home => Array.from({ length: 16 }, (_, i) => home[0].map((x, c) => (x * cos(i * PI / 8) + home[1][c] * sin(i * PI / 8)) * RING * OUT));
  // what has to be in the picture: his stars, all but the one that is far out beyond the rest, the hunter behind them, and the ring
  const marks = (home, eye, stars) => [...stars.filter(s => s.far < 2).map(s => s.v.map(x => x * s.far)), ...stars.map(s => s.v.map(x => x * FLAT)), ...rim(home)].map(p => toward(p, eye));
  const aside = (home, fit, way) => { const R = over(home, SIDE, way), eye = from(home, R, OFF); return { R, eye, ...fit(R, eye) }; };

  // the same view told by the ring in it: where its middle is on the screen, how large it is, how far it has tipped, how far above it we look, and from how far away
  const ringOf = (home, { eye, k, x, y }, a = SIDE) => { const u = dot(eye, home[1]), h = dot(eye, home[2]), far = hypot(u, h), tip = atan2(u, -h), above = tip - a; return { x, y: y + k * tan(above / 2), size: k * tan(atan(RING / far) / 2) * 2 / (1 + cos(above)), tip, above, far }; };
  const byRing = (home, { x, y, size, tip, above, far }) => { const k = size / tan(atan(RING / far) / 2) * (1 + cos(above)) / 2; return { R: over(home, tip - above), eye: home[1].map((u, c) => far * (u * sin(tip) - home[2][c] * cos(tip))), k, x, y: y - k * tan(above / 2) }; };
  const between = (a, b, t) => ({ ...Object.fromEntries(['x', 'y', 'tip', 'above', 'far'].map(key => [key, mix(a[key], b[key], t)])), size: exp(mix(log(a.size), log(b.size), t)) });

  // from the side (0) to where we stand (1): round and under the ring first, and then straight up through it
  const swing = (home, a, b, s, way) => { const R = over(home, SIDE * (1 - ease(0, .8, s)), way), g = ease(.25, 1, s), h = ease(.1, .9, s); return { R, eye: from(home, R, mix(OFF, MID, ease(.38, 1, s))), k: exp(mix(log(a.k), log(b.k), g)), x: mix(a.x, b.x, h), y: mix(a.y, b.y, h) }; };
  // and he can be turned by hand, sideways and up and down
  const turned = (home, S, [yaw, pitch], fit) => {
    const angle = hypot(yaw, pitch); if (angle < 1e-4) return S;
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), R = [[cy, 0, sy], [-sp * sy, cp, sp * cy], [-cp * sy, -sp, cp * cy]].map(m => [0, 1, 2].map(c => m[0] * S.R[0][c] + m[1] * S.R[1][c] + m[2] * S.R[2][c]));
    const r = hypot(...S.eye.map((x, c) => x - MID * home[2][c])), eye = from(home, R, Math.max(r, mix(MID, OFF, smooth(0, .96, angle)))), f = fit(R, eye), pull = smooth(.1, .75, angle);
    return { R, eye, k: exp(mix(log(S.k), log(f.k), pull)), x: mix(S.x, f.x, pull), y: mix(S.y, f.y, pull) };
  };
  // where a place stands on the screen, as this eye sees it, and how squarely in front of us it is
  const seat = (S, p) => { const v = toward(p, S.eye), c = S.R.map(r => dot(r, v)); return [S.x - c[0] / Math.max(.02, 1 + c[2]) * S.k, S.y - c[1] / Math.max(.02, 1 + c[2]) * S.k, c[2]]; };

  /* His lines, and the thread that each star hangs on. rise: how far out the stars have come. apart: how far he is from being anybody. flat: how plainly the hunter behind them shows. beat: seconds since he fell into line, when a light sets out from his belt and leaves every line brighter behind it, or null if it came through long ago. hold: how much of that brightness is still there. */
  const draw = (paint, S, { stars, lines, rise, on, apart, threads, flat, small, beat, hold, t, bloom }) => {      // bloom: how much of the hunter has been drawn, behind his stars
    const cast = smooth(0, .55, bloom), pen = smooth(.4, 1, bloom);
    const at = stars.map(s => seat(S, s.v.map(x => x * Math.min(s.far, rise)))), here = seat(S, [0, 0, 0]);
    if (threads > .01) for (const [i, p] of at.entries()) if (p[2] > -.2 && stars[i].far < 2) paint.line(here, p, 1, on * threads * .05, on * threads * (i < BODY ? .42 : .14));
    // their light, on its way to us
    if (flat > .01) for (const [i, s] of stars.entries()) if (s.far < 2 && s.far > .1) for (let x = s.far - (t * LIGHT + i * .191) % EVERY; x > .02; x -= EVERY) {
      const p = seat(S, s.v.map(c => c * x)), q = seat(S, s.v.map(c => c * Math.min(s.far, x + .045))), a = on * flat * pen * (i < BODY ? .85 : .35) * smooth(.02, .12, x) * smooth(0, .06, s.far - x);
      if (p[2] > -.2) { paint.line(q, p, small ? 1.2 : 1.6, 0, a * .8); paint.dot(p, small ? 1.7 : 2.3, s.bv, a); }
    }
    const his = stars.map(s => seat(S, s.v.map(x => x * FLAT)));
    if (flat > .01) {
      for (const [i, p] of his.entries()) { if (stars[i].far < 2 && i < BODY) paint.line(at[i], [0, 1].map(c => mix(at[i][c], p[c], cast)), 1, on * flat * .42 * smooth(0, .15, cast), on * flat * .3 * smooth(0, .15, cast)); paint.dot(p, small ? 1.6 : 2, .1, on * flat * smooth(.8, 1, cast) * (i < BODY ? .75 : .4)); }
      for (const l of lines) { const p = his[l.a], q = his[l.b], g = Math.min(.2, 5 / Math.max(1, hypot(q[0] - p[0], q[1] - p[1]))), a = [0, 1].map(c => mix(p[c], q[c], g)), b = [0, 1].map(c => mix(p[c], q[c], mix(g, 1 - g, pen))); if (pen < .01) continue; paint.line(a, b, small ? 1.2 : 1.5, on * flat * (l.outer ? .34 : .8)); if (!l.outer) paint.line(a, b, small ? 5 : 8, on * flat * .07); }
    }
    for (const l of lines) {
      const p = at[l.a], q = at[l.b]; if (Math.min(p[2], q[2]) < -.3) continue;
      const L = hypot(q[0] - p[0], q[1] - p[1]), gap = Math.min(L * .2, mix(small ? 6 : 11, 5, apart)) / Math.max(L, 1), along = t => [0, 1].map(c => mix(p[c], q[c], mix(gap, 1 - gap, t)));
      const run = beat === null ? 1 : clamp((beat - l.from) / (l.to - l.from)), a = along(0), b = along(run), wide = mix(small ? 1.3 : 1.7, 1.2, apart), lit = on * (beat === null ? 1 - apart : hold);
      paint.line(a, along(1), wide, on * mix(.55, l.outer ? .05 : .2, apart) * (stars[l.a].far < 2 && stars[l.b].far < 2 ? 1 : 1 - apart)); if (!run) continue;
      paint.line(a, b, small ? 6 : 9, lit * .088); paint.line(a, b, wide, lit * .733);
      if (run < 1) { paint.line(along(Math.max(0, run - (small ? 26 : 54) / L)), b, small ? 1.8 : 2.6, 0, lit); paint.dot(b, small ? 2.6 : 3.6, -.2, lit); }
      else if (beat !== null) paint.dot(q, (small ? 3.4 : 5) * (l.outer ? .7 : 1), stars[l.b].bv, lit * exp((l.to - beat) * 4.5));
    }
    if (beat !== null) for (let i = 0; i < 3; i++) paint.dot(at[i], small ? 3.4 : 5, stars[i].bv, on * hold * exp(-beat * 4.5));
    return { at, here, his };
  };

  /* ---------- the gas: rose where hydrogen glows, blue where dust only throws back the light of the stars ---------- */
  const mist = (gl, COMMON) => {
    // a small block of noise, which can be looked into from any side
    const M = 32, grain = new Uint8Array(M ** 3); let seed = 7; for (let i = 0; i < grain.length; i++) grain[i] = (seed = seed * 16807 % 2147483647) % 256;
    const block = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, block); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, M, M, M, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
    for (const key of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + key], gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
    const cloud = program(gl, COMMON + `
      uniform vec2 mid; uniform float r; out vec2 q, here; void main(){ q = (vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*1.25; here = mid+vec2(q.x,-q.y)*r; gl_Position = clip(here); }`, COMMON + `
      precision highp sampler3D; in vec2 q, here; uniform sampler3D block; uniform mat3 turn; uniform vec3 one, two; uniform vec2 east; uniform float r, on, kind, seed; out vec4 o;
      float fog(vec3 p){ float s = 0., a = .5; for(int j=0;j<4;j++){ s += a*texture(block,p).r; p = p*2.03+.37; a *= .5; } return s/.9375; }
      void main(){
        float d = length(q), body = kind<.5 ? exp(-d*d*3.4) : exp(-pow((d-.84)/(.10+.05*kind),2.))+.16*exp(-d*d*2.); if(kind>1.5) body *= .10+.90*pow(.5+.5*dot(q/max(d,.001),east),1.6); body *= smoothstep(1.22,.95,d);
        if(body<.004) discard; float z = sqrt(max(0.,1.-d*d)), s = 0., b = 0.;
        for(int j=0;j<3;j++){ vec3 P = turn*vec3(q,(float(j)-1.)*.62*z); float f = fog(P*.085*(kind<.5?1.:1.5)+seed); s += smoothstep(.40,.72,f)/3.; b += f/3.; }      // three layers, one behind the other
        float a = body*(.16+1.25*s)*on*clear(here); vec3 c = mix(two,one,smoothstep(.40,.60,b+.12*(1.-d)))*a; c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; c = max(c,0.); o = vec4(c,max(c.r,max(c.g,c.b))*.6);
      }`);
    // use: how the page gets a program ready
    return (use, px, home, S, gas, on) => {
      const u = use(cloud); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, block); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.block, 5); gl.bindVertexArray(null);
      gl.uniformMatrix3fv(u.turn, false, [...S.R[0].map(x => -x), ...S.R[1], ...S.R[2].map(x => -x)]);
      for (const [j, { v, far, wide, kind, one, two, bright }] of gas.entries()) {
        const at = v.map(x => x * far), p = seat(S, at), R = far * tan(wide * D), away = hypot(...at.map((x, c) => x - S.eye[c])), side = seat(S, at.map((x, c) => x + home[0][c] * R * .5)), e = [side[0] - p[0], p[1] - side[1]], l = Math.max(1e-3, hypot(...e)), r = S.k * tan(atan(R / away) / 2); if (p[2] < -.3) continue;
        gl.uniform2f(u.mid, p[0] * px, p[1] * px); gl.uniform1f(u.r, r * px); gl.uniform2f(u.east, e[0] / l, e[1] / l); gl.uniform3fv(u.one, one); gl.uniform3fv(u.two, two); gl.uniform1f(u.kind, kind); gl.uniform1f(u.seed, j * .217); gl.uniform1f(u.on, on * bright); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  };

  /* ---------- the ring: brushed brass, ruled in degrees ---------- */
  const N = 192, HIGH = .004, LOW = -.052, BRASS = `
    uniform vec3 from, lamp, lamp2; uniform float on;          // where the eye and the two lamps are, in the ring's own terms
    float shade(vec2 p){ float m = 1.; for(int j=0;j<2;j++){ vec2 d = abs(p-hole[j].xy-hole[j].zw*.5)-hole[j].zw*.5; m = min(m, mix(1.,mix(.10,1.,smoothstep(-20.*px,clamp(.13*res.x,40.*px,190.*px),length(max(d,0.))+min(max(d.x,d.y),0.))),ink[j])); } return m; }      // it goes into the dark where it passes the words
    float scratch(float d, float w){ return clamp(w+.5-abs(d),0.,1.); }
    float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    // light runs across the strokes of the brush, which go round and round
    vec3 brass(vec3 P, vec3 n, float grain){
      vec3 V = normalize(from-P), L = normalize(lamp-P), H = normalize(L+V), T = normalize(vec3(-P.y,P.x,0.)+1e-5); T = normalize(T-n*dot(T,n));
      float th = dot(T,H), s = sqrt(max(0.,1.-th*th)), nl = max(dot(n,L),0.), nh = max(dot(n,H),0.), wide = pow(s,26.)*nl, tight = pow(s,170.)*pow(nh,6.);
      vec3 L2 = normalize(lamp2-P), H2 = normalize(L2+V); float cool = pow(sqrt(max(0.,1.-pow(dot(T,H2),2.))),34.)*max(dot(n,L2),0.);
      return vec3(.092,.071,.044)+vec3(.47,.365,.215)*nl*.40+vec3(.95,.79,.54)*wide*(.43+.12*grain)+vec3(1.,.95,.84)*tight*.62+vec3(.18,.42,.48)*cool*.24+vec3(.20,.17,.115)*max(dot(n,L2),0.)*.55;
    }`;
  const make = (gl, COMMON) => {
    const HOLD = COMMON + `
      uniform mat3 pose; uniform vec3 at; uniform vec2 mid; uniform float zoom; out vec2 here;      // pose: the ring's own directions as the camera has them. at: its middle, in ring widths. mid, zoom: the camera's middle and scale
      vec4 held(vec3 p){ vec3 P = at+pose*p; float t = length(P); here = mid-P.xy/max(t+P.z,.02*t)*zoom; return P.z<-.75*t ? vec4(2.,2.,0.,1.) : clip(here); }`;
    // its sides: the outer one, and the inner one that shows across the opening
    const wall = program(gl, HOLD + `
      uniform float way, pad; out vec3 P; void main(){ float a = float(gl_VertexID/2)/${N}.*6.2831853; P = vec3(cos(a)*(way>0.?${OUT.toFixed(3)}:.992), sin(a)*(way>0.?${OUT.toFixed(3)}:.992), gl_VertexID%2==0?${HIGH.toFixed(3)}+pad:${LOW.toFixed(3)}-pad); gl_Position = held(P); }`, COMMON + BRASS + `
      in vec3 P; in vec2 here; uniform float way; out vec4 o;
      void main(){
        vec3 n = vec3(normalize(P.xy)*way,0.), V = normalize(from-P); if(dot(n,V)<=0.) discard; vec3 L = normalize(lamp-P), H = normalize(L+V); float nl = max(dot(n,L),0.), s = pow(max(dot(n,H),0.),14.), w = max(fwidth(P.z),1e-5), a = clamp((${HIGH.toFixed(3)}-P.z)/w+.5,0.,1.)*clamp((P.z-(${LOW.toFixed(3)}))/w+.5,0.,1.), k = smoothstep(${LOW.toFixed(3)},-.046,P.z)*smoothstep(${HIGH.toFixed(3)},-.002,P.z);
        vec3 c = (vec3(.13,.09,.045)+vec3(.60,.44,.22)*nl+vec3(1.,.90,.70)*s*.8)*mix(.45,1.,k)*(way>0.?1.:.62); a *= on*shade(here); o = vec4(min(c,1.)*a,a);
      }`);
    // and its face, from above or from below
    const face = program(gl, HOLD + `
      uniform float up; out vec2 q; void main(){ float a = float(gl_VertexID/2)/${N}.*6.2831853; q = vec2(gl_VertexID%2==0?${(OUT + .006).toFixed(3)}:.984, a); gl_Position = held(vec3(cos(a)*q.x,sin(a)*q.x,up>0.?${HIGH.toFixed(3)}:${LOW.toFixed(3)})); }`, COMMON + BRASS + `
      in vec2 q, here; uniform float up; out vec4 o;
      void main(){
        float r = q.x, one = max(fwidth(r),1e-5), side = max(fwidth(q.y)*r,1e-5), a = clamp((${OUT.toFixed(3)}-r)/one+.5,0.,1.)*clamp((r-.992)/one+.5,0.,1.), u = (r-.992)/${(OUT - .992).toFixed(3)}, bev = smoothstep(.05,0.,u)-smoothstep(.955,1.,u), deg = q.y*57.29578; vec2 way = vec2(cos(q.y),sin(q.y));
        vec3 b = brass(vec3(way*r,up>0.?${HIGH.toFixed(3)}:${LOW.toFixed(3)}), normalize(vec3(-way*bev*.9,up)), vn(vec2(r*620.,3.)));
        float cutIn = max(max(scratch((r-1.03)/one,.25),scratch((r-1.10)/one,.25)),scratch((r-1.149)/one,.25))*.8, five = (deg-round(deg/5.)*5.)/57.29578*r/side, each = (deg-round(deg))/57.29578*r/side;
        cutIn = max(cutIn, max(scratch(five,.35)*step(1.03,r)*step(r,1.10), scratch(each,.12)*step(1.10,r)*step(r,1.149)*smoothstep(3.,5.,.0175/side))); a *= on*shade(here); o = vec4(min(mix(b,vec3(.030,.024,.017),cutIn*.9),1.)*a,a);
      }`);
    const bare = gl.createVertexArray();
    // use: how the page gets a program ready
    return (use, px, home, S, on) => {
      const B = [home[0].map(x => -x), home[1].map(x => -x), home[2]], into = v => B.map(b => dot(b, v)), lit = ([x, y, z]) => into([0, 1, 2].map(c => -S.R[0][c] * x + S.R[1][c] * y - S.R[2][c] * z)), eye = into(S.eye).map(x => x / RING), at = S.R.map(r => -dot(r, S.eye) / RING);
      const set = prog => { const u = use(prog); gl.uniformMatrix3fv(u.pose, false, B.flatMap(b => S.R.map(r => dot(r, b)))); gl.uniform3fv(u.at, at); gl.uniform2f(u.mid, S.x * px, S.y * px); gl.uniform1f(u.zoom, S.k * px); gl.uniform1f(u.on, on); gl.uniform3fv(u.from, eye); gl.uniform3fv(u.lamp, lit([-2.3, 3.1, 4.3])); gl.uniform3fv(u.lamp2, lit([3.4, -3.6, 3.2])); return u; };
      gl.bindVertexArray(bare); const high = eye[2], size = S.k * tan(atan(1 / hypot(...eye)) / 2);
      { const u = set(wall); gl.uniform1f(u.pad, 1.5 / size); for (const way of [-1, 1]) { gl.uniform1f(u.way, way); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * (N + 1)); } }
      if (high > HIGH || high < LOW) { const u = set(face); gl.uniform1f(u.up, high > 0 ? 1 : -1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * (N + 1)); }
    };
  };
  return { STARS, GAS, mist, order, aside, ringOf, byRing, between, swing, turned, seat, marks, rim, draw, make, RING, HELD, OUT, ease };
})();
