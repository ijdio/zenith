// The suns of the career, close to. How large they are beside each other, their colours and their companions are as measured; the grain on their faces is drawn.
const SUNS = (() => {
  const { program, vao, clamp, mix, smooth } = G, TAU = 2 * Math.PI;
  // core and edge: the colour in the middle of the disc and at its limb, and curve: how it gets from one to the other. halo: the light around it. grain: how strongly its face is seen to boil.
  const WARM = [.5, .78, 1.12], KIND = {
    sun: { core: [1, .966, .84], edge: [.96, .47, .11], halo: [1, .73, .40], grain: .42, spots: [[-.46, .30, .021], [-.405, .282, .012], [.30, -.24, .015], [.332, -.255, .009]] },
    rigil: { core: [1, .968, .855], edge: [.98, .57, .20], halo: [1, .78, .47], grain: .38, spots: [[.36, .22, .014]] },
    toliman: { core: [1, .845, .575], edge: [.91, .36, .10], halo: [1, .60, .27], grain: .46, spots: [[-.30, .26, .028], [-.20, .29, .015], [.40, -.18, .022]] },
    proxima: { core: [1, .60, .40], edge: [.74, .17, .07], halo: [1, .33, .15], grain: 0, spots: [] },
    sirius: { core: [.93, .975, 1], edge: [.09, .30, .90], halo: [.36, .62, 1], curve: [1.15, .74, .5], cool: [1.7, .95, .2], grain: .2, spots: [] },
    ran: { core: [1, .95, .82], edge: [1, .60, .26], halo: [1, .60, .28], grain: 0, spots: [] },
    procyon: { core: [1, .99, .95], edge: [.98, .77, .46], halo: [1, .92, .76], grain: .34, spots: [] },
  };
  const make = gl => {
    const face = program(gl, `
      uniform vec2 res, mid; uniform float r, reach; out vec2 q;
      void main(){ q = (vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*reach; vec2 p = mid+vec2(q.x,-q.y)*r; gl_Position = vec4(p/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); }`, `
      in vec2 q; uniform vec3 core, edge, halo, curve, cool; uniform float wide, r, a, aura, grain, fine, t, glow; uniform vec4 spots[4]; out vec4 o;
      float h(uvec3 q){ q = q*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z)*1597334673u; return float(n)*(1./4294967295.); }
      float vn(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f); uvec3 u=uvec3(ivec3(i)+4096);
        return mix(mix(mix(h(u),h(u+uvec3(1,0,0)),f.x),mix(h(u+uvec3(0,1,0)),h(u+uvec3(1,1,0)),f.x),f.y),
                   mix(mix(h(u+uvec3(0,0,1)),h(u+uvec3(1,0,1)),f.x),mix(h(u+uvec3(0,1,1)),h(u+uvec3(1,1,1)),f.x),f.y),f.z); }
      vec3 h3(uvec3 q){ q = q*uvec3(1597334673u,3812015801u,2798796415u); uvec3 n=(q.x^q.y^q.z)*uvec3(1597334673u,3812015801u,2798796415u); return vec3(n)*(1./4294967295.); }
      // grains of hot gas: bright where one wells up, dark in the lanes between them, where it sinks again
      float grains(vec3 p){
        vec3 i=floor(p), f=p-i; float a=9., b=9.;
        for(int k=0;k<27;k++){ vec3 g = vec3(k%3,(k/3)%3,k/9)-1., r = g+.5+.42*sin(t*.55+6.2832*h3(uvec3(ivec3(i+g)+4096)))-f; float e = dot(r,r); if(e<a){ b=a; a=e; } else if(e<b) b=e; }
        return smoothstep(0.,.34,sqrt(b)-sqrt(a));
      }
      void main(){
        float d = length(q), disc = clamp((1.-d)*r+.5,0.,1.), x = max(d-1.,0.)*r/aura; vec3 c = vec3(0.);
        if(disc>0.){                                                          // it darkens and reddens toward its edge, as the real ones do
          float mu = sqrt(max(0.,1.-d*d)); vec3 n = vec3(q,mu);
          vec3 m = pow(vec3(mu), curve);
          if(grain>0.){ float w = grain*((1.-grains(n*fine))*smoothstep(.1,.55,mu)+(vn(n*fine*.17+3.)-.5)*.55); m *= 1.-w*cool; }      // cooler gas is redder, not greyer. On a star as hot as Sirius it is bluer, like its edge.
          c = mix(edge, core, clamp(m,0.,1.));
          for(int i=0;i<4;i++) if(spots[i].w>0.){
            float e = distance(n,spots[i].xyz)/spots[i].w; if(e>3.) continue; e += (vn(n*fine*.9+9.)-.5)*1.1;
            c *= mix(vec3(1.), vec3(.86,.70,.52), smoothstep(2.1,1.6,e)); c *= mix(vec3(1.), vec3(.42,.30,.22), smoothstep(1.15,.75,e));
          }
        }
        float g = (.46*exp(-x*3.3)+.20*exp(-x*.92))*glow*smoothstep(1.,.55,(d-1.)/wide);
        float n = (h(uvec3(gl_FragCoord.xy,3u))+h(uvec3(gl_FragCoord.xy,5u))-1.)/255.;
        o = vec4(mix(halo*g+n*step(.004,g), c, disc), max(disc,g))*a;
      }`);
    const none = gl.createVertexArray();
    /* one star. mid, r and aura in drawing-buffer pixels; aura is how far its light carries */
    const star = (kind, { res, mid, r, a = 1, aura = r, glow = 1, t = 0, rest = r }) => {
      if (a < .004 || r < .2) return; const s = KIND[kind], u = face.u, wide = Math.min(5, 5.4 * aura / r);
      gl.useProgram(face.p); gl.bindVertexArray(none); gl.uniform2f(u.res, ...res); gl.uniform2f(u.mid, ...mid); gl.uniform1f(u.r, r); gl.uniform1f(u.reach, 1 + wide); gl.uniform1f(u.wide, wide); gl.uniform1f(u.a, a); gl.uniform1f(u.aura, aura); gl.uniform1f(u.glow, glow); gl.uniform1f(u.t, t);
      gl.uniform3fv(u.core, s.core); gl.uniform3fv(u.edge, s.edge); gl.uniform3fv(u.halo, s.halo); gl.uniform3fv(u.curve, s.curve || WARM); gl.uniform3fv(u.cool, s.cool || [.5, 1, 1.9]); gl.uniform1f(u.grain, s.grain * smooth(.35, .95, r / rest)); gl.uniform1f(u.fine, rest / 7);
      gl.uniform4fv(u.spots, [0, 1, 2, 3].flatMap(i => { const p = s.spots[i]; return p ? [p[0], p[1], Math.sqrt(1 - p[0] * p[0] - p[1] * p[1]), p[2]] : [0, 0, 0, 0]; }));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    // Epsilon Eridani's two belts of rubble, 12 to 16 and 54 to 68 times as far out as the Earth is from the Sun, every piece at its own pace
    const N = 20000, bits = new Float32Array(N * 4); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const inner = i % 9 === 0, u = (rnd() + rnd() + rnd()) / 3, r = inner ? 12 + 4 * u : 52 + 18 * u; bits.set([r, rnd() * TAU, (rnd() + rnd() - 1) * (inner ? .35 : 1.5), rnd()], i * 4); }
    const belts = vao(gl, [{ data: bits, stride: 4, attrs: [[0, 4, 0, 0]] }]);
    const dust = program(gl, `
      layout(location=0) in vec4 b; uniform vec2 res, mid; uniform float k, px, a, t, lean, slant; out vec4 c;
      void main(){
        float w = b.y+t*.2*6.2831853*pow(b.x,-1.5); vec3 p = vec3(cos(w)*b.x, sin(w)*b.x*sin(lean)+b.z*cos(lean), sin(w)*cos(lean));      // p.z: toward us
        vec2 s = mid+mat2(cos(slant),sin(slant),-sin(slant),cos(slant))*vec2(p.x,p.y)*k;
        float z = fract(b.w*57.3), big = z>.985 ? 2.5 : z>.86 ? 1.7 : 1.15, inner = step(b.x,30.);
        float al = a*(.22+.70*b.w*b.w)*(.68+.40*p.z)*mix(1.,1.25,inner)*(z>.86?1.3:1.);
        c = vec4(mix(vec3(1.,.72,.44), vec3(1.,.88,.72), fract(b.w*13.1)), al); gl_PointSize = big*px+1.; gl_Position = vec4(s/res*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      }`, `
      in vec4 c; uniform float px; out vec4 o; void main(){ float d = length(gl_PointCoord-.5), a = c.a*smoothstep(.5,.28,d); o = vec4(c.rgb*a,a); }`);
    const rubble = ({ res, mid, k, px, a, t, lean = .37, slant = -.2, share = 1 }) => {
      if (a < .004) return; const u = dust.u; gl.useProgram(dust.p); gl.bindVertexArray(belts); gl.uniform2f(u.res, ...res); gl.uniform2f(u.mid, ...mid);
      gl.uniform1f(u.k, k); gl.uniform1f(u.px, px); gl.uniform1f(u.a, a); gl.uniform1f(u.t, t); gl.uniform1f(u.lean, lean); gl.uniform1f(u.slant, slant); gl.drawArrays(gl.POINTS, 0, Math.round(N * share)); gl.bindVertexArray(null);
    };
    return { star, rubble };
  };

  /* Two stars that go round each other: where each stands from the point between them, in units of the long axis, and the paths they keep to.
     Procyon's own orbit, from Bond and others (2015), who measured it with the Hubble telescope. */
  const PAIR = { years: 40.84, e: .39785, since: 1968.08, tip: 31.41 * TAU / 360, node: 100.68 * TAU / 360, peri: 89.23 * TAU / 360, share: .592 / (1.478 + .592) };
  const along = E => {
    const { e, tip, node, peri } = PAIR, x = Math.cos(E) - e, y = Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos, s = Math.sin;
    const n = (c(node) * c(peri) - s(node) * s(peri) * c(tip)) * x + (-c(node) * s(peri) - s(node) * c(peri) * c(tip)) * y, w = (s(node) * c(peri) + c(node) * s(peri) * c(tip)) * x + (-s(node) * s(peri) + c(node) * c(peri) * c(tip)) * y;
    return [-w, -n];                                                         // north is up and east is left, as in the sky
  };
  const pair = year => { const M = ((year - PAIR.since) / PAIR.years % 1) * TAU; let E = M; for (let i = 0; i < 12; i++) E -= (E - PAIR.e * Math.sin(E) - M) / (1 - PAIR.e * Math.cos(E)); return along(E); };
  const path = Array.from({ length: 97 }, (_, i) => along(i / 96 * TAU));
  return { make, pair, path, share: PAIR.share };
})();
