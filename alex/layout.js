// Devices with their true sizes in metres, and their arrangement.
// Device space: x to the player's right, y up, z towards the player; origin in the middle of the front bottom edge.
const Layout = (() => {
  const R = typeof Reach === 'undefined' ? require('./reach.js') : Reach, rad = Math.PI / 180;
  // w, d, h are published sizes (SPEC.md). zones: playing surfaces [name, x0, x1, distance from the front edge z0..z1, height y at z0, y at z1]; read from the photos, estimates until the panels are measured.
  const DEVICES = {
    sub37: { name: 'Moog Sub 37', w: .679, d: .375, h: .171, color: 0x6b3a22, zones: [['keys', -.190, .322, .012, .150, .0545, .0545], ['panel', -.310, .302, .172, .288, .0895, .1605]],
      profile: [[0, .0085], [.001, .0588], [.064, .0669], [.133, .0755], [.173, .0909], [.294, .1678], [.3095, .173], [.3177, .1452], [.296, .1264], [.2753, .1093], [.2745, .0836], [.3035, .0674], [.3634, .0485], [.375, .0079]] },   // side view: [distance from the front, height]
    prophet6: { name: 'Sequential Prophet-6', w: .820, d: .323, h: .1038, color: 0x4a3426, zones: [['keys', -.290, .387, .006, .145, .0545, .0545], ['panel', -.370, .372, .184, .296, .0745, .0965]], profile: [[0, .010], [0, .0545], [.060, .0548], [.323, .1038], [.323, .010]] },
    norda1: { name: 'Nord Lead A1', w: .802, d: .259, h: .0807, color: 0x8d1720, zones: [['keys', -.290, .394, .0036, .139, .0487, .0487], ['panel', -.390, .040, .160, .240, .0736, .0826]], profile: [[0, .0087], [0, .0527], [.250, .0807], [.255, .0087]] },
    rytm: { name: 'Elektron Analog Rytm MKII', w: .385, d: .226, h: .064, color: 0x26282b, zones: [['pads', -0.137, -0.028, 0.0648, 0.1316, 0.039, 0.0511], ['keys', -0.169, 0.148, 0.029, 0.0293, 0.0338, 0.0339], ['panel', -0.168, 0.168, 0.0563, 0.1832, 0.0445, 0.0677]], profile: [[0.0043, 0.0017], [0.0, 0.0251], [0.215, 0.0643], [0.2192, 0.0409], [0.226, 0.004], [0.0186, 0.0041]] },   // measured on the photos, see SPEC.md; h without the knobs
    digitone: { name: 'Elektron Digitone II', w: .215, d: .176, h: .0473, color: 0x24262a, zones: [['keys', -.064, .050, .018, .0405, .0509, .0509], ['panel', -.090, .092, .055, .146, .050, .050]], profile: [[0, .004], [0, .0473], [.176, .0473], [.176, .004]] },
    apc40: { name: 'Akai APC40 mkII', w: .424, d: .254, h: .030, color: 0x1f2022, zones: [['pads', -.205, .075, .095, .215, .033, .033], ['faders', -.205, .075, .015, .075, .040, .040], ['panel', .085, .205, .060, .235, .040, .040]], profile: [[0, .007], [0, .030], [.254, .030], [.254, .007]] },
    steampipe: { name: 'Erica Synths Steampipe', w: .455, d: .270, h: .0695, color: 0x33363c, zones: [['panel', -.200, .200, .025, .245, .0705, .082]], profile: [[0, .002], [0, .0554], [.270, .0695], [.270, .002]] },
    mother32: { name: 'Moog Mother-32', w: .319, d: .134, h: .090, color: 0x3a2a22, zones: [['panel', -.140, .140, .010, .115, .0523, .0906]], profile: [[0, .0457], [.0154, .0008], [.1212, .0006], [.1215, .033], [.134, .049], [.1217, .090]] },
    echolocator: { name: 'Erica Synths Echolocator', w: .230, d: .1325, h: .052, color: 0x17181a, zones: [['panel', -.096, .096, .022, .103, .0425, .0535]], profile: [[0, .002], [0, .034], [.1325, .052], [.1325, .002]] },
    h90: { name: 'Eventide H90', w: .170, d: .136, h: .053, color: 0xe6e7e6, zones: [['panel', -.065, .065, .030, .100, .0465, .0575]], profile: [[.003, .001], [0, .031], [.126, .053], [.136, .001]] },
    ucx2: { name: 'RME Fireface UCX II', w: .215, d: .130, h: .0474, color: 0x9a9da3, zones: [['front', -.090, .095, -.003, -.003, .012, .040]], profile: [[0, .0034], [0, .0474], [.130, .0474], [.130, .0034]] }
  };
  // at: middle of the front bottom edge [x, y, z]; face: direction he looks to use it, degrees from +Z towards his left; tilt: rear edge up, degrees
  const ARRANGEMENTS = {
    // low middle (Rytm, Digitone, APC40 behind them), Steampipe and Mother-32 above the Nord
    B: {
      prophet6: { at: [0.328, 0.961, 0.025], face: 84.5, tilt: 0 },
      sub37: { at: [0.497, 1.203, 0.041], face: 84.5, tilt: 5.9 },
      digitone: { at: [0.173, 1.0, 0.2], face: 0, tilt: 0 },
      rytm: { at: [-0.141, 1.0, 0.2], face: 0, tilt: 0 },
      apc40: { at: [-0.1, 0.983, 0.452], face: 0, tilt: 0 },
      norda1: { at: [-0.386, 0.963, -0.02], face: -84.2, tilt: 0 },
      mother32: { at: [-0.475, 1.155, 0.235], face: -66, tilt: 13.7 },
      steampipe: { at: [-0.532, 1.212, -0.185], face: -92, tilt: 22 },
      echolocator: { at: [0.445, 1.225, 0.508], face: 58, tilt: 14 },
      h90: { at: [-0.420, 1.180, 0.505], face: -46, tilt: 14 },
      ucx2: { at: [0.235, 0.980, 0.455], face: 0, tilt: 0 }
    }
  };
  /** Device space to world. */
  function place(at, face, tilt) { const a = (180 + face) * rad, c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt * rad), st = Math.sin(tilt * rad); const dir = ([x, y, z]) => { const y1 = y * ct - z * st, z1 = y * st + z * ct; return [x * c + z1 * s, y1, -x * s + z1 * c]; }; return { dir, point: p => R.add(dir(p), at) }; }
  const corners = (d, m) => { const o = []; for (const x of [-d.w / 2, d.w / 2]) for (const y of [0, d.h]) for (const z of [0, -d.d]) o.push(m.point([x, y, z])); return o; };
  /** Points of a playing surface with their normals. */
  function targets(id, spot, step = .045) { const d = DEVICES[id], m = place(spot.at, spot.face, spot.tilt), out = []; for (const [zone, x0, x1, z0, z1, y0, y1] of d.zones) { const nx = Math.max(2, Math.round((x1 - x0) / step) + 1), nz = z1 === z0 ? 1 : Math.max(2, Math.round((z1 - z0) / step) + 1), n = zone === 'front' ? m.dir([0, 0, 1]) : m.dir(R.nrm([0, z1 - z0, y1 - y0])); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const v = nz > 1 ? j / (nz - 1) : .5; out.push({ id, zone, n, p: m.point([x0 + (x1 - x0) * i / (nx - 1), y0 + (y1 - y0) * v, -(z0 + (z1 - z0) * v)]) }); } } return out; }
  /** Deepest overlap of two boxes, separating axis test; 0 or less means apart. */
  function overlap(a, b) { const A = corners(DEVICES[a.id] || a.box, place(a.at, a.face, a.tilt)), B = corners(DEVICES[b.id] || b.box, place(b.at, b.face, b.tilt)), ax = q => { const m = place([0, 0, 0], q.face, q.tilt); return [m.dir([1, 0, 0]), m.dir([0, 1, 0]), m.dir([0, 0, 1])]; }, U = ax(a), V = ax(b), all = [...U, ...V]; for (const u of U) for (const v of V) { const c = R.cross(u, v); if (R.len(c) > .05) all.push(R.nrm(c)); }
    let least = 9; for (const n of all) { const p = A.map(q => R.dot(q, n)), q = B.map(t => R.dot(t, n)); least = Math.min(least, Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q))); } return least; }
  /** Distance of a device from the outline of his trunk, seen from above. Negative means inside. */
  function clearance(spot) { const d = DEVICES[spot.id] || spot.box, m = place(spot.at, spot.face, spot.tilt), B = R.BODY; let least = 9; for (let i = 0; i <= 20; i++) for (const z of [0, -d.d / 2, -d.d]) for (const y of [0, d.h]) { const p = m.point([(i / 20 - .5) * d.w, y, z]), q = Math.hypot(p[0] / B.a, (p[2] - B.z) / B.b); least = Math.min(least, Math.hypot(p[0], p[2] - B.z) * (1 - 1 / q)); } return least; }
  /** Distance from a point to a side profile, 0 inside. */
  function toProfile(q, P) { let inside = false, least = 9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i]; if ((ay > q[1]) !== (by > q[1]) && q[0] < (bx - ax) * (q[1] - ay) / (by - ay) + ax) inside = !inside; const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((q[0] - ax) * vx + (q[1] - ay) * vy) / (vx * vx + vy * vy || 1))); least = Math.min(least, Math.hypot(q[0] - ax - vx * t, q[1] - ay - vy * t)); } return inside ? 0 : least; }
  /** Does an arm pose run into the gear? The forearm as a rod of radius r against the side profile of every device. */
  function obstacles(spots, r = .038) {
    const B = Object.entries(spots).map(([id, s]) => ({ at: s.at, d: DEVICES[id], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(place(s.at, s.face, s.tilt).dir) }));
    return (e, w) => { for (let i = 0; i <= 8; i++) { const p = R.add(e, R.sub(w, e), i / 8); for (const b of B) { const o = R.sub(p, b.at), x = Math.abs(R.dot(o, b.ax[0])) - b.d.w / 2; if (x < r && toProfile([-R.dot(o, b.ax[2]), R.dot(o, b.ax[1])], b.d.profile) < (x > 0 ? Math.sqrt(r * r - x * x) : r)) return true; } } return false; };
  }
  const field = spots => { const B = Object.entries(spots).map(([id, s]) => ({ id, at: s.at, d: DEVICES[id], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(place(s.at, s.face, s.tilt).dir) })); // distance of a point from the nearest device, 0 inside
    return p => { let least = 9; for (const b of B) { const ox = p[0] - b.at[0], oy = p[1] - b.at[1], oz = p[2] - b.at[2], X = b.ax, x = Math.max(0, Math.abs(ox * X[0][0] + oy * X[0][1] + oz * X[0][2]) - b.d.w / 2); if (x >= least) continue; const l = toProfile([-(ox * X[2][0] + oy * X[2][1] + oz * X[2][2]), ox * X[1][0] + oy * X[1][1] + oz * X[1][2]], b.d.profile); least = Math.min(least, Math.hypot(x, l)); } return least; }; };
  const grip = zone => zone === 'panel' || zone === 'front' ? 'knobs' : 'keys';
  /** Reach of all playing surfaces, overlaps between devices, distance from his body. */
  function check(spots, step = .06, arms = false) { const stop = arms ? obstacles(spots) : undefined; const out = {}; let hit = []; const L = Object.entries(spots).map(([id, s]) => ({ id, ...s }));
    for (const s of L) { const t = targets(s.id, s, step), z = {}; for (const q of t) { const r = R.solve(q.p, q.n, grip(q.zone), stop), k = z[q.zone] = z[q.zone] || [0, 0, 0, 0, 0]; k[r.level]++; } out[s.id] = z; }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const o = overlap(L[i], L[j]); if (o > 0) hit.push([L[i].id, L[j].id, +o.toFixed(3)]); }
    return { out, hit, near: Object.fromEntries(L.map(s => [s.id, +clearance(s).toFixed(3)])) }; }
  return { DEVICES, ARRANGEMENTS, place, targets, overlap, clearance, check, corners, obstacles, field, grip };
})();
if (typeof module !== 'undefined') module.exports = Layout;
