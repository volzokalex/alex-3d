// Small moving heads in the dark round the studio, in three layers one behind the other; their thin beams dance with the music. Three instanced draw calls (lamps, beams with flares, faint reflections on the black floor), no real-time light, no shadow map.
// Knows nothing about the studio: build(THREE, options) -> group; step(dt, music, man, eye) once per picture; busy: draw the next picture too.
// music: { on, beat (growing number, 0 = first downbeat), loops: number of loops that sound, drums, bass, pad, voice: level 0..1, or undefined while that loop is silent }
// man: { x, z, y } middle of his head in metres; eye: { x, y, z, look: { x, y, z }, down } the camera, a point behind him in the upper part of its picture, 0..1 how much it looks down.
// Lenses that point to the camera flare like in anamorphic film: Beams.look = { streak, halation, bloom, ghosts }, 0..1.
// Angles in degrees: pan 0 looks to the centre, 90 along the circle; tilt 0 is upright, positive leans to where pan looks.
const Beams = (() => {
  const SET = {
    // the lit floor ends at 9.6 m; every layer: lamps, on a phone, distance, how much it varies, lowest and highest lens of the hanging ones, share of lamps that hang, brightness, beats behind the first layer
    layers: [[14, 10, 10.6, .5, 0, 0, 0, 1, 0], [12, 7, 14, 1.2, 3.2, 5.4, .6, .92, .5], [24, 8, 19, 3.2, 1.2, 7.5, .62, .92, 1]],
    length: 14, lens: .045, spread: .0165, light: .90,  // metres of a free beam, its radius at the lens, what it gains per metre; brightness
    kick: .26, dip: 2.2,                              // share of brightness and degrees a bass drum adds
    speed: [230, 190], force: [900, 1100],            // pan, tilt: degrees per second, per second squared
    colors: { violet: [.50, .13, 1], red: [1, .07, .13], blue: [.10, .30, 1], green: [.10, .92, .42] },   // as seen on the screen
    // one entry for four bars: colour of the one side, of the other side, how: side | pairs (every second lamp)
    scheme: [['violet', 'red', 'side'], ['violet', 'red', 'side'], ['red', 'violet', 'side'], ['violet', 'blue', 'side'], ['violet', 'red', 'pairs'], ['blue', 'red', 'side'], ['red', 'violet', 'side'], ['violet', 'green', 'side']],
    flare: { most: 3.2, wide: 14, up: .07, down: .30 },   // strength of all flares together; degrees beside the axis at which a lens dies away; seconds up and down
    // figures of eight bars, by the number of loops that sound
    plan: [['fence'], ['cross', 'sweep'], ['cross', 'sweep', 'sway', 'breath'], ['converge', 'sweep', 'sway', 'cross', 'flower'], ['converge', 'sweep', 'cross', 'sway', 'wave', 'converge', 'flower', 'sweep']]
  };
  const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, cos = v => Math.cos(v * 2 * Math.PI), AXIS = .275, PARK = 104;
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const strong = [0, 1, 2].map(() => ({ lamp: null, k: 0 })), spot = { lamp: null, k: 0, side: 1, turn: -1 };   // lamps whose glints are seen (shine.js); the follow spot
  const look = { shaft: 1, streak: .75, halation: .65, bloom: .55, ghosts: .4 };
  let lamps = [], u = null, move, tint, shine, clock = 0, awake = 0, busy = false, blocks = [], still = calm, focus = { x: 0, y: 2.6, z: 0 }, eyes = { x: 0, y: 1.5, z: 5 }, right = { x: 1, z: 0 }, down = 0;

  /** Pan and tilt that point the lamp at a place in the room. */
  const to = (l, x, y, z) => { const dx = x - l.x, dz = z - l.z, a = Math.atan2(dx, dz) - l.yaw; return [clamp(Math.atan2(Math.sin(a), Math.cos(a)) / RAD, -100, 100), Math.atan2(Math.hypot(dx, dz), (y - l.y) * l.up) / RAD]; };
  /** Every figure: lamp, b beats inside the figure, m music -> [pan, tilt, share of brightness] */
  const FIGURES = {
    // all upright side by side; the bass moves them a little
    fence: (l, b, m) => [90, 5 * cos(b / 8) * (m.bass === undefined ? .5 : 1) + 1.5 * l.s, 1],
    // the whole ring leans left and right: extremes on the beat, slower first, then narrower and twice as fast
    sway: (l, b) => [90, b < 16 ? 27 * cos(b / 4) : 15 * cos(b / 2), 1],
    // two crests run round the circle and lean inwards
    wave: (l, b) => [20 * cos(b / 16), 10 + 38 * Math.pow(.5 + .5 * cos(l.u * 2 - b / 8), 1.5), .72 + .28 * cos(l.u * 2 - b / 8)],
    // one crest runs round once in four bars; in it a lamp bows down and looks through the eye of the camera: the moment for the flares
    sweep: (l, b) => { const k = Math.pow(.5 + .5 * cos(l.u - b / 16), 5), [p, t] = to(l, eyes.x, eyes.y, eyes.z); return [clamp(p, -60, 60), mix(5, t, Math.min(1, k * 1.08)), .60 + .40 * k, Math.min(1, k * 1.6)]; },
    // neighbours cross each other: a lattice that opens and closes
    cross: (l, b) => [90, l.s * (24 + 11 * cos(b / 8)), .95],
    // all beams meet in one point behind and above him; it sinks, rises and drifts
    converge: (l, b) => { const k = .9 * cos(b / 32); return [...to(l, focus.x + right.x * k, focus.y - .25 * cos(b / 16), focus.z + right.z * k), .66]; },
    // opens outwards and closes again, every second lamp a little later
    flower: (l, b) => [l.s * 10, 12 - 42 * cos((b - (l.s > 0 ? 0 : 3)) / 16), .9],
    // slow, for pads
    breath: (l, b) => [90 - 35 * (.5 - .5 * cos(b / 32)), 13 * cos(b / 16 + l.u), .8 + .2 * cos(b / 16 + l.u * 2)]
  };
  /** Where all lamps should be now: the figure of these eight bars, during its first bar still partly the one before. */
  function wants(l, m, out) {
    const list = SET.plan[clamp(m.loops, 0, SET.plan.length - 1)], b = Math.max(0, m.beat - l.late) * (still ? .5 : 1), n = Math.floor(b / 32), at = b - n * 32, k = n ? soft(0, 4, at) : 1, name = list[n % list.length], now = FIGURES[name](l, at, m);
    if (k < 1) { const was = FIGURES[list[(n - 1) % list.length]](l, at + 32, m); for (let i = 0; i < 3; i++) now[i] = mix(was[i], now[i], k); }
    // a camera that looks down would see only the feet of the beams: then the figures lie down and play round the point behind him
    if (down > 0 && name !== 'converge') { const w = l.s * (1.1 + .5 * cos(at / 16)) + clamp(now[1], -30, 30) / 30 * 1.6, q = to(l, focus.x + right.x * w, focus.y + .35 * l.s, focus.z + right.z * w), g = down * k * (1 - (now[3] || 0)); now[0] = mix(now[0], q[0], g); now[1] = mix(now[1], q[1], g); }
    if (still) now[1] *= now[1] > 45 ? 1 : .5; out.pan = now[0]; out.tilt = now[1]; out.share = now[2];
  }
  /** The follow spot: one hanging lamp of the second layer behind him, seen from the camera, for four bars; then one on his other side. It holds him; opened wide it would lay a veil of colour over the floor. */
  function choose(m, man, eye) {
    const turn = Math.floor(Math.max(0, m.beat) / 16); if (turn === spot.turn && spot.lamp) return; spot.turn = turn; spot.side = turn % 2 ? -1 : 1; const back = eye ? Math.atan2(man.x - eye.x, man.z - eye.z) : 0; let best = 9;
    for (const l of lamps) { if (l.up > 0 || l.y < 3 || Math.hypot(l.x, l.z) > 17) continue; const a = Math.atan2(l.x - man.x, l.z - man.z) - back - spot.side * .55, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (off < best) { best = off; spot.lamp = l; } }
  }
  /** The three lamps that light him and the gear most. A place changes its lamp only when the old one has died away. */
  function rank(dt, man) {
    const force = l => { const a = l.yaw + l.pan * RAD, t = l.tilt * RAD, dx = man.x - l.x, dy = 1.1 - l.y, dz = man.z - l.z, d = Math.hypot(dx, dy, dz), c = (Math.sin(a) * Math.sin(t) * dx + Math.cos(t) * l.up * dy + Math.cos(a) * Math.sin(t) * dz) / d; return l.level * (.18 + .82 * Math.pow(Math.max(0, c), 12)) * (1 + .5 * l.wide); };
    for (const l of lamps) l.force = force(l); for (const s of strong) { const taken = strong.filter(q => q !== s).map(q => q.lamp); let top = null; for (const l of lamps) if (!taken.includes(l) && (!top || l.force > top.force)) top = l; const stay = s.lamp && s.lamp.force > .7 * top.force, want = stay ? s.lamp.force : 0; s.k += (want - s.k) * (1 - Math.exp(-dt * (want > s.k ? 3.5 : 5))); if (!stay && s.k < .02) { s.lamp = top; s.k = 0; } }
  }
  function color(l, m, c) {
    const S = SET.scheme, bar = Math.max(0, m.beat) / 4, [a, b, how] = S[Math.floor(bar / 4) % S.length], drift = m.pad === undefined ? 0 : bar / 64, side = how === 'pairs' ? (l.s > 0 ? 1 : 0) : soft(-.35, .35, Math.sin((l.u + drift) * 2 * Math.PI)), A = SET.colors[a], B = SET.colors[b];
    for (let i = 0; i < 3; i++) c[i] = mix(A[i], B[i], side);
  }
  /** A motor: goes to the target with limited speed and force, and knows how fast the target itself moves. */
  function motor(o, x, v, want, dt, i) {
    const w = 'w' + x, most = SET.speed[i] * (still ? .22 : 1), push = SET.force[i] * (still ? .3 : 1); let f = (want - (o[w] ?? want)) / dt; if (Math.abs(f) > most) f = 0; o[w] = want; const go = clamp((want - o[x]) * 9 + f, -most, most), a = clamp((go - o[v]) * 24, -push, push); o[v] += a * dt; o[x] += o[v] * dt;
  }
  /** Length of a beam: it ends at the things of the room. What he hides is dark in the shader. */
  function reach(l) {
    const a = l.yaw + l.pan * RAD, t = l.tilt * RAD, dx = Math.sin(a) * Math.sin(t), dz = Math.cos(a) * Math.sin(t), dy = Math.cos(t) * l.up, y = l.y; let far = SET.length * (1 + .9 * l.wide);
    if (dy < -.02) far = Math.min(far, -y / dy);
    for (const b of blocks) { const x = l.x - b.x, z = l.z - b.z, p = [x * b.c - z * b.s, x * b.s + z * b.c, y], d = [dx * b.c - dz * b.s, dx * b.s + dz * b.c, dy], lo = [-b.w / 2, -b.d / 2, 0], hi = [b.w / 2, b.d / 2, b.h]; let t0 = 0, t1 = far; for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(d[i]) < 1e-5) { if (p[i] < lo[i] || p[i] > hi[i]) t0 = 1e9; continue; } const q = (lo[i] - p[i]) / d[i], r = (hi[i] - p[i]) / d[i]; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); } if (t0 <= t1) far = Math.min(far, t0); }
    return far;
  }

  /** Is the way from p along d (0..1) through a box of the room? */
  const hits = (px, py, pz, dx, dy, dz) => { for (const b of blocks) { const x = px - b.x, z = pz - b.z; let t0 = 0, t1 = .985; for (const [p, d, lo, hi] of [[x * b.c - z * b.s, dx * b.c - dz * b.s, -b.w / 2, b.w / 2], [x * b.s + z * b.c, dx * b.s + dz * b.c, -b.d / 2, b.d / 2], [py, dy, 0, b.h]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) t0 = 9; continue; } const q = (lo - p) / d, r = (hi - p) / d; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); } if (t0 <= t1) return true; } return false; };
  /** How strongly every lens flares: angle to the camera, what stands in between, and never more than a few at once. */
  function flares(dt, man, eye) {
    let sum = 0, top = 0; const S = SET.flare; for (const l of lamps) { l.raw = 0; if (!eye || l.level < .01) continue; const y = l.y, a = l.yaw + l.pan * RAD, t = l.tilt * RAD, dx = eye.x - l.x, dy = eye.y - y, dz = eye.z - l.z, D = Math.hypot(dx, dy, dz) || 1, c = (Math.sin(a) * Math.sin(t) * dx + Math.cos(t) * l.up * dy + Math.cos(a) * Math.sin(t) * dz) / D; if (c < .2) continue; const off = Math.acos(Math.min(1, c)) / RAD;
      l.raw = l.level * (.05 * Math.pow(c, 3) + .95 * Math.exp(-((off / S.wide) ** 2))) * Math.min(1.1, 24 / (8 + D)) * soft(2.5, 5, D); if (l.raw < .004) { l.raw = 0; continue; }
      let see = 0; for (const [i, j] of [[-.05, 0], [.05, 0], [0, -.05], [0, .05]]) see += hits(eye.x, eye.y, eye.z, l.x + i - eye.x, y + j - eye.y, l.z + i - eye.z) ? 0 : .25;
      if (man && see) { const h2 = dx * dx + dz * dz, s = ((man.x - l.x) * dx + (man.z - l.z) * dz) / h2; if (s > 0 && s < 1 && y + dy * s < man.y + .16) see *= soft(.13, .34, Math.hypot(l.x + dx * s - man.x, l.z + dz * s - man.z)); }
      l.seen += (see - l.seen) * (1 - Math.exp(-dt * 9)); l.raw *= l.seen; sum += l.raw; top = Math.max(top, l.raw); }
    const all = Math.min(1, S.most / (sum || 1)); for (const l of lamps) { const want = l.raw * (all + (1 - all) * .5 * Math.pow(l.raw / (top || 1), 6)) * (still ? .5 : 1); l.flare += (want - l.flare) * (1 - Math.exp(-dt / (want > l.flare ? S.up : S.down))); if (l.flare < .002) l.flare = 0; }
  }

  // ------------------------------------------------ shapes
  /** One small moving head out of plain solids. part: 0 stands, 1 turns with pan, 2 turns and tilts, 3 lens. */
  function shape(T, small) {
    const pos = [], nor = [], part = [], idx = [], v = new T.Vector3(), add = (g, k, M) => { g.applyMatrix4(M || new T.Matrix4()); const p = g.attributes.position, n = g.attributes.normal, o = pos.length / 3; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); part.push(k); } if (g.index) for (const i of g.index.array) idx.push(i + o); else for (let i = 0; i < p.count; i++) idx.push(i + o); g.dispose(); };
    const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), plate = (w, d, h, r, e, seg) => { const s = new T.Shape(), a = w / 2 - r, b = d / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); return new T.ExtrudeGeometry(s, { bevelEnabled: e > 0, depth: h - 2 * e, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 1, curveSegments: seg }).translate(0, 0, e).rotateX(-Math.PI / 2); };
    const n = 8;   // they stand in the dark: outlines count, not details
    add(new T.BoxGeometry(.225, .078, .195), 0, at(0, .051, 0)); add(new T.BoxGeometry(.206, .034, .078), 1, at(0, .107, 0));   // base with the electronics, foot of the yoke
    for (const s of [-1, 1]) { const arm = plate(.074, .190, .019, .034, 0, 1); arm.rotateX(Math.PI / 2).rotateY(Math.PI / 2); add(arm, 1, at(s > 0 ? .084 : -.103, .213, 0)); }
    // head: tail, waist, barrel, rim; the lens lies a little inside
    const side = [[0, -.096], [.058, -.082], [.054, -.026], [.063, -.012], [.062, .074], [.050, .074], [.046, .058]]; add(new T.LatheGeometry(side.map(p => new T.Vector2(...p)), n), 2, at(0, AXIS, 0));
    add(new T.SphereGeometry(.09, n, 1, 0, Math.PI * 2, 0, .535), 3, at(0, AXIS + .058 - .0774, 0));
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('part', new T.Float32BufferAttribute(part, 1)); g.setIndex(idx); return g;
  }
  /** Hull of a beam (x, y on a circle, z along 0..1) and the quads of its flare: z -1 glow, -2 streak, -3 .. -5 ghosts. */
  function hull(T, sides, ghosts) {
    const p = [], idx = [], k = 1 / Math.cos(Math.PI / sides); for (const z of [0, 1]) { for (let i = 0; i < sides; i++) { const a = i / sides * 2 * Math.PI; p.push(Math.cos(a) * k, Math.sin(a) * k, z); } } p.push(0, 0, 0, 0, 0, 1); const a = sides * 2, b = a + 1;
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; idx.push(i, j, i + sides, j, j + sides, i + sides, a, j, i, b, i + sides, j + sides); } for (const z of ghosts ? [-1, -2, -3, -4, -5] : [-1, -2]) { const o = p.length / 3; p.push(-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }   // they face backwards too, because only back faces are drawn
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
  }
  const HEAD = `attribute vec4 place; attribute vec4 pose; attribute vec4 tint; attribute vec2 flare;   // of the lens, and how wide the beam is zoomed
    // place: x, z, turn, height of the lens (negative: it hangs)
    vec3 about(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
    vec3 lean(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
    vec3 turn(vec3 p) { p.y *= sign(place.w); return p; }
    vec3 lensAt() { return vec3(place.x, abs(place.w), place.y); }
    vec3 aim() { return turn(about(lean(vec3(0., 1., 0.), pose.y), place.z + pose.x)); }\n`;

  function build(T, o = {}) {
    const small = !!o.phone, group = new T.Group(); group.name = 'beams'; still = o.calm ?? calm; blocks = (o.blocks || []).map(b => ({ ...b, c: Math.cos(b.turn * RAD), s: Math.sin(b.turn * RAD) })); clock = awake = 0;
    lamps = []; SET.layers.forEach(([many, few, radius, vary, low, high, hung, dim, late], k) => { const N = small ? few : many; for (let j = 0; j < N; j++) { const i = lamps.length, w = (i * .618034 + .31) % 1, v = (i * .754878 + .17) % 1, u = ((j + .5 + k * .37 + (k ? (w - .5) * .7 : 0)) / N) % 1, a = u * 2 * Math.PI, d = radius + (v - .5) * 2 * vary, x = Math.sin(a) * d, z = Math.cos(a) * d, up = (j * .618034) % 1 < hung ? -1 : 1, y = up < 0 ? mix(low, high, w) : AXIS;
      lamps.push({ i, u, s: j % 2 ? 1 : -1, x, y, z, up, dim, late, yaw: a + Math.PI, pan: 0, tilt: PARK, vp: 0, vt: 0, level: 0, flare: 0, wide: 0, seen: 0, far: SET.length, c: [0, 0, 0], q: {} }); } }); const n = lamps.length;
    const place = new T.InstancedBufferAttribute(new Float32Array(lamps.flatMap(l => [l.x, l.z, l.yaw, l.y * l.up])), 4); move = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); tint = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    shine = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage);
    u = { uLook: { value: new T.Vector4() }, uMan: { value: new T.Vector3(0, 1.7, 0) }, uShaft: { value: 1 }, uTime: { value: 0 }, uLight: { value: SET.light } };
    const mesh = (g, m, name, order) => { g.setAttribute('place', place); g.setAttribute('pose', move); g.setAttribute('tint', tint); g.setAttribute('flare', shine); g.instanceCount = n; const q = new T.Mesh(g, m); q.name = 'beams:' + name; q.frustumCulled = false; q.renderOrder = order; q.raycast = () => {}; group.add(q); return q; };

    mesh(shape(T, small), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide,
      vertexShader: HEAD + `attribute float part; varying vec3 vN, vP, vC; varying vec2 vK;
        void main() { vec3 p = position, n = normal, h = vec3(0., ${AXIS.toFixed(3)}, 0.); if (part > 1.5) { p = lean(p - h, pose.y) + h; n = lean(n, pose.y); } float a = place.z + (part > .5 ? pose.x : 0.); p = about(p - h, a); n = turn(about(n, a)); p = turn(p); p.y += abs(place.w); float free = smoothstep(1.2, 2.6, distance(cameraPosition, lensAt())); if (free <= 0.) p = vec3(0.);
          vK = vec2(part, position.y); vC = tint.rgb * tint.a; vN = n; vP = p + vec3(place.x, 0., place.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      fragmentShader: `varying vec3 vN, vP, vC; varying vec2 vK;
        void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), v = normalize(cameraPosition - vP); float power = max(vC.r, max(vC.g, vC.b));
          if (vK.x > 2.5) { float f = max(0., abs(dot(n, v))); gl_FragColor = vec4(vC * (.35 + .9 * f) + power * .45 * f * f * f + vec3(.075, .065, .085), 1.); return; }   // asleep it is a dark point
          float e = pow(1. - max(0., dot(n, v)), 3.); vec3 c = vec3(.012, .012, .014) + .022 * e + vC * (.030 + .10 * e);   // it stands in the dark and catches only its own light
          if (vK.x > 1.5) c += vC * (.55 * smoothstep(${(AXIS + .070).toFixed(3)}, ${(AXIS + .074).toFixed(3)}, vK.y));
          gl_FragColor = vec4(c, 1.); }` }), 'lamps', 0);

    mesh(hull(T, small ? 5 : 7, !small), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor,   // light over light never burns out
      vertexShader: HEAD + `uniform vec3 uMan; uniform vec4 uLook; varying vec4 vM; varying vec3 vP; varying vec2 vQ; flat varying float vF, vW; flat varying vec3 vO, vA; flat varying vec4 vC; flat varying float vL;
        void main() { vO = lensAt(); vA = aim(); vL = pose.w; vC = vec4(tint.rgb, tint.a); vQ = vec2(9.); vO += vA * .06; vec3 p;
          vF = 0.; vM = vec4(9.); vW = flare.y;
          if (position.z < -.5) {   // film and lens: laid on the picture right behind the glass, always level on the screen
            float kind = -position.z, f = flare.x, A = projectionMatrix[1][1] / projectionMatrix[0][0]; vec4 c = projectionMatrix * viewMatrix * vec4(vO, 1.), h = projectionMatrix * viewMatrix * vec4(uMan, 1.); vec2 at = c.xy / c.w, size;
            if (kind < 1.5) size = vec2(.10 + .20 * sqrt(f)); else if (kind < 2.5) size = vec2((.25 + 1.55 * f) * A, .016 + .012 * f); else { float n = kind - 3.; at *= n < .5 ? .42 : n < 1.5 ? -.38 : -.86; size = (n < .5 ? .055 : n < 1.5 ? .10 : .19) * vec2(.5, 1.); f *= smoothstep(.35, .8, f) * uLook.w; }
            if (c.w < .1 || f < .004) { gl_Position = vec4(0., 0., 2., 1.); return; }
            vF = f; vQ = position.xy; vL = kind; vP = vec3(0.); at += position.xy * size / vec2(A, 1.); if (h.w > .1) { float R = .15 * projectionMatrix[1][1] / h.w; vM = vec4((at - h.xy / h.w) * vec2(A, 1.) / R, 1. - smoothstep(2.2, 4.8, h.w), 0.); }
            gl_Position = vec4(at, -.999, 1.); return; }
          else { vec3 x = normalize(abs(vA.y) > .9 ? cross(vA, vec3(1., 0., 0.)) : cross(vA, vec3(0., 1., 0.))), y = cross(vA, x); float s = position.z * vL; p = vO + vA * s + (x * position.x + y * position.y) * (${SET.lens.toFixed(4)} + ${SET.spread.toFixed(4)} * (1. + .6 * vW) * s); if (tint.a < .004) p = vec3(0., -50., 0.); }
          vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec3 vP; varying vec2 vQ; flat varying vec3 vO, vA; flat varying vec4 vC; flat varying float vL; varying vec4 vM; flat varying float vF, vW; uniform vec3 uMan; uniform vec4 uLook; uniform float uTime, uLight, uShaft;
        float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
        void main() {
          if (vF > 0.) {
            float f = vF, free = mix(1., smoothstep(1., 2.6, length(vM.xy)), .45 + .55 * vM.z), r = length(vQ), g = max(0., 1. - r); vec3 c;   // never across his face
            if (vL < 1.5) { float ring = exp(-pow((r - .40) / .13, 2.)), core = exp(-r * r * 900.) + .55 * exp(-r * r * 220.);
              c = mix(vC.rgb, vec3(1.), .85) * core * f * 1.2 + vC.rgb * uLook.z * f * (.34 * pow(g, 3.) + .5 * pow(g, 9.)) + vec3(1., .24, .07) * uLook.y * f * (.17 * ring + .30 * pow(g, 4.)) * smoothstep(1., .7, r); }   // point, bloom, red ring of film without its backing layer
            else if (vL < 2.5) { float x = abs(vQ.x), taper = pow(1. - x, 2.2), y = abs(vQ.y) / (.10 + .90 * (1. - x) * (1. - x)), line = exp(-y * y * 38.) + .22 * exp(-y * 5.) * max(0., 1. - y);
              c = mix(mix(vC.rgb, vec3(1.), .75 * exp(-x * 26.)), vec3(.34, .30, 1.), smoothstep(.12, .65, x)) * line * (taper * .75 + .5 * exp(-x * 14.)) * uLook.x * min(1.3, .35 + f); }
            else { float rim = smoothstep(1., .90, r) * (.45 + .55 * smoothstep(.55, .95, r)); c = mix(vC.rgb, vL < 3.5 ? vec3(.3, .7, 1.) : vec3(.65, .35, 1.), .55) * rim * .11 * f; }
            gl_FragColor = vec4(max(c * free + (grain(gl_FragCoord.xy) - .5) / 255., 0.), 1.); return; }
          vec3 r = normalize(vP - cameraPosition), w = cameraPosition - vO; float b = dot(r, vA), d = dot(r, w), e = dot(vA, w), q = max(1. - b * b, .0004), s = clamp((e - b * d) / q, 0., vL), t = max(0., dot(vO + vA * s - cameraPosition, r));   // nearest points of the line of sight and the axis
          vec3 near = cameraPosition + r * t - vO - vA * s; float haze = smoothstep(9., 30., t), R = ${SET.lens.toFixed(4)} + ${SET.spread.toFixed(4)} * (1. + .6 * vW) * s, g = max(0., 1. - dot(near, near) / (R * R)); g *= g;
          float body = mix(.42, .72, haze) * g + mix(.58, .20, haze) * g * g * g * g, along = s / vL, a = vC.a * uLight * body * (.30 + .90 * exp(-s * .22)) * (1. - smoothstep(mix(.45, .86, vW), 1., along)) * min(1.45, .55 + .45 / sqrt(q));
          ${small ? '' : `vec3 m = vO + vA * s + near * .5; float dust = sin(m.x * 5.1 + uTime * .31 + sin(m.y * 3.7 - uTime * .23) * 1.7) * sin(m.z * 4.3 - uTime * .27 + m.y * 2.9); a *= 1. + .16 * dust;`}
                    // he stands in the beam: behind him, seen from the lamp, the haze stays dark in his outline
          { vec3 q = cameraPosition + r * t - vO; vec2 m = uMan.xz - vO.xz; float k = dot(m, q.xz) / max(dot(q.xz, q.xz), .01); if (k > 0. && k < 1.) { float y = vO.y + q.y * k, wide = length(q.xz * k - m), body = mix(mix(.17, .235, smoothstep(.75, 1.05, y)), .10, smoothstep(uMan.y - .30, uMan.y - .16, y)), blur = .02 + .05 * (1. / k - 1.);
            a *= 1. - .96 * uShaft * (1. - smoothstep(body - blur, body + blur, wide)) * (1. - smoothstep(uMan.y + .10 - blur, uMan.y + .13 + blur, y)) * smoothstep(1., .97, k); } }
          // room for him: less light between the viewer and his body, and round his face from near by
          vec3 h = uMan - cameraPosition; float full = min(6.5, length(h) * 1.15); a *= smoothstep(.75 * full, 1.2 * full, t);   // a beam before him, near the camera, stays a breath
          float th = dot(h, r), miss = length(h - r * th), close = 1. - smoothstep(2.2, 4.8, length(h)); a *= mix(1., smoothstep(.14, .50, miss), .92 * close);
          vec2 rh = r.xz, hh = h.xz; float tb = dot(rh, hh) / max(dot(rh, rh), 1e-4), y = cameraPosition.y + r.y * tb, side = length(hh - rh * tb); if (t < tb) a *= 1. - .78 * (1. - smoothstep(.22, .60, side)) * smoothstep(-.3, .1, y) * (1. - smoothstep(uMan.y + .1, uMan.y + .5, y));
          // over the lit floor a flat or low beam would read as a painted stripe: it stays in the black
          if (r.y < 0.) { vec3 ground = cameraPosition - r * cameraPosition.y / r.y; vec3 m = vO + vA * s; float lit = 1. - smoothstep(6.2, 9.3, length(ground.xz)), low = max(1. - smoothstep(.25, .60, abs(vA.y)), 1. - smoothstep(.6, 1.6, m.y)); a *= 1. - .90 * lit * low; }
          a *= smoothstep(0., .5, vO.y + vA.y * s + .23);   // soft on the floor
          a *= 1. - .34 * haze; vec3 air = mix(vC.rgb, vC.rgb * vec3(.62, .85, 1.) + vec3(0., .02, .07), haze * .7), c = mix(air, vec3(1.), .30 * g * g * exp(-s * 1.6)) * a; gl_FragColor = vec4(max(c + (grain(gl_FragCoord.xy) - .5) / 255., 0.), 1.); }` }), 'light', 2);

    // the black floor under a standing lamp mirrors its lens very faintly; nothing of it reaches the lit floor
    mesh(new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor,
      vertexShader: HEAD + 'varying vec2 vQ; varying vec3 vC; void main() { vQ = position.xz; vC = tint.rgb * tint.a; vec3 v = cameraPosition - vec3(place.x, 0., place.y); vec2 d = normalize(v.xz), p = vec2(place.x, place.y) + d * (.38 + position.z * .42) + vec2(d.y, -d.x) * position.x * .13; gl_Position = place.w < 0. || tint.a < .004 ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(p.x, .002, p.y, 1.); }',
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { float g = max(0., 1. - dot(vQ, vQ)); gl_FragColor = vec4(vC * .10 * g * g, 1.); }' }), 'floor', 1).material.side = T.DoubleSide;
    write(); return group;
  }
  function write() { lamps.forEach((l, i) => { move.setXYZW(i, l.pan * RAD, l.tilt * RAD, l.level, l.far); tint.setXYZW(i, l.c[0], l.c[1], l.c[2], l.level); shine.setXY(i, l.flare, l.wide); }); move.needsUpdate = tint.needsUpdate = shine.needsUpdate = true; u.uShaft.value = look.shaft; u.uLook.value.set(look.streak, look.halation, look.bloom, look.ghosts); }

  /** One picture. dt in seconds. True while something moves or glows. */
  function step(dt, m, man, eye) {
    if (!u) return false; const on = !!(m && m.on && m.loops > 0); if (!on && !busy) return false; dt = clamp(dt, .001, .1); clock += dt; awake = on ? awake + dt : 0; u.uTime.value = clock; if (man) { u.uMan.value.set(man.x, man.y, man.z); const k = 1 - Math.exp(-dt * 1.2); const f = eye && eye.look || { x: man.x, y: 2.8, z: man.z }; for (const a of ['x', 'y', 'z']) focus[a] += (f[a] - focus[a]) * k; }
    if (eye) { const k = 1 - Math.exp(-dt * 1.5); for (const a of ['x', 'y', 'z']) eyes[a] += (eye[a] - eyes[a]) * k; down += ((eye.down || 0) - down) * k; const x = focus.x - eyes.x, z = focus.z - eyes.z, d = Math.hypot(x, z) || 1; right.x = -z / d; right.z = x / d; }
    const kick = on && !still ? m.drums || 0 : 0, beats = Math.ceil(dt / .012), h = dt / beats, want = [0, 0, 0]; let live = false;
    if (on && man) choose(m, man, eye);
    for (const l of lamps) {
      const mine = on && awake > .15 + l.u * 3 + l.late * .5, q = l.q;   // they wake one after another round the circle
      const lead = mine && man && m.loops > 1 && l === spot.lamp; if (mine) { wants(l, m, q); if (lead) { const p = to(l, man.x, man.y - .45, man.z); q.pan = p[0]; q.tilt = p[1]; q.share = 1; } q.tilt += SET.dip * kick * (q.tilt < 0 ? -1 : 1); } else { q.pan = 0; q.tilt = PARK; q.share = 0; }
      for (let i = 0; i < beats; i++) { motor(l, 'pan', 'vp', q.pan, h, 0); motor(l, 'tilt', 'vt', q.tilt, h, 1); }
      const few = m && m.loops < 2 && l.s < 0 ? .30 : 1, up = mine ? 1 - soft(25, 60, Math.abs(l.tilt - q.tilt)) : 0, goal = up * q.share * few * l.dim * (.80 + SET.kick * kick + (on && m.voice ? .10 * m.voice : 0)), rate = goal > l.level ? (l.level < .3 ? 3 : 16) : mine ? 6 : 2.6; l.level += (goal - l.level) * (1 - Math.exp(-dt * rate)); if (l.level < .003 && !mine) l.level = 0;
      if (on) { color(l, m, want); const k = l.level < .02 ? 1 : 1 - Math.exp(-dt * 1.8); for (let i = 0; i < 3; i++) l.c[i] += (want[i] - l.c[i]) * k; }
      l.wide += ((lead ? 1 : 0) - l.wide) * (1 - Math.exp(-dt * 1.6)); l.far += (reach(l) - l.far) * (1 - Math.exp(-dt * 11)); if (l.level > 0 || Math.abs(l.tilt - PARK) + Math.abs(l.pan) + Math.abs(l.vt) > .15) live = true;
    }
    if (man) rank(dt, man); { const l = spot.lamp; spot.k = on && l && m.loops > 1 ? l.level * l.wide : 0; } flares(dt, man, eye); write(); return busy = on || live;
  }
  return { SET, FIGURES, look, strong, spot, build, step, get busy() { return busy; }, get lamps() { return lamps; }, get uniforms() { return u; } };
})();
