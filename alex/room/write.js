// He writes on the whiteboard: takes the marker, pulls the cap off, writes with the tip on the board, puts everything back, shows the text. Works on top of walk.js and walk-studio.js, like dance.js; while he is not at the board nothing here runs.
// The tip leads: Board.pen(t) says where it is, the hand follows from the grip, the arm from the hand, the body from what the arm can reach. Feet are fixed prints and move only in steps of their own.
// Board space: metres, x to the right of the reader, z out of the surface, floor y = 0. psi: degrees he is turned from facing the board, so that his right shoulder is the near one and the text stays free.
class Writer {
  static SET = {
    go: [.10, .70], lead: .35,             // where his hips are for a tip at x: .10 + .70 x, so that he steps less than the pen travels; seconds he is ahead of it
    high: [[1.14, 29, 25, .46, 33], [1.37, 7, 8, .55, 36], [1.60, 2, 6, .56, 40]],   // height of the tip: lean (degrees), knees (degrees, 0 = straight), distance, psi
    pen: { az: [9, 19, 15], el: [35, 27, 0], roll: [-131, -143, -129], pole: [8, 4, 17] },   // marker against the board for the same three heights: tail to the right and up; turn in the hand; elbow outwards
    smooth: .11, wide: .50, fingers: .45, wrist: .55,   // seconds the arm evens out; seconds the body evens out; shares of the small strokes
    speed: [1.2, 1.8, 60],               // m/s the pen reaches at most on the board and in the air; m/s2, corners and turns
    line: 1.18, far: .30,                // seconds a change of line takes at least; metres of a jump that counts as one
    step: { near: .125, tidy: .045, most: .34, high: .042, time: [.27, .30], wide: .118 },   // steps along the board: metres off his place before he steps, and when he has time; longest; lift; seconds, + per metre; half distance of the ankles
    wipe: { rows: [.215, .035, -.145], speed: 1.05, wave: .020, off: .15, z: .53, psi: 45, tilt: [-77, -100, -120], pole: [72, 68, 66], lean: [27, 11, 2], knee: [25, 8, 6] },   // heights of the strokes with the eraser against the middle of the board; m/s; metres it swings up and down; hips right of it; then for low, middle and high rows how it is turned on the board, elbow, lean, knees
    show: { x: 1.08, z: .70, turn: .85 }   // where he stands at the end; radians he may turn away from straight ahead towards the camera
  };
  /** Marker, cap or eraser in the hand: its place and turn against the hand bone, bends of the 15 finger joints. Found by search with the real skin (fingertips on the surface, at most 1 mm in it). push, pull: the marker moved by the fingers alone. */
  static GRIP = {
    write: { at: [-0.00326, -0.14335, -0.02247], q: [0.42681, -0.20232, -0.04255, 0.88039], bend: [0.742, 0.506, 0.157, 0.14, 0.825, 0.271, 0.422, 0.738, 0.462, 0.709, 0.757, 0.262, 0.611, 0.938, 0.677] },
    push: { at: [-0.01092, -0.14778, -0.01908], q: [0.38467, -0.22163, -0.09362, 0.89115], bend: [1.037, 0.36, 0.13, 0.262, 0.548, 0.194, 0.311, 0.757, 0.582, 0.712, 0.783, 0.307, 0.65, 0.977, 0.714] },
    pull: { at: [0.00384, -0.13781, -0.02541], q: [0.46687, -0.18203, 0.00872, 0.86535], bend: [0.53, 0.524, 0.473, 0.263, 0.743, 0.296, 0.335, 0.714, 0.693, 0.728, 0.755, 0.224, 0.605, 0.952, 0.664] },
    pinch: { at: [0.00609, -0.14417, 0.07116], q: [-0.59565, -0.17613, 0.20706, 0.75584], bend: [0.894, -0.061, -0.355, 0.383, 0.761, 0.224, 0.556, 0.611, -0.192, 0.296, 0.053, 0.185, 0.136, 0.429, 0.397] },
    cap: { at: [-0.00659, -0.11809, 0.00605], q: [0.60765, -0.37407, 0.69852, 0.05385], bend: [0.801, 0.35, 0.158, 0.609, 0.269, -0.386, 0.538, 0.457, -0.115, 1.04, 0.355, 0.53, 0.634, 0.604, 0.219] },
    eraser: { at: [0.00085, -0.14583, 0.01152], q: [0.35531, -0.57404, 0.15843, 0.72051], bend: [-0.011, 0.381, -0.401, 0.163, 0.222, 0.066, 0.079, 0.311, 0.167, 0.134, 0.533, 0.277, 0.299, 0.748, 0.364] } };
  /** Points of the skin on the side of the writing hand (little and ring finger, heel) against the hand bone, metres. */
  static SIDE = [[-0.0526,-0.0829,-0.0465],[-0.0524,-0.1255,-0.001],[-0.0485,-0.0847,-0.0469],[-0.0481,-0.0833,-0.048],[-0.0547,-0.0818,-0.0455],[-0.0488,-0.1283,-0.0007],[-0.0493,-0.1268,-0.0025],[-0.0522,-0.1269,0.001],[-0.0526,-0.0814,-0.0472],[-0.045,-0.1285,-0.0022],[-0.0457,-0.0843,-0.0478],[-0.0194,-0.122,-0.0135],[-0.0517,-0.128,0.0034],[-0.0306,-0.0761,-0.0521],[-0.0338,-0.0783,-0.0514],[-0.0496,-0.0799,-0.0487],[-0.0431,-0.0835,-0.0484],[-0.055,-0.1244,0.0027],[-0.0331,-0.0762,-0.0523],[-0.0324,-0.0736,-0.0529],[-0.0564,-0.0801,-0.0443],[-0.0306,-0.0777,-0.0512],[-0.0148,-0.1192,-0.0148],[-0.0554,-0.0823,-0.044]];
  static TRAY = { x: .02, z: .47, psi: 38, lean: 36, knee: 27, roll: -87, pole: 5 };       // at the tray, x against the tip of the lying marker
  static RUB = { x: .02, z: .53, psi: 45, lean: 35, knee: 26, pole: 6 };                 // the same for the eraser
  static CAP = { p: [-.012, 1.26, .335], az: 14.5, el: 22.4, R: 27.3, L: 317.9, pole: [24, 37] };   // marker before the chest while the cap goes on or off, in his own frame
  static ease(x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 + x * (6 * x - 15)); }
  static bell(x) { return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2; }

  constructor(walker, P) {
    const T = THREE, me = this, w = this.w = walker.walk, V = () => new T.Vector3(), Q = () => new T.Quaternion(); this.W = walker; this.P = P; this.rig = walker.rig; this.L = P.limbs; this.state = null; this.t = 0; this.wish = null; this.done = false; this.onchange = null; this.log = [];
    this.v = Array.from({ length: 16 }, V); this.q = Array.from({ length: 10 }, Q); this.B = new T.Matrix4(); this.Bq = Q(); this.theta = 0; this.N = w.NO; this.O = new Float64Array(this.N); this.x0 = new Float64Array(this.N); this.v0 = new Float64Array(this.N);
    this.arm = Object.fromEntries(['L', 'R'].map(k => [k, { k, seg: null, t: 0, T: 1, W: V(), Q: Q(), pole: V(), bend: new Float64Array(15), vW: V(), dW: V(), dv: V(), dq: V(), dp: V(), db: new Float64Array(15), up: V(), o: { W: V(), Q: Q(), pole: V(), bend: new Float64Array(15), free: 0 } }]));
    this.g = {}; for (const n in Writer.GRIP) { const G = Writer.GRIP[n]; this.g[n] = { p: new T.Vector3(...G.at), q: new T.Quaternion(...G.q), i: new T.Quaternion(...G.q).invert(), bend: G.bend }; }
    this.b = {}; for (const n of ['x', 'z', 'psi', 'lean', 'turn', 'drop', 'knee', 'side', 'hy', 'hp']) this.b[n] = { x: 0, v: 0 }; this.want = { x: 0, z: 0, psi: 0, lean: 0, turn: 0, knee: 6, side: 0 }; this.look = V(); this.at = V(); this.feet = [0, 1].map(() => ({ air: false, t: 0, T: 1, a: [0, 0, 0], b: [0, 0, 0] })); this.eye = [0, 0];
    // hooks: only on these objects, the classes stay as they are
    const up = w.update, steer = w.steer, to = w.walkTo, stop = w.stop, drive = walker.steer, grabbed = walker.grabbed, wearing = walker.wearing, tick = walker.tick, eyes = walker.eyes, toggle = P.wear && P.wear.toggle, send = this.rig.upload;
    w.update = dt => { if (me.busy) me.body(dt); else up.call(w, dt); };
    w.steer = (x, z, fast) => { if (!me.state || me.own) return steer.call(w, x, z, fast); if (x || z) { me.wish = [x, z, fast]; me.stop(); if (!me.state) steer.call(w, x, z, fast); } else if (me.state === 'go') { me.state = null; steer.call(w, x, z, fast); } else me.wish = null; };
    w.walkTo = (...a) => { if (!me.state || me.own) return to.apply(w, a); me.wish = a; me.stop(); return me.state ? { x: a[0], z: a[1] } : to.apply(w, a); }; w.stop = () => { if (!me.busy) stop.call(w); };
    walker.steer = (x, z, fast) => { if (me.busy && !x && !z) { me.wish = null; walker.held = null; walker.down = walker.aimed = false; walker.idle = 0; return; } drive.call(walker, x, z, fast); };
    walker.grabbed = () => { me.lose(); grabbed.call(walker); }; walker.wearing = dt => { wearing.call(walker, dt); if (me.state || me.arm.L.seg || me.arm.R.seg) me.arms(dt); }; walker.eyes = dt => { if (me.state && me.state !== 'go') me.see(dt); else eyes.call(walker, dt); };
    walker.tick = dt => { if (me.state || me.fall || me.arm.L.seg || me.arm.R.seg) me.tick(dt); tick.call(walker, dt); }; if (toggle) P.wear.toggle = (on, own) => { if (me.state && me.state !== 'go') { me.glasses = on; return P.wear.g.on; } return toggle.call(P.wear, on, own); };   // the glasses wait until his hand is free
    this.rig.upload = () => { send.call(this.rig); if (me.state || me.flying) me.carry(); };
  }
  /** He is posed from here (not by the walk). */
  get busy() { return this.state === 'work'; }
  // ------------------------------------------------ orders
  /** Goes to the board and writes. If there is text on it already he wipes it first. false: not possible now. */
  start(board = this.board) {
    const W = this.W, w = this.w; if (!board || this.state || W.state === 'pull' || W.free || this.P.wear && this.P.wear.stage || W.dance && W.dance.on && (W.dance.stop(true), false)) return false; if (board !== this.board) this.adopt(board); this.place(); const wipe = this.written, m = this.marker.position, x = wipe ? this.eraser.position.x - Writer.RUB.x + .05 : m.x + .06, S = [Math.max(-.45, Math.min(.60, x)), .68], p = this.world(this.v[0].set(S[0], 0, S[1])), a = [p.x, p.z, this.theta + Math.PI + 30 * Math.PI / 180];
    this.wiping = wipe; this.done = false; this.wish = null; this.state = 'go'; this.t = 0; this.own = true; const r = W.walkTo(a[0], a[1], a[2]); this.own = false; if (!r) { this.state = null; return false; } this.goal = [r.x, r.z]; this.change(); return true;
  }
  /** Breaks off as a person does: pen off the board, cap on, back into the tray; then he is free. At once when his hands are empty. */
  stop() {
    if (!this.state || this.leaving) return; if (this.state !== 'work') { const go = this.state === 'go', d = this.wish; this.state = null; this.free(); this.change(); if (go && !d) this.w.stop(); return; }
    this.leaving = true; if (!this.tool) { this.release(); return; } if (this.now && /^(down|open|cap2)/.test(this.now.n) && !this.wiping) { this.list = this.list.slice(0, this.list.findIndex(s => s.n === 'open') + 1); return; } this.play(this.tool === 'eraser' ? this.backEraser() : this.back(true));
  }
  change() { if (this.onchange) this.onchange(this.state); }
  // ------------------------------------------------ the board
  place() { const g = this.board.group; g.updateWorldMatrix(true, false); this.B.copy(g.matrixWorld); this.B.decompose(this.v[0], this.Bq, this.v[1]); this.v[0].set(0, 0, 1).applyQuaternion(this.Bq); this.theta = Math.atan2(this.v[0].x, this.v[0].z); this.Bi = this.B.clone().invert(); this.Bqi = this.Bq.clone().invert(); }
  world(p) { return p.applyMatrix4(this.B); }
  adopt(board) {
    const T = THREE; this.board = board; this.marker = board.marker.group; this.marker.scale.set(1, 1, 1); this.cap = board.marker.cap; this.home = { p: board.marker.rest.position.clone(), q: board.marker.rest.quaternion.clone() }; this.written = false; this.tool = null; this.capOn = true; this.place();
    // the eraser is part of the frame: its triangles become a thing of their own
    const g = board.frame.geometry, P = g.attributes.position, I = g.index.array, y = Board.TRAY.y, inside = i => { const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); return X > -.4305 && X < -.2895 && Y > y - .0005 && Y < y + .0325 && Z > .0135 && Z < .0685; }, own = [], rest = []; for (let i = 0; i < I.length; i += 3) (inside(I[i]) && inside(I[i + 1]) && inside(I[i + 2]) ? own : rest).push(I[i], I[i + 1], I[i + 2]);
    const ids = [...new Set(own)], at = new Map(ids.map((v, i) => [v, i])), e = new T.BufferGeometry(); for (const n in g.attributes) { const a = g.attributes[n], s = a.itemSize, A = new a.array.constructor(ids.length * s); ids.forEach((v, i) => { for (let j = 0; j < s; j++) A[i * s + j] = a.array[v * s + j]; }); e.setAttribute(n, new T.BufferAttribute(A, s, a.normalized)); } e.setIndex(own.map(v => at.get(v))); const c = new T.Vector3(-.36, y + .016, .041); e.translate(-c.x, -c.y, -c.z);
    if (own.length) g.setIndex(rest); const m = this.eraser = new T.Mesh(e, board.frame.material); m.name = 'board:eraser'; m.castShadow = board.frame.castShadow; m.receiveShadow = board.frame.receiveShadow; m.position.copy(c); board.group.add(m); this.rubHome = { p: c.clone(), q: new T.Quaternion() };
    // what is wiped: a small picture, white where the ink stays
    const w = 192, h = 108, d = new Uint8Array(w * h * 4).fill(255), t = this.mask = new T.DataTexture(d, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; const k = board.ink.material, was = k.onBeforeCompile, key = k.customProgramCacheKey(), size = Board.SIZE;
    k.onBeforeCompile = s => { was(s); s.uniforms.wipe = { value: t }; s.fragmentShader = s.fragmentShader.replace('uniform float now;', 'uniform float now; uniform sampler2D wipe;').replace('#include <opaque_fragment>', `diffuseColor.a *= smoothstep(.25, .75, texture2D(wipe, vec2(vAt.x / ${size.w * 1000}. + .5, (vAt.y - ${size.centre * 1000}.) / ${size.h * 1000}. + .5)).r);\n#include <opaque_fragment>`); }; k.customProgramCacheKey = () => key + '-wipe'; k.needsUpdate = true; this.read();
  }
  /** The path of the pen, evened out for arm and body, and the changes of line. */
  read() {
    // a hand has a highest speed: where the pen of the board is quicker it takes a little longer. clock: seconds of his writing, tau: seconds of Board.pen
    const b = this.board, C = this.clocks = [0], v = Writer.SET.speed; { const m = Math.ceil(b.length * 240), p = Array.from({ length: m + 1 }, (_, i) => b.pen(Math.min(b.length, i / 240))), d = new Float64Array(m + 1), u = new Float64Array(m + 1), way = (i, j) => [0, 1, 2].map(e => p[j].p[e] - p[i].p[e]); for (let i = 1; i <= m; i++) d[i] = Math.hypot(...way(i - 1, i));
      for (let i = 0; i <= m; i++) { const x = way(Math.max(0, i - 2), i), y = way(i, Math.min(m, i + 2)), l = Math.hypot(...x), n = Math.hypot(...y), c = l * n > 1e-10 ? Math.acos(Math.max(-1, Math.min(1, (x[0] * y[0] + x[1] * y[1] + x[2] * y[2]) / (l * n)))) : 3; u[i] = Math.max(.06, Math.min(v[p[i].down ? 0 : 1], Math.sqrt(v[2] * (l + n) / 2 / Math.max(c, .02)))); } u[0] = u[m] = .06;
      for (let i = 1; i <= m; i++) u[i] = Math.min(u[i], Math.sqrt(u[i - 1] ** 2 + 2 * v[2] * d[i])); for (let i = m; i > 0; i--) u[i - 1] = Math.min(u[i - 1], Math.sqrt(u[i] ** 2 + 2 * v[2] * d[i])); let t = 0; for (let i = 1; i <= m; i++) C.push(t += Math.max(1 / 240, d[i] / ((u[i] + u[i - 1]) / 2))); this.span = t; }
    const at = tau => { const i = Math.max(0, Math.min(C.length - 1.001, tau * 240)), k = Math.floor(i); return C[k] + (C[k + 1] - C[k]) * (i - k); }, n = this.n = Math.ceil(this.span * 60) + 121, X = new Float32Array(n), Y = new Float32Array(n), s = (A, sg) => { const r = Math.ceil(sg * 150), o = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, m = 0; for (let j = -r; j <= r; j++) { const g = Math.exp(-((j / 60 / sg) ** 2) / 2); a += g * A[Math.max(0, Math.min(n - 1, i + j))]; m += g; } o[i] = a / m; } return o; };
    for (let i = 0; i < n; i++) { const p = b.pen(Math.max(0, this.tauAt(i / 60 - 1))).p; X[i] = p[0]; Y[i] = p[1]; } const S = Writer.SET; this.path = { x: s(X, S.smooth), y: s(Y, S.smooth), wx: s(X, S.wide), wy: s(Y, S.wide) };
    const q = b.strokes; this.lines = []; let from = 0; for (let i = 1; i <= q.length; i++) { const a = q[i - 1].points.at(-1), c = i < q.length ? q[i].points[0] : null; if (!c || Math.hypot(a[0] - c[0], a[1] - c[1]) > S.far) { const all = q.slice(from, i).flatMap(o => o.points), xs = all.map(p => p[0]), ys = all.map(p => p[1]); this.lines.push({ x0: Math.min(...xs), x1: Math.max(...xs), y: (Math.min(...ys) + Math.max(...ys)) / 2 + Board.SIZE.centre, t0: at(q[i - 1].t1), t1: c ? at(q[i].t0) : 1e9 }); from = i; } }
  }
  tauAt(t) { if (t <= 0) return t; const C = this.clocks; if (t >= this.span) return this.board.length; let a = 0, b = C.length - 1; while (a < b - 1) { const m = a + b >> 1; if (C[m] <= t) a = m; else b = m; } return (a + (t - C[a]) / (C[b] - C[a] || 1)) / 240; }
  smooth(A, t) { const x = Math.max(0, Math.min(this.n - 1.001, (t + 1) * 60)), i = Math.floor(x), f = x - i, a = A[Math.max(0, i - 1)], b = A[i], c = A[i + 1], d = A[Math.min(this.n - 1, i + 2)]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  // ------------------------------------------------ what follows what
  /** A list of parts: { n, T seconds, go() at its beginning, on(u, dt) in every moment, until() instead of T }. */
  play(list) { this.list = list; this.i = -1; this.next(); }
  next() { const s = this.now = this.list[++this.i]; this.u = 0; this.pt = 0; if (!s) return; this.log.push([+this.t.toFixed(2), s.n]); if (s.go) s.go(); }
  run(dt) { this.t += dt; const s = this.now; if (!s) return; this.pt += dt; const u = Math.min(1, this.pt / (s.T || 1)); if (s.on) s.on(u, dt); if (s !== this.now) return; if (s.until ? s.until() : this.pt >= s.T) this.next(); }
  whole() { return [...(this.wiping ? this.clean() : []), ...this.take(), ...this.script(), ...this.back(false), { n: 'leave', T: .01, go: () => this.present() }]; }
  stance(o) { Object.assign(this.want, { turn: 0, side: 0 }, o); }
  trayAt(p) { const t = Writer.TRAY; this.stance({ x: Math.max(-.45, Math.min(.60, p.x + t.x)), z: t.z, psi: t.psi, lean: t.lean, knee: t.knee, turn: 4 }); }
  take() {
    const T = THREE, m = this.marker, g = this.g; const lie = { p: new T.Vector3(), q: new T.Quaternion() };
    return [
      { n: 'come', go: () => { lie.p.copy(m.position); lie.q.copy(m.quaternion); this.trayAt(lie.p); if (!this.near(.20)) this.reach('R', .5, 'free'); this.eyeAt = () => this.look.copy(m.position); }, until: () => this.near(.20) },
      { n: 'reach', T: .80, go: () => { this.reach('R', .80, this.lying(lie, .075, -.24), [0, .05, .03]); this.reach('L', .9, 'free'); } },
      { n: 'down', T: .42, go: () => this.reach('R', .42, this.lying(lie, 0, -.20)) },
      { n: 'close', T: .17, go: () => this.reach('R', .17, this.lying(lie, 0, 0)) },
      { n: 'lift', T: .55, go: () => { this.hold('marker', 'R', 'pinch'); this.stance({ x: Writer.SET.go[0] + Writer.SET.go[1] * this.path.wx[0], z: .54, psi: 38, lean: 3, knee: 6 }); this.reach('R', .85, this.chest('R'), [0, .03, .02]); this.reach('L', 1.0, this.chest('L', .05, -.22), [.02, 0, .03]); this.eyeAt = () => this.look.copy(m.position); } },
      { n: 'turn', T: .50, on: u => { this.mix = Writer.ease(u); } },   // the marker goes over into the writing grip
      { n: 'cap', T: .26, go: () => this.reach('L', .26, this.chest('L', 0, -.16)) }, { n: 'cap1', T: .13, go: () => this.reach('L', .13, this.chest('L', 0, 0)) },
      { n: 'pull', T: .24, go: () => { this.catch(); this.reach('L', .24, this.chest('L', .055, 0)); } }
    ];
  }
  script() {
    const S = Writer.SET, b = this.board; return [
      { n: 'raise', T: .62, go: () => { this.clock = this.tau = -.30; this.pace = 1; this.mix = 1; this.lineAt = 0; this.follow(0); this.reach('L', .85, this.idle()); this.reach('R', .62, this.writing(), [0, 0, .04]); this.eyeAt = () => this.look.copy(this.tip); }, until: () => this.pt > .62 && this.arm.R.miss <= 0 && Math.abs(this.b.x.x - this.want.x) < .10 },
      { n: 'write', until: () => this.clock >= this.span, on: (u, dt) => {
        const l = this.lines[this.lineAt], gap = l && this.clock >= l.t0; let r = 1; if (gap) { r = Math.min(1, (l.t1 - l.t0) / S.line) * (.40 + 1.2 * (this.gap || 0)); if (this.clock >= l.t1) { this.lineAt++; r = 1; } } this.pace = (this.pace ?? 1) + ((this.far > .94 ? .12 : this.far > .89 ? .4 : 1) - (this.pace ?? 1)) * (1 - Math.exp(-dt * 25)); this.clock = Math.min(this.span, this.clock + dt * r * this.pace); this.tau = this.tauAt(this.clock); this.gap = gap && l.t1 < 1e8 ? (this.clock - l.t0) / (l.t1 - l.t0) : 0;
        b.show(this.tau); this.written = true; this.follow(this.clock); this.eyeAt = this.gap > 0 && this.gap < .55 ? () => this.look.set((l.x0 + l.x1) / 2 - .1, l.y, 0) : () => this.look.copy(this.tip); } }
    ];
  }
  /** The body goes with the pen. */
  follow(t) {
    const S = Writer.SET, P = this.path, x = this.smooth(P.wx, t + S.lead), y = this.smooth(P.wy, t + S.lead * .5), h = this.table(y); const now = this.smooth(P.x, t); const l = this.lines[this.lineAt], next = l && t > l.t0 - .10 && l.t1 < 1e8 ? this.smooth(P.x, l.t1 + .25) : null; this.stance({ x: next !== null ? S.go[0] + S.go[1] * next : Math.max(now - .06, Math.min(now + .28, S.go[0] + S.go[1] * x)), z: h[2], psi: h[3], lean: h[0], knee: h[1] });
    const ahead = S.go[0] + S.go[1] * this.smooth(P.wx, t) - this.b.x.x; this.want.turn = Math.max(-8, Math.min(14, 5 - ahead * 40)); this.want.side = Math.max(-3, Math.min(3, ahead * 12));   // the shoulders reach before the feet do
  }
  table(y) { const H = Writer.SET.high, i = y < H[1][0] ? 0 : 1, f = Math.max(0, Math.min(1, (y - H[i][0]) / (H[i + 1][0] - H[i][0]))), e = f * f * (3 - 2 * f), o = this.tb || (this.tb = [0, 0, 0, 0]); for (let j = 0; j < 4; j++) o[j] = H[i][j + 1] + (H[i + 1][j + 1] - H[i][j + 1]) * e; return o; }
  /** Cap on, marker into the tray. quick: he was called away. */
  back(quick) {
    const T = THREE, f = quick ? .72 : 1, lie = { p: new T.Vector3(), q: this.home.q.clone() }, on = this.capOn, R = this.tool === 'marker', caps = quick && on ? [] : [
      { n: 'off', T: quick ? .02 : .75, go: () => { if (!quick) { this.reach('R', .75, this.writing(true), [0, 0, .04]); const l = this.lines; this.eyeAt = () => this.look.set(-.05, 1.36 + .12 * Math.cos(this.pt * 4), 0); this.want.x = Math.min(this.want.x + .08, .58); this.want.lean = 4; this.want.knee = 6; } } },
      { n: 'join', T: .52 * f, go: () => { const x = this.b.x.x; this.stance({ x: this.want.x, z: Math.max(.50, this.want.z), psi: 38, lean: 3, knee: 6 }); this.reach('R', .52 * f, this.chest('R'), [0, 0, .04]); this.reach('L', .50 * f, this.chest('L', .055, 0, true)); this.eyeAt = () => this.look.copy(this.marker.position); } },
      { n: 'cap2', T: .17, go: () => this.reach('L', .17, this.chest('L', 0, 0, true)) }, { n: 'cap3', T: .07, go: () => { this.capOn = true; this.reach('L', .14, this.chest('L', .004, -.2)); } }]; return [...caps,
      { n: 'over', T: .62 * f, go: () => { this.capOn = true; lie.p.copy(this.slot(quick)); this.trayAt(lie.p); this.reach('L', .8, 'free'); this.reach('R', .66 * f, this.lying(lie, .055, 0), [0, .02, .03]); this.eyeAt = () => this.look.copy(lie.p); }, on: u => { if (this.mix > 0) this.mix = Math.min(this.mix, 1 - Writer.ease(u * 1.15)); } },
      { n: 'down2', T: .30 * f, go: () => { this.mix = 0; this.reach('R', .30 * f, this.lying(lie, 0, 0)); } },
      { n: 'open', T: .13, go: () => { this.drop(lie); this.reach('R', .13, this.lying(lie, 0, -.2)); } },
      ...(quick ? [] : [{ n: 'away', T: .30, go: () => { this.reach('R', .30, this.lying(lie, .10, -.22)); } }, { n: 'clear', T: .22, go: () => this.reach('R', .24, this.lying(lie, .17, -.10)) }]), { n: 'free', T: .01, go: () => { if (this.leaving) this.release(); } }];
  }
  /** Free place in the tray for the marker: where it was, or, when he is in a hurry, the nearest one. */
  slot(quick) { const h = this.home.p, x = this.b.x.x, o = [[h.x, h.z], [-.265, .040], [-.075, .060]]; if (!quick) return this.v[14].copy(h); let b = o[0], m = 9; for (const s of o) { const e = Math.abs(s[0] - x) + (s === o[0] ? 0 : .12); if (e < m) { m = e; b = s; } } return this.v[14].set(b[0], h.y, b[1]); }
  near(d) { return Math.abs(this.b.x.x - this.want.x) < d; }
  // ---- wiping
  clean() {
    const T = THREE, e = this.eraser, lie = { p: new T.Vector3(), q: new T.Quaternion() }, S = Writer.SET.wipe, R = Writer.RUB, x0 = Math.min(...this.lines.map(l => l.x0)) - .03, x1 = Math.max(...this.lines.map(l => l.x1)) + .03, n = S.rows.length, long = (x1 - x0) / S.speed; const to = p => this.stance({ x: Math.max(-.40, p.x - R.x), z: R.z, psi: R.psi, lean: R.lean, knee: R.knee });
    this.rub = { x0, x1, u: 0 }; return [
      { n: 'reachE', T: .85, go: () => { lie.p.copy(e.position); lie.q.copy(e.quaternion); to(lie.p); this.eyeAt = () => this.look.copy(e.position); this.reach('R', .85, this.box(lie, .08, -.14), [0, .04, .03]); this.reach('L', .9, 'free'); } },
      { n: 'downE', T: .36, go: () => this.reach('R', .36, this.box(lie, 0, -.12)) }, { n: 'closeE', T: .16, go: () => this.reach('R', .16, this.box(lie, 0, 0)) },
      { n: 'liftE', T: .85, go: () => { this.hold('eraser', 'R', 'eraser'); this.rub.u = 0; this.track(); this.reach('R', .85, this.wiper(), [0, 0, .23]); this.eyeAt = () => this.look.copy(e.position); }, on: () => this.track() },
      { n: 'wipe', until: () => this.rub.u >= 1, on: (u, dt) => { const r = this.rub, v = r.u, ex = this.eraser.position.x - this.b.x.x, a = Math.min(this.far > .92 ? .10 : this.far > .80 ? .45 : 1, this.sweepWay() > 0 ? Math.max(.12, Math.min(1, (.17 - ex) / .18)) : 1); r.pace = (r.pace || 0) + (a - (r.pace || 0)) * (1 - Math.exp(-dt * 14)); r.u = Math.min(1, v + dt * r.pace / (n * long)); this.track(); this.paint(v, r.u); } }, { n: 'clean', T: .01, go: () => { this.board.show(-1); this.mask.image.data.fill(255); this.mask.needsUpdate = true; this.written = false; } }, ...this.backEraser()];
  }
  /** Middle of the eraser on the board at the share u of the wiping: wide strokes there and back in one line. */
  sweep(u, o) { const S = Writer.SET.wipe, r = this.rub, n = S.rows.length, x = Math.max(0, Math.min(n - 1e-6, u * n)), i = Math.floor(x), f = x - i, s = .5 - .5 * Math.cos(Math.PI * f), k = s * .75 + f * .25, y = j => S.rows[Math.max(0, Math.min(n - 1, j))], up = f > .86 ? Writer.ease((f - .86) / .28) : f < .14 ? Writer.ease((f + .14) / .28) - 1 : 0; o.x = r.x0 + (r.x1 - r.x0) * (i % 2 ? 1 - k : k); o.y = Board.SIZE.centre + y(i) + (up > 0 ? (y(i + 1) - y(i)) * up : (y(i) - y(i - 1)) * up) + S.wave * Math.sin(u * n * Math.PI * 5) * Math.sin(Math.PI * f); o.z = 0; return o; }
  /** 1: the stroke goes to the right, away from his arm. */
  sweepWay() { const n = Writer.SET.wipe.rows.length; return Math.floor(Math.min(n - 1e-6, this.rub.u * n)) % 2 ? -1 : 1; }
  track() { const S = Writer.SET.wipe, at = this.sweep(this.rub.u, this.v[13]).x, p = this.sweep(Math.min(1, this.rub.u + .07), this.v[13]); this.stance({ x: Math.max(at + .02, Math.min(at + .24, p.x * .78 + S.off)), z: S.z, psi: S.psi, lean: this.row(S.lean, p.y), knee: this.row(S.knee, p.y), turn: 5 }); }
  paint(a, b) { const D = this.mask.image.data, w = 192, h = 108, S = Board.SIZE, p = this.v[13], n = 6; for (let i = 0; i <= n; i++) { this.sweep(a + (b - a) * i / n, p); const t = this.row(Writer.SET.wipe.tilt, p.y) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), X = (p.x / S.w + .5) * w, Y = ((p.y - S.centre) / S.h + .5) * h; for (let y = Math.max(0, Y - 13 | 0); y < Math.min(h, Y + 13); y++) for (let x = Math.max(0, X - 13 | 0); x < Math.min(w, X + 13); x++) { const dx = (x + .5 - X) / w * S.w, dy = (y + .5 - Y) / h * S.h; if (Math.abs(dx * c + dy * s) < .102 && Math.abs(-dx * s + dy * c) < .046) D[(y * w + x) * 4] = 0; } } this.mask.needsUpdate = true; }
  backEraser() {
    const T = THREE, lie = { p: new T.Vector3(), q: this.rubHome.q.clone() }, R = Writer.RUB; return [
      { n: 'backE', go: () => { lie.p.copy(this.rubHome.p); if (this.leaving && this.b.x.x > .15) lie.p.x = -.18; this.stance({ x: lie.p.x - R.x, z: R.z, psi: R.psi, lean: R.lean, knee: R.knee * .7 }); if (!this.near(.20)) this.reach('R', .6, this.carried(), [0, 0, .11]); this.eyeAt = () => this.look.copy(lie.p); }, until: () => this.near(.20) },
      { n: 'overE', T: .66, go: () => { this.want.knee = R.knee; this.reach('R', .66, this.box(lie, .05, 0), [0, .02, .06]); } },
      { n: 'downE2', T: .28, go: () => this.reach('R', .28, this.box(lie, 0, 0)) }, { n: 'openE', T: .13, go: () => { this.drop(lie); this.reach('R', .13, this.box(lie, 0, -.14)); } }, { n: 'upE', T: .26, go: () => { if (this.leaving) this.release(); else this.reach('R', .26, this.box(lie, .13, -.14)); } }];
  }
  // ------------------------------------------------ ways of the hands: each returns a target that is asked again in every moment, in the world
  /** Turn of a marker with its axis along a and the roll that belongs to a grip. */
  axis(a, roll, out) { return out.setFromUnitVectors(this.v[15].set(0, 1, 0), a).multiply(this.q[9].setFromAxisAngle(this.v[15], roll * Math.PI / 180)); }
  /** Hand for a thing at p, q (world) and a grip; rel: where the thing really sits in the hand. */
  grasp(o, g, p, q, rel) { o.Q.copy(q).multiply(g.i); o.W.copy(rel || g.p).applyQuaternion(o.Q).negate().add(p); return o; }
  elbow(o, k, deg, turn = 0) { const s = k === 'L' ? 1 : -1, a = deg * Math.PI / 180, y = this.w.D[3] + turn; return o.pole.set(s * Math.sin(a), -Math.cos(a), -.35).applyAxisAngle(this.v[15].set(0, 1, 0), y); }
  bends(o, b, open = 0) { for (let i = 0; i < 15; i++) o.bend[i] = b[i] + (i % 3 ? open * .5 : open) * (i < 3 ? 1.1 : 1); o.free = 0; }
  gripBend(i) { const g = this.g, m = this.mix || 0; return g.pinch.bend[i] + (g.write.bend[i] - g.pinch.bend[i]) * m; }
  /** At a marker in the tray, up metres over it. */
  lying(lie, up, open) { const a = new THREE.Vector3(); return o => { const t = Writer.TRAY, p = this.v[0].copy(lie.p), g = this.g.pinch; p.y += up; p.z += up * .45; this.world(p); a.set(0, 1, 0).applyQuaternion(lie.q); this.grasp(o, g, p, this.axis(a, t.roll, this.q[0]).premultiply(this.Bq)); this.elbow(o, 'R', t.pole); this.bends(o, g.bend, open); }; }
  box(lie, up, open) { return o => { const g = this.g.eraser, p = this.v[0].copy(lie.p); p.y += up; p.z += up * .2; this.world(p); this.q[0].copy(this.Bq).multiply(lie.q).multiply(this.q[1].set(0, 1, 0, 0)); this.grasp(o, g, p, this.q[0]); this.elbow(o, 'R', Writer.RUB.pole); this.bends(o, g.bend, open); }; }
  /** Value of a list of three for the height y: low, middle, high row. */
  row(A, y) { const h = Math.max(0, Math.min(2, (y - Board.SIZE.centre + .145) / .18)), i = h < 1 ? 0 : 1; return A[i] + (A[i + 1] - A[i]) * (h - i); }
  wiper() { const X = new THREE.Vector3(1, 0, 0), S = Writer.SET.wipe; return o => { const g = this.g.eraser, p = this.sweep(this.rub.u, this.v[0]); p.z = .0165; this.q[0].setFromAxisAngle(this.v[15].set(0, 0, 1), this.row(S.tilt, p.y) * Math.PI / 180).multiply(this.q[1].setFromAxisAngle(X, Math.PI / 2)); const pole = this.row(S.pole, p.y); this.world(p); this.q[0].premultiply(this.Bq); this.grasp(o, g, p, this.q[0]); this.elbow(o, 'R', pole); this.bends(o, g.bend, 0); }; }
  /** The eraser before his belly while he steps. */
  carried() { const d = new THREE.Vector3(), n = new THREE.Vector3(); return o => { const D = this.w.D, u = this.v[15].set(0, 1, 0); o.W.set(-.21, 1.10 - this.b.drop.x + .006 * Math.sin(this.t * 2), .27).applyAxisAngle(u, D[3]); o.W.x += D[0]; o.W.z += D[2]; d.set(.30, -.15, .9).applyAxisAngle(u, D[3]); n.set(-.45, .85, .1).applyAxisAngle(u, D[3]); this.L.hand('R', d, n, o.Q); this.elbow(o, 'R', 20); this.bends(o, this.g.eraser.bend, 0); }; }
  /** Before his chest: the marker lies across, the left hand at the cap. off: metres the left hand is away along the axis; held: the cap is in the left hand. */
  chest(k, off = 0, open = 0, held = false) {
    const C = Writer.CAP, D = Math.PI / 180, a = new THREE.Vector3(), g = this.g; return o => { const d = this.w.D, y = d[3], up = this.v[15]; a.set(-Math.cos(C.az * D) * Math.cos(C.el * D), Math.sin(C.el * D), -Math.sin(C.az * D) * Math.cos(C.el * D)); this.axis(a, k === 'R' ? C.R : C.L, this.q[0]).premultiply(this.q[1].setFromAxisAngle(up.set(0, 1, 0), y)); a.applyAxisAngle(up, y); const p = this.v[0].set(...C.p).applyAxisAngle(up.set(0, 1, 0), y); p.x += d[0]; p.z += d[2]; p.y -= this.b.drop.x * .8; const w = this.t * 1.9; p.y += .003 * Math.sin(w);
      if (k === 'R') { this.grasp(o, g.write, p, this.q[0]); for (let i = 0; i < 15; i++) o.bend[i] = this.gripBend(i) - .10 * Math.sin(Math.PI * (this.mix || 0)) * (i < 9 ? 1 : 0); o.free = 0; }
      else { p.addScaledVector(a, -off); if (held) { const c = this.capRel; this.q[0].copy(this.Bq).multiply(this.marker.quaternion); p.copy(this.marker.position); this.world(p).addScaledVector(a.set(0, 1, 0).applyQuaternion(this.q[0]), -off); o.Q.copy(this.q[0]).multiply(this.q[1].copy(c.q).invert()); o.W.copy(c.p).applyQuaternion(o.Q).negate().add(p); } else this.grasp(o, g.cap, p, this.q[0]); this.bends(o, g.cap.bend, open); }
      this.elbow(o, k, C.pole[k === 'R' ? 0 : 1]); };
  }
  /** The left hand with the cap, forearm before the belly; lower when he bends down. */
  idle() { const dir = new THREE.Vector3(), n = new THREE.Vector3(); return o => { const d = this.w.D, y = d[3], up = this.v[15].set(0, 1, 0), low = Math.min(1, this.b.lean.x / 14), t = this.t; o.W.set(.205 + .008 * Math.sin(t * .7), 1.075 + .05 * low + .010 * Math.sin(t * .53 + 1), .215 + .03 * low + .010 * Math.sin(t * .41)).applyAxisAngle(up, y); o.W.x += d[0]; o.W.z += d[2]; o.W.y -= this.b.drop.x; dir.set(-.42, -.22 - .08 * low + .05 * Math.sin(t * .6), .85).applyAxisAngle(up, y); n.set(.72, .66, .12).applyAxisAngle(up, y); this.elbow(o, 'L', 22); this.L.elbow('L', this.L.shoulder('L', this.v[2]), this.v[3].copy(o.W), o.pole, this.v[4]); dir.multiplyScalar(.25).add(this.v[5].copy(o.W).sub(this.v[4]).normalize()); this.L.hand('L', dir, n, o.Q); this.bends(o, this.g.cap.bend, .02 * Math.sin(t * .8)); }; }
  /** The pen on the board. The arm carries the evened path, wrist and fingers the rest; the tip itself is exact. off: taken back from the board. */
  writing(off = false) {
    const S = Writer.SET, a = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), l = new THREE.Vector3(), rel = new THREE.Vector3(), D = Math.PI / 180; this.tip = this.tip || new THREE.Vector3(); this.flex = 0;
    return o => {
      const b = this.board, t = this.clock, n = b.pen(Math.max(-.3, this.tau)), g = this.g, P = this.path, p = this.tip.set(...n.p), mx = this.smooth(P.x, t), my = this.smooth(P.y, t); if (this.gap > 0) p.z += .022 * Writer.bell(this.gap); if (off) { p.x += .10; p.y -= .08; p.z += .13; }
      const h = Math.max(0, Math.min(2, my < 1.37 ? (my - 1.14) / .23 : 1 + (my - 1.37) / .23)), i = h < 1 ? 0 : 1, f = h - i, e = f * f * (3 - 2 * f), at = A => A[i] + (A[i + 1] - A[i]) * e, az = at(S.pen.az) * D, el = at(S.pen.el) * D; a.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); this.axis(a, at(S.pen.roll), this.q[0]); o.Q.copy(this.q[0]).multiply(g.write.i);
      // fingers push and pull the marker
      r.set(n.p[0] - mx, n.p[1] - my, 0); if (off) r.set(0, 0, 0); u.copy(g.push.p).sub(g.pull.p).multiplyScalar(.5).applyQuaternion(o.Q).setZ(0); const d = this.flex = Math.tanh(r.dot(u) / Math.max(1e-6, u.lengthSq()) * S.fingers); this.pen(d, rel); r.addScaledVector(u, -d);
      // the hand turns at the wrist
      l.copy(rel).applyQuaternion(o.Q); const m = r.length(); if (m > 1e-5) { const L = l.length(), ax = u.crossVectors(l, r).normalize(); o.Q.premultiply(this.q[1].setFromAxisAngle(ax, Math.min(.22, m * S.wrist / L))); }
      this.rest(o.Q, rel, p); this.world(this.v[0].copy(p)); o.Q.premultiply(this.Bq); o.W.copy(rel).applyQuaternion(o.Q).negate().add(this.v[0]); this.elbow(o, 'R', at(S.pen.pole)); const F = d > 0 ? g.push.bend : g.pull.bend, k = Math.abs(d); for (let i = 0; i < 15; i++) o.bend[i] = g.write.bend[i] + (F[i] - g.write.bend[i]) * k; o.free = 0;
    };
  }
  /** The side of the hand rests on the board: where it would go in, the hand tips over the point of the pen until it only touches. */
  rest(Q, rel, tip) {
    const H = Writer.SIDE, v = this.v[6], m = this.v[7]; for (let n = 0; n < 3; n++) { let W = 0, z = 0, low = 9; m.set(0, 0, 0); for (const p of H) { v.set(p[0], p[1], p[2]).sub(rel).applyQuaternion(Q); const w = Math.exp(-(v.z + tip.z) * 500); W += w; m.addScaledVector(v, w); low = Math.min(low, v.z + tip.z); } m.divideScalar(W); const s = .0015, up = s * Math.log1p(Math.exp(Math.max(-30, Math.min(30, (.0005 - low) / s)))); if (up < 1e-5) return; const l = Math.hypot(m.x, m.y); if (l < .01) return; v.set(m.y / l, -m.x / l, 0); Q.premultiply(this.q[1].setFromAxisAngle(v, Math.min(.35, up / l))); }
  }
  /** Where the marker sits in the hand for the push d of the fingers, -1..1. */
  pen(d, p, q) { const g = this.g, F = d > 0 ? g.push : g.pull, k = Math.abs(d); p.copy(g.write.p).lerp(F.p, k); if (q) q.copy(g.write.q).slerp(F.q, k); return p; }
  // ------------------------------------------------ the arms
  /** A new target for a hand: what is between it and the hand fades in T seconds, with the speed the hand has. up: a detour in board space. */
  reach(k, T, f, up) {
    const A = this.arm[k], id = this.rig.id, r = this.rig; if (!A.seg) { A.now = null; A.W.copy(r.pos[id['hand' + k]]); A.Q.copy(r.rot[id['hand' + k]]); this.polar(k, A.pole); A.vW.set(0, 0, 0); if (this.P.motion) A.vW.copy(this.P.motion[id['hand' + k]].v); for (let i = 0; i < 15; i++) A.bend[i] = r.loose[k].bend[i]; }
    A.seg = f; A.t = 0; A.T = T; A.fresh = true; A.up.set(...(up || [0, 0, 0])).applyQuaternion(this.Bq); }
  /** Frame of the forearm when the hand is at W: hands turn against it on their way, not against the room. */
  fore(k, W, pole, out) { const L = this.L; L.elbow(k, L.shoulder(k, this.v[8]), this.v[9].copy(W), pole, this.v[10]); const f = this.v[11].copy(this.v[9]).sub(this.v[10]).normalize(), c = this.v[12].copy(this.v[9]).sub(this.v[8]).cross(pole).normalize(), a = this.v[9].crossVectors(c, f); return out.setFromRotationMatrix((this.fm || (this.fm = new THREE.Matrix4())).makeBasis(f, a, c)); }
  /** The hand in line with the forearm. */
  straight(k) { const N = this.sn || (this.sn = {}); return N[k] || (N[k] = new THREE.Quaternion().setFromUnitVectors(this.L.len[k].rh.clone().normalize(), new THREE.Vector3(1, 0, 0))); }
  /** Turn of a hand against its forearm as twist about the forearm (returned) and bend of the wrist (out). Mixed separately, or the wrist would bend sideways on the way. */
  split(k, W, pole, Q, out) { this.fore(k, W, pole, out).invert().multiply(Q).multiply(this.q[1].copy(this.straight(k)).invert()); let a = 2 * Math.atan2(out.x, out.w); out.premultiply(this.q[1].setFromAxisAngle(this.v[12].set(1, 0, 0), -a)); return a; }
  polar(k, out) { const r = this.rig, id = r.id, S = r.pos[id['upper' + k]], u = this.v[12].copy(r.pos[id['hand' + k]]).sub(S).normalize(); out.copy(r.pos[id['fore' + k]]).sub(S); out.addScaledVector(u, -out.dot(u)); if (out.lengthSq() < 1e-6) out.set(0, -1, 0); return out.normalize(); }
  target(A) { const o = A.o, k = A.k, r = this.rig, id = r.id; if (A.seg === 'free') { o.W.copy(r.pos[id['hand' + k]]); o.Q.copy(r.rot[id['hand' + k]]); this.polar(k, o.pole); o.free = 1; for (let i = 0; i < 15; i++) o.bend[i] = r.loose[k].bend[i]; } else A.seg(o); return o; }
  arms(dt) {
    for (const k of ['R', 'L']) {
      const A = this.arm[k]; if (!A.seg) continue; if (A.seg === 'free') { this.loose(A, dt); continue; } const o = this.target(A), S = Settle; if (A.fresh) { A.fresh = false; A.dW.copy(A.W).sub(o.W); A.dv.copy(A.vW).clampLength(0, 2.2); if (o.free) A.dv.set(0, 0, 0); A.dt = this.split(k, A.W, A.pole, A.Q, this.q[2]); A.dt = Walk.wrap(A.dt - this.split(k, o.W, o.pole, o.Q, this.q[3])); S.log(this.q[2].multiply(this.q[3].invert()), A.dq); A.dp.copy(A.pole).sub(o.pole); for (let i = 0; i < 15; i++) A.db[i] = A.bend[i] - o.bend[i]; }
      A.t += dt; const x = Math.min(1, A.t / A.T), f = 1 - Writer.ease(x), tv = Math.min(A.T, .30), g = tv * Settle.glide(A.t / tv), W = this.v[1].copy(o.W).addScaledVector(A.dW, f).addScaledVector(A.dv, g).addScaledVector(A.up, Writer.bell(x)), fr = 1 - Writer.ease(Math.min(1, x * 1.2)), n = Settle.exp(this.v[2].copy(A.dq).multiplyScalar(fr), this.q[2]); if (x < 1 || !o.free) {
        A.vW.lerp(this.v[3].copy(W).sub(A.W).divideScalar(dt), .5); A.W.copy(W); A.pole.copy(o.pole).addScaledVector(A.dp, f).normalize(); if (x < 1) { const a = this.split(k, o.W, o.pole, o.Q, this.q[3]) + A.dt * fr; this.fore(k, W, A.pole, A.Q).multiply(this.q[4].setFromAxisAngle(this.v[12].set(1, 0, 0), a)).multiply(n).multiply(this.q[3]).multiply(this.straight(k)); } else A.Q.copy(o.Q); for (let i = 0; i < 15; i++) A.bend[i] = o.bend[i] + A.db[i] * f; if (o.free && x >= 1) continue;
        if (k === 'R') { const l = this.L.len.R; this.far = this.L.shoulder('R', this.v[3]).distanceTo(W) / (l.a + l.f); } A.miss = this.L.arm(k, W, this.q[4].copy(A.Q), A.pole); A.soft = x < 1 ? Math.min(1 - x * x * x, (A.soft || 0) + dt * 5) : 0; if (x < 1) this.soft(k, A.soft); this.keep(A); }
    }
    if (this.nodding) this.bow(dt);
  }
  /** Remembers the joints of an arm as they were drawn. */
  keep(A) { const r = this.rig, id = r.id; let j = id['clav' + A.k]; A.now = A.now || [0, 1, 2].map(() => new THREE.Quaternion()); ['upper', 'fore', 'hand'].forEach((n, i) => { const b = id[n + A.k]; A.now[i].copy(r.rot[j]).invert().multiply(r.rot[b]); j = b; }); }
  /** The arm goes back to what the walk or a dance does with it: what is left of the old joints fades. No elbow to find, so nothing can flip. */
  loose(A, dt) {
    const r = this.rig, id = r.id, k = A.k, B = ['upper' + k, 'fore' + k, 'hand' + k].map(n => id[n]), p = id['clav' + k], l = (i, j, o) => o.copy(r.rot[j]).invert().multiply(r.rot[i]); if (!A.off) { A.off = [0, 1, 2].map(() => new THREE.Vector3()); }
    if (A.fresh) { A.fresh = false; for (let i = 0; i < 3; i++) Settle.log(this.q[2].copy(A.now ? A.now[i] : l(B[i], i ? B[i - 1] : p, this.q[4])).multiply(l(B[i], i ? B[i - 1] : p, this.q[3]).invert()), A.off[i]); for (let i = 0; i < 15; i++) A.db[i] = A.bend[i] - r.loose[k].bend[i]; }
    A.t += dt; const f = 1 - Writer.ease(A.t / A.T); if (f <= 0) { A.seg = null; A.now = null; return; } const T = B.map((b, i) => l(b, i ? B[i - 1] : p, this.q[4 + i])); A.now = A.now || [0, 1, 2].map(() => new THREE.Quaternion()); for (let i = 0; i < 3; i++) { const j = i ? B[i - 1] : p; A.now[i].copy(Settle.exp(this.v[2].copy(A.off[i]).multiplyScalar(f), this.q[2])).multiply(T[i]); r.rot[B[i]].copy(r.rot[j]).multiply(A.now[i]); r.pos[B[i]].copy(r.off[B[i]]).applyQuaternion(r.rot[j]).add(r.pos[j]); }
    for (let i = 0; i < 15; i++) A.bend[i] = r.loose[k].bend[i] + A.db[i] * f; A.vW.lerp(this.v[3].copy(r.pos[B[2]]).sub(A.W).divideScalar(dt), .5); A.W.copy(r.pos[B[2]]); A.Q.copy(r.rot[B[2]]); this.polar(k, A.pole);
  }
  /** On the way from one place to another the hand stays in line with the forearm. */
  soft(k, share) { const L = this.L, r = this.rig, id = r.id, Q = r.rot[id['hand' + k]], f = this.v[5].copy(r.pos[id['hand' + k]]).sub(r.pos[id['fore' + k]]).normalize(), h = this.v[6].copy(L.len[k].rh).normalize().applyQuaternion(Q), e = Limbs.over(h.angleTo(f) * 180 / Math.PI, -999, 42, 14) * share; if (e > .05) Q.premultiply(this.q[5].setFromAxisAngle(h.cross(f).normalize(), e * Math.PI / 180)); }
  /** Things in the hands: hold() takes one where it lies, nothing jumps; the small difference to the grip fades. */
  hold(tool, k, g) { this.tool = tool; this.mix = 0; const o = tool === 'marker' ? this.marker : this.eraser, r = this.rig, i = r.id['hand' + k], q = this.rel = { q: new THREE.Quaternion(), p: new THREE.Vector3(), t: this.t, g }; const Q = this.q[5].copy(r.rot[i]).invert(); q.p.copy(this.world(this.v[4].copy(o.position))).sub(r.pos[i]).applyQuaternion(Q); q.q.copy(Q).multiply(this.Bq).multiply(o.quaternion); const n = this.g[g].q; q.roll = this.rollOf(q.q, n); q.write = tool === 'marker' ? this.rollOf(q.q, this.g.write.q) : 0; }
  /** Turn about its own axis that brings the thing nearest to the grip. */
  rollOf(q, n) { const d = this.q[6].copy(n).invert().multiply(q); return 2 * Math.atan2(d.y, d.w); }
  catch() { const r = this.rig, i = r.id.handL, m = this.marker, Q = this.q[5].copy(r.rot[i]).invert(); this.capOn = false; this.capRel = { p: this.world(this.v[4].copy(m.position)).sub(r.pos[i]).applyQuaternion(Q).clone(), q: Q.clone().multiply(this.Bq).multiply(m.quaternion), t: this.t }; }
  drop(lie) { const o = this.tool === 'marker' ? this.marker : this.eraser; this.tool = null; this.fall = { o, p: o.position.clone(), q: o.quaternion.clone(), to: { p: lie.p.clone(), q: lie.q.clone() }, t: 0, T: .10, h: 0 }; if (o === this.marker) { const d = this.q[6].copy(lie.q).invert().multiply(o.quaternion), a = 2 * Math.atan2(d.y, d.w); this.fall.to.q.multiply(this.q[7].setFromAxisAngle(this.v[15].set(0, 1, 0), a)); } }
  /** After every pose, also the corrected one: marker, cap and eraser go where the hands are. */
  carry() {
    const r = this.rig, F = this.fall; if (F) { if (this.ticked) this.ticked = false; else F.t += 1 / 60; const x = Writer.ease(F.t / F.T); F.o.position.lerpVectors(F.p, F.to.p, x); F.o.position.y += F.h * 4 * x * (1 - x); F.o.quaternion.copy(F.q).slerp(F.to.q, x); if (F.t >= F.T) { this.fall = null; if (!this.state) this.flying = false; } }
    if (this.tool) { const c = this.rel, i = r.id.handR, p = this.v[5], q = this.q[5], Y = this.v[15].set(0, 1, 0), left = 1 - Writer.ease((this.t - c.t) / .30), o = this.tool === 'marker' ? this.marker : this.eraser;
      if (this.tool === 'marker') { const m = this.mix || 0, a = this.q[6], b = this.q[7]; a.copy(this.g.pinch.q).multiply(this.q[8].setFromAxisAngle(Y, c.roll)); this.pen(this.now && /write|raise/.test(this.now.n) ? this.flex || 0 : 0, p, b); b.multiply(this.q[8].setFromAxisAngle(Y, c.write)); q.copy(a).slerp(b, m); p.multiplyScalar(m).addScaledVector(this.g.pinch.p, 1 - m); if (m > 0 && m < 1) { const y = this.v[6].set(0, .045, 0); p.sub(y.clone().applyQuaternion(q)); const A = y.clone().applyQuaternion(a).add(this.g.pinch.p), B = y.clone().applyQuaternion(b).add(this.pen(0, this.v[7])); p.copy(A.lerp(B, m)).sub(y.applyQuaternion(q)); } }   // while it turns in the fingers the place between them stays
      else { p.copy(this.g.eraser.p); q.copy(this.g.eraser.q).multiply(this.q[8].set(0, 1, 0, 0)); if (q.dot(c.q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); if (Math.abs(q.dot(c.q)) < .8) q.multiply(this.q[8]); }
      if (left > 0) { p.lerp(c.p, left); q.slerp(c.q, left); } p.applyQuaternion(r.rot[i]).add(r.pos[i]); q.premultiply(r.rot[i]); o.position.copy(p).applyMatrix4(this.Bi); o.quaternion.copy(this.Bqi).multiply(q); }
    const cap = this.cap; if (cap) if (this.capOn || !this.capRel) { cap.position.set(0, 0, 0); cap.quaternion.identity(); } else { const c = this.capRel, i = r.id.handL, M = this.q[5].copy(this.Bq).multiply(this.marker.quaternion).invert(); cap.position.copy(c.p).applyQuaternion(r.rot[i]).add(r.pos[i]).sub(this.world(this.v[6].copy(this.marker.position))).applyQuaternion(M); cap.quaternion.copy(M).multiply(r.rot[i]).multiply(c.q); }
  }
  // ------------------------------------------------ the body
  /** Takes the pose over from the walk, with its speed. */
  seize() {
    const w = this.w, D = w.D; if (w.state !== 'stand') { w.live(w.u); for (let k = 0; k < 2; k++) { const L = w.leg[k], A = L.A, F = w.foot[k], o = 4 + Walk.J * 3, s = w.sole; F[0] = A[0]; F[1] = A[2]; F[2] = L.yaw; Walk.edge(L, L.p, L.p < 0, s); F[0] -= L.dx * s.f; F[1] -= L.dz * s.f; D[o + k] = L.p > 0 ? L.p < .08 ? Math.sqrt(L.p * .32) : L.p + .08 : L.p; D[o + 2 + k] = Math.max(0, L.A[1] - s.y); w.land[k] = 1; } }
    D[3] -= w.dy; w.dy = 0; w.state = 'stand'; w.mode = 'idle'; w.path = w.goal = null; w.u = 0; w.v = 0; this.state = 'work'; this.age = 0; this.leaving = false; this.t = 0; this.cool = 0; this.last = 1; this.gap = 0; for (const f of this.feet) f.air = false; for (const k of ['L', 'R']) { this.arm[k].seg = null; }
    const p = this.v[0].set(D[0], 0, D[2]).applyMatrix4(this.Bi), b = this.b; for (const n in b) b[n].x = b[n].v = 0; b.x.x = p.x; b.z.x = p.z; b.psi.x = Walk.wrap(D[3] - this.theta - Math.PI) * 180 / Math.PI; Object.assign(this.want, { x: p.x, z: p.z, psi: b.psi.x }); this.look.copy(this.marker.position); this.eyeAt = () => this.look.copy(this.marker.position); this.at.copy(this.look);
    this.pose(0); for (let i = 0; i < this.N; i++) { let d = D[i] - this.O[i]; if (i === 3) d = Walk.wrap(d); this.x0[i] = d; this.v0[i] = Math.max(-4, Math.min(4, w.V[i])); } this.h0 = [w.head, w.nod]; this.play(this.whole()); this.change();
  }
  spring(s, to, k, dt) { const x = s.x - to, c = s.v + k * x, e = Math.exp(-k * dt); s.x = to + (x + c * dt) * e; s.v = (s.v - k * c * dt) * e; return s.x; }
  print(k, out) { const a = this.want, p = this.v[8].set(a.x, 0, a.z).applyMatrix4(this.B), y = this.theta + Math.PI + a.psi * Math.PI / 180; return this.w.print([p.x, p.z, y], k, Writer.SET.step.wide, out); }
  /** Small steps: the foot on the side he goes to first, then the other one comes after. */
  steps(dt) {
    const S = Writer.SET.step, w = this.w, F = this.feet, G = this.G || (this.G = [[0, 0, 0], [0, 0, 0]]); this.cool -= dt; for (let k = 0; k < 2; k++) this.print(k, G[k]);
    const e = [0, 1].map(k => Math.hypot(w.foot[k][0] - G[k][0], w.foot[k][1] - G[k][1]) + .18 * Math.abs(Walk.wrap(w.foot[k][2] - G[k][2]))); if (!F[0].air && !F[1].air && this.cool <= 0) {
      const most = Math.max(...e); this.calm = most > S.tidy ? (this.calm || 0) + dt : 0; if (most > S.near || this.calm > .45 || this.pair && e[1 - this.last] > S.tidy) {
        const y = w.D[3], rx = -Math.cos(y), rz = Math.sin(y), dx = (G[0][0] + G[1][0] - w.foot[0][0] - w.foot[1][0]) / 2, dz = (G[0][1] + G[1][1] - w.foot[0][1] - w.foot[1][1]) / 2, side = dx * rx + dz * rz; let k = this.pair ? 1 - this.last : Math.abs(side) > .04 ? side > 0 ? 1 : 0 : e[0] > e[1] ? 0 : 1; if (e[k] < .02) k = 1 - k;
        const f = F[k], A = w.foot[k], B = G[k], d = Math.hypot(B[0] - A[0], B[1] - A[1]), m = Math.min(1, S.most / (d || 1)); f.air = true; f.t = 0; for (let i = 0; i < 3; i++) f.a[i] = A[i]; f.b[0] = A[0] + (B[0] - A[0]) * m; f.b[1] = A[1] + (B[1] - A[1]) * m; f.b[2] = A[2] + Walk.wrap(B[2] - A[2]); f.T = (S.time[0] + S.time[1] * d * m) * (this.now && this.now.n === 'wipe' ? .82 : 1); f.up = S.high * Math.min(1, .5 + d * m * 3); this.pair = !this.pair; this.last = k; this.calm = 0;
      }
    }
    for (let k = 0; k < 2; k++) { const f = F[k]; f.h = f.p = 0; if (!f.air) continue; f.t += dt; const x = Math.min(1, f.t / f.T), s = Writer.ease((x - .07) / .86); for (let i = 0; i < 3; i++) w.foot[k][i] = f.a[i] + (f.b[i] - f.a[i]) * s; f.h = f.up * Writer.bell(x); f.p = -.17 * Writer.bell(Math.min(1, x * 1.25)); if (x >= 1) { f.air = false; f.h = f.p = 0; this.cool = .04; } }
  }
  /** Channels of the walk for this moment: O. */
  pose(dt) {
    const w = this.w, O = this.O, b = this.b, a = this.want, D = Math.PI / 180, F = w.foot, W = Walk, o = 4 + W.J * 3, t = this.t; w.k *= Math.exp(-dt * 6); w.loose *= Math.exp(-dt * 6); w.lv = 0; w.evaluate(0, O);
    // hips: between the feet, a little ahead of them on the way to where he wants to be, over the foot that stands
    const m = this.v[9].set(O[0], 0, O[2]).applyMatrix4(this.Bi), air = this.feet[0].air ? 1 : this.feet[1].air ? -1 : 0, y0 = O[3], cl = (x, l) => Math.max(-l, Math.min(l, x)); let tx = m.x + cl(a.x - m.x, .085), tz = m.z + cl(a.z - m.z, .07); tx += air * .022 * Math.cos(b.psi.x * D); if (dt) { this.spring(b.x, tx, 7.5, dt); this.spring(b.z, tz, 7.5, dt); this.spring(b.psi, Math.max(-20, Math.min(70, a.psi)), 5.5, dt); for (const n of ['lean', 'side']) this.spring(b[n], a[n], 4.2, dt); this.spring(b.knee, a.knee, 4.2, dt); this.spring(b.turn, a.turn, 5, dt); }
    const p = this.world(this.v[9].set(b.x.x, 0, b.z.x)), yaw = this.theta + Math.PI + b.psi.x * D, half = O[3] + W.wrap(yaw - O[3]) * .6, tw = W.wrap(yaw - half); O[3] = half; const le = b.lean.x * D, back = le * .16; O[0] = p.x - Math.sin(half) * back; O[2] = p.z - Math.cos(half) * back;
    O[4] += le * .42; { const y = this.tall(b.knee.x * D); b.drop.x = O[1] - y; O[1] = y; } const tu = tw + b.turn.x * D, si = b.side.x * D, br = Math.sin(t * 1.3) * .006; for (const [i, q] of [[1, .18], [2, .20], [3, .20]]) { O[4 + i * 3] += le * q; O[5 + i * 3] += tu / 3 + br * .4; O[6 + i * 3] += si / 3 + .004 * Math.sin(t * .77 + i); }
    // the shoulder blade goes with a raised or a far hand
    const R = this.arm.R; if (R.seg && R.seg !== 'free') { const S = this.rig.pos[this.rig.id.clavR], up = Math.max(0, Math.min(1, (R.W.y - 1.30) / .35)), far = Math.max(0, Math.min(1, (Math.hypot(R.W.x - S.x, R.W.z - S.z) - .30) / .25)); this.blade = this.blade || [{ x: 0, v: 0 }, { x: 0, v: 0 }]; if (dt) { this.spring(this.blade[0], up, 6, dt); this.spring(this.blade[1], far, 6, dt); } } else if (this.blade && dt) for (const s of this.blade) this.spring(s, 0, 6, dt); if (this.blade) { O[4 + 32] -= this.blade[0].x * .10; O[4 + 31] += this.blade[1].x * .14; }
    for (let k = 0; k < 2; k++) { O[o + k] = this.feet[k].p || 0; O[o + 2 + k] = this.feet[k].h || 0; } return O;
  }
  /** Height of the hips at which the more stretched leg has its knee bent by a (radians); the hips tilt a little (at most 2.5 degrees, the spine takes it back) so that both knees bend alike. */
  tall(a) {
    const w = this.w, O = this.O, t = w.a, W = Walk, h = O[3] / 2, both = () => { W.exp(t[0], O[4], O[5], O[6]); W.mul(t[1], w.base[0], t[0]); t[2][0] = t[2][2] = 0; t[2][1] = Math.sin(h); t[2][3] = Math.cos(h); W.mul(t[5], t[2], t[1]); return [0, 1].map(k => { const L = w.leg[k]; w.ankle(k, this.feet[k].p || 0, this.feet[k].h || 0); W.rot(t[4], t[5], L.hip[0], L.hip[1], L.hip[2]); const dx = O[0] + t[4][0] - L.A[0], dz = O[2] + t[4][2] - L.A[2]; return L.A[1] - t[4][1] + Math.sqrt(Math.max(.3, L.l1 * L.l1 + L.l2 * L.l2 + 2 * L.l1 * L.l2 * Math.cos(a) - dx * dx - dz * dz)); }); }; let y = both(); const r = .044 * Math.tanh((y[0] - y[1]) * 110); O[6] += r; for (let i = 1; i < 4; i++) O[6 + i * 3] -= r / 3; y = both(); const d = y[0] - y[1];
    return (y[0] + y[1] - Math.sqrt(d * d + 9e-6)) / 2;
  }
  body(dt) {
    const w = this.w, D = w.D, V = w.V, N = this.N; w.t += dt; this.age += dt; this.W.idle = this.W.still = 0; w.dy = w.ln = 0; w.fy = NaN; { const e = Math.exp(-dt * 6); w.lean *= e; w.bent *= e; } this.run(dt); if (!this.busy) { w.update(dt); return; } this.steps(dt); this.pose(dt); this.gaze(dt);
    const T = .6, f = Walk.fade(this.age / T), tv = .35, g = tv * Walk.glide(this.age / tv), O = this.O; for (let i = 0; i < N; i++) { const n = O[i] + this.x0[i] * f + this.v0[i] * g, d = n - D[i]; V[i] = (i === 3 ? Walk.wrap(d) : d) / dt; D[i] = n; } for (const k of [N - 2, N - 1]) D[k] = Math.max(0, D[k]);
    w.head = this.h0[0] * f; w.nod = this.h0[1] * f; w.hv = w.nv = w.hg = w.lead = 0; w.phi[0] = D[0]; w.phi[1] = D[2]; w.phi[2] = D[3]; w.land[0] = w.land[1] = 1; w.dt = dt; w.compose(); w.dt = 0;
  }
  /** Head and neck towards the point he looks at; the eyes do the rest. */
  gaze(dt) {
    const r = this.rig, O = this.O, D = Math.PI / 180; if (this.eyeAt) this.eyeAt(); this.at.lerp(this.look, 1 - Math.exp(-dt * 9)); const h = this.v[10].copy(r.pos[r.id.head]); h.y += .07; const p = this.world(this.v[11].copy(this.at)).sub(h), chest = O[3] + O[5 + 3] + O[5 + 6] + O[5 + 9], lean = O[4] + O[4 + 3] + O[4 + 6] + O[4 + 9];
    const y = Math.max(-52 * D, Math.min(52 * D, Walk.wrap(Math.atan2(p.x, p.z) - chest))) * .80, x = Math.max(-.30, Math.min(.62, Math.atan2(-p.y, Math.hypot(p.x, p.z)) - lean)) * .72; this.spring(this.b.hy, y, 8, dt); this.spring(this.b.hp, x, 8, dt); const a = this.b.hy.x, b = this.b.hp.x; O[4 + 12] += b * .42; O[4 + 13] += a * .42; O[4 + 15] += b * .58; O[4 + 16] += a * .58; O[4 + 17] += .10 * a * Math.max(0, b) * 2;
  }
  see(dt) { const e = this.W.view.eyes, r = this.rig, i = r.id.head; if (!e) return; if (this.state === 'work' && this.eyeAt) this.eyeAt(); const h = this.v[10].set(0, .075, .07).applyQuaternion(r.rot[i]).add(r.pos[i]), p = (this.state === 'work' ? this.world(this.v[11].copy(this.look)) : this.v[11].copy(this.gazeAt || h)).sub(h).applyQuaternion(this.q[5].copy(r.rot[i]).invert()), y = Math.max(-.5, Math.min(.5, Math.atan2(p.x, p.z))), x = Math.max(-.48, Math.min(.30, Math.atan2(p.y, Math.hypot(p.x, p.z)))), k = 1 - Math.exp(-dt * 22), a = this.eye; if (e.fixed !== a) { a[0] = e.yaw || 0; a[1] = e.pitch || 0; e.fixed = a; } a[0] += (y - a[0]) * k; a[1] += (x - a[1]) * k; }
  // ------------------------------------------------ after the writing
  /** The walk has him again, from exactly this pose. */
  hand(T) { const { W, w } = this, [p, r] = W.moment(); this.state = 'hand'; w.begin(this.rig.pos, this.rig.rot, p, r, 1 / 240, T); w.fresh = false; w.D[3] = this.theta + Walk.wrap(w.D[3] - this.theta); for (const k of ['L', 'R']) this.arm[k].seg = null; }
  free(now) { this.nodding = null; this.w.look = null; for (const k of ['L', 'R']) if (now) this.arm[k].seg = null; else if (this.arm[k].seg) this.reach(k, .45, 'free'); const e = this.W.view.eyes; if (e && e.fixed === this.eye) e.fixed = undefined; if (this.glasses !== undefined) { const on = this.glasses; this.glasses = undefined; setTimeout(() => this.P.wear.toggle(on), 500); } if (this.fall) this.flying = true; }
  release() { const d = this.wish; this.hand(.55); this.wish = null; this.leaving = false; this.state = null; this.now = null; this.free(); this.change(); if (d) if (typeof d[2] === 'boolean' || d.length < 3) this.w.steer(...d); else this.w.walkTo(...d); }
  /** Half a step aside, turned to the one who watches; a nod and an open hand to the board. */
  present() {
    const S = Writer.SET.show, w = this.w; this.hand(.65); const p = this.world(this.v[0].set(S.x, 0, S.z)); this.own = true; { const c = this.W.view.camera, a = c ? Walk.wrap(Math.atan2(c.position.x - p.x, c.position.z - p.z) - this.theta) : 0; w.walkTo(p.x, p.z, this.theta + Math.max(-S.turn, Math.min(S.turn, a))); } this.own = false; this.state = 'show'; this.show = -1; this.now = null; this.done = true; this.change(); }
  viewer(o) { const h = this.rig.pos[this.rig.id.head], c = this.W.view.camera, y = this.theta, d = c && this.v[12].copy(c.position).sub(h), a = d && Math.abs(Walk.wrap(Math.atan2(d.x, d.z) - y)); return d && a < 1.1 && d.length() > .6 ? o.copy(c.position) : o.set(h.x + Math.sin(y) * 3, h.y - .05, h.z + Math.cos(y) * 3); }
  shown(dt) {
    const w = this.w; if (this.show < 0) { if (w.state === 'step') { this.gazeAt = null; w.look = null; } if (w.state === 'settle' && w.u > .15 || w.state === 'stand' && w.mode === 'idle') this.show = 0; this.show0 = true; if (this.show < 0) return; }
    const t = this.show, at = (a, f) => { if (t < a && t + dt >= a) f(); }, G = this.gazeAt || (this.gazeAt = new THREE.Vector3()), o = this.v[13]; this.W.idle = 0; if (t > .95 && t < 1.75) this.world(o.set(.15, 1.40, 0)); else this.viewer(o); if (this.show0) { G.copy(o); this.show0 = false; } G.lerp(o, 1 - Math.exp(-dt * 7)); w.look = G;
    if (t === 0) this.nodding = null; at(.35, () => { this.nodding = { t: 0, T: .75 }; }); at(.80, () => this.reach('R', .75, this.open(), [0, 0, .04])); at(2.35, () => this.reach('R', .95, 'free')); this.show += dt; if (this.show > 3.4) { this.state = null; this.free(); this.change(); }
  }
  /** Open right hand towards the board, palm up. */
  open() { const d = new THREE.Vector3(), n = new THREE.Vector3(), B = [.05, .10, .05, .06, .10, .10, .10, .14, .12, .16, .20, .14, .22, .24, .16]; return o => { const r = this.rig, c = r.pos[r.id.upperR], y = this.w.D[3], u = this.v[15].set(0, 1, 0), t = this.show; o.W.set(-.36, -.30 + .008 * Math.sin(t * 2), .24).applyAxisAngle(u, y).add(c); d.set(-.86, .12, .42).applyAxisAngle(u, y); n.set(.10, -.80, -.55).applyAxisAngle(u, y); this.L.hand('R', d, n, o.Q); this.elbow(o, 'R', 25); this.bends(o, B); }; }
  bow(dt) { const n = this.nodding, r = this.rig, id = r.id; n.t += dt; const x = n.t / n.T; if (x >= 1) { this.nodding = null; return; } const a = .20 * Writer.bell(Math.min(1, x)), y = this.w.D[3], ax = this.v[14].set(Math.cos(y), 0, -Math.sin(y)); for (const [b, k] of [['neck', .4], ['head', 1]]) r.rot[id[b]].premultiply(this.q[5].setFromAxisAngle(ax, a * k)); r.pos[id.head].copy(r.off[id.head]).applyQuaternion(r.rot[id.neck]).add(r.pos[id.neck]); }
  /** Somebody pulls him: what he holds goes back to the tray by itself, in a low bow. */
  lose(soft) {
    if (!this.state) return; if (this.tool) { const m = this.tool === 'marker', lie = m ? this.home : this.rubHome; this.drop(lie); this.fall.T = .45; this.fall.h = .10; } this.capOn = true; this.state = null; this.now = null; this.leaving = false; this.wish = null; this.free(!soft); this.change(); }
  // ------------------------------------------------ every moment
  tick(dt) {
    const w = this.w, W = this.W; if (this.fall) { this.fall.t += dt; this.ticked = true; } if (W.dance && W.dance.on && this.state) this.lose(true);   // a dance takes him over: the arms go over to it softly
    if (this.state === 'go') { this.t += dt; const d = Math.hypot(w.D[0] - this.goal[0], w.D[2] - this.goal[1]); if (d < .30 && (w.state === 'settle' && w.u > .1 || w.state === 'stand' && w.mode === 'idle')) this.seize(); else if (w.state === 'stand' && w.mode === 'idle' && this.t > .5) { this.state = null; this.change(); } return; }
    if (this.state === 'show') this.shown(dt);
    for (const k of ['L', 'R']) { const A = this.arm[k]; if (A.seg && A.seg !== 'free' || A.seg && A.t < A.T) { const s = this.rig.loose[k]; s.bend.set(A.bend); s.v.fill(0); s.sway = s.sv = 0; } }
  }
  step(dt) { this.W.rig.loosen(dt, this.W.ph && this.W.ph.grabs); }
}
if (typeof module !== 'undefined') module.exports = { Writer };
