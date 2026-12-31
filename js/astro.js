// Just enough astronomy to know what is overhead. Angles in radians, vectors equatorial (J2000 unless noted).
window.ASTRO = (() => {
  const { sin, cos, tan, atan2, asin, sqrt, PI } = Math, D = PI / 180;
  const dir = (ra, dec) => [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)];
  const days = ms => ms / 864e5 + 2440587.5 - 2451545;               // since J2000.0
  const sidereal = (d, lon) => ((280.46061837 + 360.98564736629 * d + lon) % 360) * D;
  const EPS = 23.4392911 * D;
  const ecl = (x, y, z) => [x, y * cos(EPS) - z * sin(EPS), y * sin(EPS) + z * cos(EPS)];
  const unit = v => { const l = sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2); return v.map(x => x / l); };

  // Mean elements and rates per century, 1800 to 2050 (E. M. Standish, JPL)
  const EL = {
    Mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
    Venus: [0.72333566, 0.0000039, 0.00677672, -0.00004107, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
    Earth: [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
    Mars: [1.52371034, 0.00001847, 0.0933941, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
    Jupiter: [5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
    Saturn: [9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
    Uranus: [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.9542763, 0.40805281, 74.01692503, 0.04240589],
    Neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
  };
  const helio = (name, d) => {
    const T = d / 36525, E = EL[name], at = i => E[i] + E[i + 1] * T;
    const a = at(0), e = at(2), I = at(4) * D, L = at(6), wbar = at(8), O = at(10) * D, w = wbar * D - O;
    let M = ((L - wbar) % 360) * D, x = M;
    for (let i = 0; i < 8; i++) x -= (x - e * sin(x) - M) / (1 - e * cos(x));
    const X = a * (cos(x) - e), Y = a * sqrt(1 - e * e) * sin(x);
    return [
      (cos(w) * cos(O) - sin(w) * sin(O) * cos(I)) * X + (-sin(w) * cos(O) - cos(w) * sin(O) * cos(I)) * Y,
      (cos(w) * sin(O) + sin(w) * cos(O) * cos(I)) * X + (-sin(w) * sin(O) + cos(w) * cos(O) * cos(I)) * Y,
      sin(w) * sin(I) * X + cos(w) * sin(I) * Y];
  };
  const planet = (name, d) => { const p = helio(name, d), e = helio('Earth', d); return unit(ecl(p[0] - e[0], p[1] - e[1], p[2] - e[2])); };
  // Saturn as it is lit and seen from here: where it is, the way its rings run across the sky, how far it tips toward us, and the way to the Sun
  const saturn = d => {
    const p = helio('Saturn', d), e = helio('Earth', d), to = unit(ecl(p[0] - e[0], p[1] - e[1], p[2] - e[2])), sunward = unit(ecl(-p[0], -p[1], -p[2]));
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = to.map(c => -c), pole = dir(40.589 * D, 83.537 * D), tip = dot(pole, z);
    const y = unit(pole.map((c, i) => c - z[i] * tip)), x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
    return { to, along: x, tilt: asin(tip), light: [x, y, z].map(a => dot(sunward, a)) };
  };
  const sun = d => { const e = helio('Earth', d); return unit(ecl(-e[0], -e[1], -e[2])); };
  const moon = d => { // Astronomical Almanac low-precision series, about a third of a degree, equinox of date
    const T = d / 36525, s = (a, b) => sin((a + b * T) * D);
    const l = 218.32 + 481267.881 * T + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + .66 * s(235.7, 890534.22) + .21 * s(269.9, 954397.74) - .19 * s(357.5, 35999.05) - .11 * s(186.5, 966404.03);
    const b = 5.13 * s(93.3, 483202.02) + .28 * s(228.2, 960400.89) - .28 * s(318.3, 6003.15) - .17 * s(217.6, -407332.21);
    const L = (l - 1.396971 * T) * D, B = b * D; // back to J2000
    return ecl(cos(B) * cos(L), cos(B) * sin(L), sin(B));
  };
  const au = d => Math.hypot(...helio('Earth', d));
  const moonFar = d => { // in kilometres: the six largest terms, right to about a thousandth
    const T = d / 36525, c = x => Math.cos(x * D), l = 134.96340 + 477198.86751 * T, e = 2 * (297.85019 + 445267.11140 * T);
    return 385000.56 - 20905.355 * c(l) - 3699.111 * c(e - l) - 2955.968 * c(e) - 569.925 * c(2 * l) + 246.158 * c(e - 2 * l) - 204.586 * c(e - 357.52911 - 35999.05029 * T);
  };
  // J2000 vector to equinox of date
  const precess = d => {
    const T = d / 36525, as = D / 3600, z = 2306.2181 * T * as, t = 2004.3109 * T * as;
    const cz = cos(z), sz = sin(z), ct = cos(t), st = sin(t);
    const m = [cz * ct * cz - sz * sz, -cz * ct * sz - sz * cz, -cz * st, sz * ct * cz + cz * sz, -sz * ct * sz + cz * cz, -sz * st, st * cz, -st * sz, ct];
    return v => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  };
  // East, north and zenith as equatorial vectors of date
  const local = (theta, lat) => ({
    E: [-sin(theta), cos(theta), 0],
    N: [-sin(lat) * cos(theta), -sin(lat) * sin(theta), cos(lat)],
    Z: [cos(lat) * cos(theta), cos(lat) * sin(theta), sin(lat)],
  });
  return { D, dir, days, sidereal, planet, saturn, sun, moon, precess, local, unit, au, moonFar, helio, ecl };
})();
