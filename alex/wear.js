// He takes his glasses out of the side pocket of the jacket and puts them on, and the other way round. One hand does it, the other plays on.
// The way of the hand is one track with a position on it: pocket - out - up, the arms swing open - along the temples - seated. Putting on runs it forwards, taking off backwards, a change of mind in the middle turns round where he is; so the glasses are always at exactly one place.
// While they are in the hand they hang on it rigidly by one arm: where the hand is follows from where the fingers hold them (GRIP), never the other way round. Loaded before viewer.js (cloth of the pocket) and used by player.js.
class Wear {
  static SET = {
    reach: [.62, .95], join: .20,        // seconds from the gear to the pocket or the face, shortest and longest; how much earlier the next part begins
    keys: { in: .34, take: .47, out: .72, aside: .94, up: 1.30, face: 1.70, seat: 2.52 },   // seconds on the track
    away: .165,                          // metres in front of the face where the way along the temples begins
    lift: { tilt: 15, rise: .003, from: .008, to: .045 },   // the arms are raised over the ears until so near: degrees, metres; tools/wear.cjs checks it against the head and may replace it
    spread: 4,                           // degrees the arms are held apart at the temples
    fold: { held: 78, other: 101 },      // degrees the arms are folded in the pocket; the one between the fingers stays a little open
    open: [1.02, 1.62], late: .10,        // when they swing open; the free arm is later
    flick: 22,                           // degrees the wrist turns for it
    rest: 0, leave: .16,                 // metres they sit too far forward when the fingers let go; seconds the open fingers stay before the hand leaves
    close: .13, turn: .22,               // seconds to close or open the fingers; to turn round in the middle
    cloth: [.013, .008] };               // metres the cloth bulges over the hand, and gives way before the slit
  /** Slits of the two welt pockets in the scan, rest pose, metres: ends of the line and the direction out of the cloth. Measured on the body mesh. */
  static POCKET = { L: { a: [.1957, 1.2061, .0676], b: [.2243, 1.139, -.0247], n: [.93, .12, .27] }, R: { a: [-.1595, 1.1771, .0878], b: [-.2096, 1.1235, .005], n: [-.80, .30, .40] } };
  /** Wrist while the fingers hold an arm of the worn glasses (at) and while the index finger pushes the bridge (push): place and turn in the rest pose of the head, bends of the fingers, elbow. Found by search with the real skin of the hands: fingertips on the arm, 3 mm to the face. */
  static GRIP = {
    L: { at: [.1631, 1.7178, .1707], q: [.856, .4308, -.0237, .2849], bend: [.3027, -.1875, .7212, .3922, .9046, -.0133, .2436, .3936, .1936, .3436, .4936, .2936, .3936, .5436, .3436], pole: [.2901, -.8733, .3915] },
    R: { at: [-.1545, 1.7361, .1724], q: [.7981, -.4976, .0044, .3399], bend: [.4439, -.2494, .609, .3281, .979, -.1078, .3131, .4631, .2631, .4131, .5631, .3631, .4631, .6131, .4131], pole: [-.3014, -.8512, .4297] } };
  /** The hand at the pocket, rest pose of the jacket: wrist, where the fingers point, back of the hand, elbow. Behind the slit - in it - drawn back along the cloth - beside the hip - in front of the chest. The elbow goes back behind him, the forearm and the hand stay in one line. Found by search with the limits of a human arm (upper arm at most 27 degrees to the side at the pocket, wrist within 30 and 17). */
  static WAY = {
    L: [[[0.2598, 1.2247, -0.0936], [-0.1812, -0.2514, 0.9508], [0.944, -0.2964, 0.1451], [0.025, -0.336, -0.942]], [[0.2184, 1.2061, -0.033], [-0.1774, -0.2573, 0.9499], [0.7544, 0.5632, 0.3373], [0.216, -0.173, -0.961]], [[0.2434, 1.2206, -0.084], [-0.1913, -0.2464, 0.9501], [0.9574, 0.1127, 0.2657], [0.209, -0.324, -0.923]], [[0.3343, 1.2697, 0.0327], [0.0748, 0.0958, 0.9926], [0.4704, 0.8789, -0.0788], [0.236, -0.48, -0.845]], [[0.2558, 1.371, 0.2523], [-0.1417, 0.6026, 0.7853], [0.9761, 0.0152, 0.2168], [0.243, -0.875, -0.418]]],
    R: [[[-0.2627, 1.2102, -0.0661], [0.3684, -0.3268, 0.8703], [-0.9135, -0.1582, 0.3749], [-0.195, -0.174, -0.965]], [[-0.2097, 1.1802, -0.0135], [0.3678, -0.3347, 0.8676], [-0.8943, -0.3334, 0.2983], [-0.401, -0.229, -0.887]], [[-0.2451, 1.2013, -0.0578], [0.3864, -0.3183, 0.8657], [-0.7305, -0.671, 0.1272], [-0.257, -0.285, -0.924]], [[-0.3075, 1.2482, 0.0632], [-0.0672, 0.1183, 0.9907], [-0.3904, 0.9158, -0.0941], [-0.294, -0.511, -0.807]], [[-0.2435, 1.372, 0.2625], [0.2356, 0.5355, 0.811], [-0.9057, -0.1337, 0.4023], [-0.328, -0.802, -0.5]]] };
  static STOPS = [0, 1, 1, 2, 3, 4];   // the hand waits in the pocket while the fingers close
  static FLAT = [-.10, .05, .05, .10, .22, .12, .12, .26, .14, .14, .28, .16, .16, .30, .18];   // fingers of a hand that goes into a pocket
  static HINGE = [65.9, -10.6];   // mm in the frame of the glasses: sideways and depth of the hinge
  static ease(u) { u = Math.max(0, Math.min(1, u)); return u * u * u * (10 + u * (6 * u - 15)); }
  static step(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

  constructor(player) {
    const T = THREE, V = a => new T.Vector3(...a), Q = a => new T.Quaternion(...a).normalize(); this.p = player; this.g = player.view.glasses; this.rig = player.rig; this.stage = null; this.k = null; this.in = 'pocket'; this.tau = 0; this.rate = 0; this.t = 0; this.rest = Wear.SET.rest; this.log = [];
    const g = this.g, M = g.M, O = g.o; this.C = new T.Matrix4().set(M[0], M[3], M[6], O[0] / 1e3, M[1], M[4], M[7], 1.7 + O[1] / 1e3, M[2], M[5], M[8], O[2] / 1e3, 0, 0, 0, 1); this.Ci = this.C.clone().invert(); this.side = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) { const S = Wear.POCKET[k], a = V(S.a), b = V(S.b), e = b.clone().sub(a).normalize(), n = V(S.n); n.addScaledVector(e, -n.dot(e)).normalize(); const f = n.clone().cross(e); if (f.z < 0) f.negate(); const G = Wear.GRIP[k];
      this.side[k] = { s, c: a.clone().add(b).multiplyScalar(.5), e, n, f, way: Wear.WAY[k].map((l, i) => { l = l.map(V); if (i === 1) l[0].addScaledVector(n, -.012); return l; }), grip: new T.Matrix4().compose(V(G.at), Q(G.q), V([1, 1, 1])), gripInv: new T.Matrix4().compose(V(G.at), Q(G.q), V([1, 1, 1])).invert(), pole: V(G.pole), bend: G.bend }; }
    this.v = Array.from({ length: 12 }, () => new T.Vector3()); this.q = Array.from({ length: 8 }, () => new T.Quaternion()); this.m = Array.from({ length: 10 }, () => new T.Matrix4()); this.one = new T.Vector3(1, 1, 1); this.goal = { W: new T.Vector3(), Q: new T.Quaternion(), pole: new T.Vector3(), bend: new Float64Array(15) }; this.off = null; this.body = { side: 0, nod: 0 }; this.point = new T.Vector3();
    const own = g.toggle.bind(g), old = g.update.bind(g), me = this; let last = 0; g.toggle = (on = !g.on) => me.toggle(on, own);
    g.update = now => { const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (!g.hand.value) { g.cut.value.set(0, 0, 0, -1); return old(now); } if (!g.busy) return false; me.update(dt); me.tuck(); return true; };
  }
  get busy() { return !!this.stage; }
  uses(k) { return !!this.stage && this.k === k; }
  // ------------------------------------------------ the button
  toggle(on, own) {
    const g = this.g, P = this.p, calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (on === g.on) return on;
    if (P.away && !this.stage) { if (P.away.state === 'pull') { P.away.wish = on; return on; } if (!calm) { P.away.inside(() => { P.away.seed('R'); this.begin('R', on); }); g.on = on; g.busy = true; return on; } }   // away from the gear: walk-studio.js carries the arm
    if (!this.stage) { const k = this.choose(); if (calm || !k) { g.hand.value = 0; g.k = on ? 0 : 1; this.in = on ? 'face' : 'pocket'; this.rest = on ? 0 : Wear.SET.rest; g.seat && g.seat(on); return own(on); } this.begin(k, on); }
    g.on = on; g.busy = true; this.want = on; P.touched = performance.now(); return on;
  }
  /** The hand that is freer: not held, its device silent; the right one if both are. */
  choose() { const P = this.p, l = ['R', 'L'].filter(k => !P.held(k) && !P.arms[k].loose && P.arms[k].place); l.sort((a, b) => this.load(a) - this.load(b)); return l[0] || null; }
  load(k) { const A = this.p.arms[k]; return (P => P.sounding(A.place.id) ? 2 : A.asked ? 1 : 0)(this.p); }
  begin(k, on) {
    const P = this.p, A = P.arms[k], O = P.arms[k === 'L' ? 'R' : 'L']; this.k = k; this.keep = { place: A.place, asked: A.asked, land: A.land }; this.want = on; this.t = 0; this.rate = 0; this.g.hand.value = 1;
    if (P.away) this.keep = { place: null, asked: 0, land: false }; const c = !P.away && O.place && !P.held(O.k) ? P.posture(O.place, null) : null; if (c && Math.abs(c.yaw - P.want.yaw) + Math.abs(c.lean - P.want.lean) > 0) { P.want.yaw = c.yaw; P.want.lean = c.lean; P.posed = c.j; if (!O.path) O.pole1 = c.pa.clone(); }
    A.path = null; A.grip = 0; A.turn = 0; A.press.fill(0); A.spin = A.spin || 0; if (on) { this.tau = 0; this.go('pocket'); } else { this.tau = Wear.SET.keys.seat; this.go('face'); }
  }
  /** A new part of the movement: what is left of the old one fades, with its speed. */
  go(stage, T) {
    const A = this.p.arms[this.k], S = Wear.SET, G = this.goal; this.stage = stage; this.t = 0; this.log.push([+this.p.t.toFixed(2), stage, this.k]); if (this.log.length > 100) this.log.shift(); if (stage === 'carry') return;
    this.aim(); const d = A.W.distanceTo(G.W), far = T || Math.min(S.reach[1], Math.max(S.reach[0], .42 + d * .85)); const up = new THREE.Vector3(), s = this.side[this.k].s; if (!T || d > .12) { up.set(s * (k => k === 'L' ? .025 : .05)(this.k), stage === 'pocket' ? .035 : -.02, stage === 'face' ? .05 : -.02).multiplyScalar(Math.min(1, d / .35)); if (this.keep.place) up.addScaledVector(this.keep.place.n, .03); }
    this.off = { t: 0, T: far, x: A.W.clone().sub(G.W), v: T && d < .02 ? new THREE.Vector3() : A.v.clone().clampLength(0, 2.5), q: this.forearm(A.W, A.pole, new THREE.Quaternion()).invert().multiply(A.Q), up, pole: A.pole.clone(), W: A.W.clone(), bend: Float64Array.from(this.rig.loose[this.k].bend) }; A.path = this.token || (this.token = { wear: true, t: 0, T: 9, s: 0 });
  }
  // ------------------------------------------------ the track
  /** How the arms are folded at tau: the held one and the other, degrees; below zero they are held apart. */
  folds(tau, out) {
    const S = Wear.SET, K = S.keys, o = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 2.4), [a, b] = S.open, x = (tau - a) / (b - a), y = (tau - a - S.late) / (b - a), dz = this.far(tau), sp = S.spread * Wear.step(.004, .03, dz); out[0] = S.fold.held + (-sp - S.fold.held) * Wear.step(0, 1, o(x) * .75 + .25 * Math.max(0, Math.min(1, x))); out[1] = S.fold.other + (-sp - S.fold.other) * Wear.step(0, 1, o(y) * .75 + .25 * Math.max(0, Math.min(1, y))); return out;
  }
  /** Distance to the seat along the temples, metres; quick at first, slow at the face. */
  far(tau) { const S = Wear.SET, K = S.keys, u = Math.max(0, Math.min(1, (tau - K.face) / (K.seat - K.face))); return S.rest + (S.away - S.rest) * Math.pow(1 - u, 2.3); }
  /** Glasses in front of the head: matrix in the rest pose of the head. */
  slide(dz, out) { const L = Wear.SET.lift, k = Wear.step(L.from, L.to, dz); return out.makeTranslation(0, L.rise * k, dz).multiply(this.C).multiply(this.m[9].makeRotationX(L.tilt * k * Math.PI / 180)).multiply(this.Ci); }
  /** Turn of an arm round its hinge, rest pose of the head. deg > 0: folded. */
  fold(k, deg, out) { const s = this.side[k].s, H = Wear.HINGE; return out.copy(this.C).multiply(this.m[8].makeTranslation(s * H[0] / 1e3, 0, H[1] / 1e3)).multiply(this.m[9].makeRotationY(s * deg * Math.PI / 180)).multiply(this.m[8].makeTranslation(-s * H[0] / 1e3, 0, -H[1] / 1e3)).multiply(this.Ci); }
  /** Rest pose of the jacket at the pocket -> world. */
  cloth(out) { const r = this.rig, a = r.matrix('spine1', this.m[6]), b = r.matrix('spine2', this.m[7]), E = out.elements; for (let i = 0; i < 16; i++) E[i] = (a.elements[i] + b.elements[i]) / 2; return out; }
  /** One stop of the way at the pocket; returns nothing, writes wrist, turn and, if asked, the elbow. */
  stop(i, W, Q, pole) { const [at, d, n, p] = this.side[this.k].way[i], M = this.cloth(this.m[5]); W.copy(at).applyMatrix4(M); this.p.limbs.hand(this.k, this.v[8].copy(d).transformDirection(M), this.v[9].copy(n).transformDirection(M), Q); if (pole) pole.copy(p).transformDirection(M); }
  /** One key of the track. */
  key(i, W, Q) { if (i < 6) this.stop(Wear.STOPS[i], W, Q); else this.face(Wear.SET.away, 0, W, Q); }
  /** Elbow along the track: one continuous turn from behind him to under the hand. */
  elbow(tau, out) { const K = Wear.SET.keys, at = i => i ? K[Wear.KEYS[i]] : 0, D = this.side[this.k], M = this.cloth(this.m[5]), one = (t, o) => { if (t >= K.face) return o.copy(D.pole); let i = 0; while (i < 5 && t > at(i + 1)) i++; const u = Math.max(0, (t - at(i)) / (at(i + 1) - at(i))), a = this.v[8].copy(D.way[Wear.STOPS[i]][3]).transformDirection(M), b = this.v[9]; if (i < 5) b.copy(D.way[Wear.STOPS[i + 1]][3]).transformDirection(M); else b.copy(D.pole); return o.copy(a).lerp(b, u); }; out.set(0, 0, 0); for (let i = -3; i <= 3; i++) out.addScaledVector(one(Math.max(0, tau + i * .055), this.v[7]), 4 - Math.abs(i)); return out.normalize(); }
  /** Wrist for glasses dz in front of the seat, with the held arm turned by deg. */
  face(dz, deg, W, Q) { const D = this.side[this.k], H = this.rig.matrix('head', this.m[0]).multiply(this.slide(dz, this.m[1])).multiply(this.fold(this.k, deg, this.m[2])).multiply(D.grip); H.decompose(W, Q, this.v[7]); }
  static KEYS = ['', 'in', 'take', 'out', 'aside', 'up', 'face'];
  raw(tau, W, Q) {
    const K = Wear.SET.keys; if (tau >= K.face) { const f = this.folds(tau, this.f || (this.f = [0, 0])); this.face(this.far(tau), f[0], W, Q); return; } const at = i => i ? K[Wear.KEYS[i]] : 0; let i = 0; while (i < 5 && tau > at(i + 1)) i++; let u = Math.max(0, (tau - at(i)) / (at(i + 1) - at(i))); if (i === 0) u = Wear.step(0, 1, u);
    const a = this.v[4], b = this.q[4]; this.key(i, W, Q); this.key(i + 1, a, b); W.lerp(a, u); Q.slerp(b, u);
  }
  /** The track without corners: a short average around tau that closes at both ends. */
  track(tau, W, Q) {
    const h = Math.min(.17, tau, Wear.SET.keys.seat - tau), a = this.v[5], b = this.q[5], n = h > .004 ? 4 : 0; let sum = 0; W.set(0, 0, 0); Q.set(0, 0, 0, 0); const r = this.q[7]; for (let i = -n; i <= n; i++) { const w = n ? 1 - Math.abs(i) / (n + 1) : 1; this.raw(tau + (n ? h * i / n : 0), a, b); W.addScaledVector(a, w); if (sum && b.dot(r) < 0) b.set(-b.x, -b.y, -b.z, -b.w); if (!sum) r.copy(b); Q.x += b.x * w; Q.y += b.y * w; Q.z += b.z * w; Q.w += b.w * w; sum += w; } W.divideScalar(sum); Q.normalize();
    const S = Wear.SET, [o, c] = S.open, x = (tau - o) / (c - o); if (x > 0 && x < 1) { const ax = this.v[7].set(0, 1, 0).applyMatrix4(this.m[3].extractRotation(this.side[this.k].gripInv)).normalize(); Q.multiply(this.q[6].setFromAxisAngle(ax, this.side[this.k].s * S.flick * Math.PI / 180 * Math.sin(Math.PI * x) ** 2 * (x < .5 ? 1 : 1))); }
  }
  /** Where the hand should be now. */
  aim() {
    const G = this.goal, D = this.side[this.k], S = Wear.SET, K = S.keys, st = this.stage;
    if (st === 'leave') { this.stop(4, G.W, G.Q, G.pole); for (let j = 0; j < 15; j++) G.bend[j] = Wear.FLAT[j]; return; }
    if (st === 'face') { this.face(this.rest, 0, G.W, G.Q); } else this.track(this.tau, G.W, G.Q); if (st === 'face') G.pole.copy(D.pole); else this.elbow(this.tau, G.pole);
    const close = this.shut || 0, flat = Wear.FLAT; for (let j = 0; j < 15; j++) { const b = D.bend[j], open = st === 'face' || this.tau > K.up ? b + (j < 3 ? -.30 : j < 6 ? -.26 : -.05) : flat[j]; G.bend[j] = open + (b - open) * close; }
  }
  // ------------------------------------------------ one step, once per picture
  step(dt) {
    const S = Wear.SET, K = S.keys, P = this.p, B = this.body; if (!this.stage) { for (const n in B) B[n] *= Math.exp(-dt * 5); this.cloths(dt); return; } const A = P.arms[this.k]; if (A.loose) { this.lost = true; this.cloths(dt); return; }   // pulled by this arm: the glasses stay between the fingers and wait
    if (this.lost || A.path !== this.token) { this.lost = false; this.rate = 0; const st = this.stage; this.go(st === 'carry' ? 'again' : st, .8); this.stage = st; }
    this.t += dt; if (this.off) { this.off.t += dt; if (this.off.t >= this.off.T) this.off = null; } const left = this.off ? this.off.T - this.off.t : 0, st = this.stage, turn = (to, t) => { this.rate += Math.max(-dt / t, Math.min(dt / t, to - this.rate)); }, shut = on => { this.shut = Math.max(0, Math.min(1, (this.shut || 0) + (on ? dt : -dt) / S.close)); return this.shut; };
    if (st === 'pocket') {   // empty hand on its way to the pocket and into it; or out of it again
      if (this.want && left < S.join) turn(1, .12); else if (!this.want) { turn(-1, S.turn); } this.tau = Math.max(0, this.tau + this.rate * dt); if (this.want) { if (this.tau >= K.in) shut(true); if (this.tau >= K.take) { this.in = 'hand'; this.shut = 1; this.stage = 'carry'; this.rest = S.rest; this.log.push([+P.t.toFixed(2), 'taken', this.k]); } } else { shut(false); if (this.tau <= .02) return this.end(); }
    } else if (st === 'carry') {
      if (!this.off || left < .35) turn(this.want ? 1 : -1, S.turn); this.tau += this.rate * dt * (this.want ? 1 : .96); if (this.tau >= K.seat && this.want) { this.tau = K.seat; this.rate = 0; this.in = 'face'; this.snap(); this.g.seat && this.g.seat(true); this.stage = 'seated'; this.t = 0; } else this.tau = Math.min(this.tau, K.seat); if (this.tau <= K.take && !this.want) { this.in = 'pocket'; this.stage = 'pocket'; this.log.push([+P.t.toFixed(2), 'stowed', this.k]); }
    } else if (st === 'seated') { shut(false); if (!this.want) { this.stage = 'face'; } else if (this.t > S.leave) { this.rest = 0; if (P.away) return this.end(); this.go('leave', .55); } }
    else if (st === 'leave') { if (!this.want) this.go('face', .5); else if (left < .16) return this.end(); }   // down in front of the chest first, then back to the gear
    else if (st === 'face') { if (this.want) return this.end(); if (left < .10) { if (shut(true) === 1 && !this.off) { this.in = 'hand'; this.tau = K.seat; this.rate = 0; this.g.seat && this.g.seat(false); this.stage = 'carry'; this.t = 0; this.log.push([+P.t.toFixed(2), 'taken off', this.k]); } } else shut(false); }
    this.look(dt); this.cloths(dt);
  }
  /** Done: the hand goes back to where it played. */
  end() { const P = this.p, A = P.arms[this.k], o = this.keep, g = this.g; this.stage = null; this.off = null; this.shut = 0; A.path = null; if (P.away) P.away.release(this.k); else P.send(this.k, o.place || P.homePlace(this.k), { asked: !!o.asked, silent: !o.land }); this.log.push([+P.t.toFixed(2), 'done', this.k]); const T = P.attention; T.until = T.t + .25; T.why = 'hand'; T.deep = false; g.busy = true; if (this.next) { const n = this.next; this.next = null; P.go(...n); } this.cloths(1 / 60); }
  look(dt) {
    const S = Wear.SET, K = S.keys, P = this.p, T = P.attention, B = this.body, st = this.stage, head = P.rig.pos[P.rig.id.head], near = st === 'pocket' && (this.want ? this.t < .75 : true) || st === 'carry' && (this.want ? this.tau < K.out - .1 : this.tau < K.up - .15 && this.tau > K.in), hand = st === 'carry' && !near && (this.want ? this.tau < K.up + .1 : this.tau < K.up + .02), p = this.point;
    this.eyeing = near ? 'pocket' : hand ? 'hand' : ''; if (near) { this.stop(1, this.v[10], this.q[3]); p.copy(this.v[10]); p.z += .10; p.y -= .06; } else if (hand) p.copy(P.rig.pos[P.rig.id['hand' + this.k]]); else p.set(head.x * .5, head.y - .22, head.z + 1.6);   // down to the pocket for a moment, to the glasses, then ahead
    if (T.why !== 'press' || T.t - T.since > 1.5) { if (T.why !== 'wear') { T.to(p, 'wear', 99); } else T.at.lerp(p, 1 - Math.exp(-dt * 16)); T.until = T.t + 9; T.deep = near && T.why === 'wear'; }
    const s = this.side[this.k].s, dip = st === 'pocket' ? Wear.step(0, .5, this.t) : st === 'carry' ? 1 - Wear.step(K.take, K.up, this.tau) : 0, meet = st === 'carry' ? Wear.step(K.face - .1, K.seat - .15, this.tau) : st === 'seated' ? 1 : st === 'face' ? .6 * Wear.step(.2, .7, this.t) : 0; B.side += (s * 2.6 * dip - B.side) * (1 - Math.exp(-dt * 7)); B.nod += (6 * meet + (near ? 5 : 0) - B.nod) * (1 - Math.exp(-dt * 8));
  }
  /** Wrist, turn, elbow and fingers of the working arm; called by player.js instead of its own way. */
  hand(A, dt) {
    const G = this.goal, D = this.side[this.k]; this.aim(); const o = this.off; A.W.copy(G.W); A.Q.copy(G.Q); if (o) { const s = Math.min(1, o.t / o.T), f = Settle.fade(s), tb = Math.min(.45, o.T * .6), b = 16 * s * s * (1 - s) * (1 - s); A.W.addScaledVector(o.x, f).addScaledVector(o.v, tb * Settle.glide(o.t / tb)).addScaledVector(o.up, b); }
    this.p.near(A, A.W, .8); A.spin = 0; if (!o) { A.pole.copy(G.pole); return; }
    // on the way the elbow hangs as an arm lets it: behind a hand that is low, under a hand in front, never over it. Its angle to that natural direction goes evenly from the old one to the new one
    const s = Math.min(1, o.t / o.T), from = o.a ??= this.hang(o.W, o.pole), last = o.to ?? from, h = this.hang(G.W, G.pole), to = o.to = h + 2 * Math.PI * Math.round((last - h) / (2 * Math.PI)); this.hang(A.W, G.pole, A.pole, from + (to - from) * Wear.step(0, 1, s));
    this.forearm(A.W, A.pole, A.Q); const q = this.q[3]; this.forearm(G.W, G.pole, q).invert().multiply(G.Q); A.Q.multiply(q.slerp(o.q, Settle.fade(Math.min(1, s * 1.1))));   // the hand turns against the forearm, so the wrist stays within its limits whatever the arm does
  }
  /** Angle between the natural direction of the elbow for a wrist at W and the direction pole, round the line shoulder - wrist; with out: the direction for an angle. */
  hang(W, pole, out, angle) { const S = this.p.limbs.shoulder(this.k, this.v[4]), a = this.v[5].copy(W).sub(S).normalize(), n = this.v[6].set(this.side[this.k].s * .7, 0, -1).normalize().applyQuaternion(this.q[4].setFromUnitVectors(this.v[7].set(0, -1, 0), a)); if (out) return out.copy(n).applyAxisAngle(a, angle); const b = this.v[7].crossVectors(a, n); return Math.atan2(pole.dot(b), pole.dot(n)); }
  /** Frame of the forearm for a wrist and a direction of the elbow: along it, and square to the plane of the arm. */
  forearm(W, pole, out) { const L = this.p.limbs, S = L.shoulder(this.k, this.v[4]), [, , , , , a, b, E, , , w] = this.v, M = this.m[7]; w.copy(W); L.elbow(this.k, S, w, pole, E); w.sub(E).normalize(); a.copy(E).sub(S).cross(w).normalize(); b.crossVectors(a, w); return out.setFromRotationMatrix(M.makeBasis(w, b, a)); }
  fingers(B) { const o = this.off, G = this.goal, s = o ? Math.min(1, o.t / o.T) : 1, a = Player.S(s / .45), b = Player.S((s - .4) / .5); for (let j = 0; j < 15; j++) { if (o && this.stage !== 'carry') { const m = o.bend[j] + (Player.MID[j] - o.bend[j]) * a; B.bend[j] = m + (G.bend[j] - m) * b; } else B.bend[j] = G.bend[j]; } }
  // ------------------------------------------------ the glasses
  /** Matrix of the front from the hand as it is drawn. */
  held(out) { const r = this.rig, i = r.id['hand' + this.k], f = this.folds(this.tau, this.f || (this.f = [0, 0])); out.compose(r.pos[i], r.rot[i], this.one).multiply(this.side[this.k].gripInv); const w = this.p.away && this.p.away.world(); if (w) out.premultiply(w); return out.multiply(this.fold(this.k, f[0], this.m[3]).invert()); }
  /** The moment they sit: what the hand was off fades. It starts from the last picture: while he walks the arm of this step is not laid over the walk yet, and measured from it the glasses jumped 9 cm off the seat and came back, as if put on twice. */
  snap() { const p = this.m[4].copy(this.g.pose), a = new THREE.Vector3(), q = new THREE.Quaternion(), C = this.v[7].copy(this.g.centre); const e = C.clone().applyMatrix4(p).sub(C); e.z -= this.rest; p.decompose(a, q, this.v[7]); this.slip = { t: 0, x: e, r: Settle.log(q, new THREE.Vector3()) }; }
  /** Called by the glasses once per picture. */
  update(dt) {
    const g = this.g, inHand = this.in === 'hand', show = inHand || this.in === 'face', F = g.fold.value; for (const o of g.meshes) if (o.visible !== show) o.visible = show; for (const [m, full] of g.fade) { const t = full < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = full; } g.apart.value = 0; g.meshes[2].geometry.setDrawRange(0, inHand ? Infinity : g.half);
    { const c = g.cut.value, K = Wear.SET.keys; if (inHand && this.tau < K.aside) { const D = this.side[this.k], M = this.cloth(this.m[5]), n = this.v[8].copy(D.way[1][1]).transformDirection(M), p = this.v[9].copy(D.c).applyMatrix4(M); c.set(n.x, n.y, n.z, -n.dot(p) - .16 * Wear.step(K.out - .02, K.aside, this.tau)); } else c.set(0, 0, 0, -1); g.meshes[1].visible = show && !(inHand && this.tau < K.out - .1); }   // what has not come out of the slit yet is inside the pocket
    if (inHand) { const f = this.folds(this.tau, this.f || (this.f = [0, 0])), D = Math.PI / 180; F.set((this.k === 'L' ? f[0] : f[1]) * D, (this.k === 'R' ? f[0] : f[1]) * D); this.held(this.m[4]); g.pose.copy(this.rig.matrix('head', this.m[0]).invert()).multiply(this.m[4]); const dz = this.far(this.tau); g.worn.value = 1 - Wear.step(.05, .10, dz); g.shade.k.value = Glasses.SET.shade * (1 - Wear.step(.003, .035, dz)); }
    else { if (!this.stage && this.rest > 0) this.rest = Math.max(0, this.rest - dt * .02); F.set(0, 0); const c = g.centre, s = this.slip; g.pose.makeTranslation(0, 0, this.rest); if (s) { s.t += dt; const f = Settle.fade(s.t / .22); if (f <= 0) this.slip = null; else g.pose.makeTranslation(c.x + s.x.x * f, c.y + s.x.y * f, c.z + this.rest + s.x.z * f).multiply(this.m[9].makeRotationFromQuaternion(Settle.exp(this.v[7].copy(s.r).multiplyScalar(f), this.q[3]))).multiply(this.m[8].makeTranslation(-c.x, -c.y, -c.z)); } g.worn.value = this.in === 'face' ? 1 : 0; g.shade.k.value = this.in === 'face' ? Glasses.SET.shade : 0; }
    g.on = this.stage ? this.want : this.in === 'face'; g.busy = this.busy || !!this.slip || this.in === 'face' && this.rest > 0;
  }
  /** What is through the slit is drawn back to it along the hand: the scan has no room for fingers behind the cloth. */
  tuck() { const [a, b] = Wear.tuck.value; a.w = b.w = 9; const K = Wear.SET.keys, t = this.tau, st = this.stage; if (!(st === 'pocket' || st === 'carry') || t <= 0 || t >= K.aside || this.p.arms[this.k].loose) return; const D = this.side[this.k], M = this.cloth(this.m[5]), n = this.v[8].copy(D.f).multiplyScalar(.25).add(D.way[1][1]).transformDirection(M), p = this.v[9].copy(D.c).addScaledVector(D.way[1][1], -.012).applyMatrix4(M), i = this.k === 'L' ? 0 : 1; Wear.tuck.value[i].set(n.x, n.y, n.z, n.dot(p) + .05 * (1 - Wear.step(0, .2, t)) + .16 * Wear.step(K.out - .02, K.aside, t)); p.copy(D.way[1][1]).transformDirection(M); Wear.tuck.value[i + 2].set(p.x / p.dot(n), p.y / p.dot(n), p.z / p.dot(n), 0); }
  /** The cloth over the hand in the pocket: how far the fingers are in, 0..1, and how much it bulges. */
  cloths(dt) { const u = Wear.uniform.value, K = Wear.SET.keys, k = this.k; for (const [n, i] of [['L', 0], ['R', 1]]) { const on = this.stage && k === n && (this.stage === 'pocket' || this.stage === 'carry') && !this.off?.hold ? Wear.step(.02, K.in * .8, this.tau) * (1 - Wear.step(K.take + .05, K.out - .02, this.tau)) : 0; u[i * 4 + 3].w = on; } }
}
// ------------------------------------------------ cloth: works on the rest pose, before the skinning, only near the two slits
{
  const V4 = () => new THREE.Vector4(), TK = Wear.tuck = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 9)) }, U = Wear.uniform = { value: Array.from({ length: 8 }, V4) }, f = x => x.toFixed(4); Wear.lay = () => { for (const [k, i] of [['L', 0], ['R', 4]]) { const S = Wear.POCKET[k], a = new THREE.Vector3(...S.a), b = new THREE.Vector3(...S.b), e = b.clone().sub(a).normalize(), n = new THREE.Vector3(...S.n); n.addScaledVector(e, -n.dot(e)).normalize(); const d = n.clone().cross(e); if (d.z < 0) d.negate(); const c = a.add(b).multiplyScalar(.5), w = U.value; w[i].set(c.x, c.y, c.z, 0); w[i + 1].set(e.x, e.y, e.z, 0); w[i + 2].set(d.x, d.y, d.z, 0); w[i + 3].set(n.x, n.y, n.z, w[i + 3].w); } }; Wear.lay();
  // h: height of the cloth at u (along the slit) and v (into the pocket); over the hand it rises behind the lip and falls off towards the fingertips, before the slit it gives way
  const patch = Rig.prototype.patch, [up, down] = Wear.SET.cloth; Rig.prototype.patch = function (s) {
    patch.call(this, s); if (s.vertexShader.includes('attribute vec3 hp')) { s.uniforms.tuck = Wear.tuck; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 tuck[4];').replace('#include <project_vertex>', '{ int i = position.x > 0. ? 0 : 1; float d = dot(transformed, tuck[i].xyz) - tuck[i].w; if (d > 0.) transformed -= tuck[i + 2].xyz * d; }\n#include <project_vertex>'); return; }
    if (!s.vertexShader.includes('skinP(transformed)')) return; s.uniforms.pocket = U; s.vertexShader = s.vertexShader.replace('vec4 skR, skD;', `vec4 skR, skD; uniform vec4 pocket[8];
    vec3 pocketAt(vec3 p, out vec3 n) { n = vec3(0.); if (pocket[3].w + pocket[7].w < .001) return p; int i = p.x > 0. ? 0 : 4; float k = pocket[i + 3].w; vec3 q = p - pocket[i].xyz; if (k < .001 || dot(q, q) > .05) return p; float u = dot(q, pocket[i + 1].xyz), v = dot(q, pocket[i + 2].xyz), z = dot(q, pocket[i + 3].xyz); if (abs(z) > .07) return p;
      float a = exp(-u * u / .0036), in_ = smoothstep(-.002, .004, v), g = v / (.135 * (.35 + .65 * k)), b = g > 0. ? 1. / (1. + g * g * g * g) : 1., o = exp(-v * v / .0016), h = k * a * mix(-${f(down)} * o, ${f(up)} * b, in_); n = (h * u / .0018) * pocket[i + 1].xyz + in_ * (${f(up)} * k * a * 4. * g * g * g * b * b / .135) * pocket[i + 2].xyz; return p + pocket[i + 3].xyz * h; }`)
      .replace('skinSetup(); transformed = skinP(transformed);', '{ vec3 pn; transformed = pocketAt(transformed, pn); } skinSetup(); transformed = skinP(transformed);').replace('skinSetup(); objectNormal = skinN(objectNormal);', '{ vec3 pn; pocketAt(position, pn); objectNormal = normalize(objectNormal + pn * sign(dot(objectNormal, pocket[position.x > 0. ? 3 : 7].xyz) + 1e-6)); } skinSetup(); objectNormal = skinN(objectNormal);');
  };
}
