// The two pairs of monitors on their floor stands. Files before this one: kit.js, gear.js, shapes.js, alphatwin.js + print, iloud.js + print.
// Monitors.build(THREE, { alphatwin: texture, iloud: texture }, options) -> group: 4 monitors (one mesh each, a pair shares geometry and material) and all stands in one mesh.
const Monitors = (() => {
  const D2 = Math.PI / 180;
  /** Outer sizes in metres and side profile [distance from the front, height], the same form as Layout.DEVICES. tweeter: middle of the tweeter in device space. */
  const DEVICES = {
    alphatwin: { name: 'Focal Alpha Twin Evo', w: .550, d: .290, h: .260, color: 0x2f3133, zones: [], profile: [[0, 0], [0, .260], [.290, .260], [.290, 0]], tweeter: [0, .2155, 0] },
    iloud: { name: 'IK iLoud MTM MKII', w: .130, d: .194, h: .291, color: 0x2b2c2e, zones: [], profile: [[-.008, 0], [0, .027], [0, .291], [.122, .280], [.160, .245], [.160, .070], [.194, 0]], tweeter: [0, .1624, 0] }
  };
  const EAR = 1.72;   // metres, ear of a man of 1.86 m in shoes (estimate: 92.5 % of the height)
  /** Places as in studio/room.js (read there if Room is loaded, else these copies): middle of the foot on the floor and turn, the way the front looks, 0 to +Z, 90 to +X. L is his left hand, +X. twin6L and twin6R are only the names of the two large places, kept from the first model. */
  const PLACES = { twin6L: ['alphatwin', 'monitorL', 3.08, 2.30, 233.2], twin6R: ['alphatwin', 'monitorR', -3.08, 2.30, 126.8], iloudL: ['iloud', 'nearL', 1.55, 2.45, 212.3], iloudR: ['iloud', 'nearR', -1.55, 2.45, 147.7] };
  const BACK = { alphatwin: .151, iloud: .092 }, SHELF = { alphatwin: 1.4465, iloud: 1.500 };   // from the front lower edge back to the middle of the stand; height of the shelf: tweeters at 1.662 m, 6 cm under his ear
  /** at: middle of the front lower edge; face, tilt in degrees as in layout.js (tilt lifts the rear edge, the front looks down). */
  function spots() { const o = {}; for (const [name, [id, place, x, z, turn]] of Object.entries(PLACES)) { const p = typeof Room !== 'undefined' && Room.at && Room.at(place) || { x, z, turn }, a = p.turn * D2; o[name] = { id, at: [p.x + Math.sin(a) * BACK[id], SHELF[id], p.z + Math.cos(a) * BACK[id]], face: p.turn - 180, tilt: 0 }; } return o; }
  /** Device space to world, the convention of Layout.place. */
  function place(at, face = 0, tilt = 0) { const a = (180 + face) * D2, c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt * D2), st = Math.sin(tilt * D2), dir = ([x, y, z]) => { const y1 = y * ct - z * st, z1 = y * st + z * ct; return [x * c + z1 * s, y1, -x * s + z1 * c]; }; return { dir, point: p => dir(p).map((v, i) => v + at[i]) }; }
  /** Angle (as in layout.js) that turns a monitor to a point on the floor. */
  const toward = (at, x = 0, z = 0) => Math.atan2(x - at[0], z - at[2]) / D2 - 180;
  /** The large monitor on its short side; its maker shows it lying. side: where the tweeter is, seen from the front. */
  const stood = side => { const s = side === 'right' ? -1 : 1; return { dir: v => [-s * v[1], s * v[0], v[2]], point: p => [-s * p[1] + s * .130, s * p[0] + .275, p[2]], turn: s * Math.PI / 2, shift: [s * .130, .275, 0] }; };
  function size(o) { const d = DEVICES[o.id]; return o.upright && o.id === 'alphatwin' ? { w: d.h, h: d.w, d: d.d } : { w: d.w, h: d.h, d: d.d }; }

  // ------------------------------------------------ stands, millimetres
  const steel = { color: [.016, .016, .017], rough: .46 }, plate = { color: [.020, .020, .021], rough: .52 }, rubber = { color: [.008, .008, .008], rough: .9 }, ring = { color: [.32, .32, .33], rough: .3, metal: 1 };
  /** One stand under a monitor. Its foot stands level, the top plate takes the tilt of the monitor. */
  function stand(S, o) {
    const lite = Shapes.few(), m = place(o.at, o.face, o.tilt || 0), g = place([o.at[0], 0, o.at[2]], o.face, 0), k = v => v.map(x => x * 1000), s = size(o), heavy = o.id === 'alphatwin', d = s.d * 1000, zc = heavy ? -d / 2 - 6 : -92, dir = (M, v) => M.dir(v), F = (M, p) => ({ o: k(M.point(p.map(v => v / 1000))), x: dir(M, [1, 0, 0]), y: dir(M, [0, 1, 0]), z: dir(M, [0, 0, 1]) }), pf = Kit.profile, ol = Kit.outline, q = lite ? 1 : 2;
    const box = (M, w, l, r, y0, y1, z, x, L, e = 1) => S.loft(ol(w, l, r, q), pf([[e, y0], [0, y0 + e], [0, y1 - e], [e, y1]], 1), L, F(M, [x, 0, z]));
    if (heavy) {
      const pw = Math.min(s.w * 1000 - 60, 330), pd = d - 70, t = 8; box(m, pw, pd, 8, -t - 3, -3, zc, 0, plate); for (const x of [-1, 1]) for (const z of [-1, 1]) box(m, 34, 34, 17, -3.4, 0, zc + z * (pd / 2 - 30), x * (pw / 2 - 30), rubber, .3);
      const under = k(m.point([0, -(t + 3) / 1000, zc / 1000])), h = under[1] + 4 + Math.abs(Math.sin((o.tilt || 0) * D2)) * 60;
      box(g, 430, 400, 14, 14, 28, zc, 0, plate, 1.6); for (const x of [-1, 1]) for (const z of [-1, 1]) { box(g, 26, 26, 13, 0, 15, zc + z * 172, x * 186, rubber, 1); S.loft(ol(22, 22, 11, q), pf([[0, 28], [0, 31, .8], [2, 32]], 1), ring, F(g, [x * 186, 0, zc + z * 172])); }
      box(g, 112, 78, 9, 28, h, zc, 0, steel, .4); for (const x of [-1, 1]) box(g, 26, 26, 13, 28, h, zc + 8, x * 78, steel, .4);   // filled main column with a tube at each side
      box(g, 200, 100, 9, 28, 34, zc, 0, steel, 1); box(m, 200, 100, 9, -t - 9, -t - 3, zc, 0, steel, 1);
      for (const y of [260, h - 170]) box(g, 118, 5, 2, y, y + 16, zc - 41, 0, rubber, .6);   // two clips for cables behind the column
    } else {
      const h = k(m.point([0, -.007, zc / 1000]))[1] + 3; box(m, 128, 226, 12, -7, -1.6, -93, 0, plate, .8); for (const z of [0, -186]) box(m, 108, 16, 4, -1.8, 0, z, 0, rubber, .3);
      const n = lite ? 5 : 9, r = (dia, y0, y1, L, e = 1, a = q) => S.loft(ol(dia, dia, dia / 2, a), pf([[e, y0], [0, y0 + e], [0, y1 - e], [e, y1]], 1), L, F(g, [0, 0, zc]));
      r(300, 4, 14, plate, 2, n); r(280, 0, 5, rubber, .5, n); r(60, 14, 24, steel, 3, q + 1); r(32, 20, 900, steel, .4, q + 1); r(40, 868, 912, rubber, 1.5, q + 1); r(24, 905, h, steel, .4, q + 1); r(56, h - 10, h - 1, steel, 2, q + 1);
      S.loft(ol(26, 26, 13, 3), pf([[0, 0], [0, 17, 2], [2, 19]], 1), rubber, { o: k(g.point([.018, .890, zc / 1000])), x: dir(g, [0, 0, 1]), y: dir(g, [1, 0, 0]), z: dir(g, [0, 1, 0]) });   // clamp knob
      for (const y of [330, 700]) r(37, y, y + 9, rubber, .8, q);
    }
  }
  /** Rods as [from, to, radius] in metres for a check of collisions: columns and feet. */
  const rods = (list = spots()) => Object.values(list).map(o => { const g = place([o.at[0], 0, o.at[2]], o.face ?? toward(o.at), 0), z = o.id === 'alphatwin' ? -.151 : -.092; return [g.point([0, 0, z]), g.point([0, o.at[1], z]), o.id === 'alphatwin' ? .092 : .020]; });

  /** options: { spots, stands: true, lay: upright for the large pair ('left' | 'right' = side of the tweeter) or undefined for lying }.
   *  group.monitors[name] = { id, spot, group, model, sockets, tweeter }; group.at(name, socket) = { p, n } in the world. */
  function build(T, images, options = {}) {
    const list = options.spots || spots(), all = new T.Group(), first = {}, V = a => new T.Vector3(...a); all.name = 'monitors'; all.monitors = {}; all.light = {};
    for (const [name, spot] of Object.entries(list)) {
      const o = { ...spot, face: spot.face ?? toward(spot.at), tilt: spot.tilt || 0, upright: spot.upright ?? (spot.id === 'alphatwin' ? options.upright : undefined) }, id = o.id, base = first[id], g = new T.Group(), m = place(o.at, o.face, o.tilt), up = o.upright && id === 'alphatwin' ? stood(o.upright) : null; g.name = name; g.matrixAutoUpdate = false; g.matrix.makeBasis(V(m.dir([1, 0, 0])), V(m.dir([0, 1, 0])), V(m.dir([0, 0, 1]))).setPosition(...o.at);
      let model; if (!base) { model = first[id] = Gear.build(id, T, images[id]); all.light[id] = model.light.power; } else { const h = base.parts.housing; model = new T.Mesh(h.geometry, h.material); model.name = `${id}:housing`; model.castShadow = model.receiveShadow = true; }
      if (up) { const w = new T.Group(); w.rotation.z = up.turn; w.position.set(...up.shift); w.add(model); g.add(w); } else g.add(model);
      const own = {}; for (const [n, s] of Object.entries(first[id].sockets)) own[n] = up ? { ...s, p: up.point(s.p), n: up.dir(s.n) } : { ...s }; const t = DEVICES[id].tweeter; o.at = [...o.at]; all.monitors[name] = { id, spot: o, group: g, model, sockets: own, tweeter: m.point(up ? up.point(t) : t) }; all.add(g);
    }
    if (options.stands !== false) { const S = new Kit.Solid(); for (const n in all.monitors) stand(S, all.monitors[n].spot); const o = new T.Mesh(S.geometry(T), Kit.material(T, null, 'plain')); o.name = 'monitors:stands'; o.castShadow = o.receiveShadow = true; all.add(o); all.stands = o; }
    all.at = (name, socket) => { const q = all.monitors[name], m = place(q.spot.at, q.spot.face, q.spot.tilt), s = q.sockets[socket]; return { p: m.point(s.p), n: m.dir(s.n) }; };
    return all;
  }
  return { DEVICES, PLACES, spots, EAR, place, toward, build, rods, size };
})();
if (typeof module !== 'undefined') module.exports = Monitors;
