// Record cabinet of solid walnut for the turntable, own design (no maker): mitred case with the grain running round the corners, open compartments for 12 inch records, one door, round tapered legs.
// Before this file: kit.js, gear.js, shapes.js. No picture files: the grain is computed in the space of every board. Group: metres, origin on the floor under the middle of the front edge, the front looks along +z, x to the right of a person who looks at the front (the space of deck/records.js).
const Cabinet = (() => {
  /** Measures in metres. n: compartments from the left, seen from the front; door: which of them has the door, -1 for none; wood: name or [dark, light]; hole: compartment with the cable hole. */
  const SIZE = { w: 1.10, d: .42, h: .62, n: 3, door: 2, hole: 0, thick: .022, inner: .345, wood: 'walnut' };
  const WOOD = { walnut: [[.036, .018, .011], [.172, .090, .050]], smoked: [[.022, .012, .008], [.100, .056, .034]], oak: [[.235, .130, .058], [.500, .325, .175]], cherry: [[.170, .055, .022], [.410, .175, .080]] };
  const brass = { color: [.62, .42, .17], rough: .32, metal: 1 }, black = { color: [.010, .010, .011], rough: .55 }, one = v => ({ color: [v, v, v], rough: .54 });

  /** Everything that follows from the options: walls, inside of the compartments, places. */
  function plan(options = {}) {
    const o = { ...SIZE, ...options }, t = o.thick, inner = Math.max(.33, o.inner), leg = Math.max(.06, o.h - inner - 2 * t), y0 = leg + t, y1 = o.h - t, wall = .018, room = (o.w - 2 * t - (o.n - 1) * wall) / o.n, back = -o.d / 2 + .016, x = i => -o.w / 2 + t + i * (room + wall);
    const inside = Array.from({ length: o.n }, (_, i) => ({ min: [x(i), y0, back], max: [x(i) + room, y1, o.d / 2 - (i === o.door ? .026 : .008)], door: i === o.door })), H = leg + t + inner + t, side = o.w / 2;
    const hole = [(inside[o.hole] || inside[0]).min[0] + room / 2, y0 + .075, -o.d / 2 + .008], f = z => z - o.d / 2;
    // places in the space of the group. turntable: middle of its front lower edge; compartments: middle of the lower inner front edge and inner sizes; lean: the flat left side, n points away from it; cable: middle of the hole, n points out at the back
    return { ...o, h: H, leg, wall, inside, hole, places: { turntable: { p: [-o.w / 2 + .040 + .226, H, f(.365 / 2)], turn: 0, w: .452, d: .365 }, record: { p: [o.w / 2 - .040 - .1525, H, f(0)], r: .1525 }, compartments: inside.map(c => ({ x: (c.min[0] + c.max[0]) / 2, y: c.min[1], z: f(c.max[2]), w: c.max[0] - c.min[0], h: c.max[1] - c.min[1], d: c.max[2] - c.min[2], door: c.door })), lean: { p: [-side, 0, f(0)], n: [-1, 0, 0], from: leg, to: H, depth: o.d }, cable: { p: [hole[0], hole[1], f(hole[2])], n: [0, 0, -1], r: .028 } } };
  }

  /** The wood of Kit with its rings laid round the heart of each board; the attribute grain holds [across, through, along] in mm. */
  function material(T, wood) {
    const m = Kit.material(T, null, 'wood', { wood: WOOD[wood] || wood }), base = m.onBeforeCompile, key = m.customProgramCacheKey, lite = Shapes.few(); m.customProgramCacheKey = () => 'cabinet-' + lite + key();
    m.onBeforeCompile = s => { base(s); const put = (k, a, b) => { if (!s[k].includes(a)) console.warn('cabinet.js: kit.js has changed:', a); s[k] = s[k].replace(a, b); };
      put('vertexShader', '#include <common>', '#include <common>\nattribute vec3 grain; varying vec3 vGr;'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvGr = grain;'); put('fragmentShader', '#include <common>', '#include <common>\nvarying vec3 vGr;');
      put('fragmentShader', 'vec3 w = vIn.x > .5 ? vMm.zyx : vMm;', 'vec3 w = vGr;'); put('fragmentShader', 'ring = fract(w.y * .045 + w.x * .06 + bend)', 'ring = fract(length(vec2(w.x, w.y + w.z * .030)) * .062 + bend * .62)');
      put('fragmentShader', '.34 * late + .35 * (tone - .5)', '.19 * late + .75 * (tone - .5)'); put('fragmentShader', 'roughnessFactor += .12 * pore;', 'roughnessFactor += .03 * pore;');
      if (lite) put('fragmentShader', 'pore = smoothstep(.66, .9, vn(vec3(w.x * 2.2, w.y * 2.2, w.z * .07)))', 'pore = 0.');
      put('fragmentShader', '#include <alphamap_fragment>', 'if (vGr.x > 9e4) { diffuseColor.rgb = vColor; pore = 0.; } else diffuseColor.rgb *= vColor; shade = vIn.x;\n#include <alphamap_fragment>'); }; return m;
  }

  function build(T, options) {
    const o = plan(options), S = new Kit.Solid(), G = [], lite = Shapes.few(), k = v => v * 1000, pf = Kit.profile, ring = (r, n) => Kit.outline(2 * r, 2 * r, r, n), hash = n => { const s = Math.sin(n * 91.17 + 3.1) * 43758.5453; return s - Math.floor(s); }; let count = 0;
    /** Runs draw() and gives its vertices the grain of one board: at(x, y, z) -> [across, through, along]; nothing for metal and rubber. */
    const board = (draw, at, seed = ++count) => { const a = S.p.length / 3; draw(one(.86 + .26 * hash(seed))); const h = [(hash(seed + 40) - .5) * 90, 18 + 60 * hash(seed + 80), hash(seed + 120) * 4000]; for (let i = a; i < S.p.length / 3; i++) { const g = at && at(...S.p.slice(i * 3, i * 3 + 3)); G.push(...(g ? g.map((v, j) => v + h[j]) : [1e5, 0, 0])); } }, plain = draw => board(draw, null);
    const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    /** Board from its section in x, y (four corners) between two depths. */
    const slab = (q, z0, z1, e, at, seed) => board(L => Shapes.solid(S, [...q.map(p => [...p, z0]), ...q.map(p => [...p, z1])], faces, e, L), at, seed), box = (a, b, e, at, seed) => slab([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]], a[2], b[2], e, at, seed);
    const X = k(o.w) / 2, Y0 = k(o.leg), Y1 = k(o.h), t = k(o.thick), Z = k(o.d) / 2, wall = k(o.wall), C = o.inside.map(c => ({ min: c.min.map(k), max: c.max.map(k), door: c.door }));
    // case: four mitred boards cut from one plank, so the figure goes over the top corners
    slab([[-X, Y1], [X, Y1], [X - t, Y1 - t], [-X + t, Y1 - t]], -Z, Z, 1.3, (x, y, z) => [z, Y1 - y, x], 1); for (const s of [-1, 1]) slab([[s * X, Y0], [s * X, Y1], [s * (X - t), Y1 - t], [s * (X - t), Y0 + t]], -Z, Z, 1.3, (x, y, z) => [z, X - s * x, s * (X + Y1 - y)], 1); slab([[-X, Y0], [X, Y0], [X - t, Y0 + t], [-X + t, Y0 + t]], -Z, Z, 1.3, (x, y, z) => [z, y - Y0, x]);
    for (let i = 0; i + 1 < C.length; i++) box([C[i].max[0], Y0 + t - .3, -Z + 14], [C[i].max[0] + wall, Y1 - t + .3, Z - 5], .9, (x, y, z) => [z, x - C[i].max[0], y]);
    // back panel in its groove, with the hole for the cables and its rubber ring
    { const hx = k(o.hole[0]), hy = k(o.hole[1]), r = k(o.places.cable.r), a = -X + t - 1, e = X - t + 1, b = Y0 + t - 1, u = Y1 - t + 1, n = lite ? 12 : 24; for (const [z, s] of [[-Z + 16, 1], [-Z + 8, -1]]) board(L => Shapes.plate(S, { o: [0, 0, 0], x: [1, 0, 0], y: [0, 0, s], z: [0, 1, 0] }, [[a, b], [e, b], [e, u], [a, u]], [Shapes.circle(hx, hy, r, n)], s * z, L), (x, y, zz) => [y, 0, x], 50);
      plain(() => S.loft(ring(r + 5, n / 4), pf([[0, 0], [0, 1.6, .8], [5, 2, .8], [7, 0], [7, -9]], 1), black, { o: [hx, hy, -Z + 8], x: [1, 0, 0], y: [0, 0, -1], z: [0, 1, 0] }, false)); }
    // door set into its compartment: three boards side by side, turned knob, two brass hinges
    for (const c of C.filter(c => c.door)) { const g = 1.8, a = c.min[0] + g, e = c.max[0] - g, b = Y0 + t + g, u = Y1 - t - g, z1 = Z - 5, z0 = z1 - 18, w = (e - a) / 3; for (let i = 0; i < 3; i++) box([a + i * w, b, z0], [a + (i + 1) * w, u, z1], .45, (x, y, z) => [x - a - (i + .5) * w, z1 - z, y]);
      const kx = a + 26, ky = (b + u) / 2 + 60; board(L => S.loft(ring(11, lite ? 3 : 5), pf([[5.5, 0], [5, 9, 3], [0, 14, 3], [.5, 20, 3], [5, 23, 3]], 2), L, { o: [kx, ky, z1], x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }), (x, y, z) => [x - kx, y - ky, z]);
      for (const y of [b + 45, u - 85]) plain(() => S.loft(ring(3, 2), pf([[.6, 0], [0, .6], [0, 39.4], [.6, 40]], 1), brass, { o: [e + .6, y, z1 + .6] })); }
    // frame under the case and four turned legs, leaning outwards
    for (const s of [-1, 1]) box([s * (X - 150) - 27, Y0 - 20, -Z + 30], [s * (X - 150) + 27, Y0 + .5, Z - 30], 1.2, (x, y, z) => [x, y - Y0, z]); 
    for (const s of [-1, 1]) for (const q of [-1, 1]) { const top = [s * (X - 150), Y0 - 18, q * (Z - 62)], foot = [s * (X - 118), .7, q * (Z - 34)], l = Shapes.len(Shapes.sub(foot, top)), y = Shapes.unit(Shapes.sub(foot, top)), x = Shapes.unit(Shapes.cross(y, [0, 0, 1])), z = Shapes.cross(x, y), F = { o: top, x, y, z }, n = lite ? 3 : 6, along = (a, b, c) => { const v = Shapes.sub([a, b, c], top); return [Shapes.dot(v, x), Shapes.dot(v, z), Shapes.dot(v, y)]; }; board(L => S.loft(ring(19, n), [[0, 0, 1, .03], [1.5, l * .3, 1, .05], [9, l - 16, 1, .05]], L, F, false), along); plain(() => S.loft(ring(10.4, n), pf([[0, l - 16], [.6, l - 1.5, 1], [2, l - 1]], 1), brass, F, true)); }
    // light inside: full at the front edge, little at the back wall and under the case; every flat face has its own corners, so the shade ends sharply at the edges
    const u = []; for (let i = 0; i < S.p.length / 3; i++) { const [x, y, z] = S.p.slice(i * 3, i * 3 + 3), n = S.n.slice(i * 3, i * 3 + 3), q = Math.max(0, Math.min(1, (z + Z) / (2 * Z))), inner = Math.abs(x) < X - t + 1 && y > Y0 + t - 1 && y < Y1 - t + 1 && z < Z - 4 && z > -Z + 14 && !(n[2] > .3 && z > 0) && n[2] > -.5; u.push(inner ? .30 + .62 * q * q : z < -Z + 9 && Math.abs(x) < X - t + 1 ? .85 : n[1] < -.7 && y < Y0 + 2 ? .45 : 1, 0); }
    S.u = u; const geo = S.geometry(T); geo.setAttribute('grain', new T.Float32BufferAttribute(G, 3)); const mesh = new T.Mesh(geo, material(T, o.wood)), g = new T.Group(); mesh.name = 'cabinet:body'; mesh.position.z = -o.d / 2; mesh.castShadow = mesh.receiveShadow = true; g.name = 'cabinet'; g.add(mesh); return { group: g, mesh, size: { w: o.w, h: o.h, d: o.d, leg: o.leg }, places: o.places };
  }
  return { SIZE, WOOD, plan, build };
})();
if (typeof module !== 'undefined') module.exports = Cabinet;
