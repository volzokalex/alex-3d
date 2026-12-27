// Audio-Technica AT-LP120XBT-USB, black: 452 x 352 x 141.6 mm with its closed cover. The cover is taken off here, as the manual asks for while a record plays; without it the arm bearing is the highest point, 127 mm.
// Sizes: straight top photo (1.874 px/mm) and the line drawings of the manual (front and rear 2.442 px/mm, tonearm 5.81 px/mm). Files before this one: kit.js, gear.js, shapes.js, records.js, turntable-print.js.
// Device space: x to the player's right, y up, z towards the player, origin in the middle of the front lower edge; metres outside, millimetres inside. Seen from above the platter turns clockwise.
const Turntable = (() => {
  const W = 452, DEEP = 352, TOP = 72, HUB = [-47.5, -178.5], PIVOT = [152.2, -256.8], AXIS = 107.5, MAT = 89.3, ARM = 230.5, GAP = Math.hypot(PIVOT[0] - HUB[0], PIVOT[1] - HUB[1]);   // GAP = effective length - 16 mm overhang = 214.5
  const TIP = [-42.7, 226.5], TIPY = 92.8, REST = 94, UP = 100, IN = 146, OUT = 60;   // tip of the stylus from the pivot with the arm on its rest; height with a level arm, on the rest, lifted; first and last groove
  const HEAD = { o: [-17.7, 185.7], f: [-.543, .84], s: [.84, .543] };   // headshell: its rear end, the way forward, the way to its finger lift
  const ATLAS = { size: 2048, top: { x: 8, y: 8, k: 4.2 }, mat: { x: 8, y: 1504, k: 5.6, w: 116, h: 22 }, rear: { x: 8, y: 1650, k: 4, w: 206, h: 34 }, dial: { x: 700, y: 1504, s: 136 }, logo: { x: 850, y: 1504, s: 96 }, open: { x: 970, y: 1520 } };
  const uvAt = (x, y) => [x / ATLAS.size, 1 - y / ATLAS.size], topUv = (x, y, z) => uvAt(ATLAS.top.x + (x + W / 2) * ATLAS.top.k, ATLAS.top.y + (z + DEEP) * ATLAS.top.k), at = uvAt(ATLAS.open.x + 12, ATLAS.open.y + 12);
  const few = () => Shapes.few(), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
  const plain = (color, rough = .5, metal = 0) => ({ color, rough, metal, at }), body = plain([.0235, .0235, .0245], .46), dark = plain([.010, .010, .0105], .5), gloss = plain([.012, .012, .0125], .26), cast = plain([.014, .014, .0145], .55), rubber = plain([.007, .007, .007], .85), alu = plain([.62, .62, .63], .24, 1), chrome = plain([.72, .72, .72], .16, 1), top = { color: [1, 1, 1], rough: .46, uv: topUv };
  const lit = (r, g, b) => { const m = Math.max(r, g, b); return { color: [r, g, b].map(v => .3 * v / m), rough: .3, at, lit: [r, g, b] }; };

  /** Round part from a side profile [inset, height, edge]. */
  const turn = (S, d, x, z, p, L, seg = 5, cap = true, capLook, k = 1) => S.loft(Kit.outline(d, d, d / 2, few() ? Math.max(2, Math.ceil(seg * .55)) : seg), Kit.profile(p, k), L, { o: [x, 0, z] }, cap, capLook);
  /** Tube through points, r a number or a function of the share of the way. */
  function tube(S, P, r, L, n = 10) {
    const { sub, cross, unit, add } = Shapes; if (few()) n = Math.ceil(n * .65); let last; P.forEach((p, i) => { const t = unit(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), a = unit(cross([0, 1, 0], t)), b = cross(t, a), q = typeof r === 'function' ? r(i / (P.length - 1)) : r, ring = Array.from({ length: n }, (_, j) => { const w = j / n * Math.PI * 2, d = a.map((v, k) => v * Math.cos(w) + b[k] * Math.sin(w)); return S.vert(add(p, d, q), d, L); }); if (last) for (let j = 0; j < n; j++) { const k = (j + 1) % n; S.tri(last[j], last[k], ring[j]); S.tri(ring[j], last[k], ring[k]); } last = ring; });
  }
  /** Smooth way through points. */
  function smooth(P, n) { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n; o.push(b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t))); } } o.push(P[P.length - 1]); return o; }
  /** Bar on a bent line in the plane, seen from above. */
  const slab = (S, pts, y0, y1, e, L, F = {}, capLook) => S.loft(Kit.poly(pts, 2), Kit.profile([[0, y0], [0, y1, e], [e + .3, y1]], 1), L, F, true, capLook);

  // ------------------------------------------------ what never moves
  function housing(S) {
    const lite = few(), ol = Kit.outline, pf = Kit.profile, mid = { o: [0, 0, -DEEP / 2] };
    S.loft(ol(W, DEEP, 3, 2), pf([[2, 32], [.6, 33, .8], [0, 70, 1], [1.6, TOP, 1.2], [2.6, TOP]], 2), body, mid, true, { ...top, cap: (x, z) => topUv(x, 0, z - DEEP / 2) });
    S.box([-W / 2 + 3, 28.6, -DEEP + 3], [W / 2 - 3, 32.4, -3], .5, dark, 1); S.box([-W / 2 + 42, 9.5, -DEEP + 34], [W / 2 - 42, 30, -34], 2, dark, 1);
    for (const x of [-187.5, 187.5]) for (const z of [-40, -312]) { turn(S, 66, x, z, [[13, 0], [13, 1.2], [.8, 1.2], [0, 2.2], [0, 21.8], [.8, 22.6], [8, 22.7]], body, 5, false); turn(S, 44, x, z, [[0, 22], [5, 26]], dark, 4, false); }
    const tops = { ...top, rough: .4 };   // caps carry the print of the same place of the top
    // left: power knob with the strobe window, start/stop, speeds
    turn(S, 31, -204.6, -70.4, [[0, 71], [0, 76.5, .8], [1.8, 77]], gloss, 7, false); turn(S, 27.5, -204.6, -70.4, [[0, 76], [0, 92.9, 1], [1.2, 93.7]], cast, 7, true, tops);
    { const a = -.62; S.loft(ol(1.6, 11, .5, 1), pf([[0, 77.5], [0, 87, .4], [.4, 87]], 1), lit(.8, .015, .012), { o: [-204.6 + 13.9 * Math.cos(a), 0, -70.4 + 13.9 * Math.sin(a)], x: [Math.cos(a), 0, Math.sin(a)], y: [0, 1, 0], z: [-Math.sin(a), 0, Math.cos(a)] }); }
    S.loft(ol(43.4, 33.4, 1, 2), pf([[0, 71.5], [0, 73, .4], [1.4, 73, .3], [1.7, 72.1]], 1), gloss, { o: [-193.4, 0, -26.6] }, false);
    S.loft(ol(48.2, 9.8, .8, 2), pf([[0, 71.5], [0, 73, .4], [1.1, 73, .3], [1.3, 72.1]], 1), gloss, { o: [-142.2, 0, -13.9] }, false);
    for (const x of [-154, -130.4]) S.loft(ol(22.4, 7, .5, 1), pf([[0, 71.8], [0, 73.6, .4], [.5, 73.6]], 1), tops, { o: [x, 0, -13.9] }, true, tops); S.box([-145.6, 73.5, -14.5], [-141.6, 73.75, -13.3], 0, lit(1.0, .02, .025), 0);
    // adapter for 45 records, place for a second headshell, target lamp
    turn(S, 42, -190.8, -318.6, [[0, 71], [0, 72.8, .5], [1.4, 72.8, .3], [2, 71.9]], gloss, 7, false); turn(S, 38, -190.8, -318.6, [[0, 71.9], [0, 73.5, .6], [11, 73.8], [12.5, 74.6], [15.2, 74.6], [15.6, 72.3]], cast, 6, true, dark);
    turn(S, 13, 91.5, -327.6, [[0, 71.5], [0, 72.7, .3], [1.6, 72.7], [2, 72.05]], gloss, 5, true, plain([.002, .002, .002], .9));
    turn(S, 16, 36.5, -13.9, [[0, 71.5], [0, 72.8, .4], [1.4, 72.8]], alu, 6, false); turn(S, 13, 36.5, -13.9, [[0, 72.5], [0, 98.6, 1.1], [1.4, 99.5]], gloss, 7, true, undefined, 2);
    { const l = Math.hypot(HUB[0] - 36.5, HUB[1] + 13.9), dx = (HUB[0] - 36.5) / l, dz = (HUB[1] + 13.9) / l; S.loft(ol(5.4, 5.4, 2.7, 3), pf([[0, 5.6], [0, 6.9, .3], [.6, 7.1]], 1), lit(1.1, 1.5, 2.2), { o: [36.5, 93, -13.9], x: [-dz, 0, dx], y: [dx, 0, dz], z: [0, 1, 0] }); }
    // right: lamps, buttons, pitch slider
    for (const [x, z, c] of [[190.8, -189.4, [.95, .018, .03]], [190.8, -180.4, [.01, .20, .75]], [168.9, -80.8, [.95, .018, .03]]]) S.loft(ol(5.6, 2.3, 1.15, 2), pf([[0, 71.8], [0, 72.5, .2], [.4, 72.5]], 1), lit(...c), { o: [x, 0, z] });
    for (const [x, z] of [[190.8, -163.8], [155.5, -35.8]]) { turn(S, 17.4, x, z, [[0, 71.5], [0, 73.2, .6], [2, 73.2, .4], [2.3, 72.1]], gloss, 6, false); turn(S, 12.4, x, z, [[0, 72], [0, 73.9, .5], [.8, 74]], tops, 6, true, tops); }
    S.loft(ol(22.4, 127.4, 2, 2), pf([[0, 71.5], [0, 73.1, .5], [1.5, 73.1, .4], [1.9, 72.1]], 1), gloss, { o: [190.9, 0, -81.3] }, false); S.box([190.1, 72, -132], [191.7, 72.35, -31], 0, plain([.002, .002, .002], .9), 0);
    { const b = plain([.014, .014, .0145], .5); S.prism([[-70.4, 73, .3], [-72, 77.4, 1], [-76.4, 79.6, 2], [-80.8, 80.6, 1.4], [-85.2, 79.6, 2], [-89.6, 77.4, 1], [-91.2, 73, .3]], 182.4, 200, .7, [b], b); S.box([183.2, 80.1, -81.4], [199.2, 80.75, -80.2], 0, plain([.7, .7, .7], .4), 0); }
    base(S); if (lite) return;
    // rear: hinge shoes and the panel of sockets
    for (const x of [-138.5, 138.5]) { S.box([x - 26, 28, -DEEP - 3], [x + 26, 58.6, -DEEP + 1], 1, cast, 1); S.box([x - 9, 35, -DEEP - 12], [x + 9, 76, -DEEP - 2], 1.2, dark, 1); S.box([x - 5, 62, -DEEP - 13], [x + 5, 73, -DEEP - 4], 1, cast, 1); }
    const F = { x: [-1, 0, 0], y: [0, 0, -1], z: [0, -1, 0] }, A = ATLAS.rear; S.loft(ol(206, 34, 3, 2), pf([[0, -1], [0, .5, .3], [.6, .5]], 1), dark, { ...F, o: [0, 35.5, -DEEP] }, true, { color: [1, 1, 1], rough: .5, cap: (x, z) => uvAt(A.x + (x + 103) * A.k, A.y + (z + 17) * A.k) });
    const plug = (x, y, d, L) => { S.loft(ol(d, d, d / 2, 4), pf([[0, 0], [0, 6, .4], [1.6, 6, .3], [1.8, 1]], 1), chrome, { ...F, o: [-x, y, -DEEP - .4] }, true, L); }; plug(-61, 37.3, 9.6, plain([.30, .008, .008], .4)); plug(-46.6, 37.3, 9.6, plain([.55, .55, .53], .4)); S.loft(ol(8, 8, 4, 4), pf([[0, 0], [0, 7, .6], [1, 7]], 1), chrome, { ...F, o: [29.6, 35.6, -DEEP - .4] });
    S.loft(ol(12, 11, .8, 1), pf([[0, 0], [0, .9, .2], [1.3, .9, .2], [1.4, .2]], 1), chrome, { ...F, o: [9.6, 36, -DEEP - .4] }, true, plain([.004, .004, .004], .6)); S.loft(ol(9, 9, 4.5, 4), pf([[0, 0], [0, 1, .2], [1.4, 1, .2], [1.5, .2]], 1), gloss, { ...F, o: [-75, 36, -DEEP - .4] }, true, plain([.003, .003, .003], .6));
  }
  /** Foot of the tonearm: everything that stays while the arm swings. Millimetres from the pivot. */
  function base(S) {
    const [px, pz] = PIVOT, lite = few(), n = lite ? 40 : 66, F = { o: [px, 0, pz] }, pf = Kit.profile, tops = { ...top, rough: .42 };
    { const e = [], r = 57.8, q = 169.5; for (let i = 0; i < (lite ? 32 : 56); i++) { const a = i / (lite ? 32 : 56) * Math.PI * 2; let x = r * Math.cos(a), z = r * Math.sin(a); const hx = px + x - HUB[0], hz = pz + z - HUB[1], l = Math.hypot(hx, hz); if (l < q) { x = HUB[0] + hx / l * q - px; z = HUB[1] + hz / l * q - pz; } e.push([x, z]); } S.loft(Kit.shape(e), pf([[0, 71.5], [.2, 73.4, .5], [8, 74.4], [12, 74.4]], 1), body, F, false); }   // round shield, cut free where the platter runs
    S.loft(Kit.fluted(44.7, n, 1.1, 2), [[0, 73.5, 1, 0], [0, 82.8, 1, .1], [.5, 83.5, .5, .85]], dark, F, false); turn(S, 88.6, px, pz, [[0, 83.4], [2.9, 83.5, .2], [3.3, 82.6], [4.5, 82.6], [4.9, 83.6], [6, 83.6]], dark, 10, true, plain([.019, .019, .020], .45));
    turn(S, 37, px, pz, [[0, 83], [0, 87.6], [3, 88], [3.4, 86], [4, 90], [8, 90]], cast, 5);
    slab(S, [[8, -4, 1], [41, -4, 1], [50.4, 0, 4], [50.4, 12, 4], [41, 16.2, 2], [8, 16.2, 1]].map(p => p), 83, 92.8, .8, cast, F); turn(S, 19.4, px + 40.6, pz + 6.2, [[0, 92.4], [.3, 97.8, .7], [1, 98.3]], cast, 7, true, tops);   // anti-skating
    slab(S, [[-10, 12, 1], [10, 12, 1], [9, 50, 3], [4, 56, 3], [-4, 56, 3], [-8, 48, 2]], 83, 89, .8, cast, F);
    // clip of the arm rest: a low lip towards the platter, a high one behind
    S.box([px - 12.6, 88, pz + 46.5], [px - 6.3, 100.2, pz + 53.5], .8, plain([.05, .05, .052], .4), 1); S.box([px - 9, 88, pz + 46.5], [px + 9, 97.8, pz + 53.5], .8, cast, 1); S.box([px + 4.4, 96, pz + 47], [px + 8.8, 109, pz + 53], .9, cast, 1);
    // curved bar that lifts the arm
    tube(S, Array.from({ length: lite ? 9 : 16 }, (_, i) => { const a = (76 + 82 * i / (lite ? 8 : 15)) * Math.PI / 180; return [px + 37.5 * Math.cos(a), 99.9, pz + 37.5 * Math.sin(a)]; }), 2.1, gloss, 7); S.box([px - 26, 83, pz + 19], [px - 20, 99, pz + 26], .8, cast, 1); slab(S, [[-35.5, 11, 1], [-31, 13, 1], [-19, 30, 2], [-8, 37, 1], [-9, 41, 1], [-24, 33, 2]], 83.4, 93, .6, cast, F);
    // outer fork of the bearing, open towards the arm
    const u = [.917, 0, .4], w = [-.4, 0, .917], G = { o: [px, 0, pz], x: u, y: [0, 1, 0], z: w }, box = (x0, x1, y0, y1, hw, e = 1.6) => S.loft(Kit.outline(x1 - x0, 2 * hw, Math.min(3, hw), 2), pf([[e, y0], [0, y0 + e], [0, y1 - e], [e, y1]], 1), cast, { ...G, o: G.o.map((v, i) => v + u[i] * (x0 + x1) / 2) });
    box(-36, -27.5, 83, 126, 6.6); box(-36, 7, 120.6, 127, 6.6); box(-36, 8, 83.4, 89.5, 7); turn(S, 7, px, pz, [[0, 126.6], [0, 127.6, .3], [1.3, 127.6, .2], [1.6, 126.9]], chrome, 4, true, dark);
  }

  // ------------------------------------------------ what turns with the arm: millimetres from the pivot, y from its axis
  function arm(S) {
    const { rod } = Shapes, lite = few(), y = AXIS, u = [.917, 0, .4], w = [-.4, 0, .917], pf = Kit.profile;
    // inner frame of the bearing
    { const G = { o: [0, 0, 0], x: u, y: w, z: [0, -1, 0] }, L = Kit.outline(41, 27, 4.5, 3), I = Kit.outline(31, 17.5, 3, 3); const ring = (l, h, n, k) => l.map(q => S.vert([0, 1, 2].map(i => u[i] * q[0] + w[i] * h - (i === 1 ? q[1] : 0)), n ? w.map(v => v * n) : [0, 1, 2].map(i => k * (u[i] * q[2] - (i === 1 ? q[3] : 0))), cast)), join = (a, b) => a.forEach((_, i) => { const j = (i + 1) % a.length; S.tri(a[i], a[j], b[i]); S.tri(b[i], a[j], b[j]); }); join(ring(L, -4.8, 0, 1), ring(L, 4.8, 0, 1)); join(ring(I, -4.8, 0, -1), ring(I, 4.8, 0, -1)); for (const s of [-1, 1]) join(ring(L, 4.8 * s, s), ring(I, 4.8 * s, s)); }
    for (const s of [-1, 1]) { rod(S, u.map(v => v * s * 5), u.map(v => v * s * 17), 2.4, plain([.16, .16, .165], .3, 1), 2); rod(S, u.map(v => v * s * 19), u.map(v => v * s * 21.4), 2.9, chrome, 3); } rod(S, [0, 13, 0], [0, 6, 0], 2.6, chrome, 2); rod(S, [0, -13, 0], [0, -6, 0], 2.6, chrome, 2);
    // rear stub, counterweight with its dial, sleeve, tube, collar
    const a = [.066, 0, -1], P = t => a.map(v => v * t), back = { o: [0, 0, 0], x: [1, 0, .066], y: a, z: [0, 1, 0] }, cyl = (d, p, L, seg, cap = false, look, k = 1) => S.loft(Kit.outline(d, d, d / 2, lite ? Math.ceil(seg * .6) : seg), pf(p, k), L, back, cap, look);
    cyl(8.8, [[0, 18], [0, 34]], chrome, 4); cyl(14.6, [[3, -4], [.6, -3], [0, 10, .4], [0, 19.6, .8], [3, 19.8]], gloss, 5);
    { const c = ATLAS.dial, look = { ...plain([1, 1, 1], .42), uv: (x, Y, z) => uvAt(c.x + c.s / 2 + (x - .066 * -z) / 31 * c.s, c.y + c.s / 2 - Y / 31 * c.s) }; cyl(30.4, [[10.5, 30.2], [1.2, 35.6]], look, 9); S.loft(Kit.fluted(15.3, lite ? 20 : 30, .5, 2), pf([[.4, 35.4], [0, 36, .3], [0, 41, .3], [1, 41.2]], 1), dark, back, false); }
    cyl(30.2, [[.6, 41], [0, 41.6, .3], [0, 55.4, .3], [.8, 55.8]], plain([.60, .60, .61], .22, 1), 9); S.loft(Kit.fluted(15.7, lite ? 20 : 30, .6, 2), pf([[.6, 55.6], [0, 56.2, .3], [0, 63, .5], [1.6, 63.8]], 1), dark, back, false); cyl(28, [[0, 63], [.8, 65, .4], [7, 65.2, .3], [8, 67.6, .5], [10, 67.8]], plain([.3, .3, .31], .3, 1), 7, true, dark);
    tube(S, [[0, 0, 3], [-1.1, 0, 17], [-1.3, 0, 21], [-2.1, 0, 30.4], [-2.12, 0, 30.6]], t => t < .4 ? 7 : t < .6 ? 6.9 : t < .9 ? 6 : 4.4, gloss, 14);
    tube(S, smooth([[-2.2, 0, 29], [-2.8, 0, 40], [-1.2, 0, 52], [2.6, 0, 76], [6.6, 0, 99], [9.6, 0, 117], [10.5, 0, 128], [8.4, 0, 141], [3.4, 0, 152], [-3.6, 0, 163.6], [-9, 0, 172]], 2), 4.7, plain([.013, .013, .0135], .34), 12);
    const f = [HEAD.f[0], 0, HEAD.f[1]], s = [HEAD.s[0], 0, HEAD.s[1]], col = { o: [-7.2, 0, 169.4], x: s, y: f, z: [0, 1, 0] }; S.loft(Kit.fluted(7.4, lite ? 12 : 18, .35, 2), pf([[2, 0], [.2, .6, .4], [0, 5, .4], [.6, 5.6]], 1), dark, col, false); S.loft(Kit.outline(13.4, 13.4, 6.7, 4), pf([[0, 5.4], [0, 14.6, .5], [1.4, 15.2]], 1), gloss, col, false); S.loft(Kit.outline(9.8, 9.8, 4.9, 4), pf([[0, 14.8], [0, 19.6]], 1), chrome, col, false);
    // headshell: h = [side, height, forward]
    const H = { o: [HEAD.o[0], 0, HEAD.o[1]], x: s, y: [0, 1, 0], z: f }, h = (a, b, c) => [0, 1, 2].map(i => H.o[i] + s[i] * a + (i === 1 ? b : 0) + f[i] * c), c = ATLAS.logo, shell = plain([.032, .032, .033], .42);
    const face = { color: [1, 1, 1], rough: .42, cap: (x, z) => uvAt(c.x + c.s / 2 + clamp(x / 9.6, -.49, .49) * c.s, c.y + c.s / 2 + clamp((z - 27) / 9.6, -.49, .49) * c.s) };
    slab(S, [[-7.6, 0, 1], [7.6, 0, 1], [6.8, 23, 4], [10.8, 30, 4], [10.8, 43.5, 2], [6.5, 48.4, 1.5], [-6.5, 48.4, 1.5], [-10.8, 43.5, 2], [-10.8, 30, 4], [-6.8, 23, 4]], 2, 5, .7, shell, H, face);
    { const pts = [[-6.6, 0], [6.6, 0], [5.6, 24], [-5.6, 24]], lo = [-5.4, -5.4, 1.4, 1.4], v = pts.map(([x, z], i) => h(x, lo[i], z)).concat(pts.map(([x, z]) => h(x, 2.4, z))); Shapes.solid(S, v, [[0, 1, 2, 3], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], .5, shell); }
    for (const x of [-7.5, 7.5]) { S.loft(Kit.outline(4.6, 11, 2.3, 3), pf([[0, 4.9], [0, 5.12], [.2, 5.12]], 1), plain([.003, .003, .003], .7), { ...H, o: h(x, 0, 38) }); S.loft(Kit.outline(4, 4, 2, 3), pf([[0, 5], [.1, 5.9, .4], [.8, 6.1]], 1), chrome, { ...H, o: h(x, 0, 38.6) }); }
    // cartridge AT-VM95E: black body, green stylus holder, four pins with coloured wires, cantilever
    slab(S, [[-6.6, 30, .6], [6.6, 30, .6], [6.6, 44.4, 1], [3.6, 47.4, 1], [-3.6, 47.4, 1], [-6.6, 44.4, 1]], -2.6, 2.1, .4, plain([.012, .012, .013], .34), H); { const v = [[-8.4, -7, 29], [8.4, -7, 29], [8.4, -7, 44.4], [4.2, -7.4, 51], [-4.2, -7.4, 51], [-8.4, -7, 44.4]].concat([[-7.8, -1.6, 28.4], [7.8, -1.6, 28.4], [7.8, -1.6, 44], [3.6, -2.6, 48.8], [-3.6, -2.6, 48.8], [-7.8, -1.6, 44]]).map(p => h(...p)); Shapes.solid(S, v, [[0, 1, 2, 3, 4, 5], [0, 1, 7, 6], [1, 2, 8, 7], [2, 3, 9, 8], [3, 4, 10, 9], [4, 5, 11, 10], [5, 0, 6, 11]], .3, plain([.012, .012, .013], .34)); }
    const green = { ...plain([.006, .235, .070], .36), lit: [0, .006, .002] }; for (const q of [-1, 1]) { const v = [[.5, -11.8, 32], [7.4, -11.6, 32], [7.4, -12.2, 45], [3.0, -13.2, 51.4], [1.4, -13.0, 51.4], [.5, -10.2, 47]].concat([[.0, -6.6, 30.6], [8.5, -6.6, 30.6], [8.5, -6.6, 44.6], [4.4, -7, 51.6], [.0, -7, 51.6], [0, -6.8, 47]]).map(p => h(p[0] * q, p[1], p[2])); Shapes.solid(S, v, [[0, 1, 2, 3, 4, 5], [0, 1, 7, 6], [1, 2, 8, 7], [2, 3, 9, 8], [3, 4, 10, 9], [4, 5, 11, 10]], .3, green); }
    const tip = [TIP[0], TIPY - y, TIP[1]]; rod(S, h(0, -10.6, 41), [tip[0], tip[1] + .9, tip[2]], .36, chrome, 1, .1); rod(S, [tip[0], tip[1] + 1.1, tip[2]], tip, .22, plain([.5, .5, .5], .2), 1, .1);
    if (!lite) [[.5, .02, .02], [.02, .08, .45], [.02, .25, .06], [.55, .55, .52]].forEach((c, i) => { const x = -4.5 + i * 3; rod(S, h(x, -1.6 - (i % 2) * 2.6, 28.4), h(x, -1.6 - (i % 2) * 2.6, 23), .75, chrome, 1, .2); tube(S, smooth([h(x, -1.6 - (i % 2) * 2.6, 23.4), h(x * .9, -3.4, 18), h(x * .5, -3, 10), h(x * .4, 0, 0)], 2), .55, plain(c, .5), 4); });
    // finger lift, rising a little to its end
    { const B = [[6.4, 2.6, 21.6, 2.9], [11, 2.4, 22, 2.6], [17, 3.0, 22, 2.1], [24, 4.6, 21.6, 1.7], [31.6, 7.2, 21, 1.4]]; let last; for (const [x, yy, z, q] of B) { const e = [[-q, .0], [-q * .7, .75], [q * .7, .75], [q, 0], [q * .7, -.6], [-q * .7, -.6]].map(([dz, dy]) => S.vert(h(x, yy + dy, z + dz), [f[0] * dz / q * .9, Math.sign(dy) * .8, f[2] * dz / q * .9], shell)); if (last) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; S.tri(last[i], last[j], e[i]); S.tri(e[i], last[j], e[j]); } last = e; } for (let i = 1; i < 5; i++) S.tri(last[0], last[i], last[i + 1]); }
  }
  /** Lever of the arm lift from its hinge (z along its slot). */
  function lever(S) { const { rod } = Shapes; rod(S, [0, 0, 0], [0, 10, 0], 1.1, chrome, 2, .2); rod(S, [0, 9.6, 0], [1.6, 15, 3], 1.1, chrome, 2, .2); rod(S, [1.4, 14, 2.6], [4.6, 27, 9], 2.3, gloss, 2, 1); }
  function platter(S) {
    const seg = few() ? 12 : 21, r = (p, L, cap = false, look) => S.loft(Kit.outline(334, 334, 167, seg), Kit.profile(p, 1), L, {}, cap, look), black = plain([.0045, .0045, .005], .74);
    r([[4, 73], [0, 74], [0, 75.6, .4], [1.6, 76]], plain([.05, .05, .052], .3, .8)); r([[1.6, 76], [14, 86]], black); r([[14, 86], [14.2, 86.8, .3], [17.4, 87.2]], alu); S.loft(Kit.outline(301, 301, 150.5, seg), Kit.profile([[0, 86], [0, MAT, .6], [1, MAT]], 1), plain([.0065, .0065, .0068], .96), {}, true);
    S.loft(Kit.outline(7.1, 7.1, 3.55, 3), Kit.profile([[0, 88], [0, 95.4, .5], [2.2, 98.6, 1], [3, 99.2]], 2), chrome, {}, true);
  }
  /** Strobe dots on the slope, two of the four rows stand still in the red light at 33 1/3; the word on the mat; light of the target lamp. */
  function strobe(m, u) {
    const own = m.onBeforeCompile, key = m.customProgramCacheKey(), A = ATLAS.mat; m.customProgramCacheKey = () => key + 'strobe'; m.onBeforeCompile = (s, r) => { own(s, r); Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('uniform float power;', 'uniform float power, spin, speed, red; uniform vec4 spot; float dotOn = 0., inRed = 0.;')
        .replace('#include <roughnessmap_fragment>', '').replace('float roughnessFactor = vRm.x;', `
          float rr = length(vMm.xz), aa = length(fwidth(vMm)) * .6; vec2 still = vec2(vMm.x * cos(spin) - vMm.z * sin(spin), vMm.x * sin(spin) + vMm.z * cos(spin));
          if (rr > 153. && rr < 165.4 && vMm.y > 75.8 && vMm.y < 86.2) {
            vec2 e = vec2(-.8074, .5900); float along = abs(dot(still, vec2(-e.y, e.x))) ; inRed = step(0., dot(still, e)) * (1. - smoothstep(6., 11., along)) * red;
            float a = atan(vMm.z, vMm.x) / 6.28319, b = atan(still.y, still.x) / 6.28319, slope = (165.4 - rr) / 12.4 * 15.9; vec4 count = vec4(160., 216., 133., 180.), size = vec4(1.35, .92, 1.35, .92), mid = vec4(2.6, 6.2, 9.7, 13.2);
            for (int i = 0; i < 4; i++) { float step1 = 6.28319 * rr / count[i], q = i == 1 || i == 3 ? 1. : 0., p = (fract(mix(a, b, inRed > .5 ? q * smoothstep(.9, 1., speed) : 0.) * count[i] + .3 * float(i)) - .5) * step1, y = slope - mid[i], d = 1. - smoothstep(size[i] - aa, size[i] + aa, length(vec2(p, y))), band = 1. - smoothstep(size[i] - aa, size[i] + aa, abs(y)), blur = max(smoothstep(1.2, 2.6, aa), smoothstep(.03, .5, speed) * (inRed > .5 ? .25 : .72));
              dotOn = max(dotOn, mix(d, band * 1.55 * size[i] / step1, blur)); } }
          vec2 w = vec2(vMm.x + ${(131.5).toFixed(1)}, vMm.z + 11.5); vec4 word = texture2D(atlas, vec2((${A.x}. + w.x * ${A.k}) / ${ATLAS.size}., 1. - (${A.y}. + w.y * ${A.k}) / ${ATLAS.size}.)); if (vMm.y > 89.2 && rr < 150. && w.x > 0. && w.x < ${A.w}. && w.y > 0. && w.y < ${A.h}.) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42), word.r); }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62), dotOn); float roughnessFactor = mix(vRm.x, .30, dotOn);`)
        .replace('float metalnessFactor = vRm.y;', 'float metalnessFactor = mix(vRm.y, .55, dotOn);')
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n{ float up = vRm.y > .5 ? .25 : 1.; totalEmissiveRadiance += (vec3(1., .045, .05) * inRed * (.10 + 1.5 * dotOn) + vec3(.55, .75, 1.) * spot.w * exp(-dot(still - spot.xy, still - spot.xy) / (spot.z * spot.z)) * (.02 + dotOn * .8) * up) * power; }`); }; return m;
  }

  // ------------------------------------------------ poses
  const angleAt = r => Math.acos((GAP * GAP + ARM * ARM - r * r) / (2 * GAP * ARM)), restR = Math.hypot(PIVOT[0] + TIP[0] - HUB[0], PIVOT[1] + TIP[1] - HUB[1]), A0 = angleAt(restR), A1 = angleAt(IN), pitchAt = y => Math.atan2(TIPY - AXIS, ARM) * -1 + Math.asin((y - AXIS) / Math.hypot(ARM, TIPY - AXIS));
  /** arm: 0 on the rest, 1 over the first groove, 2 over the last. */
  const radius = a => a <= 1 ? null : IN + (OUT - IN) * (a - 1), swing = a => a <= 1 ? a * (A0 - A1) : A0 - angleAt(radius(a)), ground = a => REST + (MAT + Records.GROOVE * 1000 - REST) * soft((a - .75) / .15);
  const RPM = 100 / 3 * Math.PI * 2 / 60, START = .9, STOP = 1.3;

  /** Texture of the print, half as large on a phone: await Turntable.print(THREE). */
  async function print(T, src = Turntable.src) { const i = new Image(); i.src = src; await i.decode(); let from = i; if (few()) { from = document.createElement('canvas'); from.width = from.height = 1024; from.getContext('2d').drawImage(i, 0, 0, 1024, 1024); } const t = new T.Texture(from); t.anisotropy = few() ? 4 : 8; t.needsUpdate = true; return t; }

  /** prints: the texture. options: { record: false, paper, ink, side: seconds of one side (1200) }.
   *  group.set({ spin, lift, arm, speed, button, power, record }), play(now), stop(now), update(now) in seconds of any one clock, group.points.start / lift / lever -> { p, n } in metres of the group. */
  function build(T, prints, options = {}) {
    const g = new T.Group(), u = { spin: { value: 0 }, speed: { value: 0 }, red: { value: 1 }, spot: { value: new T.Vector4(71.2, 137, 15, 1) }, power: { value: 1 } }, solid = f => { const S = new Kit.Solid(); f(S); return S.geometry(T); }, mat = Kit.material(T, prints, 'paint', { lit: true, power: u.power }), paint = Kit.material(T, prints, 'paint', { power: u.power }), M = (geo, m, name, to = g) => { const o = new T.Mesh(geo, m); o.name = 'turntable:' + name; o.castShadow = o.receiveShadow = true; to.add(o); return o; }, mm = v => v / 1000; g.name = 'turntable';
    const litGeo = f => { const S = new Kit.Solid(); f(S); if (!S.l.some(v => v)) S.l[0] = 1e-6; return S.geometry(T); };
    const parts = { housing: M(litGeo(housing), mat, 'housing'), arm: M(litGeo(arm), mat, 'arm') }, turning = new T.Group(); g.add(turning); turning.position.set(mm(HUB[0]), 0, mm(HUB[1])); parts.arm.position.set(mm(PIVOT[0]), mm(AXIS), mm(PIVOT[1])); parts.arm.rotation.order = 'YXZ';
    parts.platter = M(solid(platter), strobe(Kit.material(T, prints, 'paint', { power: u.power }), u), 'platter', turning); parts.record = Records.discs(T, [{ matrix: new T.Matrix4(), paper: options.paper || 'sand', ink: options.ink || 'ink', print: 0, seed: 4 }], { spot: u.spot, spin: u.spin, seg: few() ? 48 : 84, name: 'turntable:record' }); parts.record.position.y = mm(MAT); turning.add(parts.record); parts.record.visible = options.record !== false;
    parts.lever = M(solid(lever), paint, 'lever'); parts.lever.position.set(mm(PIVOT[0] + 18.3), mm(83), mm(PIVOT[1] + 25)); parts.button = M(solid(S => S.loft(Kit.outline(39.4, 29.4, .6, 2), Kit.profile([[0, 71.6], [0, 75.2, .6], [1, 75.4]], 1), { ...top, rough: .36 }, { o: [-193.4, 0, -26.6] })), paint, 'button');
    const line = new T.Vector3(TIP[1], 0, -TIP[0]).normalize(), qy = new T.Quaternion(), qp = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), s = { spin: 0, lift: 0, arm: 0, speed: 0, button: 0, power: 1 };
    // the arm tips about the level line across the line from pivot to stylus, so that the stylus goes straight up and down
    const set = (v = {}) => { Object.assign(s, v); turning.rotation.y = -s.spin; u.spin.value = s.spin % (Math.PI * 2); u.speed.value = Math.abs(s.speed); u.power.value = s.power; u.red.value = s.power; u.spot.value.w = s.power; if (v.record !== undefined) parts.record.visible = !!v.record;
      const low = ground(s.arm), y = low + (UP - low) * s.lift; qy.setFromAxisAngle(Y, -swing(s.arm)); qp.setFromAxisAngle(line, -pitchAt(y)); parts.arm.quaternion.copy(qy).multiply(qp); parts.lever.rotation.x = .62 * (1 - s.lift) - .12; parts.button.position.y = -mm(1.5) * s.button; return g; };
    const inArm = (x, y, z) => { const v = new T.Vector3(mm(HEAD.o[0] + HEAD.s[0] * x + HEAD.f[0] * z), mm(y), mm(HEAD.o[1] + HEAD.s[1] * x + HEAD.f[1] * z)).applyQuaternion(parts.arm.quaternion).add(parts.arm.position); return v.toArray(); };
    const points = { get start() { return { p: [mm(-193.4), mm(75.4 - 1.5 * s.button), mm(-26.6)], n: [0, 1, 0] }; }, /** underside of the finger lift, where a finger goes in from below; n points at the finger */ get lift() { return { p: inArm(26, 4.4, 21.5), n: [0, -1, 0] }; }, get stylus() { const v = new T.Vector3(mm(TIP[0]), mm(TIPY - AXIS), mm(TIP[1])).applyQuaternion(parts.arm.quaternion).add(parts.arm.position); return { p: v.toArray(), n: [0, 1, 0] }; }, get lever() { parts.lever.updateMatrix(); return { p: new T.Vector3(mm(4.6), mm(27), mm(9)).applyMatrix4(parts.lever.matrix).toArray(), n: [0, 1, 0] }; } };

    // ------------------------------ time: every action is a list of moves from the pose at its start, so that one can break off another
    const side = options.side || 1200; let wheel = { t: 0, a: 0, w0: 0, w1: 0, d: 1 }, moves = [], hit = -9, playing = false;
    const spinAt = t => { const x = Math.max(0, t - wheel.t), q = clamp(x / wheel.d); return { spin: wheel.a + RPM * (wheel.w0 * x + (wheel.w1 - wheel.w0) * (wheel.d * (q * q * q - q * q * q * q / 2) + Math.max(0, x - wheel.d))), speed: wheel.w0 + (wheel.w1 - wheel.w0) * q * q * (3 - 2 * q) }; }, drive = (t, w, d) => { const n = spinAt(t); wheel = { t, a: n.spin % (Math.PI * 2), w0: n.speed, w1: w, d }; };
    const poseAt = t => { const o = { lift: s.lift, arm: s.arm }; for (const [k, a, b, from, to, even] of moves) if (t >= a) o[k] = from + (to - from) * (even ? clamp((t - a) / (b - a)) : soft((t - a) / (b - a))); return o; };
    const update = t => { const q = (t - hit) / .28; return set({ ...spinAt(t), ...poseAt(t), button: q > 0 && q < 1 ? Math.sin(q * Math.PI) ** 2 : 0 }); };
    /** Button, motor, arm up, over to the lead-in, down, then slowly inwards. The stylus lands 4.6 s after now. */
    const play = now => { if (playing) return g; update(now); const { lift, arm } = s, t = now; playing = true; hit = now; drive(now + .14, 1, START); moves = [['lift', t + .5, t + 1.15, lift, 1], ['arm', t + 1.1, t + 3, arm, 1], ['lift', t + 3.2, t + 4.6, 1, 0], ['arm', t + 4.7, t + 4.7 + side, 1, 2, true]]; g.lands = t + 4.6; return g; };
    /** Arm up, back to the rest, down; the motor brakes as soon as the stylus is off the record. Done 4.3 s after now, 0.9 s sooner if the arm is up already. */
    const stop = now => { if (!playing) return g; update(now); const { lift, arm } = s; playing = false; const t = now - (lift > .95 ? .9 : 0), a = Math.max(now, t + .1); hit = now + .9 - (lift > .95 ? .9 : 0); drive(hit + .14, 0, STOP); moves = [['lift', a, a + .8, lift, 1], ['arm', t + .95, t + 2.9, arm, 0], ['lift', t + 3.1, t + 4.3, 1, 0]]; g.rests = t + 4.3; return g; };
    Object.assign(g, { set, play, stop, update, points, parts, state: s, light: u }); Object.defineProperty(g, 'playing', { get: () => playing }); return set();
  }
  return { SIZE: { w: .452, d: .352, h: .1276, cover: .1416 }, HUB: HUB.map(v => v / 1000), PIVOT: PIVOT.map(v => v / 1000), ATLAS, W, DEEP, RPM, build, print, src: '' };
})();
if (typeof module !== 'undefined') module.exports = Turntable;
