// He sits down on the pouf (pouf.js), listens and gets up again. Works on top of walk.js the way dance.js does: it writes the same channels (Walk.D) and the same prints (Walk.foot), the bones are composed by Walk; the hands are led by the arm of limbs.js.
// The way down and up runs through a few poses; between them every channel is one curve with an even acceleration, that starts from the pose and speed he has. So any order can come at any moment. The course of the poses (how far the trunk goes forward, when the hips go back) follows recording 75_20 "low sit" of the CMU motion capture database, slowed down, with a hand for support.
// Own space of the pouf: middle of its foot on the floor, its front and his view are +Z, metres and radians.
class Sit {
  static SET = {
    front: .94, feet: .715,                  // metres from the middle of the pouf: where the walk brings him, where his ankles stand when he sits down
    pulled: .655,                            // ankles before he gets up
    wide: [.165, .16], toe: .17,             // half distance of the ankles while he sits (left, right), feet turned out
    down: 2.65, up: 2.05,                    // seconds
    seat: { z: -.012, y: .290, pp: -.60, sp: .20 },   // hips, their tilt (minus: leaning back), bend of the spine
    push: [.440, .400], rest: [.405, .150], // places of a hand on the pouf, to the side and forwards: for support, lying
    nod: .050, tap: .15,                     // radians: head on the beat, tip of the shoe
    look: 3.2                                // how fast he turns his head, 1/s
  };
  // ------------------------------------------------ one object for the page: Sit.make once, then Sit.start and Sit.stop
  static it = null;
  /** o: { mesh: from Pouf.build, place: { x, z, turn }, deck: [x, y, z] of what he looks at }. */
  static make(walker, player, o) { return Sit.it = new Sit(walker, player, o); }
  static start(place) { return !!Sit.it && Sit.it.start(place); }
  static stop() { if (Sit.it) Sit.it.stop(); }
  /** off, come, back, down, sit, up, out */
  static get state() { return Sit.it ? Sit.it.phase : 'off'; }
  static get busy() { return !!Sit.it && Sit.it.own; }
  constructor(walker, P, o = {}) {
    const T = THREE, w = this.w = walker.walk, me = this; this.W = walker; this.P = P; this.rig = walker.rig; this.L = P.limbs; this.phase = 'off'; this.pouf = null; this.t = 0; this.side = 1; this.want = this.after = null; this.N = w.NO + 3; this.seed = 7; this.beat = o.beat || null; this.viewer = o.viewer || (() => walker.view.camera.position); this.onchange = null;
    const F = n => new Float64Array(n); this.X = F(this.N); this.Vx = F(this.N); this.extra = F(3); this.extraV = F(3); this.fwd = w.leg.map(l => Float64Array.from(l.fwd)); this.O = F(w.NO); this.gain = 0; this.look = { y: 0, p: 0, vy: 0, vp: 0, ty: 0, tp: 0, left: 0, what: '' }; this.taps = [0, 0]; this.balls = [];
    this.arms = ['L', 'R'].map((k, i) => ({ k, s: i ? -1 : 1, to: null, t: 9, T: 1, W: new T.Vector3(), Q: new T.Quaternion(), pole: new T.Vector3(), W0: new T.Vector3(), V0: new T.Vector3(), R0: new T.Vector3(), turn: 0, lastW: new T.Vector3(), speed: new T.Vector3(), lift: 0, bend: .2, share: .56, goal: .56, live: false, fix: 0 }));
    this.move = [null, null]; this.v = Array.from({ length: 12 }, () => new T.Vector3()); this.q = Array.from({ length: 6 }, () => new T.Quaternion()); if (o.mesh) this.put(o.mesh, o.place); this.deck = o.deck || null;
    // ------------------------------------------------ what it hangs on
    const up = w.update, write = w.write, fingers = w.fingers, guard = w.guard, to = walker.walkTo, steer = walker.steer, stop = w.stop, ph = walker.ph;
    w.update = dt => { if (me.pouf && !me.own) me.press(dt); if (me.own) me.step(dt); else { up.call(w, dt); if (me.phase !== 'off') me.watch(dt); } };
    w.write = rig => { write.call(w, rig); if (me.own) me.hands(me.dt || 0); };
    w.fingers = now => { fingers.call(w, now); if (me.own) for (const A of me.arms) me.rig.loose[A.k].calm = A.bend; };
    w.guard = () => me.own ? false : guard.call(w);
    this.walkTo = (...a) => to.apply(walker, a); this.steer = (...a) => steer.apply(walker, a);
    walker.walkTo = (x, z, facing, fast, own) => { if (me.mine) return to.call(walker, x, z, facing, fast, own); if (me.own) { me.want = null; me.after = own ? () => walker.home() : () => walker.walkTo(x, z, facing, fast); me.stop(); return { x, z }; } me.drop(); return to.call(walker, x, z, facing, fast, own); };
    walker.steer = (x, z, fast) => { if (me.own) { walker.idle = 0; if (x || z) { me.want = [x, z, fast]; me.after = null; me.stop(); } else me.want = null; return; } if (x || z) me.drop(); return steer.call(walker, x, z, fast); };
    w.stop = () => { if (!me.own) stop.call(w); };
    if (ph) { const pick = ph.pick, wake = ph.wake; ph.pick = (...a) => me.own ? null : pick.apply(ph, a); ph.wake = () => { if (me.own) { me.stop(); return; } me.drop(); wake.call(ph); }; }   // the ragdoll knows no seat: while he sits he is not pulled, a shake makes him get up
  }
  get own() { return this.phase === 'down' || this.phase === 'sit' || this.phase === 'up'; }
  to(phase) { if (this.phase === phase) return; this.phase = phase; this.t = 0; if (this.onchange) this.onchange(phase); }
  // ------------------------------------------------ the pouf and its place
  put(mesh, place) { this.mesh = mesh; this.pouf = mesh.pouf; this.at(place || typeof Room !== 'undefined' && Room.at && Room.at('pouf') || { x: 3.70, z: -2.65, turn: 308 }); }
  at(p) {
    this.place = { x: p.x, z: p.z, turn: p.turn || 0 }; this.a = this.place.turn * Math.PI / 180; this.c = Math.cos(this.a); this.s = Math.sin(this.a); this.mesh.position.set(p.x, 0, p.z); this.mesh.rotation.y = this.a; this.mesh.updateMatrixWorld();
    const M = this.map = this.W.map, is = M.shapes.find(s => s.id === 'pouf'), shape = Pouf.shape(this.place); if (!is || JSON.stringify(is.poly) !== JSON.stringify(shape.poly)) { const S = M.S; Object.assign(M, new WalkMap([...M.shapes.filter(s => s.id !== 'pouf'), shape], { dock: M.dock, body: S.body, bound: S.bound, cell: S.cell })); }
  }
  out(x, z) { return [this.place.x + x * this.c + z * this.s, this.place.z - x * this.s + z * this.c]; }
  inn(X, Z) { const x = X - this.place.x, z = Z - this.place.z; return [x * this.c - z * this.s, x * this.s + z * this.c]; }
  world(v, dir = false) { const x = v.x, z = v.z; v.x = x * this.c + z * this.s; v.z = -x * this.s + z * this.c; if (!dir) { v.x += this.place.x; v.z += this.place.z; } return v; }
  // ------------------------------------------------ orders
  /** He goes to the pouf and sits down. false: not possible now (no pouf, or he is being pulled). Called while he gets up he sits down again. */
  start(place) {
    if (!this.pouf || this.W.state === 'pull') return false; if (this.phase === 'down' || this.phase === 'sit') { this.want = this.after = null; return true; } this.want = this.after = null; if (this.phase === 'up') { this.descend(); return true; } if (this.phase === 'back' || this.phase === 'come') return true; if (this.W.dance && this.W.dance.on) this.W.dance.stop(true);
    if (place) this.at(place); this.free(); const w = this.w, [px, pz] = this.inn(w.D[0], w.D[2]); this.side = px > 0 ? 1 : -1;   // the hand on the side he comes from reaches back
    const [x, z] = this.out(-w.fx, Sit.SET.front - w.fz); this.mine = true; const g = this.walkTo(x, z, this.a); this.mine = false; if (!g) return false; this.goal = [g.x, g.z]; this.to('come'); return true;
  }
  /** He gets up, from wherever he is on the way down. */
  stop() { if (this.phase === 'come' || this.phase === 'back') { this.drop(); this.w.stop(); return; } if (this.phase === 'down' || this.phase === 'sit') this.rise(); }
  drop() { if (this.phase === 'come' || this.phase === 'back' || this.phase === 'out') { this.w.look = null; this.free(); this.to('off'); } }
  /** The walking map again, as soon as he is clear of the pouf. */
  free() { this.w.map = this.map; }
  /** On the way there and away. */
  watch(dt) {
    const w = this.w, D = w.D, near = (p, r) => Math.hypot(w.phi[0] - p[0], w.phi[1] - p[1]) < r; this.t += dt; if (this.W.state !== 'walk') { this.phase === 'come' && this.W.state === 'gear' && this.t < 1 || this.drop(); return; }
    if (this.phase === 'come') {
      const d = Math.hypot(D[0] - this.goal[0], D[2] - this.goal[1]), turned = Math.abs(Walk.wrap(w.phi[2] - this.a)); if (d < .45 && w.state === 'step' && turned < 1.2) this.glance();
      if ((w.state === 'settle' || w.state === 'stand') && w.mode === 'idle') { if (near(this.goal, .12) && turned < .15) { w.map = null; w.walkTo(...this.out(-w.fx, Sit.SET.feet - w.fz)); this.to('back'); this.glance(); } else if (this.t > .5) { this.w.look = null; this.to('off'); } }
    } else if (this.phase === 'back') { this.glance(); if (w.mode === 'idle' && (w.state === 'stand' || w.state === 'settle' && w.u > .04)) this.descend(); else if (this.t > 5) this.drop(); }
    else if (this.phase === 'out') { if (this.map.free(w.phi[0], w.phi[1]) || w.state === 'stand' && w.mode === 'idle' && this.t > .3) { this.free(); this.to('off'); if (this.again) { const f = this.again; this.again = null; f(); } } }
  }
  /** Over the shoulder, to the seat. */
  glance() { const [x, z] = this.out(this.side * 1.0, .25); this.w.look = { x, y: .25, z }; }
  // ------------------------------------------------ poses
  /** A pose as channels. o: x, z, y, yaw of the hips; pp, roll: their tilt; sp, tw, si: bend, turn and side bend of the spine; gaze: how far down he looks; hy: turn of the head; arm: the arms while no hand is led; wide: knees apart, up: they point up. */
  pose(o) {
    const D = new Float64Array(this.N), n = this.w.NO, [X, Z] = this.out(o.x || 0, o.z), sp = o.sp || 0, tw = o.tw || 0, si = o.si || 0, a = this.w.D[3] + Walk.wrap(this.a - this.w.D[3]); D[0] = X; D[1] = o.y; D[2] = Z; D[3] = a + (o.yaw || 0); D[4] = o.pp; D[6] = o.roll || 0;
    [.30, .36, .34].forEach((k, j) => { D[7 + j * 3] = sp * k; D[8 + j * 3] = tw * k; D[9 + j * 3] = si * k; }); const nk = Math.max(-.95, Math.min(.75, (o.gaze || 0) - o.pp - sp)); D[16] = nk * .45; D[19] = nk * .55; D[17] = (o.hy || 0) * .42; D[20] = (o.hy || 0) * .58; D[18] = -si * .4; D[21] = -si * .2 + (o.hr || 0);
    (o.arm || [[0, 0, 0], [0, 0, 0]]).forEach(([f, s, b], i) => { const g = i ? -1 : 1, ax = this.w.axis[i], u = 25 + i * 12; D[u] = -f; D[u + 2] = (s - .10) * g; for (let e = 0; e < 3; e++) D[u + 3 + e] = b * ax[e]; }); if (o.clav) { D[24] = o.clav[0]; D[36] = -o.clav[1]; }
    D[n] = (o.wide || [0, 0])[0]; D[n + 1] = (o.wide || [0, 0])[1]; D[n + 2] = o.up || 0; return D;
  }
  /** Curves through poses at given times, every channel with an even acceleration; begins with the pose and speed he has. */
  plan(keys, times) {
    const N = this.N, n = keys.length, Y = [this.X.slice(), ...keys], t = [0, ...times], h = times.map((v, i) => v - t[i]), M = Y.map(() => new Float64Array(N)), c = new Float64Array(n + 1), v0 = this.Vx;
    for (let k = 0; k < N; k++) { // second derivatives of a cubic spline, clamped at both ends
      let b = 2 * h[0], r = 6 * ((Y[1][k] - Y[0][k]) / h[0] - Math.max(-6, Math.min(6, v0[k]))); c[0] = h[0] / b; M[0][k] = r / b; for (let i = 1; i <= n; i++) { const l = h[i - 1], m = i < n ? h[i] : 0; b = 2 * (l + m) - l * c[i - 1]; r = 6 * ((i < n ? (Y[i + 1][k] - Y[i][k]) / m : 0) - (Y[i][k] - Y[i - 1][k]) / l); c[i] = m / b; M[i][k] = (r - l * M[i - 1][k]) / b; } for (let i = n - 1; i >= 0; i--) M[i][k] -= c[i] * M[i + 1][k]; }
    this.way = { Y, t, h, M, T: t[n] }; this.tp = 0; this.gain = 0;
  }
  /** The planned pose at the time s, into this.X. */
  follow(s) { const { Y, t, h, M, T } = this.way, X = this.X, N = this.N; s = Math.min(s, T); let i = 0; while (i < h.length - 1 && s > t[i + 1]) i++; const g = h[i], a = (t[i + 1] - s) / g, b = 1 - a, p = (a * a * a - a) * g * g / 6, q = (b * b * b - b) * g * g / 6, A = Y[i], B = Y[i + 1], C = M[i], E = M[i + 1]; for (let k = 0; k < N; k++) X[k] = a * A[k] + b * B[k] + p * C[k] + q * E[k]; return X; }
  /** Takes pose and speed over from Walk. */
  take() {
    const w = this.w, n = w.NO, D = w.D; if (!this.own) { const h = w.head, a = w.nod, c = Walk.SET.head[1] / Walk.SET.head[0], add = (o, k, v) => { o[8] += h * k; }; for (const [o, y, p] of [[D, w.head, w.nod], [w.V, w.hv, w.nv]]) { for (const i of [8, 11, 14]) o[i] += y * c / 3; o[17] += y * (1 - c) * .42; o[20] += y * (1 - c) * .58; o[16] += p * .4; o[19] += p * .6; } w.head = w.hv = w.nod = w.nv = w.hg = w.lead = 0; w.look = null; this.extra.fill(0); this.extraV.fill(0); }
    for (let i = 0; i < n; i++) { this.X[i] = D[i]; this.Vx[i] = w.V[i]; } for (let i = 0; i < 3; i++) { this.X[n + i] = this.extra[i]; this.Vx[n + i] = this.extraV[i]; }
    w.state = 'stand'; w.mode = 'idle'; w.path = w.goal = null; w.u = 0; w.dy = w.ln = 0; w.fy = NaN; w.land[0] = w.land[1] = 1; w.arms = w.fresh = false;
  }
  /** Down from the height he has now. */
  descend() {
    const w = this.w, S = Sit.SET, up = this.phase === 'up'; this.take(); const y = this.X[1], z0 = this.inn(this.X[0], this.X[2])[1], s = this.side, a = S.seat, k = S.down / 2.65, U = (f, b) => s > 0 ? [f, b] : [b, f];   // U: the arm that reaches back, the other one
    const all = [
      [.42, this.pose({ z: z0 - .015, y: .950, pp: .15, sp: .12, gaze: .30, hy: s * .62, tw: s * .16, arm: U([.10, .02, .22], [.12, .02, .22]) })],
      [.95, this.pose({ z: .565, y: .800, pp: .48, sp: .34, gaze: .52, hy: s * .30, tw: s * .16, up: .10, wide: [.04, .04], arm: U([.42, .10, .30], [.75, .04, .55]) })],
      [1.42, this.pose({ z: .385, y: .590, pp: .70, sp: .46, gaze: .50, hy: s * .10, tw: s * .12, si: -s * .06, up: .45, wide: [.12, .12], arm: U([.50, .16, .40], [1.02, .03, .80]) })],
      [1.80, this.pose({ z: .195, y: .425, pp: .44, sp: .52, gaze: .40, tw: s * .06, si: -s * .05, up: .90, wide: [.20, .20], arm: U([.40, .16, .60], [.95, .03, .95]) })],
      [2.18, this.pose({ z: .090, y: .312, pp: -.06, sp: .42, gaze: .22, up: 1.15, wide: [.27, .27], arm: U([.30, .16, .70], [.80, .05, 1.0]) })],
      [2.70, this.pose({ z: a.z, y: a.y - .006, pp: a.pp * .94, sp: a.sp + .02, gaze: .05, up: 1.2, wide: [.32, .32], arm: U([.3, .2, .8], [.5, .1, 1.0]) })],
      [3.25, this.base = this.pose({ z: a.z, y: a.y, pp: a.pp, sp: a.sp, gaze: .05, up: 1.2, wide: [.32, .32], arm: U([.3, .2, .8], [.5, .1, 1.0]) })]
    ];
    const v = this.Vx[1], first = up ? all.findIndex(([, p]) => p[1] < y - .05) : 0, list = first < 0 ? all.slice(-1) : all.slice(first), lead = up ? Math.max(.42, .30 + Math.max(0, v) / 1.6, .30 + 1.5 * Math.abs(list[0][1][4] - this.X[4])) : list[0][0] * k, t0 = list[0][0] * k - lead; this.plan(list.map(l => l[1]), list.map(l => l[0] * k - t0)); this.off = t0; this.k = k; this.cues = [[1.20 * k, () => this.lead(s, 'push', .48, .04)], [1.70 * k, () => { this.arms[this.i(-s)].share = this.arms[this.i(-s)].goal = .56; this.lead(-s, 'thigh', .80, .15); }], [1.98 * k, () => this.lead(s, 'rest', 1.10, .08)], [2.45 * k, () => this.foot(this.i(-s), 'sit', .50)], [3.00 * k, () => this.foot(this.i(s), 'sit', .50)]].filter(c => c[0] > t0 - .25); this.to('down');
  }
  /** Up from the height he has now: from the seat with feet pulled in, trunk forward and a push of the hand; from half way simply back. */
  rise() {
    const w = this.w, S = Sit.SET; this.take(); const y = this.X[1], s = this.side, v = this.Vx[1], U = (f, b) => s > 0 ? [f, b] : [b, f], low = y < .47, F = low ? S.pulled : (this.inn(...w.foot[0])[1] + this.inn(...w.foot[1])[1]) / 2, k = S.up / 2.05;
    for (let i = 0; i < 2; i++) this.move[i] = low ? null : this.move[i]; const G = this.ends(F, low); const O = this.O; w.evaluate(0, O); const end = new Float64Array(this.N); end.set(O); end[3] = this.X[3] + Walk.wrap(O[3] - this.X[3]);
    const all = [
      [.46, this.pose({ z: .060, y: .302, pp: -.02, sp: .44, gaze: .38, up: 1.15, wide: [.26, .26], arm: U([.5, .1, .7], [1.05, .12, 1.0]) })],
      [.84, this.pose({ z: .135, y: .335, pp: .40, sp: .50, gaze: .46, up: .95, wide: [.20, .20], si: -s * .05, arm: U([.6, .1, .6], [1.42, .14, .72]) })],
      [1.18, this.pose({ z: F - .355, y: .505, pp: .62, sp: .46, gaze: .46, up: .60, wide: [.13, .13], si: -s * .04, arm: U([.7, .1, .5], [1.52, .20, .55]) })],
      [1.60, this.pose({ z: F - .125, y: .820, pp: .34, sp: .26, gaze: .30, up: .15, wide: [.04, .04], arm: U([.45, .05, .35], [.98, .24, .42]) })],
      [2.12, end]
    ];
    const first = low ? 0 : all.findIndex(([, p]) => p[1] > y + .05), list = first < 0 ? all.slice(-1) : all.slice(first), seated = low && this.X[4] < -.2, lead = low ? seated ? list[0][0] * k : .40 + Math.max(0, -v) / 2.2 : first < 0 ? .55 : .42 + Math.max(0, -v) / 1.8, t0 = list[0][0] * k - lead; this.plan(list.map(l => l[1]), list.map(l => l[0] * k - t0)); this.off = t0; this.k = k;
    this.cues = [[.02, () => { if (low) this.foot(this.i(s), 'pull', .36, F); }], [.20 * k, () => this.lead(s, 'push', .40, .05)], [.30 * k, () => { if (low) this.foot(this.i(-s), 'pull', .36, F); }], [.05 * k, () => { this.arms[this.i(-s)].goal = .72; }], [.34 * k, () => this.lead(-s, 'fk', .62, .07)], [1.02 * k, () => this.lead(s, 'fk', .75, .02)]]; if (!low) { this.cues = []; for (const A of this.arms) if (A.to && A.to !== 'fk') this.lead(A.s, 'fk', .55, .02); } else if (!seated) this.cues = this.cues.filter(c => c[0] < .1 || c[0] > t0 - .05 || (c[0] = t0 + .05)); this.to('up');
  }
  i(s) { return s > 0 ? 0 : 1; }
  /** Where he will stand: Walk's own place between the two feet as they will be. */
  ends(F, low) { const w = this.w, f = low ? [0, 1].map(k => { const [x, z] = this.out((k ? -1 : 1) * .135, F); return [x, z, this.X[3] + Walk.wrap(this.a - this.X[3]) + (k ? -1 : 1) * .10]; }) : w.foot.map(f => [...f]); const y = (f[0][2] + f[1][2]) / 2, c = Math.cos(y), n = Math.sin(y), keep = w.foot.map(f => [...f]); w.phi[2] = y; w.phi[0] = (f[0][0] + f[1][0]) / 2 - w.fx * c - w.fz * n; w.phi[1] = (f[0][1] + f[1][1]) / 2 + w.fx * n - w.fz * c; w.loose = w.lv = 0; w.k = w.kv = 0; w.foot[0] = f[0]; w.foot[1] = f[1]; w.evaluate(0, this.O); w.foot[0] = keep[0]; w.foot[1] = keep[1]; const O = this.O, ev = w.evaluate; w.evaluate = (u, o) => { o.set(O); w.evaluate = ev; return o; }; return f; }
  // ------------------------------------------------ feet: they stand still; a change of place is one small step
  foot(k, what, T, F) { const w = this.w, S = Sit.SET, g = k ? -1 : 1, from = [...w.foot[k]], a = from[2] + Walk.wrap(this.a - from[2]), [x, z] = what === 'pull' ? this.out(g * .135, F) : this.out(g * S.wide[k], S.feet + (k === this.i(this.side) ? .035 : -.005)); const to = [x, z, a + g * (what === 'pull' ? .10 : S.toe)]; this.move[k] = { from, to, t: 0, T, h: what === 'pull' ? .022 : .026 }; }
  steps(dt) { const w = this.w; this.high = this.high || [0, 0]; for (let k = 0; k < 2; k++) { const m = this.move[k]; this.high[k] = 0; if (!m) continue; m.t += dt; const x = Math.min(1, m.t / m.T), s = 1 - Walk.fade(x), h = Math.sin(Math.PI * x), F = w.foot[k]; for (let e = 0; e < 3; e++) F[e] = m.from[e] + (m.to[e] - m.from[e]) * s; this.high[k] = m.h * h * h; if (x >= 1) this.move[k] = null; } }
  // ------------------------------------------------ hands
  /** Leads the hand of the side s (1 left) to a new hold in T seconds, over a small bow. The hold lives (a thigh moves); what is left of the old place and speed fades. */
  lead(s, to, T, lift = .04) {
    const A = this.arms[this.i(s)]; if (A.to === to) return; A.to = to; A.t = 0; A.T = T; A.lift = lift; A.fresh = true; A.prev = null; if (to === 'push' || to === 'rest') { const S = Sit.SET, p = S[to], q = this.pouf.top(p[0] * s, p[1]) || { y: .34, n: [0, 1, 0] }; A.p = this.world(new THREE.Vector3(p[0] * s, q.y, p[1])); A.n = this.world(new THREE.Vector3(...q.n), true).normalize(); }
    { const id = this.rig.id, w = this.w, W = this.v[9]; if (to === 'thigh') this.hold(A, W, this.q[3], this.v[10]); else if (to === 'fk') { const i = id['hand' + A.k] * 3; W.set(w.P[i], w.P[i + 1], w.P[i + 2]); } if (to === 'thigh' || to === 'fk') A.prev = W.clone(); }
  }
  /** Angle from the direction a to b round the axis u, the short way. */
  static about(u, a, b) { const p = a.clone().addScaledVector(u, -a.dot(u)), q = b.clone().addScaledVector(u, -b.dot(u)); return p.lengthSq() < 1e-6 || q.lengthSq() < 1e-6 ? 0 : Math.atan2(p.clone().cross(q).dot(u), p.dot(q)); }
  /** The hold as it is now: wrist W, turn of the hand Q, direction of the elbow. */
  hold(A, W, Q, pole) {
    const { rig, L } = this, id = rig.id, k = A.k, s = A.s, [d, n, c, u] = this.v, R = L.len[k].rh.length();
    if (!A.to || A.to === 'fk') { W.copy(rig.pos[id['hand' + k]]); Q.copy(rig.rot[id['hand' + k]]); const S = rig.pos[id['upper' + k]], E = rig.pos[id['fore' + k]]; u.copy(W).sub(S).normalize(); pole.copy(E).sub(S); pole.addScaledVector(u, -pole.dot(u)); if (pole.length() < .01) pole.set(0, 0, -1); pole.normalize(); A.calm = .22; return; }
    if (A.to === 'thigh') { const h = rig.pos[id['thigh' + k]], e = rig.pos[id['shin' + k]], at = A.share; d.copy(e).sub(h); const l = d.length(); d.divideScalar(l); n.set(0, 1, 0); this.world(c.set(-s * .12, 0, 0), true); n.add(c).addScaledVector(d, -n.dot(d)).normalize(); c.copy(h).addScaledVector(d, l * at).addScaledVector(n, .135 - .055 * at + .034); u.crossVectors(n, d); d.addScaledVector(u, s * .45).normalize(); L.hand(k, d, n, Q); W.copy(c).addScaledVector(d, -R * .55).addScaledVector(n, .010); this.world(pole.set(s * .75, -.35, -.55), true); A.calm = .16; return; }
    n.copy(A.n); if (A.to === 'push') { this.world(d.set(s * .66, -.70, .20), true); A.calm = .20; this.world(pole.set(s * .55, .10, -.83), true); } else { this.world(d.set(s * .10, -.10, .99), true); A.calm = .24; this.world(pole.set(s * .55, -.70, -.45), true); }
    d.addScaledVector(n, -d.dot(n)).normalize(); if (A.to === 'push') { d.addScaledVector(n, -.36).normalize(); n.addScaledVector(d, -n.dot(d)).normalize(); } L.hand(k, d, n, Q); W.copy(A.p).addScaledVector(A.n, A.to === 'push' ? .050 : .036).addScaledVector(d, -R * .55);
  }
  hands(dt) {
    const { rig, L } = this, id = rig.id, [, , , , W, P, x, y] = this.v, [Q, R, r] = this.q; this.miss = this.miss || [0, 0];
    for (const A of this.arms) {
      const i = this.i(A.s); if (this.P.wear.stage && this.P.wear.k === A.k) { A.live = false; A.to = 'fk'; A.t = 9; A.seen = 0; A.soft = 0; continue; }   // that arm belongs to the glasses
      this.hold(A, W, Q, P); if (!A.seen) { A.lastW.copy(W); A.speed.set(0, 0, 0); A.W.copy(W); A.Q.copy(Q); A.pole.copy(P); A.seen = 1; }
      if (A.fresh) { A.fresh = false; A.soft0 = A.soft || 0; A.W0.copy(A.W).sub(A.prev || W); A.V0.copy(A.speed); if (A.prev && dt) A.V0.sub(y.copy(W).sub(A.prev).divideScalar(dt)); R.copy(A.Q).multiply(r.copy(Q).invert()); if (R.w < 0) R.set(-R.x, -R.y, -R.z, -R.w); { const l = Math.hypot(R.x, R.y, R.z), g = l < 1e-9 ? 2 : 2 * Math.atan2(l, R.w) / l; A.R0.set(R.x * g, R.y * g, R.z * g); } L.shoulder(A.k, y); A.turn = Sit.about(x.copy(W).add(A.W0).sub(y).normalize(), P, A.pole); }
      A.share += (A.goal - A.share) * (1 - Math.exp(-dt * 3.5)); A.t += dt; const q = A.t / A.T; if (q < 1) { const f = Walk.fade(q), h = Math.sin(Math.PI * q), g = Math.min(A.T, .4); W.addScaledVector(A.W0, f).addScaledVector(A.V0, g * Walk.glide(A.t / g)); W.y += A.lift * h * h; { const o = this.world(y.set(A.s * A.lift * .8 * h * h, 0, 0), true); W.add(o); } const a = A.R0.length() * f; if (a > 1e-6) Q.premultiply(R.setFromAxisAngle(y.copy(A.R0).normalize(), a)); L.shoulder(A.k, y); P.applyAxisAngle(y.subVectors(W, y).normalize(), A.turn * f); }
      if (dt) A.speed.copy(W).sub(A.lastW).divideScalar(dt); A.lastW.copy(W); A.bend += (A.calm - A.bend) * (1 - Math.exp(-dt * 6));
      if ((!A.to || A.to === 'fk') && q >= 1) { A.W.copy(W); A.Q.copy(Q); A.pole.copy(P); this.miss[i] = 0; A.soft = 0; continue; } A.W.copy(W); A.Q.copy(Q); A.pole.copy(P);
      { const g = q < 1 ? Walk.fade(q) : 0; A.soft = A.soft0 * g + (!A.to || A.to === 'fk' ? 0 : 1) * (1 - g); }   // reach and elbow are corrected as far as the hand holds on to something
      { const l = L.len[A.k], m = (l.a + l.f) * .985, a = (l.a + l.f) * .92; L.shoulder(A.k, y); x.subVectors(W, y); const e = x.length(); if (e > a) W.copy(y).addScaledVector(x, (a + (m - a) * (1 - Math.exp(-(e - a) / (m - a)))) / e); } this.L.keep(A, A.k, W, P, dt || 1 / 60); W.lerpVectors(A.W, W, A.soft); P.lerpVectors(A.pole, P, A.soft).normalize(); this.miss[i] = L.arm(A.k, y.copy(W), Q, P); this.arm3(A.k);
    }
  }
  /** Elbow, wrist and knuckles as drawn, for the pouf. */
  arm3(k) { const { rig } = this, id = rig.id, e = rig.pos[id['fore' + k]], w = rig.pos[id['hand' + k]], h = this.v[8].copy(this.L.len[k].rh).applyQuaternion(rig.rot[id['hand' + k]]).add(w); this.last = this.last || {}; this.last[k] = [e.x, e.y, e.z, w.x, w.y, w.z, h.x, h.y, h.z]; }
  // ------------------------------------------------ one moment
  rnd(a = 0, b = 1) { this.seed = (this.seed * 48271) % 2147483647; return a + (b - a) * this.seed / 2147483647; }
  heard() { return this.beat ? this.beat() : this.P.heard(); }
  step(dt) {
    const w = this.w, n = w.NO, D = w.D, V = w.V; if (this.W.dance && !this.W.dance.sits) { const d = this.W.dance, s = d.start; d.sits = true; d.start = id => { if (this.own) { this.want = this.after = null; this.stop(); return false; } this.drop(); return s.call(d, id); }; }
    this.dt = dt; this.t += dt; this.tp += dt; w.t += dt; this.W.idle = 0; this.W.still = 0; const e = Math.exp(-dt * 6); w.lean *= e; w.bent *= e; w.loose *= e; w.k *= e; w.dy = 0; w.fy = NaN;
    const old = this.old || (this.old = new Float64Array(this.N)); for (let i = 0; i < n; i++) old[i] = D[i]; for (let i = 0; i < 3; i++) old[n + i] = this.extra[i];
    if (this.cues) { const now = this.tp + this.off; this.cues = this.cues.filter(c => { if (c[0] > now) return true; c[1](); return false; }); } const X = this.follow(this.tp); this.gain = Math.min(1, this.gain + (this.phase === 'up' ? 0 : this.phase === 'sit' ? dt / 1.6 : 0)); this.steps(dt);
    for (let i = 0; i < n; i++) D[i] = X[i]; D[46] = D[47] = 0; D[48] = this.high[0]; D[49] = this.high[1]; if (this.phase === 'sit') this.live(dt, D); for (let i = 0; i < n; i++) V[i] = dt ? (D[i] - old[i]) / dt : 0; for (let i = 0; i < 3; i++) { this.extra[i] = X[n + i]; this.extraV[i] = dt ? (X[n + i] - old[n + i]) / dt : 0; }
    for (let k = 0; k < 2; k++) { const f = w.leg[k].fwd, b = this.fwd[k], g = this.extra[k] * (k ? -1 : 1); f[0] = b[0] + Math.sin(g) * (1 + .5 * this.extra[2]); f[1] = b[1] + this.extra[2]; f[2] = b[2] * Math.cos(g); w.land[k] = 1; w.contact[k] = this.move[k] ? 0 : 1; }
    w.phi[0] = D[0]; w.phi[1] = D[2]; w.dt = dt; w.compose(); w.dt = 0; this.press(dt);
    if (this.phase === 'down' && this.tp >= this.way.T) { this.to('sit'); this.next = this.rnd(4, 7); this.gain = 0; } else if (this.phase === 'up' && this.tp >= this.way.T - 1e-6) this.done();
  }
  done() {
    const w = this.w; for (let k = 0; k < 2; k++) { w.leg[k].fwd.set(this.fwd[k]); this.move[k] = null; } const [L, R] = w.foot; R[2] = L[2] + Walk.wrap(R[2] - L[2]); const y = w.phi[2] = (L[2] + R[2]) / 2, c = Math.cos(y), s = Math.sin(y); w.phi[0] = (L[0] + R[0]) / 2 - w.fx * c - w.fz * s; w.phi[1] = (L[1] + R[1]) / 2 + w.fx * s - w.fz * c; w.D[3] = y + Walk.wrap(w.D[3] - y); w.state = 'stand'; w.mode = 'idle'; w.age = 1; w.Tr = 0; w.seam(.45); for (const A of this.arms) { A.to = null; A.seen = 0; A.t = 9; } this.to('out'); w.map = null; this.again = null;
    const [x, z] = this.out(-w.fx, 1.00 - w.fz), step = () => { this.mine = true; w.walkTo(x, z); this.mine = false; }, go = this.want, f = this.after; this.want = this.after = null; if (go) { const l = Math.hypot(go[0], go[1]) || 1; if ((go[0] * this.s + go[1] * this.c) / l > .15) this.steer(...go); else { step(); this.again = () => this.W.steer(...go); } } else { step(); if (f) this.again = f; }
  }
  // ------------------------------------------------ sitting: breath, beat, looks, changes of posture
  live(dt, D) {
    const w = this.w, S = Sit.SET, g = Walk.S(this.gain), t = w.t, b = .5 - .5 * Math.cos(t * 1.45), D2 = Math.PI / 180, beat = this.heard(); D[7] -= .5 * b * D2 * g; D[10] -= .9 * b * D2 * g; D[13] -= 1.2 * b * D2 * g; D[16] += 1.1 * b * D2 * g; D[19] += .8 * b * D2 * g; D[24] += 1.3 * b * D2 * g; D[36] -= 1.3 * b * D2 * g; D[1] += .0016 * b * g;
    // the head on the beat, sometimes more, sometimes less; the tip of one shoe every beat
    this.play = (this.play || 0) + ((beat === null ? 0 : 1) - (this.play || 0)) * (1 - Math.exp(-dt * 1.4)); if (beat !== null) this.ph = beat; else this.ph = (this.ph || 0) + dt * 1.6; const x = this.ph, down = .5 + .5 * Math.cos(2 * Math.PI * (x - .04)), much = this.play * g * (.62 + .38 * Math.sin(x * .19 + 1)); D[19] += S.nod * .72 * much * (down - .4); D[16] += S.nod * .40 * much * (down - .4); D[13] += S.nod * .16 * much * (down - .5); D[21] += .012 * much * Math.sin(Math.PI * x);
    this.tapOn = (this.tapOn || 0) + ((this.play > .3 && Math.sin(x * .11 + .6) > -.55 && !this.move[this.i(this.side)] ? 1 : 0) - (this.tapOn || 0)) * (1 - Math.exp(-dt * 2.2)); { const k = this.i(this.side), u = x - Math.floor(x), a = u < .30 ? 0 : u < .72 ? Walk.S((u - .30) / .42) : 1 - ((u - .72) / .28) ** 2, p = S.tap * this.tapOn * g * Math.max(0, a); D[46 + k] = p > 0 ? p < .08 ? Math.sqrt(p * .32) : p + .08 : 0; }
    // looks
    const L = this.look; if ((L.left -= dt) < 0) this.glimpse(); if (L.what === 'viewer') { const q = this.toward(this.viewer()); if (q) { L.ty = q[0]; L.tp = q[1]; } } for (const [v, s, to] of [['y', 'vy', L.ty], ['p', 'vp', L.tp]]) { const a = S.look, q = L[v] - to, c = L[s] + a * q, f = Math.exp(-a * dt); L[v] = to + (q + c * dt) * f; L[s] = (L[s] - a * c * dt) * f; } const y = L.y * g, p = L.p * g; D[8] += y * .05; D[11] += y * .08; D[14] += y * .10; D[17] += y * .32; D[20] += y * .45; D[16] += p * .4; D[19] += p * .6; D[21] -= y * .05;
    if (this.gain > .5 && !this.P.wear.stage && !this.cues.length) this.idleHands();
    if (this.t > this.next) this.shift();
  }
  /** Turn and nod of the head towards a point, or null when it is too far behind him. */
  toward(p) { const h = this.rig.pos[this.rig.id.head], dx = p.x - h.x, dz = p.z - h.z, y = Walk.wrap(Math.atan2(dx, dz) - this.a); if (Math.abs(y) > 1.35) return null; return [Math.max(-1.12, Math.min(1.12, y * .92)), Math.max(-.30, Math.min(.40, Math.atan2(h.y + .08 - p.y, Math.hypot(dx, dz)) * .85))]; }
  glimpse() {
    const L = this.look, r = this.rnd(); let q = null, what = 'front'; const d = this.deck || typeof Room !== 'undefined' && Room.at && Room.at('deck'); if (L.what !== 'deck' && r < .40 && d) { q = this.toward(Array.isArray(d) ? { x: d[0], y: d[1], z: d[2] } : { x: d.x, y: .95, z: d.z }); if (q) what = 'deck'; } else if (L.what !== 'viewer' && r < .68) { q = this.toward(this.viewer()); if (q) what = 'viewer'; } if (!q) q = [this.rnd(-.28, .28), this.rnd(-.02, .20)]; L.what = what; L.ty = q[0]; L.tp = q[1]; L.left = what === 'front' ? this.rnd(3.5, 8) : this.rnd(2.4, 5);
  }
  /** A small change of posture: weight to one side, more or less laid back, knees, a hand to another place. */
  shift() {
    const a = Sit.SET.seat, r = (x, y) => this.rnd(x, y), s = this.side, l = r(-1, 1), T = r(1.5, 2.2); this.takeSoft(); this.plan([this.pose({ x: l * .010, z: a.z + r(-.006, .010), y: a.y + r(-.002, .003), yaw: l * .035, roll: -l * .030, pp: a.pp + r(-.03, .06), sp: a.sp + r(-.04, .08), si: l * .055, tw: r(-.06, .06), gaze: .05, up: 1.2, wide: [r(.22, .46), r(.22, .46)], hr: l * .03 })], [T]); this.gain = 1; this.off = 0; this.cues = []; this.t = 0; this.next = T + r(5, 10);
    const pick = r(0, 1); if (pick < .55) { const k = r(0, 1) < .5 ? 1 : -1, A = this.arms[this.i(k)]; if (!this.P.wear.stage) { if (A.to === 'thigh' && k === s) this.lead(k, 'rest', 1.1, .06); else if (A.to === 'rest') { A.share = A.goal = r(.50, .60); this.lead(k, 'thigh', 1.1, .08); } } }
  }
  /** A hand that has nothing to hold (it has just put the glasses on) goes back to its place. */
  idleHands() { for (const A of this.arms) if (!A.to || A.to === 'fk') { A.share = A.goal = .56; this.lead(A.s, A.s === this.side ? 'rest' : 'thigh', 1.1, .06); } }
  /** Plan from the curve alone: breath and beat go on over it. */
  takeSoft() { const X = this.X.slice(); this.follow(Math.max(0, this.tp - 1 / 240)); for (let i = 0; i < this.N; i++) this.Vx[i] = this.tp >= this.way.T ? 0 : (X[i] - this.X[i]) * 240; this.X.set(X); }
  // ------------------------------------------------ what presses into the pouf
  /** Balls along hips, thighs and back, from the clothed scan: bone, place in its rest frame, radius. */
  static BODY = [['pelvis', .078, -.050, -.032, .120], ['pelvis', -.078, -.050, -.032, .120], ['pelvis', 0, .02, -.045, .115], ['pelvis', 0, -.115, .035, .105], ['spine1', .075, .02, -.076, .105], ['spine1', -.075, .02, -.076, .105], ['spine2', .08, .02, -.053, .105], ['spine2', -.08, .02, -.053, .105], ['chest', .09, .03, -.038, .105], ['chest', -.09, .03, -.038, .105], ['chest', .10, .13, -.028, .105], ['chest', -.10, .13, -.028, .105]];
  static THIGH = [.14, .134, .126, .112, .100, .092, .086, .082, .080];   // radius of the clothed thigh from hip to knee
  press(dt) {
    const p = this.pouf, w = this.w; if (!p) return; const P = w.P, Q = w.Q, id = this.rig.id, near = this.own && P[1] < .78; if (near) {
      const B = this.balls, v = this.bv || (this.bv = [0, 0, 0]), q = this.bq || (this.bq = [0, 0, 0, 0]); let n = 0; const put = (x, y, z, r) => { const b = B[n] || (B[n] = [0, 0, 0, 0]), [X, Z] = this.inn(x, z); b[0] = X; b[1] = y; b[2] = Z; b[3] = r; n++; };
      for (const [bone, x, y, z, r] of Sit.BODY) { const i = id[bone]; for (let e = 0; e < 4; e++) q[e] = Q[i * 4 + e]; Walk.rot(v, q, x, y, z); put(P[i * 3] + v[0], P[i * 3 + 1] + v[1], P[i * 3 + 2] + v[2], r); }
      for (const t of [.12, .24, .36, .48]) { const a = id.thighL * 3, b = id.shinL * 3, c = id.thighR * 3, d = id.shinR * 3, l = P[a] + (P[b] - P[a]) * t, r = P[c] + (P[d] - P[c]) * t, m = P[a + 2] + (P[b + 2] - P[a + 2]) * t, n = P[c + 2] + (P[d + 2] - P[c + 2]) * t; put((l + r) / 2, (P[a + 1] + P[c + 1]) / 2 + (P[b + 1] - P[a + 1] + P[d + 1] - P[c + 1]) / 2 * t, (m + n) / 2, Math.max(.02, .150 + .045 * Walk.S((P[1] - .296) / .05) - .06 * t - .75 * Math.max(0, Math.hypot(l - r, m - n) / 2 - .085))); }   // the inside of both thighs
      for (const k of ['L', 'R']) { const a = id['thigh' + k] * 3, b = id['shin' + k] * 3, c = id['foot' + k] * 3; for (let j = 1; j < 9; j++) { const t = j / 8; put(P[a] + (P[b] - P[a]) * t, P[a + 1] + (P[b + 1] - P[a + 1]) * t, P[a + 2] + (P[b + 2] - P[a + 2]) * t, Sit.THIGH[j]); } for (const t of [.2, .4, .6]) put(P[b] + (P[c] - P[b]) * t, P[b + 1] + (P[c + 1] - P[b + 1]) * t, P[b + 2] + (P[c + 2] - P[b + 2]) * t, .086 - .012 * t); }
      for (const A of this.arms) if (A.seen && (A.to === 'push' || A.to === 'rest') && this.last) { const a = this.last[A.k]; if (a) for (const [t, r] of A.to === 'rest' ? [[.1, .064], [.4, .058], [.75, .048], [1, .036]] : [[1, .036]]) put(a[0] + (a[3] - a[0]) * t, a[1] + (a[4] - a[1]) * t, a[2] + (a[5] - a[2]) * t, r); if (a) { put(a[6], a[7], a[8], .036); put(a[3] * .5 + a[6] * .5, a[4] * .5 + a[7] * .5, a[5] * .5 + a[8] * .5, .038); } }
      B.length = n; p.body = B; p.weight = Walk.S((.43 - P[1]) / .13); p.back = p.weight * Walk.S((-.10 - w.D[4]) / .3);
    } else { p.body = null; p.weight = p.back = 0; } p.step(dt);
  }
}
if (typeof module !== 'undefined') module.exports = { Sit };
