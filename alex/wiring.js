// Audio wiring: which output goes into which input, and the way every cable takes. Edit PATCH to rewire. Power, USB and MIDI are in furniture.js.
const Wiring = (() => {
  const L = typeof Layout === 'undefined' ? require('./layout.js') : Layout, R = typeof Reach === 'undefined' ? require('./reach.js') : Reach;
  /** [from, output, to, input]. The owner fixed the devices, the pairs and the two effects; which input of the interface each one takes, and the converter, are assumptions. */
  const PATCH = [
    ['mother32', 'audioOut', 'ucx2', 'mic1'], ['sub37', 'audioOut', 'ucx2', 'mic2'],                       // analog 1, 2: combo sockets at the front
    ['digitone', 'outL', 'ucx2', 'instr3'], ['digitone', 'outR', 'ucx2', 'instr4'],                        // analog 3, 4: jacks at the front
    ['rytm', 'mainOutL', 'ucx2', 'in5'], ['rytm', 'mainOutR', 'ucx2', 'in6'],                              // analog 5, 6: rear
    ['prophet6', 'audioL', 'echolocator', 'inL'], ['prophet6', 'audioR', 'echolocator', 'inR'], ['echolocator', 'outL', 'ucx2', 'in7'], ['echolocator', 'outR', 'ucx2', 'in8'],   // analog 7, 8: rear
    ['norda1', 'out1', 'h90', 'in1'], ['norda1', 'out2', 'h90', 'in2'], ['h90', 'out1', 'converter', 'in1'], ['h90', 'out2', 'converter', 'in2'],                                // ADAT 1, 2
    ['steampipe', 'outL', 'converter', 'in3'], ['steampipe', 'outR', 'converter', 'in4'],                  // ADAT 3, 4
    ['converter', 'adatOut', 'ucx2', 'adatIn']                                                             // one optical cable, 8 channels
  ];
  /** Nameless 8 channel converter under the table, not one of the owner's devices; size is an estimate (half a rack wide, one unit high). null takes it away together with its cables. */
  const CONVERTER = { at: [-.02, .912, .600], w: .215, h: .044, d: .130 };   // at: middle of the lower edge of its socket side, which faces the audience
  const converter = () => { const c = CONVERTER, s = {}; if (!c) return null; for (let i = 0; i < 8; i++) s['in' + (i + 1)] = { p: [c.at[0] - .085 + i * .0185, c.at[1] + .022, c.at[2]], n: [0, 0, 1], down: [0, -1, 0] }; s.adatOut = { p: [c.at[0] + .083, c.at[1] + .022, c.at[2]], n: [0, 0, 1], down: [0, -1, 0] }; return s; };
  const target = (id, out) => (PATCH.find(p => p[0] === id && p[1] === out) || []).slice(2);
  /** Where a socket is in the world. */
  function socket(spots, models, id, name) { if (id === 'converter') { const c = converter(); return c && c[name] || null; } const s = spots[id], o = models[id] && models[id].sockets[name]; if (!s || !o) return null; const m = L.place(s.at, s.face, s.tilt); return { p: m.point(o.p), n: m.dir(o.n), down: m.dir(o.down) }; }

  // ------------------------------------------------ routes: points between the two plugs, in world metres
  function routes(spots) {
    const side = low => { const s = spots[low], d = L.DEVICES[low], w = L.place(s.at, s.face, 0), back = -(d.d + .038); return { col: (y, a = 0) => w.point([Math.sin(a) * .0315, y - s.at[1], back - Math.cos(a) * .0315]), rail: (u, y = .922, o = 0) => w.point([u, y - s.at[1], back + o]) }; }, A = side('prophet6'), B = side('norda1');
    return {
      'sub37.audioOut': () => [[.845, 1.17, -.215], [.770, 1.075, -.06], A.col(1.05, .7), A.col(.99, .7), A.col(.925, .9), A.rail(.09, .908), A.rail(.17, .918), A.rail(.26, .914), [.60, .915, .395], [.46, .905, .425], [.345, .908, .440], [.296, .925, .442]],
      'mother32.audioOut': () => [[-.560, 1.10, .418], [-.560, .99, .440], [-.470, .925, .470], [-.365, .912, .560], [-.300, .918, .690], [-.10, .928, .704], [.12, .930, .700], [.262, .924, .694], [.322, .915, .600], [.330, .905, .490], [.326, .925, .444]],
      'digitone.outL': () => [[.236, 1.040, .430], [.228, 1.075, .434], [.250, 1.102, .438], [.272, 1.078, .445]], 'digitone.outR': () => [[.218, 1.037, .428], [.208, 1.071, .431], [.230, 1.098, .435], [.252, 1.076, .444]],
      'prophet6.audioL': () => [[.735, .940, -.150], A.rail(-.14, .918, -.012), A.rail(-.08, .910, -.022), A.col(.925, -.9), A.col(1.00, -.7), A.col(1.10, -.5), A.col(1.17, .3), [.728, 1.150, .20], [.712, 1.135, .36], [.700, 1.140, .52], [.650, 1.175, .625]],
      'prophet6.audioR': () => [[.728, .946, -.130], A.rail(-.14, .918, -.004), A.rail(-.08, .905, -.016), A.col(.925, -1.12), A.col(1.00, -.92), A.col(1.10, -.72), A.col(1.165, .08), [.735, 1.143, .20], [.720, 1.127, .36], [.708, 1.131, .52], [.660, 1.166, .635]],
      'echolocator.outL': () => [[.530, 1.14, .690], [.505, 1.03, .700], [.430, .955, .690], [.345, .965, .672], [.311, 1.002, .650]], 'echolocator.outR': () => [[.548, 1.13, .682], [.520, 1.01, .694], [.440, .940, .684], [.350, .945, .664], [.311, .984, .642]],
      'norda1.out1': () => [[-.690, .945, .275], [-.700, .930, .360], [-.690, .960, .480], [-.655, 1.05, .590], [-.590, 1.120, .660]], 'norda1.out2': () => [[-.695, .940, .245], [-.712, .922, .345], [-.702, .950, .480], [-.665, 1.03, .598], [-.592, 1.095, .668]],
      'h90.out1': () => [[-.520, 1.09, .695], [-.500, .99, .705], [-.430, .915, .700], [-.340, .905, .690], [-.200, .902, .682], [-.115, .915, .672]], 'h90.out2': () => [[-.530, 1.07, .688], [-.510, .975, .698], [-.436, .905, .692], [-.340, .896, .682], [-.190, .893, .676], [-.098, .912, .668]],
      'steampipe.outL': () => [[-.830, 1.22, -.255], [-.765, 1.10, -.08], B.col(1.05, -.6), B.col(.99, -.6), B.col(.925, -.9), B.rail(-.09, .908, -.010), B.rail(-.17, .918, -.004), B.rail(-.26, .912, -.004), [-.560, .900, .400], [-.430, .890, .580], [-.330, .888, .694], [-.170, .885, .690], [-.079, .910, .664]],
      'steampipe.outR': () => [[-.835, 1.21, -.285], [-.772, 1.085, -.09], B.col(1.05, -.82), B.col(.99, -.82), B.col(.925, -1.12), B.rail(-.09, .902, -.004), B.rail(-.17, .911, .002), B.rail(-.26, .905, .002), [-.556, .892, .394], [-.424, .882, .586], [-.326, .880, .701], [-.160, .877, .684], [-.061, .908, .660]],
      'converter.adatOut': () => [[.090, .914, .692], [.135, .930, .728], [.175, .965, .738], [.186, .987, .722], [.189, .988, .690], [.189, 1.004, .650]]
    };
  }
  /** Plugs: straight ones stand off the socket; at the front of the interface there is no room for that, so those are angled, the combo pair downwards, the jacks upwards. */
  const ANGLED = { 'ucx2.mic1': -1, 'ucx2.mic2': -1, 'ucx2.instr3': 1, 'ucx2.instr4': 1 };
  /** A cable has some stiffness: the line through the points is sampled every centimetre and evened out; the ends in the plugs stay. */
  function relax(points, step = .010, rounds = 14) {
    let p = []; const at = (a, b, c, d, t) => [0, 1, 2].map(i => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t)); for (let i = 0; i + 1 < points.length; i++) { const b = points[i], c = points[i + 1], a = points[i - 1] || b, d = points[i + 2] || c, n = Math.max(1, Math.round(R.len(R.sub(c, b)) / step)); for (let j = 0; j < n; j++) p.push(n < 4 ? R.add(b, R.sub(c, b), j / n) : at(a, b, c, d, j / n)); } p.push(points[points.length - 1]);
    for (let k = 0; k < rounds; k++) p = p.map((v, i) => i < 2 || i > p.length - 3 ? v : v.map((x, c) => .5 * x + .25 * (p[i - 1][c] + p[i + 1][c]))); return p.filter((v, i) => i < 3 || i > p.length - 4 || i % 2 === 0);
  }
  /** All cables of PATCH that can be drawn: { from, to, r, ends, path }. The two of the Rytm are laid in furniture.js and only named here. */
  function cables(spots, models) {
    const ways = routes(spots), out = []; for (const [a, o, b, i] of PATCH) { const p = socket(spots, models, a, o), q = socket(spots, models, b, i), way = ways[a + '.' + o]; if (!p || !q || !way) continue; const light = o === 'adatOut', r = light ? .0014 : .0026;
      const end = (s, name) => { const up = ANGLED[name]; if (up) { const elbow = R.add(s.p, s.n, .0085), d = [0, up, 0], tip = R.add(elbow, d, .024); return { at: s.p, n: s.n, elbow, down: d, tip, lead: [tip, R.add(tip, d, .010)] }; } const body = light ? .020 : .030, tip = R.add(s.p, s.n, body); return { at: s.p, n: s.n, body, tip, lead: [tip, R.add(R.add(tip, s.n, .016), [0, -1, 0], .003)] }; }, e = end(p, a + '.' + o), f = end(q, b + '.' + i);
      out.push({ from: a + '.' + o, to: b + '.' + i, r, light, ends: [e, f], path: relax([...e.lead, ...way(), ...f.lead.slice().reverse()]) }); } return out;
  }
  /** The converter itself, into the same solid as the cables. */
  function box(S) { const c = CONVERTER; if (!c) return; const k = v => v * 1000, x = c.at[0], y = c.at[1], z = c.at[2], frame = (px, py) => ({ o: [k(px), k(py), k(z)], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }), look = (v, rough = .5, metal = 0) => ({ color: typeof v === 'number' ? [v, v, v] : v, rough, metal });
    S.box([k(x - c.w / 2), k(y), k(z - c.d)], [k(x + c.w / 2), k(y + c.h), k(z)], 1.2, look(.030, .5)); for (const u of [-1, 1]) S.box([k(x + u * (c.w / 2 - .02)) - 8, k(y + c.h) - .5, k(z - c.d + .02)], [k(x + u * (c.w / 2 - .02)) + 8, 960, k(z - .02)], .4, look(.02, .6));   // two straps hold it under the table top
    for (const [n, s] of Object.entries(converter())) { const F = frame(s.p[0], s.p[1]); if (n === 'adatOut') S.loft(Kit.outline(10.4, 9.9, .4, 1), Kit.profile([[0, 0], [0, .9, .2], [1.8, .9]], 1), look(.008), F); else { S.loft(Gear.ring(13, 5), Kit.profile([[0, 0], [0, 2.2, .3], [2, 2.4], [3, .2]], 1), look(.05, .35), F, false); S.loft(Gear.ring(7, 4), Kit.profile([[0, 0], [0, .15]], 1), look(.002, .9), F); } } }
  return { PATCH, CONVERTER, target, socket, cables, box };
})();
if (typeof module !== 'undefined') module.exports = Wiring;
