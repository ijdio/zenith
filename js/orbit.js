/* One real evening from low orbit: 6 September 2022, when California used more power than it ever had. We hang over the desert and look west, into the sunset.
   Every light is where a satellite measured it, and comes on when the Sun has set there. What the grid would have done to them if nobody had helped is the only thing here that never happened. */
const ORBIT = (() => {
  const { program, vao, clamp, smooth, bytes } = G, D = Math.PI / 180;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sum = (a, s, b, t) => a.map((x, i) => x * s + b[i] * t);
  const place = (lat, lon) => { const c = Math.cos(lat * D); return [c * Math.cos(lon * D), c * Math.sin(lon * D), Math.sin(lat * D)]; };

  // over: the place we hang above. far: how far from the middle of the Earth. az, dip: which way we look, and how far down. fit: what has to be in the picture.
  const VIEW = { lat: 34.4, lon: -108.2, far: 1 + 760 / 6371, az: 279, dip: 41, fit: [[29.4, -113.4], [43.5, -119.5], [33.2, -110.6]].map(q => place(...q)), sun: 20.05 };      // sun: the hour whose Sun has to be in the picture
  const TOWNS = [['Los Angeles', 34.0, -118.45], ['San Francisco', 37.6, -122.5], ['Las Vegas', 36.17, -115.14], ['Phoenix', 33.45, -112.07]].map(([name, lat, lon]) => ({ name, v: place(lat, lon) }));
  const at = hour => Date.UTC(2022, 8, 6, 7) + hour * 36e5;                      // the hours of that day, by the clocks of California
  /* California: Oregon, the bend at Lake Tahoe, the Colorado River, Mexico, and well out to sea. When the grid gives up, the lights inside it go street by street, a district at a time.
     street: how soon that is, for a light in there, from 0 to 1. For every other light it is 0: it never does. */
  const STATE = [[42, -125], [42, -120], [39, -120], [35, -114.63], [34.72, -114.48], [34.3, -114.14], [34, -114.44], [33.4, -114.72], [32.72, -114.72], [32.54, -117.12], [32.4, -119], [34, -121.6], [38, -124.4]], CELL = .38;
  const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const street = (lat, lon) => {
    let inside = false; STATE.forEach(([a, b], i) => { const [c, d] = STATE[(i + 1) % STATE.length]; if (a > lat !== c > lat && lon < (d - b) * (lat - a) / (c - a) + b) inside = !inside; }); if (!inside) return 0;
    const u = lat / CELL, w = lon * .82 / CELL; let best = 9, when = 1; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = Math.floor(u) + i, b = Math.floor(w) + j, d = Math.hypot(a + hash(a, b, 1) - u, b + hash(a, b, 2) - w); if (d < best) { best = d; when = hash(a, b, 3); } }
    return .34 + .60 * when;
  };

  // the camera, as rows (left, up, forward) in the Earth's own directions. right, on: how far we have been moved from our place, in degrees, as we look.
  const pose = (right = 0, on = 0) => {
    const { lat, lon, az, dip } = VIEW, north = on * Math.cos(az * D) - right * Math.sin(az * D), east = (on * Math.sin(az * D) + right * Math.cos(az * D)) / Math.cos(lat * D), a = clamp(lat + north, -80, 80) * D, b = (lon + east) * D, U = [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], N = [-Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a)], E = [-Math.sin(b), Math.cos(b), 0];
    const s = Math.sin(az * D), c = Math.cos(az * D), ahead = sum(N, c, E, s), sd = Math.sin(dip * D), cd = Math.cos(dip * D); return { U, R: [sum(N, s, E, -c), sum(ahead, sd, U, cd), sum(ahead, cd, U, -sd)] };
  };
  // look up by so many degrees, and the Earth goes down
  const tip = (R, up) => { const s = Math.sin(up * D), c = Math.cos(up * D); return [R[0], sum(R[1], c, R[2], -s), sum(R[2], c, R[1], s)]; };
  const middle = (R, U, far) => R.map(r => -dot(r, U) * far);
  // where a place on the ground is, as seen by the camera, and how squarely we look down on it
  const sight = (R, mid, v) => { const n = R.map(r => dot(r, v)), P = n.map((x, i) => x + mid[i]), t = Math.hypot(...P), c = P.map(x => x / t); return { c, mu: -dot(n, c) }; };

  const FACING = ` uniform mat3 turn; uniform vec3 mid, lamp; uniform float on; `;                // turn: from the Earth's own directions to the camera's. mid: the middle of the Earth, in Earth radii. lamp: the way to the Sun
  const make = (gl, COMMON, wake) => {
    const pBody = program(gl, `void main(){ gl_Position = vec4(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1., 0., 1.); }`, COMMON + FACING + `
      uniform sampler2D ground, relief; uniform vec4 part, hills; uniform float t; out vec4 o;    // part, hills: the pieces of the world that the two maps show
      float grain(uvec3 q){ q = q*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; return float(n)*(1./4294967295.); }
      void main(){
        vec2 at = vec2(gl_FragCoord.x,res.y-gl_FragCoord.y), p = (at-ctr)/k; float r2 = dot(p,p), g = 2./(1.+r2); vec3 c = vec3(-p*g,(1.-r2)/(1.+r2));
        float b = dot(c,mid), m2 = dot(mid,mid)-b*b, high = ((b>0. ? sqrt(max(m2,0.)) : length(mid))-1.)*6371., w = clamp(length(vec2(dFdx(high),dFdy(high))),1e-3,4e3);      // how far above the ground this line of sight goes by, in km
        if(high>500.+2.6*w) discard; float wide_ = max(1.,w*.05);      // wide_: from far off the air is still a thin line of light
        
        float disc = smoothstep(w*.75,-w*.75,high); vec3 n = m2<1. ? c*(b-sqrt(1.-m2))-mid : normalize(c*b-mid), v = n*turn, sunny = turn*lamp; float day = dot(v,lamp), mu = max(0.,-dot(n,c));
        float lon = atan(v.y,v.x), lat = asin(clamp(v.z,-1.,1.)), L = textureLod(ground, vec2(fract((lon-part.x)/6.2831853)*part.z, (part.y-lat)*part.w), max(log2(w/5.6),0.)).r;
        vec2 h = vec2((lon-hills.x)*hills.z, (hills.y-lat)*hills.w), e = 1./vec2(textureSize(relief,0)), q = clamp(h,0.,1.), rim = smoothstep(vec2(0.),vec2(.06),q)*smoothstep(vec2(1.),vec2(.94),q); float lod = log2(max(length(vec2(dFdx(lat),dFdy(lat)))*hills.w/e.y,.7)), keep = rim.x*rim.y*L;
        #define HIGH(d) (pow(textureLod(relief,q+d*e,lod).r,2.)*4.4)
        float step_ = max(1.,exp2(lod)), H0 = HIGH(vec2(0.))*keep, hx = (HIGH(vec2(step_,0.))-HIGH(vec2(-step_,0.)))/(2.*step_*e.x/hills.z*max(cos(lat),.2)*6371.), hy = (HIGH(vec2(0.,-step_))-HIGH(vec2(0.,step_)))/(2.*step_*e.y/hills.w*6371.);      // how high the ground is, in km, and how steep
        vec3 east = normalize(vec3(-v.y,v.x,1e-5)), north = cross(v,east), slope = normalize(v-(east*hx+north*hy)*7.*keep);
        float lit = dot(slope,lamp), low = smoothstep(-.050-.012*H0,.004,day), direct = max(lit,0.)*low, near = smoothstep(.55,.0,abs(day));      // the ridges keep the Sun a little longer than the valleys
        vec3 night = mix(vec3(.005,.012,.025), vec3(.017,.027,.038)*(1.+.5*clamp(lit*4.,-1.,1.)*(1.-low)*smoothstep(-.5,-.1,day)), L)+vec3(.014,.042,.066)*pow(max(1.-mu,0.),4.);
        vec3 red = mix(vec3(1.50,.52,.20), vec3(1.12,1.02,.90), smoothstep(.0,.40,day));                                                         // the last sunlight has come a long way through the air, and only the red is left of it
        vec3 soil = mix(vec3(.118,.120,.092), vec3(.215,.176,.130), smoothstep(.10,.55,H0*.40+.25*(1.-smoothstep(.55,.80,lat)))), sea = vec3(.014,.060,.108)*(.55+.45*mu);
        vec3 floor_ = night+mix(sea*(.18+.82*smoothstep(-.08,.36,day)),soil*(.10+.30*smoothstep(-.10,.30,day)),L)*smoothstep(-.11,.10,day)*mix(vec3(.62,.70,1.),vec3(1.),smoothstep(-.02,.25,day))+soil*L*red*direct*1.55;
        float glint = pow(max(dot(n,normalize(sunny-c)),0.),mix(60.,150.,smoothstep(.0,.5,day)))*(1.-L)*smoothstep(-.03,.05,day)*smoothstep(1.5,1.2,length(mid))*smoothstep(-.31,-.17,dot(normalize(-mid),sunny));                 // the Sun on the water: thousands of small mirrors
        float mirror = 0.;
        if (glint > .004) for (uint j = 0u; j < 3u; j++) {                      // three sheets of them, each turned its own way, so that they never stand in rows
          float turn1 = .55+1.13*float(j), s = (3.6+.7*float(j))*px, ca = cos(turn1), sa = sin(turn1); vec2 g = mat2(ca,sa,-sa,ca)*gl_FragCoord.xy/s+3000., cell = floor(g); uvec3 id = uvec3(cell,3u+97u*j);
          vec2 w1 = (g-cell-.26-.48*vec2(grain(id),grain(id+uvec3(0u,0u,2u))))*s; float r1 = grain(id+uvec3(0u,0u,8u)), blink = grain(id+uvec3(0u,0u,28u+uint(max(0.,floor(t*1.6+r1*7.)))));
          mirror += clamp((.26+.60*r1*r1)*px+.5-length(w1),0.,1.)*smoothstep(1.-.86*glint,1.03-.86*glint,blink);
        }
        floor_ += red*vec3(1.,.86,.62)*(glint*(.16+.24*glint)+min(mirror,1.)*(.45+.9*glint));
        float a = max(high,0.)/wide_, dusk = smoothstep(-.32,-.03,day), r = room(at), facing = max(0.,dot(normalize(c-dot(c,normalize(mid))*normalize(mid)),normalize(sunny-dot(sunny,normalize(mid))*normalize(mid)))), blaze = pow(facing,26.)*smoothstep(-.62,-.36,dot(normalize(-mid),sunny))*smoothstep(.10,-.20,dot(normalize(-mid),sunny));      // blaze: the air at the edge of the Earth just where the Sun goes down
        vec3 blue = vec3(.27,.60,.88)*mix(vec3(1.),vec3(.95,.45,.22),blaze); vec3 air = blue*exp(-a/9.)*mix(.70,1.30,dusk)+vec3(.05,.18,.27)*exp(-a/40.)*mix(.5,1.5,dusk)+vec3(.20,.40,.27)*exp(-(a-92.)*(a-92.)/70.)*.30*(1.-dusk)+vec3(1.,.42,.13)*exp(-a/8.)*smoothstep(-.24,-.06,day)*smoothstep(.16,-.02,day)*.95+(vec3(1.,.60,.26)*exp(-a/7.)*1.5+vec3(1.,.40,.12)*exp(-a/22.)*.75)*blaze;
        floor_ += (blue*mix(.62,1.25,dusk)+vec3(1.,.42,.13)*smoothstep(-.24,-.06,day)*smoothstep(.16,-.02,day)*.7+vec3(1.,.50,.18)*blaze*1.3)*.55*exp(min(high,0.)/6./wide_);
        floor_ *= mix(1.,3.1,smoothstep(3.,20.,length(mid))*smoothstep(-.05,.3,day)); air *= mix(1.,.8+1.2*smoothstep(-.2,.3,day),smoothstep(3.,20.,length(mid)));
        vec3 col = mix(air,floor_,disc)*mix(.13,1.,r); col += (grain(uvec3(gl_FragCoord.xy,7u))+grain(uvec3(gl_FragCoord.xy,9u))-1.)/255.*disc;
        col = clamp(col,0.,1.); o = vec4(col,max(disc,max(col.r,max(col.g,col.b))))*on;      // never more light than there is ink: Safari leaves out the air if there is
      }`);
    const pCoast = program(gl, COMMON + FACING + `
      layout(location=0) in vec3 a; layout(location=1) in vec3 b; out float al, across;
      void main(){
        vec3 n0 = turn*a, n1 = turn*b, c0 = normalize(mid+n0), c1 = normalize(mid+n1); float m0 = -dot(n0,c0), m1 = -dot(n1,c1), s = float(gl_VertexID/2), side = float(gl_VertexID%2)*2.-1.; vec2 p = spot(c0), q = spot(c1), d = q-p; float L = length(d);
        vec2 at = mix(p,q,s); al = .30*smoothstep(.03,.30,mix(m0,m1,s))*clear(at)*on; across = side*1.5*px;
        gl_Position = min(m0,m1)<.01 ? vec4(2.,2.,0.,1.) : clip(at+vec2(-d.y,d.x)/max(L,1e-4)*across);
      }`, `in float al, across; uniform float px; out vec4 o; void main(){ float a = clamp(.5+.45*px-abs(across),0.,1.)*al; o = vec4(vec3(.52,.74,.86)*a,a); }`);
    const pTown = program(gl, COMMON + FACING + `
      layout(location=0) in vec3 v; layout(location=1) in vec3 own; uniform float few, size, behind, tick; out vec4 c4; out float core;      // own: how bright, how many beside it are brighter, and how soon its street goes dark. behind: how far the grid has fallen behind
      void main(){
        vec3 n = turn*v, P = mid+n; float t = length(P); vec3 c = P/t; float mu = -dot(n,c), m = own.x, dusk = -.012-.105*fract(sin(dot(v,vec3(912.7,3518.3,1277.9)))*4371.3); vec2 p = spot(c);      // dusk: nobody turns on the light at the same moment
        core = mix(.80,2.1,m)*size*clamp(.45/t,.5,1.5)*px;
        float a = mix(.40,1.,pow(m,.7))*smoothstep(.01,.20,mu)*smoothstep(dusk+.012,dusk-.030,dot(v,lamp))*on*step(own.y,few);
        if(mu>.004&&a>.004) a *= clear(p);
        float ours = step(.01,own.z), gone = ours*smoothstep(own.z-.022,own.z+.022,behind), brown = ours*smoothstep(.02,.32,behind)*(1.-gone), waver = sin(tick*(4.+own.z*7.)+own.z*97.)*sin(tick*2.3+own.z*41.);      // first they all go brown, and waver
        a *= mix(1.,.46+.16*waver,brown)*(1.-.97*gone); core *= mix(1.,.86,brown);
        c4 = vec4(mix(mix(vec3(1.,.69,.39), vec3(1.,.93,.80), smoothstep(.2,.95,m)), vec3(.98,.44,.17), brown*.85), a);
        gl_Position = mu<.004||a<.004 ? vec4(2.,2.,0.,1.) : clip(p); gl_PointSize = core*5.+2.;
      }`, `
      in vec4 c4; in float core; out vec4 o;
      void main(){ float r = length(gl_PointCoord-.5)*(core*5.+2.), a = clamp(max(core,1.)*.5+.5-r,0.,1.)*min(1.,core)+.09*exp(-r*r/(core*core*1.6)); a *= c4.a; o = vec4(c4.rgb*a,a*.6); }`);

    // unpack: the lights, then the coasts
    const L = bytes(CITIES.lights), town = []; { let i = 0, k = 0; const vi = () => { let n = 0, s = 0, b; do { b = L[i++]; n |= (b & 127) << s; s += 7; } while (b & 128); return n; };
      while (i < L.length) { k += vi(); const m = vi(), y = Math.floor(k / 360), x = k % 360; for (let j = 0; j < m; j++, i += 2) { const w = L[i] | L[i + 1] << 8, lat = 90 - y - ((w >> 10) + .5) / 64, lon = x - 180 + ((w >> 4 & 63) + .5) / 64; town.push(...place(lat, lon), (w & 15) / 15, j, street(lat, lon)); } } }
    const C = new DataView(bytes(CITIES.coast).buffer), rings = [], seg = [], many = town.length / 6;
    for (let i = 0; i < C.byteLength;) {
      const head = C.getUint16(i, true), m = head & 32767, ring = []; let x = C.getInt16(i + 2, true), y = C.getInt16(i + 4, true); i += 6; ring.push([x / 40, y / 40]);
      for (let j = 1; j < m; j++) { let dx = C.getInt8(i), dy = C.getInt8(i + 1); i += 2; if (dx === -128) { dx = C.getInt16(i, true); dy = C.getInt16(i + 2, true); i += 4; } x += dx; y += dy; ring.push([x / 40, y / 40]); }
      if (head > 32767 && Math.abs(ring.reduce((s, q, j) => s + (j ? ring[j - 1][0] * q[1] - q[0] * ring[j - 1][1] : 0), 0)) < .6) continue;      // a reservoir is only a scratch from here
      rings.push({ lake: head > 32767, ring }); for (let j = 1; j < ring.length; j++) { const [a, b] = [ring[j - 1], ring[j]]; if (Math.abs(a[0] - b[0]) < 90 && !(Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9)) seg.push(...place(a[1], a[0]), ...place(b[1], b[0])); }
    }
    const coast = vao(gl, [{ data: new Float32Array(seg), stride: 6, attrs: [[0, 3, 0, 1], [1, 3, 3, 1]] }]), lights = vao(gl, [{ data: new Float32Array(town), stride: 6, attrs: [[0, 3, 0, 0], [1, 3, 3, 0]] }]), bare = gl.createVertexArray();
    // the map of land and water under them
    const map = gl.createTexture(), UNIT = 6, HILLS = 7, west = -172, north = 78, wide = 128, tall = 104, part = [west * D, north * D, 360 / wide, 1 / (tall * D)];
    { const c = document.createElement('canvas'); c.width = 2560; c.height = 2080; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
      for (const lake of [false, true]) { x.fillStyle = lake ? '#000' : '#fff'; x.beginPath(); for (const r of rings) if (r.lake === lake) for (const turn of [-360, 0]) { const a = r.ring; if (a.every(q => q[0] + turn < west) || a.every(q => q[0] + turn > west + wide)) continue; a.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] + turn - west) / wide * c.width, (north - q[1]) / tall * c.height)); x.closePath(); } x.fill('evenodd'); }
      gl.activeTexture(gl.TEXTURE0 + UNIT); gl.bindTexture(gl.TEXTURE_2D, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.activeTexture(gl.TEXTURE0); c.width = 0; }

    // how high the ground stands. Until the picture is there, and if it never comes, the ground is flat.
    const hills = [-136 * D, 60 * D, 180 / 42 / Math.PI, 180 / 46 / Math.PI], high = gl.createTexture(), tune = (min, mag) => { for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
    gl.activeTexture(gl.TEXTURE0 + HILLS); gl.bindTexture(gl.TEXTURE_2D, high); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); tune(gl.NEAREST, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
    if (window.RELIEF) { const im = new Image(); im.src = 'data:image/webp;base64,' + RELIEF; im.decode().then(() => { gl.activeTexture(gl.TEXTURE0 + HILLS); gl.bindTexture(gl.TEXTURE_2D, high); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); tune(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.activeTexture(gl.TEXTURE0); wake(); }, () => {}); }

    // R, mid: the camera and the middle of the Earth. sun: the way to it. From far enough off the lights run together and are lost.
    return (use, { R, mid, sun, on, small, t, behind = 0 }) => {
      const flat = [R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]], near = on * smooth(6, 2, Math.hypot(...mid)), set = (prog, on) => { const u = use(prog); gl.uniformMatrix3fv(u.turn, false, flat); gl.uniform3fv(u.mid, mid); gl.uniform1f(u.on, on); if (u.lamp) gl.uniform3fv(u.lamp, sun); return u; };
      let u = set(pBody, on); gl.uniform1i(u.ground, UNIT); gl.uniform1i(u.relief, HILLS); gl.uniform4fv(u.part, part); gl.uniform4fv(u.hills, hills); gl.uniform1f(u.t, t); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (near > .01) { set(pCoast, near); gl.bindVertexArray(coast); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, seg.length / 6); u = set(pTown, near); gl.uniform1f(u.few, small ? 14 : 999); gl.uniform1f(u.size, small ? .86 : 1); gl.uniform1f(u.behind, behind); gl.uniform1f(u.tick, t); gl.bindVertexArray(lights); gl.drawArrays(gl.POINTS, 0, many); }
      gl.bindVertexArray(bare);
    };
  };
  return { VIEW, TOWNS, at, pose, tip, middle, sight, make, place };
})();
