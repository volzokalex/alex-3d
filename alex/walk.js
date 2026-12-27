// He walks: recorded steps (walk-data.js) laid over footprints that are planned one step ahead. A planted foot is a fixed print on the floor, legs follow by IK, so it cannot slide.
// The pelvis runs between the prints (quadratic spline over the last three), the recording adds its sway, bob and rotations. u = 0..1 is one step: strike of the supporting foot to strike of the swinging one.
class Walk {
  static SET = {
    speed: 1.05, fast: 1.36, near: .85,        // m/s: normal, with Shift, for ways under 1.2 m
    ratio: .36,                                // step length = sqrt(ratio * speed): long calm steps
    gain: .36,                 // m/s more per step; degrees per step where he arrived and only turns (opening, closing)
    turn: [54, 48], small: [52, 64], arc: [.24, .31],      // degrees per small step: where he arrived and only turns (opening, closing); on the way, and with Shift; metres of a small step from rest and out of a walk
    foot: { open: 84, close: 24, pivot: 48, gap: .100, side: .070 },   // a foot against the standing one: degrees it can turn out and in, degrees the standing one turns on its ball to help; metres between two shoes, and to its own side
    room: .30,                                 // metres he keeps from a thing while he turns past it
    last: .54,                                 // the last step before he stands is a shorter one
    width: [.109, .050],                       // half distance of the ankles: standing (from the scan) and walking, metres
    time: { start: [.80, .68], stop: [.58, .60, .85], turn: [.46, .12], small: [.31, .33], back: .60 },   // seconds
    lift: .030, clear: .007,                   // height of a foot in a turn; least gap under a swinging shoe, metres
    roll: 34, soft: 8, relax: .32,             // shoe: degrees it bends at the ball before the tip rolls; softness; share of a step until the toes are straight again
    head: [46, 14], look: 6.5,                 // degrees head and chest go ahead of the hips; how fast, 1/s
    settle: .36, begin: .95, arms: .60,                   // seconds in which a seam between two steps, and any other pose at the beginning, fades
    rest: { arm: .11, right: 1.45, fore: .05, bend: .10, side: .022, hip: .035, low: .004, fingers: .22 },   // standing: radians upper arms come in, swing forward, elbows bend; metres and radians the hips go over his left leg; bend of the fingers
    // a corner in two steps, as recorded (CMU 69_22, 69_26, 16_19): the foot on the side of the turn opens and lands turned out, the other one goes round it, the hips follow within that step
    corner: { from: [34, 58],                  // degrees from which a turn is a corner: out of rest, while walking
      rest: [32, 58, 68, 76], walk: [32, 54, 64, 70],   // degrees the foot opens for turns of 45, 90, 135, 180
      round: 72, plant: 24, help: 20,          // degrees the other foot goes on at most; turned in where he stops himself on the outer foot first; the standing one turns on its ball in a turn to the back
      L: [.31, .37, .40], T: [.62, .54, .45],  // metres and seconds: opening from rest, while walking, stopping on the outer foot
      pass: [.54, .32, .58, .52],              // the step round: metres for a small and a large rest of the turn, seconds
      weight: .035, ball: 26, head: 62, look: 10 },          // metres the hips go over the standing leg before the foot leaves; degrees the leaving foot turns on its ball; degrees and speed of the head
    side: { most: .62, step: .40, T: [.36, .17], close: .42, heel: [.24, .16] },   // short ways to the side: metres up to which he does not turn, metres of one step, seconds (and per metre / .43), seconds of the closing foot; radians its heel comes up while it is still behind, and more as it leaves
    tuck: { up: -.10, out: .06, bend: 1.28 }   // arms between the devices: radians
  };
  static J = 14;
  constructor(rig, stance, map, data = WALK) {
    const T = THREE, J = Walk.J; this.rig = rig; this.map = map || null; this.id = rig.id; this.names = data.names; this.idx = data.names.map(n => rig.id[n]); this.par = this.idx.map(i => this.idx.indexOf(rig.bones[i].parent));
    const q = p => [p.x, p.y, p.z, p.w], v = p => [p.x, p.y, p.z], A = n => Float64Array.from(n); this.off = this.idx.map(i => A(v(rig.off[i])));
    const W = stance.map(([, r]) => r), loc = i => { const p = rig.bones[i].parent; return p < 0 ? W[i].clone() : W[p].clone().invert().multiply(W[i]); }; this.base = this.idx.map(i => A(q(loc(i)))); this.inv = this.base.map(b => A([-b[0], -b[1], -b[2], b[3]]));
    this.home = A(v(stance[0][0])); this.leg = ['L', 'R'].map(k => {
      const id = n => rig.id[n + k], at = i => stance[i][0], th = id('thigh'), sh = id('shin'), ft = id('foot'), to = id('toe'), d = at(to).clone().sub(at(ft)).setY(0), a = d.length(); d.normalize();
      const u = at(ft).clone().sub(at(th)).normalize(), f = at(sh).clone().sub(at(th)); f.addScaledVector(u, -f.dot(u)); if (f.length() < .004 || f.z < 0) f.set(0, 0, 1); f.addScaledVector(u, -f.dot(u)).normalize();
      const fr = (from, up) => { const x = at(up).clone().sub(at(from)).normalize(), z = f.clone().addScaledVector(x, -f.dot(x)).normalize(), y = z.clone().cross(x), m = new T.Matrix4().makeBasis(x, y, z); return A(q(new T.Quaternion().setFromRotationMatrix(m).invert().multiply(W[from]))); };
      return { th, sh, ft, to, hip: A(v(rig.off[th])), l1: at(sh).distanceTo(at(th)), l2: at(ft).distanceTo(at(sh)), fwd: A(v(f)), q1: fr(th, sh), q2: fr(sh, ft), qf: A(q(W[ft])), qt: A(q(W[to])), dir: [d.x, d.z], a, H: at(ft).y, hb: at(to).y, toe: A(v(at(to).clone().sub(at(ft)))), x: at(ft).x, z: at(ft).z };
    });
    this.fx = (this.leg[0].x + this.leg[1].x) / 2; this.fz = (this.leg[0].z + this.leg[1].z) / 2; this.bx = this.home[0] - this.fx; this.bz = this.home[2] - this.fz;
    this.axis = ['L', 'R'].map(k => { const a = rig.rest, s = n => a[rig.id[n + k]], n = s('fore').clone().sub(s('upper')).cross(s('hand').clone().sub(s('fore'))).normalize(); return [n.x, n.y, n.z]; });
    this.load(data); const N = this.NO = 4 + J * 3 + 4; for (const k of ['D', 'V', 'x0', 'v0', 'O2']) this[k] = new Float64Array(N); this.O = new Float64Array(N); this.c = new Float64Array(7 + J * 3); this.d = new Float64Array(7 + J * 3);
    this.P = new Float64Array(66); this.Q = new Float64Array(88); this.a = Array.from({ length: 8 }, () => new Float64Array(4)); this.sole = { f: 0, y: 0, t: 0 }; this.dots = [new Float64Array(Walk.GUARD.length * 3), new Float64Array(Walk.GUARD.length * 3)];
    this.foot = [[0, 0, 0], [0, 0, 0]]; this.phi = [0, 0, 0]; this.s = { FO: [0, 0, 0], FA: [0, 0, 0], FN: [0, 0, 0], FB: [0, 0, 0], FG: [0, 0, 0], FP: [0, 0, 0], FT: [0, 0, 0], twist: 0, over: false, side: false, rear: false, turn: 0, wasTurn: 0, ua: -1, ub: 0, fresh: true, near: 0, a0: 0, a1: 0, a2: 0, size: 0, x: 0, z: 0, pivot: 0, phi: [0, 0, 0], sw: 0, kind: '', i: 0, T: 1, L: 0, A0: 0, A1: 0, f0: 0, f1: 0, r0: 1, r1: 1, uo: .22, ease: 0, last: false, bend: 0, bend0: 0 };
    this.old = [0, 0, 0]; this.sense = 0; this.sidle = this.aside = false; this.watch = null; this.turning = 0; this.bent = 0; this.dy = 0; this.fy = NaN; this.fv = 0; this.lean = 0; this.ln = 0; this.w = 0; this.u = 0; this.t = 0; this.v = 0; this.state = 'stand'; this.mode = 'idle'; this.path = null; this.goal = null; this.face = null; this.head = 0; this.hv = 0; this.nod = 0; this.nv = 0; this.k = 0; this.kv = 0; this.age = 9; this.Tr = .1; this.contact = [1, 1]; this.planted = [new Float64Array(4), new Float64Array(4)]; this.look = null; this.eye = [0, 0, 0]; this.hg = 0; this.lead = 0; this.round = false; this.way = 0; this.sc = this.sv = 0; this.loose = this.lv = 0; this.land = [1, 1]; this.gx = this.gz = 0; this.onarrive = null; this.place(0, 0, 0);
  }
  // ------------------------------------------------ recorded steps
  load(d) {
    const b = Uint8Array.from(atob(d.data), c => c.charCodeAt(0)), q = new Int16Array(b.buffer), C = 7 + Walk.J * 3, R = d.n + 3; this.n = d.n; this.C = C; this.tab = {};
    const mirror = X => { const Y = new Float32Array(X.length), sw = j => j < 6 ? j : j < 10 ? j + 4 : j - 4; for (let r = 0; r < R; r++) { const o = r * C; for (let c = 0; c < 7; c++) Y[o + c] = c === 5 ? -X[o + c] : X[o + c]; for (let j = 0; j < Walk.J; j++) { const s = o + 7 + sw(j) * 3, t = o + 7 + j * 3; Y[t] = X[s]; Y[t + 1] = -X[s + 1]; Y[t + 2] = -X[s + 2]; } } return Y; };
    for (const k in d.kinds) { const m = d.kinds[k], list = m.uo.map((uo, i) => { const X = new Float32Array(R * C); for (let e = 0; e < X.length; e++) X[e] = q[m.at + i * X.length + e] / 32000 * m.scale[e % C]; return X; }), first = m.first === 'L' ? 0 : 1, loop = k === 'slow' || k === 'fast'; this.tab[k] = { uo: m.uo, L: m.L, at: list.map((X, i) => { const s = (first + i) % 2, r = [null, null]; r[s] = X; r[1 - s] = loop ? list[1 - i] : mirror(X); return r; }) }; }
  }
  /** Adds one recorded step to c. w: weight for all channels, g: for the ones that grow with the step. */
  add(c, kind, i, sw, u, w, g) {
    if (w < 1e-6) return; const X = this.tab[kind].at[i][sw], C = this.C, x = Math.max(0, Math.min(this.n, u * this.n)) + 1, j = Math.min(this.n, Math.floor(x)), f = x - j, f2 = f * f, f3 = f2 * f, a = -.5 * f3 + f2 - .5 * f, b = 1.5 * f3 - 2.5 * f2 + 1, e = -1.5 * f3 + 2 * f2 + .5 * f, h = .5 * f3 - .5 * f2, o = j * C;
    { const n = 1 - f, p = n * n * n / 6, q = (3 * f3 - 6 * f2 + 4) / 6, r = (-3 * f3 + 3 * f2 + 3 * f + 1) / 6, s = f3 / 6; for (let k = 4; k < C; k++) c[k] += (X[o - C + k] * p + X[o + k] * q + X[o + C + k] * r + X[o + 2 * C + k] * s) * w * g; }   // body: smooth in its acceleration too; feet: exact at the ends
    for (let k = 0; k < 4; k++) c[k] += (X[o - C + k] * a + X[o + k] * b + X[o + C + k] * e + X[o + 2 * C + k] * h) * w * (k === 2 ? 1 : g);
  }
  // ------------------------------------------------ small mathematics, without garbage
  static S(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  static wrap(a) { return a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); }
  static mul(o, a, b) { const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o; }
  static rot(o, q, x, y, z) { const a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x); o[0] = x + q[3] * a + q[1] * c - q[2] * b; o[1] = y + q[3] * b + q[2] * a - q[0] * c; o[2] = z + q[3] * c + q[0] * b - q[1] * a; return o; }
  static exp(o, x, y, z) { const a = Math.sqrt(x * x + y * y + z * z), k = a < 1e-9 ? .5 : Math.sin(a / 2) / a; o[0] = x * k; o[1] = y * k; o[2] = z * k; o[3] = Math.cos(a / 2); return o; }
  static log(q, O, i) { const s = q[3] < 0 ? -1 : 1, l = Math.hypot(q[0], q[1], q[2]), k = l < 1e-9 ? 2 * s : 2 * Math.atan2(l, q[3] * s) / l * s; O[i] = q[0] * k; O[i + 1] = q[1] * k; O[i + 2] = q[2] * k; }
  static frame(o, x, y, z, fx, fy, fz) {   // rotation whose first axis is (x, y, z) and whose third one looks to f
    const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; const d = fx * x + fy * y + fz * z; fx -= d * x; fy -= d * y; fz -= d * z; const m = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz); fx *= m; fy *= m; fz *= m; const a = fy * z - fz * y, b = fz * x - fx * z, c = fx * y - fy * x, t = x + b + fz;
    if (t > 0) { const s = .5 / Math.sqrt(t + 1); o[3] = .25 / s; o[0] = (c - fy) * s; o[1] = (fx - z) * s; o[2] = (y - a) * s; } else if (x > b && x > fz) { const s = 2 * Math.sqrt(1 + x - b - fz); o[3] = (c - fy) / s; o[0] = .25 * s; o[1] = (a + y) / s; o[2] = (fx + z) / s; } else if (b > fz) { const s = 2 * Math.sqrt(1 + b - x - fz); o[3] = (fx - z) / s; o[0] = (a + y) / s; o[1] = .25 * s; o[2] = (fy + c) / s; } else { const s = 2 * Math.sqrt(1 + fz - x - b); o[3] = (y - a) / s; o[0] = (fx + z) / s; o[1] = (fy + c) / s; o[2] = .25 * s; } return o; }
  // ------------------------------------------------ SHOE: contact with the floor and bend at the ball. The only place where both are computed.
  /** Bend of the shoe from the contact with the floor, not from the recording (its toe joint is noise). p: pitch of the foot, radians, + toes up; it stands for the height of the heel over a planted ball.
   *  free: 0 while the ball carries, 1 when the shoe is in the air. Returns the pitch of the toes against the floor: heel strike, stiff shoe on the heel; heel up, toes flat until the shoe is bent by `roll`, then the tip rolls; in the air the toes straighten. */
  static toes(p, free) { return Sole.toes(p, free, Walk.SET.roll, Walk.SET.soft); }
  /** Where the ankle is over its flat print while the shoe carries on heel (p > 0) or ball (p < 0): forwards f, height y; toe pitch t. ball: which edge. */
  static edge(L, p, ball, o) {
    const c = Math.cos(p), s = Math.sin(p); if (!ball) { const h = -.050; o.f = h - h * c - L.H * s; o.y = -h * s + L.H * c; o.t = p; return o; }
    const t = Walk.toes(p, 0), ct = Math.cos(t), st = Math.sin(t), tip = .076, jx = L.a + tip - tip * ct - L.hb * st, jy = -tip * st + L.hb * ct, y = L.H - L.hb; o.f = jx - L.a * c - y * s; o.y = jy - L.a * s + y * c; o.t = t; return o;
  }
  /** Lowest point of the shoe under the ankle, for a foot in the air. */
  static low(L, p, t) { const c = Math.cos(p), s = Math.sin(p), ct = Math.cos(t), st = Math.sin(t), j = L.a * s - (L.H - L.hb) * c; return Math.min(-.055 * s - L.H * c, j - L.hb * ct, j + .08 * st - L.hb * ct); }
  // ------------------------------------------------ orders
  /** Puts him there at once, standing. */
  place(x, z, yaw) { this.phi[0] = x; this.phi[1] = z; this.phi[2] = yaw; for (const k of [0, 1]) this.print(this.phi, k, Walk.SET.width[0], this.foot[k]); this.state = 'stand'; this.mode = 'idle'; this.path = this.goal = null; this.v = 0; this.x0.fill(0); this.v0.fill(0); this.age = 9; this.loose = this.lv = 0; this.restart(); }
  /** After a change of his feet at rest. */
  restart() { this.evaluate(0, this.O); this.D.set(this.O); this.V.fill(0); this.compose(); }
  /** Goes to a point; facing: direction he looks at the end, radians from +Z to +X, null: as he arrives. Returns the place he will really reach, or null. */
  walkTo(x, z, facing = null, fast = false) {
    const side = this.aside; this.sidle = false; this.sense = 0; const M = this.map, from = this.state === 'step' ? this.s.phi : this.phi; let p = [x, z], pts; this.limit = 0; const out0 = !!M && (this.inside(from) || M.inDock(x, z));
    if (M) { const a = [from[0], from[1]], d = M.dock, out = this.inside(from), home = M.inDock(x, z); if (home) { p = [d.x, d.z]; facing = d.facing; pts = out ? [a, p] : null; if (!pts) { const r = M.route(a, d.gate); if (!r) return null; pts = [...r, p]; } } else { p = M.nearest(x, z); pts = M.route(out ? d.gate : a, p); if (!pts) return null; if (out) pts.unshift(a); } this.out = out && !home; } else { pts = [[from[0], from[1]], p]; this.out = false; }
    this.path = pts; this.seg = 0; this.goal = p; this.face = facing; this.mode = 'go'; this.round = false; let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); this.pace = fast ? Walk.SET.fast : l < 1.2 ? Walk.SET.near : Walk.SET.speed;
    if (pts.length === 2 && !out0 && (this.state !== 'step' || this.s.turn === 4)) { const a = Math.abs(Walk.wrap(Math.atan2(p[0] - from[0], p[1] - from[1]) - from[2])), t = facing === null ? 0 : Math.abs(Walk.wrap(facing - from[2])); this.sidle = side ? l < 2.5 && t < .8 : l > .05 && l < Walk.SET.side.most && Math.abs(a - Math.PI / 2) < .8 && t < .5; }
    this.again(); return { x: p[0], z: p[1] };
  }
  /** Side steps to a point near him, trunk and eyes stay in front (or turn a little to facing). For a way along the board or the table. */
  sideTo(x, z, facing = null) { this.aside = true; try { return this.walkTo(x, z, facing); } finally { this.aside = false; } }
  /** Direction in the world while a key is held; (0, 0) stops. */
  steer(x, z, fast = false) { if (!x && !z) { if (this.mode === 'steer') this.stop(); return; } this.sidle = false; if (this.mode !== 'steer' || Math.abs(Walk.wrap(Math.atan2(x, z) - this.way)) > .5) this.sense = 0; const h = Math.atan2(x, z), M = this.map; this.pace = fast ? Walk.SET.fast : Walk.SET.speed; if (this.mode === 'steer' && Math.abs(Walk.wrap(h - this.way)) < .02) return; const f = this.state === 'step' ? this.s.phi : this.phi; this.out = this.inside(f); this.mode = 'steer'; this.way = h; this.path = this.goal = this.face = null; this.round = false; if (this.state === 'stand' && !this.ahead(f[0], f[1])) { this.mode = 'idle'; return; } this.again(); }
  /** While steered: looks along the way. Free floor needs no path; behind the things in the way he goes round them to the free floor; at the end of the floor he stops. false: he is there already. */
  ahead(x, z) {
    const M = this.map; if (!M) return true; const out = this.out && M.inDock(x, z), g = M.dock && M.dock.gate, ox = out ? g[0] : x, oz = out ? g[1] : z, dx = Math.sin(this.way), dz = Math.cos(this.way), r = M.along(ox, oz, dx, dz, this.round ? 1.5 : 2);
    if (this.round) { if (out || r.free < 1.5 && !r.edge && Math.hypot(this.goal[0] - x, this.goal[1] - z) > .3) return true; this.round = false; } this.path = this.goal = null;
    if (r.free >= (r.edge ? 2 : 1.2) || r.edge && r.out < .35) return true;
    if (!r.edge) { const p = M.beyond(ox, oz, dx, dz, r.free), way = p && M.route([ox, oz], p); if (way) { this.path = out ? [[x, z], ...way] : way; this.goal = p; this.seg = 0; this.round = true; return true; } }
    if (r.free < .2 && !out) return false; this.goal = [ox + dx * r.free, oz + dz * r.free]; this.path = [[ox, oz], this.goal]; if (out) this.path.unshift([x, z]); this.seg = 0; return true;
  }
  /** Still among the devices, or the step out of them can be planned again. */
  inside(f) { const M = this.map; return !!M && (M.inDock(f[0], f[1]) || M.inDock(this.phi[0], this.phi[1])); }
  /** Comes to rest with the next steps; on the way out of the devices he goes out first. */
  stop() { if (this.mode === 'idle') return; const f = this.state === 'step' ? this.s.phi : this.phi, d = this.state === 'step' && this.s.L / this.s.T > .7 && !this.s.last ? .42 : 0, x = f[0] + Math.sin(f[2]) * d, z = f[1] + Math.cos(f[2]) * d, ok = d && (!this.map || this.map.free(x, z)); const out = this.out && this.inside(f), g = out && this.map.dock.gate; this.goal = out ? [g[0], g[1]] : ok ? [x, z] : [f[0], f[1]]; this.path = [[f[0], f[1]], this.goal]; this.seg = 0; this.face = null; this.mode = 'go'; this.round = false; this.out = out; this.again(); }
  get moving() { return this.state !== 'stand'; }
  /** A new order while the foot of this step still stands: the step is planned again. */
  again() {
    const s = this.s; if (this.state !== 'step') return; if (this.u < s.uo * .9 && !s.last && s.i === 0) { const k = s.kind, a = s.stand; s.r0 = this.rate; s.ub = this.u; if (!this.plan(s.sw, a, true)) s.kind = k; this.seam(Walk.SET.settle); return; }
    this.aim(this.phi[0], this.phi[1]); if (this.u < .66 && !this.out && s.turn !== 4 && !(s.last && s.i === 1)) this.air();
  }
  /** Right about he begins over the side of the free foot, and then goes on the same way round until he is there. */
  about(d, sg) { const a = Math.abs(d), D = Math.PI / 180; if (a > 100 * D) { const q = this.sense || (a > 150 * D ? sg : 0); if (d * q < 0) d += 2 * Math.PI * q; this.sense = Math.sign(d); } else this.sense = a > 20 * D ? Math.sign(d) : 0; return d; }
  /** Room for a step to (nx, nz): not nearer to a thing than SET.room, or than he is already. */
  clear(x, z, nx, nz) { const M = this.map, R = Walk.SET.room; return !M || M.inDock(nx, nz) || M.dist(nx, nz) >= (M.inDock(x, z) ? R : Math.min(R, M.dist(x, z))); }
  /** A new order while the foot is in the air: it comes down sooner and turned as far as the time allows, that breaks the way he had. */
  air() {
    const s = this.s, D = Math.PI / 180, [x, z, yaw] = this.phi, sg = s.sw ? -1 : 1; let H = this.way; if (this.path) { this.track(x, z); if (this.far < .3) return; H = this.dir; }
    const d = this.about(Walk.wrap(H - yaw), sg), a = Math.abs(d); if (a < 35 * D) return; const left = Walk.S((.95 - this.u) / .55), open = d * sg > 0 && a > 58 * D, lim = (open ? 56 : d * sg > 0 ? 44 : 22) * left * D, dy = Math.max(-lim, Math.min(lim, d)), L = s.L * (1 - .35 * left * Walk.S((a / D - 35) / 75)), h = yaw + dy; if (Math.abs(s.phi[2] - h) < .05 && L > s.L - .02) return;
    const was = this.old; for (let e = 0; e < 3; e++) was[e] = s.phi[e];
    let l = L; for (let i = 0; i < 4 && !this.clear(x, z, x + Math.sin(h) * l, z + Math.cos(h) * l); i++) l *= i < 3 ? .55 : 0; s.phi[0] = x + Math.sin(h) * l; s.phi[1] = z + Math.cos(h) * l; s.phi[2] = h; s.last = false; if (a > 58 * D) s.turn = open && left > .5 ? 1 : 2; for (let e = 0; e < 3; e++) s.FP[e] = s.FN[e]; s.ua = this.u; const w = Walk.SET.width[1] + .02; this.fit(s.sw, w, false); s.r1 = Math.max(s.r1, 1 / Math.min(s.T, .46));
    { const G = s.FG, F = s.FP, t = (.93 - s.ua) / s.r1, e = Math.min(1, 2.6 * t * t / (Math.hypot(G[0] - F[0], G[1] - F[1]) + 1e-6), 14 * t * t / (Math.abs(G[2] - F[2]) + 1e-6)); if (e < 1) { for (let i = 0; i < 3; i++) G[i] = F[i] + (G[i] - F[i]) * e; this.apart(s.sw); this.body(s.sw, w); } }   // no more than the hips can follow in the time left
    if (!this.clear(x, z, s.phi[0], s.phi[1])) { for (let e = 0; e < 3; e++) { s.FG[e] = s.FP[e]; s.phi[e] = was[e]; } s.ua = -1; this.detour(false); return; }   // no room for it: as he wanted before
    s.L = Math.hypot(s.phi[0] - x, s.phi[1] - z); s.r0 = this.rate; s.ub = this.u; s.T = 1 / s.r1;
  }
  /** Where the foot can really go: turned in no further than a hip allows (the standing foot turns on its ball to help), on its own side, never on or across the standing shoe. Sets s.FG and, if it had to give way, s.phi. */
  fit(sw, w, turn) {
    const s = this.s, S = Walk.SET.foot, D = Math.PI / 180, sg = sw ? -1 : 1, B = s.FB, G = s.FG; let c = Walk.wrap(s.phi[2] - B[2]) * sg, moved = false; const full = s.phi[2]; if (turn) s.pivot = c < -S.close * D ? -sg * Math.min(S.pivot * D, -c - S.close * D) : s.turn === 1 ? sg * Walk.SET.corner.help * D * Walk.S((c / D - 56) / 16) : 0; c -= s.pivot * sg;
    if (c < -(S.close + 12) * D) { s.phi[2] = full - sg * (c + (S.close + 12) * D); moved = true; } else if (c > S.open * D) { s.phi[2] = full - sg * (c - S.open * D); moved = true; }
    this.print(s.phi, sw, w, G); this.stand(1); const F = s.FA, m = F[2] + (G[2] - F[2]) * .5, lx = Math.cos(m) * sg, lz = -Math.sin(m) * sg; const side = (G[0] - F[0]) * lx + (G[1] - F[1]) * lz; let q = S.side - side; if (q > 0) { G[0] += lx * q; G[1] += lz * q; moved = true; }
    if (this.apart(sw)) moved = true;
    if (moved) this.body(sw, w); this.detour(turn && s.fresh); this.live(this.u);
  }
  /** Moves the new print to its own side until the two shoes have room, as they will stand at the end of the step. */
  apart(sw) { const s = this.s, S = Walk.SET.foot, G = s.FG, sg = sw ? -1 : 1; this.stand(1); const F = s.FA, m = (F[2] + G[2]) / 2, lx = Math.cos(m) * sg, lz = -Math.sin(m) * sg; let i = 0; for (; i < 14; i++) { const g = Walk.shoes(F, this.leg[1 - sw], G, this.leg[sw]); if (g >= S.gap) break; const q = S.gap - g + .004; G[0] += lx * q; G[1] += lz * q; } return i > 0; }
  /** How far the free foot swings out to pass the standing one: an arc over the whole way, just wide enough in its narrowest place. */
  detour(fresh) {
    const s = this.s, O = s.FO, q = s.FA, sd = s.sw ? -1 : 1, was = fresh ? 0 : s.a0 + (s.a1 - s.a0) * Walk.S((this.u - s.a2) / .3); let most = 0;
    for (let i = 2; i < 18; i++) {
      const w = i / 20, v = s.uo + (1 - s.uo) * (.12 + .62 * w), k = s.ua < 0 ? 1 : Walk.S((v - s.ua) / (.93 - s.ua)), n0 = s.FP[0] * (1 - k) + s.FG[0] * k, n1 = s.FP[1] * (1 - k) + s.FG[1] * k, yaw = O[2] + (s.FP[2] * (1 - k) + s.FG[2] * k - O[2]) * Walk.S(w * 1.06 - .03); if (v < this.u && s.ua >= 0) continue; this.stand(Walk.S((v - .16) / .66)); const qc = Math.cos(q[2]), qn = Math.sin(q[2]), x = O[0] + (n0 - O[0]) * w - q[0], z = O[1] + (n1 - O[1]) * w - q[1], f = x * qn + z * qc, r = (yaw - q[2]) * sd;
      const need = (.098 + (r > 0 ? .05 * Math.sin(Math.min(r, 1.57)) : .13 * Math.sin(Math.min(-r, 1.57))) - (x * qc - z * qn) * sd) * Walk.S((.36 - Math.abs(f - .04)) / .16) / Math.max(.5, 4 * w * (1 - w)); if (need > most) most = need;
      if (w > .2 && w < .92) { const b = 4 * w * (1 - w), T = this.tmp || (this.tmp = [0, 0, 0]); T[2] = yaw; for (let j = 0; j < 9; j++) { const e = most * b * sd; T[0] = q[0] + x + qc * e; T[1] = q[1] + z - qn * e; const g = Walk.shoes(q, this.leg[1 - s.sw], T, this.leg[s.sw]); if (g > .088) break; most += (.092 - g) * .8 / Math.max(.4, b); } }   // and shoe by shoe, from tip to heel
    }
    s.a0 = was; s.near = Math.max(Walk.S((Math.max(Math.abs(O[2] - s.FB[2]), Math.abs(s.FG[2] - s.FB[2])) - .12) / .3), Walk.S(most / .012)); s.a1 = Math.min(s.turn === 3 ? .32 : .24, most);   // in an ordinary step all of this is 0 s.a2 = fresh ? -1 : this.u;
  }
  /** Where he is, from his new print: the other way round than print. */
  body(sw, w) { const s = this.s, G = s.FG, x = this.fx + (sw ? -w : w), z = this.leg[sw].z, o = Math.cos(G[2]), n = Math.sin(G[2]); s.phi[0] = G[0] - x * o - z * n; s.phi[1] = G[1] + x * n - z * o; s.phi[2] = G[2]; }
  /** Gap between the middle lines of two shoes on the floor; 0 when they cross. */
  static shoes(F, A, G, B) {
    const c = Math.cos(F[2]), n = Math.sin(F[2]), e = Math.cos(G[2]), m = Math.sin(G[2]), ax = A.dir[0] * c + A.dir[1] * n, az = -A.dir[0] * n + A.dir[1] * c, bx = B.dir[0] * e + B.dir[1] * m, bz = -B.dir[0] * m + B.dir[1] * e, h = -.045, l = .245, x = F[0] + ax * h, z = F[1] + az * h, X = G[0] + bx * h, Z = G[1] + bz * h, p = (a, b, x0, z0, dx, dz) => { const t = Math.max(0, Math.min(l, (a - x0) * dx + (b - z0) * dz)); return Math.hypot(a - x0 - dx * t, b - z0 - dz * t); };
    const k = ax * bz - az * bx; if (Math.abs(k) > 1e-4) { const t = ((X - x) * bz - (Z - z) * bx) / k, u = ((X - x) * az - (Z - z) * ax) / k; if (t > 0 && t < l && u > 0 && u < l) return 0; }
    return Math.min(p(X, Z, x, z, ax, az), p(X + bx * l, Z + bz * l, x, z, ax, az), p(x, z, X, Z, bx, bz), p(x + ax * l, z + az * l, X, Z, bx, bz));
  }
  /** The standing foot, turned on its ball by the share k of s.pivot: the ball stays exactly where it is. */
  stand(k) { const s = this.s, B = s.FB, F = s.FA, L = this.leg[1 - s.sw], a = B[2] + s.pivot * k, c = Math.cos(B[2]), n = Math.sin(B[2]), e = Math.cos(a), m = Math.sin(a); F[0] = B[0] + ((L.dir[0] * c + L.dir[1] * n) - (L.dir[0] * e + L.dir[1] * m)) * L.a; F[1] = B[1] + ((-L.dir[0] * n + L.dir[1] * c) - (-L.dir[0] * m + L.dir[1] * e)) * L.a; F[2] = a; }
  /** Print B of foot k turned by a on its ball. */
  ball(k, B, a, F) { const L = this.leg[k], c = Math.cos(B[2]), n = Math.sin(B[2]), e = Math.cos(B[2] + a), m = Math.sin(B[2] + a); F[0] = B[0] + ((L.dir[0] * c + L.dir[1] * n) - (L.dir[0] * e + L.dir[1] * m)) * L.a; F[1] = B[1] + ((-L.dir[0] * n + L.dir[1] * c) - (-L.dir[0] * m + L.dir[1] * e)) * L.a; F[2] = B[2] + a; }
  /** Both prints as they are at u: the one he turns on, and the landing place, that can move while the foot is in the air. */
  live(u) { const s = this.s; if (s.twist) this.ball(s.sw, s.FO, s.twist * Walk.S(u / (s.uo + .06)), s.FT); else for (let e = 0; e < 3; e++) s.FT[e] = s.FO[e]; if (s.pivot) this.stand(Walk.S((u - .16) / .66)); else for (let e = 0; e < 3; e++) s.FA[e] = s.FB[e]; const q = s.ua < 0 ? 1 : Walk.S((u - s.ua) / (.93 - s.ua)); for (let e = 0; e < 3; e++) s.FN[e] = s.FP[e] + (s.FG[e] - s.FP[e]) * q; }
  // ------------------------------------------------ one step ahead
  print(phi, k, w, out) { const L = this.leg[k], x = this.fx + (k ? -w : w), z = L.z, c = Math.cos(phi[2]), s = Math.sin(phi[2]); out[0] = phi[0] + x * c + z * s; out[1] = phi[1] - x * s + z * c; out[2] = phi[2]; return out; }
  /** Rest of the way from p: length in this.rest, direction to a point ahead in this.dir. */
  track(x, z) {
    const P = this.path; let best = 1e9, at = 0, seg = this.seg; for (let i = this.seg; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 1, d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best - 1e-6) { best = d; at = t; seg = i; } if (i > this.seg + 6) break; }
    this.seg = seg; let ahead = .34 + .36 * this.v, px = P[seg][0] + (P[seg + 1][0] - P[seg][0]) * at, pz = P[seg][1] + (P[seg + 1][1] - P[seg][1]) * at, rest = 0, ax = this.goal[0], az = this.goal[1], got = false;
    for (let i = seg + 1; i < P.length; i++) { const l = Math.hypot(P[i][0] - px, P[i][1] - pz); if (!got && l >= ahead) { ax = px + (P[i][0] - px) * ahead / l; az = pz + (P[i][1] - pz) * ahead / l; got = true; } ahead -= l; rest += l; px = P[i][0]; pz = P[i][1]; }
    this.rest = Math.max(rest, best > .3 ? best : 0); this.dir = Math.atan2(ax - x, az - z); this.far = Math.hypot(this.goal[0] - x, this.goal[1] - z);
  }
  /** Plans the step of the foot sw. stand: he starts from rest. Returns false when nothing is left to do. */
  plan(sw, stand, again) {
    const S = Walk.SET, s = this.s, D = Math.PI / 180, [x, z, yaw] = this.phi, sg = sw ? -1 : 1, was = again ? s.was : s.kind, wasI = again ? s.wasI : s.i, wasLast = again ? false : s.last, v = stand ? 0 : this.v, before = again ? s.wasTurn : stand ? 0 : s.turn, rear = again ? s.rear : !stand && s.sign < 0, C = S.corner; let turn = 0, go = 0, nx = x, nz = z, dy = 0, L = 0, T = S.time.turn[0], w = S.width[0], kind = '', i = 0, last = false, sign = 1;
    if (this.mode === 'idle') return false; const M = this.map, clamp = (a, m) => Math.max(-m, Math.min(m, a));
    if (this.out && M && !M.inDock(x, z)) this.out = false;
    if (this.mode === 'steer' && !this.ahead(x, z)) { this.goal = [x, z]; this.path = [[x, z], [x, z]]; this.seg = 0; this.face = null; this.mode = 'go'; this.round = false; }
    if (this.out) { const g = M.dock.gate, d = Math.hypot(g[0] - x, g[1] - z), n = Math.max(1, Math.ceil(d / .34)); L = d / n; nx = x + (g[0] - x) / n; nz = z + (g[1] - z) / n; T = S.time.back; w = .085; sign = -1; dy = clamp(Walk.wrap(M.dock.facing - yaw), .3); }   // backwards out of the gear
    else {
      let H = this.way, rest = 99, at = false; if (this.path) { this.track(x, z); H = this.dir; if (!this.round) { rest = this.rest; at = this.far < .03 && rest < .06; } }
      if (at) {   // there: the other foot comes beside, then he turns to where he should look
        nx = this.goal[0]; nz = this.goal[1]; const d = this.face === null ? 0 : Walk.wrap(this.face - yaw), lim = (d * sg > 0 ? S.turn[0] : S.turn[1]) * D; dy = clamp(d, lim); const t = this.print([nx, nz, yaw + dy], sw, w, [0, 0, 0]), f = this.foot[sw], o = this.print([nx, nz, yaw], 1 - sw, w, [0, 0, 0]), g = this.foot[1 - sw];
        if (Math.abs(d) < .02 && Math.hypot(t[0] - f[0], t[1] - f[1]) < .02 && Math.abs(Walk.wrap(f[2] - yaw)) < .02) { if (Math.hypot(o[0] - g[0], o[1] - g[1]) < .02 && Math.abs(Walk.wrap(g[2] - yaw)) < .02) { this.mode = 'idle'; this.path = null; return false; } if (stand) return this.plan(1 - sw, true, again); }
        T = S.time.turn[0] + S.time.turn[1] * Math.abs(dy) / (S.turn[0] * D); if (wasLast) { kind = 'stop'; i = 1; T = S.time.stop[1]; } else if (this.sidle && before === 4) { turn = 4; T = S.side.close; }
      } else if (this.sidle) {   // real side steps: one foot out, the other one beside it
        const f = [this.goal[0] - x, this.goal[1] - z], left = f[0] * Math.cos(yaw) - f[1] * Math.sin(yaw) > 0, lead = left ? 0 : 1; if (sw !== lead) { if (stand) return this.plan(lead, true, again); T = S.side.close; } else { const n = Math.max(1, Math.ceil(this.far / S.side.step - .3)); L = this.far / n; nx = x + f[0] / n; nz = z + f[1] / n; T = S.side.T[0] + S.side.T[1] * L / .43 + (stand ? .12 : 0); }
        if (this.face !== null) dy = clamp(Walk.wrap(this.face - yaw), .35); turn = 4;
      } else if (rest < .36 && v < .25) { const d = this.far, n = Math.ceil(d / .30); nx = x + (this.goal[0] - x) / n; nz = z + (this.goal[1] - z) / n; L = d / n; T = S.time.back; w = .09; sign = Math.cos(H - yaw) < -.3 ? -1 : 1; }   // a short shuffle without turning
      else {
        const d = this.about(Walk.wrap(H - yaw), sg);
        const q0 = this.pace > S.speed ? 1 : 0, per = S.small[q0] * D, n0 = Math.max(1, Math.ceil(Math.abs(d) / per - .35)), dn = n0 > 1 || Math.abs(d) > 30 * D ? 1 - .2 * Walk.S((v - .7) / .5) : 1; dy = d / n0 * dn;   // a large turn is shared out over small steps, the first one out of a full walk a little less
        const a = Math.abs(dy) / D, bow = Walk.S((Math.abs(d) / D - 42) / 34), vn = Math.min(this.pace, stand ? .95 : v + S.gain), Tq = S.time.small[q0]; let l = Math.sqrt(S.ratio * vn) * (1 - .3 * Walk.S((a - 15) / 35)); l += (Math.min(l, S.arc[v > .5 ? 1 : 0] * (q0 ? 1.12 : 1)) - l) * bow; if (d * sg < 0) l *= 1 - .2 * bow;   // small steps along an arc: he slows down, goes round and speeds up again
        const deg = Math.abs(d) / D, slow = v < .45 || rear, room = l => !M || !M.inDock(x, z) && this.clear(x, z, x + Math.sin(yaw + go) * l, z + Math.cos(yaw + go) * l); let Tt = 0; go = dy;
        if (rest > .8) {
          const old = dy, l0 = l, big = q0 ? 1.1 : 1, side = Math.sign(d), tab = (t, a) => { const i = Math.max(0, Math.min(2, Math.floor(a / 45) - 1)); return t[i] + (t[i + 1] - t[i]) * Math.max(-.4, Math.min(1, a / 45 - 1 - i)); };
          if (before === 1 && d * sg < 0 && deg > 8) { const k = Walk.S((deg - 25) / 50); turn = 3; dy = side * Math.min(deg, C.round) * D; go = dy; l = Math.min(Math.sqrt(S.ratio * Math.min(this.pace, v + .45)), C.pass[0] + (C.pass[1] - C.pass[0]) * k) * big; Tt = (C.pass[2] + (C.pass[3] - C.pass[2]) * k) / big; }
          else if (deg > C.from[slow ? 0 : 1] && before !== 1) {
            if (d * sg > 0) { turn = 1; dy = side * Math.min(tab(slow ? C.rest : C.walk, deg), deg) * D; const back = Walk.S((deg - 90) / 90); go = slow ? dy * (1 + .4 * back) : dy * .6; l = (C.L[slow ? 0 : 1] + (slow ? .09 * (1 - Walk.S((deg - 40) / 45)) - .06 * back : 0)) * big; Tt = C.T[slow ? 0 : 1] / big; }
            else if (!slow && before !== 2) { turn = 2; dy = side * C.plant * D; go = dy * .4; l = Math.min(l0 < C.L[2] ? C.L[2] : l0, C.L[2] * big) * (deg > 100 ? .85 : 1); Tt = C.T[2] / big; }
          }
          if (turn && !room(l)) { if (room(l * .6)) l *= .6; else { turn = 0; dy = go = old; l = l0; } }
        }
        if (!turn && n0 > 1 && (rest < 1.1 || M && (M.inDock(x, z) || !M.free(x + Math.sin(yaw + dy) * l, z + Math.cos(yaw + dy) * l)))) l *= 1 - Walk.S((Math.abs(d) - Math.abs(dy)) / (50 * D));   // no room for an arc: the same small steps on the spot
        
        if (l < .16) { l = 0; T = Tq; if (Math.abs(dy) < .02) { this.mode = 'idle'; return false; } }
        else { const e = Math.min(l, S.last), n = rest < Math.max(e, .3) * 1.12 ? 1 : 1 + Math.max(1, Math.ceil((rest - e) / l - .14)); L = n === 1 ? rest : Math.min((rest - e) / (n - 1), l * 1.14); last = n === 1 && this.far < e * 1.12 + .04; if (last) { nx = this.goal[0]; nz = this.goal[1]; L = this.far; } else { nx = x + Math.sin(yaw + go) * L; nz = z + Math.cos(yaw + go) * L; }
          if (this.mode === 'steer' && !this.path && M && !M.free(nx, nz)) { let ok = false; for (const e of [15, -15, 30, -30, 50, -50, 75, -75]) { const a = yaw + dy + e * D, X = x + Math.sin(a) * L, Z = z + Math.cos(a) * L; if (M.free(X, Z)) { nx = X; nz = Z; dy = clamp(dy + e * D, 40 * D); ok = true; break; } } if (!ok) { this.goal = [x, z]; this.path = [[x, z], [x, z]]; this.seg = 0; this.face = null; this.mode = 'go'; this.round = false; return this.plan(sw, stand, again); } }
          if (M && !last && L && (!M.inDock(x, z) || !this.clear(x, z, nx, nz))) {   // never into a thing: a little aside or a shorter step
            const h = yaw + go; let f = 0, a = 0; for (let i = 0; i < 18 && !f; i++) { const q = i % 9, e = (q + 1 >> 1) * (q & 1 ? 14 : -14) * D, g = i < 9 ? 1 : .55; if (this.clear(x, z, x + Math.sin(h + e) * L * g, z + Math.cos(h + e) * L * g)) { f = g; a = e; } }
            if (f !== 1 || a) { if (!f && this.path) f = .4; L *= f; dy += a * .7; nx = x + Math.sin(h + a) * L; nz = z + Math.cos(h + a) * L; }
          }
          T = Math.min(before === 3 ? .64 : .74, S.ratio / Math.max(.3, L)); T += (Math.min(T, Tq) - T) * bow; if (stand && !turn) T = Math.max(T, .27 + .42 * L); if (turn) T = Tt; w = last ? S.width[0] : S.width[1] + .03 * Walk.S((.5 - L) / .3) + (turn === 2 ? .02 : turn ? 0 : d * sg < 0 ? .06 * bow : 0);   // the outer leg goes round the inner one
          if (stand && !turn && L > .3 && Math.abs(dy) < 35 * D) { kind = 'start'; T = S.time.start[0]; } else if (last && L > .36) { kind = 'stop'; T = Math.max(T, S.time.stop[0]); } else if (was === 'start' && wasI === 0 && L > .3) { kind = 'start'; i = 1; T = Math.max(T, S.time.start[1]); } }
      }
    }
    if (!again) s.bend0 = stand ? 0 : s.bend; s.bend = Walk.S((Math.abs(dy) / D - 20) / 40); s.size = L; this.aim(x, z); s.was = was; s.wasI = wasI; s.wasTurn = before; s.rear = rear; s.turn = turn; s.over = stand && (turn === 1 || turn === 4); s.side = turn === 4 && L > 0; s.kind = kind; s.x = x; s.z = z; s.i = i; s.last = last; s.stand = stand; s.sw = sw; s.T = T; s.L = L; s.phi[0] = nx; s.phi[1] = nz; s.phi[2] = yaw + dy; for (let e = 0; e < 3; e++) { s.FO[e] = this.foot[sw][e]; s.FB[e] = this.foot[1 - sw][e]; } s.ua = -1; s.pivot = 0; s.twist = 0; s.fresh = !again; this.fit(sw, w, true); if (turn === 1 || turn === 3) { s.twist = clamp((s.FG[2] - s.FO[2]) * .4, C.ball * D); const F = s.FT; for (let i = 0; i < 4; i++) { this.ball(sw, s.FO, s.twist, F); if (Walk.shoes(s.FB, this.leg[1 - sw], F, this.leg[sw]) >= Math.min(.105, Walk.shoes(s.FB, this.leg[1 - sw], s.FO, this.leg[sw]) - .002)) break; s.twist = i < 3 ? s.twist * .5 : 0; } } if (!last && !this.clear(x, z, s.phi[0], s.phi[1])) for (let i = 0; i < 9 && !this.clear(x, z, s.phi[0], s.phi[1]); i++) { const a = (x - s.phi[0]) * .4, b = (z - s.phi[1]) * .4; s.FG[0] += a; s.FG[1] += b; this.apart(sw); this.body(sw, w); this.detour(s.fresh); this.live(this.u); } if (kind !== 'stop' && !last && L) s.L = Math.hypot(s.phi[0] - x, s.phi[1] - z);
    if (!again) { s.A0 = stand ? 0 : s.A1; s.f0 = stand ? 0 : s.f1; s.r0 = stand ? 1 / T : s.r1; s.ub = 0; } s.A1 = turn === 4 ? .12 : Math.min(1.12, L / .6) * (sign < 0 ? .45 : 1); s.f1 = Walk.S((L / T - .95) / .35); s.sign = sign; s.r1 = 1 / T; s.ease = stand ? 1 : 0;
    s.uo = kind ? this.tab[kind].uo[i] : stand ? .34 : .18; const e = Math.hypot(s.FN[0] - s.FO[0], s.FN[1] - s.FO[1]); s.S = e; this.state = 'step'; return true;
  }
  /** The point his eyes go to: further along the way than his feet. */
  aim(x, z) { const P = this.path, e = this.eye; if (this.sidle) { const y = this.face === null ? this.phi[2] : this.face; e[0] = x + Math.sin(y) * 4; e[1] = z + Math.cos(y) * 4; e[2] = 1; return; } if (!P || this.round && this.seg >= P.length - 2) { e[0] = x + Math.sin(this.way) * 12; e[1] = z + Math.cos(this.way) * 12; e[2] = 1; return; } let i = this.out ? 2 : this.seg + 1; while (i < P.length - 1 && Math.hypot(P[i][0] - x, P[i][1] - z) < 1.1) i++; const p = P[Math.min(i, P.length - 1)]; e[0] = p[0]; e[1] = p[1]; e[2] = 1; }
  /** Right about: over which shoulder, 1 left, -1 right. Not into a thing; past the viewer rather than away from him; else over the side of the leg that carries less. */
  over(x, z, yaw, d) { const v = this.watch, M = this.map; let best = 0, at = 1; for (const q of [1, -1]) { const X = Math.cos(yaw) * q, Z = -Math.sin(yaw) * q; let p = q * Math.sign(d) * (Math.PI - Math.abs(d)) * 2 + (q < 0 ? .3 : 0); if (M && !(M.free(x + X * .45, z + Z * .45) && this.clear(x, z, x + X * .3, z + Z * .3))) p -= 9; if (v) { const a = v.x - x, b = v.z - z; p += (a * X + b * Z) / (Math.hypot(a, b) + .01); } if (q === 1 || p > best) { best = p; at = q; } } return at; }
  /** Which foot goes first: the one towards the turn, else the one behind. */
  first() { const [x, z, yaw] = this.phi, h = this.path ? (this.track(x, z), this.far < .03 ? this.face ?? yaw : this.dir) : this.mode === 'steer' ? this.way : yaw, d = Walk.wrap(h - yaw), L = this.foot[0], R = this.foot[1], c = Math.sin(yaw), e = Math.cos(yaw), b = (L[0] - R[0]) * c + (L[1] - R[1]) * e; if (this.out) { const t = Walk.wrap(this.way - yaw); return this.mode === 'steer' && Math.abs(b) < .08 && Math.abs(t) > .5 && Math.abs(t) < 2.6 ? t > 0 ? 0 : 1 : b > 0 ? 0 : 1; } if (Math.abs(d) > 2.6) { this.sense = this.over(x, z, yaw, d); return this.sense > 0 ? 0 : 1; } if (Math.abs(d) > .5) return d > 0 ? 0 : 1; return b > .04 ? 1 : b < -.04 ? 0 : this.s.sw; }
  // ------------------------------------------------ the pose he should have at u
  evaluate(u, O) {
    const s = this.s, S = Walk.SET, c = this.c, J3 = Walk.J * 3, st = this.state; c.fill(0); let FO = s.FO, FA = s.FA, FN = s.FN, wa = .5, wb = .5, wc = 0, A = 0, up = 0;
    if (st === 'stand') { FO = this.foot[0]; FA = this.foot[1]; FN = FO; }
    else {
      if (st === 'step') this.live(u); const e = st === 'settle' ? 1 - (1 - u) * (1 - u) * (1 + u) : s.ease ? u * u * (2 - u) : u, m = Walk.S(u); wa = .5 * (1 - e) * (1 - e); wb = .75 - (e - .5) * (e - .5); wc = .5 * e * e;
      if (st === 'settle') { if (s.i === 2) this.add(c, 'stop', 2, s.sw, u, 1, 1); c[0] = c[1] = c[2] = c[3] = 0; }
      else {
        A = s.A0 + (s.A1 - s.A0) * m; const f = s.f0 + (s.f1 - s.f0) * m, g = s.kind === 'start' ? s.i ? 1 - m : 1 : s.kind === 'stop' ? s.i ? 1 : m : 0, B = s.kind ? Math.min(1.1, Math.max(.55, s.i === 1 && s.kind === 'stop' ? 1 : s.size / this.tab[s.kind].L)) : 0; if (g) this.add(c, s.kind, s.i, s.sw, u, g, B); this.add(c, 'slow', 0, s.sw, u, (1 - g) * (1 - f), A); this.add(c, 'fast', 0, s.sw, u, (1 - g) * f, A);
        if (s.turn === 4) { const H = S.side.heel, k = Math.min(1.1, s.S / .4); if (s.side) c[0] -= H[0] * k * Walk.S((u - .5) / .5); else c[1] -= (H[0] + H[1] * Walk.S(u / .3)) * k * (1 - Walk.S((u - .32) / .5)); }   // side step
        const q = Math.max(0, Math.min(1, (u - s.uo) / (1 - s.uo))), h = Math.sin(Math.PI * q), low = (1 - g) * Math.max(0, 1 - A); c[3] += S.lift * h * h * low; c[1] -= .16 * h * h * low; c[4] *= s.sign; if (c[1] > 0) c[1] *= 1 - .65 * s.bend; if (c[0] > 0) c[0] *= 1 - .65 * s.bend0;   // turning steps are low and nearly flat
      }
    }
    if (st === 'step' && s.over) { const h = Math.sin(Math.PI * Math.min(1, u / .8)), l = Math.hypot(FA[0] - FO[0], FA[1] - FO[1]) || 1; up = S.corner.weight * h * h / l; }
    this.w = st === 'step' ? c[2] : 0; const ya = FO[2], yb = FA[2], yc = FN[2], y = wa * ya + wb * yb + wc * yc, sn = Math.sin(y), cs = Math.cos(y), px = this.bx + c[5], pz = this.bz + c[4];
    O[0] = wa * FO[0] + wb * FA[0] + wc * FN[0] + px * cs + pz * sn; if (st === 'step') { this.gx = .5 * (FA[0] + FN[0]) - (wa * FO[0] + wb * FA[0] + wc * FN[0]); this.gz = .5 * (FA[1] + FN[1]) - (wa * FO[1] + wb * FA[1] + wc * FN[1]); } O[1] = this.home[1] + c[6]; O[2] = wa * FO[1] + wb * FA[1] + wc * FN[1] - px * sn + pz * cs; O[3] = y; for (let k = 0; k < J3; k++) O[4 + k] = c[7 + k];
    if (up) { O[0] += (FA[0] - FO[0]) * up; O[2] += (FA[1] - FO[1]) * up; }   // his weight goes over the leg that stays
    const sw = st === 'stand' ? 0 : s.sw, o = 4 + J3; O[o + sw] = c[1]; O[o + 1 - sw] = c[0]; O[o + 2 + sw] = c[3]; O[o + 3 - sw] = 0;
    const b = .5 - .5 * Math.cos(this.t * 1.55), D = Math.PI / 180; O[4 + 6] -= .3 * b * D; O[4 + 9] -= .8 * b * D; O[4 + 12] += .5 * b * D; O[4 + 15] += .4 * b * D; O[4 + 20] += .8 * b * D; O[4 + 32] -= .8 * b * D;   // breath
    { const r = 1 - this.loose; O[1] += .0045 * r; O[4 + 3] -= .022 * (.5 + .5 * r); O[4 + 6] -= .026 * (.5 + .5 * r); O[4 + 9] -= .022 * (.5 + .5 * r); O[4 + 12] += .02 * r; }   // upright, more so at rest
    O[4 + 21] += .09 * this.loose; O[4 + 33] += .07 * this.loose; O[4 + 23] -= .05 * this.loose; O[4 + 35] += .085 * this.loose;   // walking, the arms hang closer to the body than in the scan
    { const r = (1 - this.loose) * (1 - this.k), R = S.rest; if (r > 1e-3) {   // at rest the arms hang by the jacket and most of his weight is on one leg; before the first step both is gone
      const a = r * R.arm, h = r * R.hip, n0 = this.axis[0], n1 = this.axis[1]; O[4 + 21] += r * R.fore; O[4 + 33] += r * R.fore * .8; O[4 + 23] -= a; O[4 + 35] += a * R.right; for (let e = 0; e < 3; e++) { O[4 + 24 + e] += r * R.bend * n0[e]; O[4 + 36 + e] += r * R.bend * .8 * n1[e]; }
      O[0] += R.side * r * cs; O[2] -= R.side * r * sn; O[1] -= R.low * r; O[4 + 2] += h; O[4 + 5] -= h * .55; O[4 + 8] -= h * .45; O[4 + 11] -= h * .25; O[4 + 14] += h * .2; } }
    if (st !== 'step') { const w = st === 'stand' ? 1 : Walk.S(u); O[0] += w * .004 * Math.sin(this.t * .43 + this.ph0) * cs; O[2] -= w * .004 * Math.sin(this.t * .43 + this.ph0) * sn; }
    if (this.arms && this.age < .5) { const h = Math.sin(Math.PI * this.age / .5), b = .18 * h * h; for (let a = 0; a < 2; a++) { const T = this.tucks[a], i = 7 + T[0] * 3; for (let e = 0; e < 3; e++) O[i + e] += b * T[2][e]; } }   // off the keys first, then down
    if (this.k > 1e-4) { const t = S.tuck; for (let a = 0; a < this.tucks.length; a++) { const T = this.tucks[a], g = T[1], n = T[2], i = 4 + T[0] * 3, k = this.k; O[i] += (t.up - O[i]) * k; O[i + 1] += -O[i + 1] * k; O[i + 2] += (t.out * g - O[i + 2]) * k; for (let e = 0; e < 3; e++) O[i + 3 + e] += (t.bend * n[e] - O[i + 3 + e]) * k; } }
    return O;
  }
  get tucks() { return this.tk || (this.tk = [[7, 1, this.axis[0]], [11, -1, this.axis[1]]]); }
  ph0 = 0;
  /** Between two plans the pose goes on from where it is, with the speed it has; the difference fades in T seconds. */
  seam(T) { this.cut = Math.max(T, this.Tr - this.age); }
  static fade(s) { return s >= 1 ? 0 : 1 - s * s * s * (10 + s * (6 * s - 15)); }
  static glide(s) { return s >= 1 ? 0 : s + s * s * s * (-6 + s * (8 - 3 * s)); }
  // ------------------------------------------------ one moment
  update(dt) {
    this.D[3] -= this.dy; this.dy = 0;
    const S = Walk.SET, s = this.s, N = this.NO, O = this.O, D = this.D, V = this.V; this.t += dt; let rate = 0;
    if (this.state === 'stand' && this.mode !== 'idle') { if (this.plan(this.first(), true)) { this.u = 0; this.seam(S.settle); } }
    if (this.state !== 'stand') {
      rate = this.rate = s.r0 + (s.r1 - s.r0) * Walk.S((this.u - s.ub) / .5); this.u += rate * dt;
      if (this.u >= 1) {
        const over = this.u - 1; this.seam(S.settle);
        if (this.state === 'step') { for (let e = 0; e < 3; e++) { this.foot[s.sw][e] = s.FG[e]; this.phi[e] = s.phi[e]; } this.stand(1); for (let e = 0; e < 3; e++) this.foot[1 - s.sw][e] = s.FA[e]; s.L = Math.hypot(this.phi[0] - s.x, this.phi[1] - s.z); this.v = s.L / s.T; const stop = s.kind === 'stop' && s.i === 1; this.u = over; if (!this.plan(1 - s.sw, false)) { const was = this.goal; s.sw = 1 - s.sw; for (let e = 0; e < 3; e++) { s.FO[e] = s.FN[e] = this.foot[s.sw][e]; s.FA[e] = s.FB[e] = this.foot[1 - s.sw][e]; } this.state = 'settle'; s.kind = ''; s.i = stop ? 2 : 0; s.last = false; s.r0 = s.r1; s.r1 = 1 / S.time.stop[2]; s.A1 = s.f1 = 0; this.v = 0; this.goal = null; if (was && this.onarrive) this.onarrive(); } }
        else { this.state = 'stand'; this.u = 0; }
      }
    }
    { const w = 7, to = this.state === 'step' ? 1 : 0, x = this.loose - to, c = this.lv + w * x, e = Math.exp(-w * dt); this.loose = to + (x + c * dt) * e; this.lv = (this.lv - w * c * dt) * e; }   // standing his legs are straight, walking they keep a little in hand
    for (let k = 0; k < 2; k++) this.land[k] = this.state === 'step' && k === s.sw && this.u > .6 ? 0 : Math.min(1, this.land[k] + dt / .22);
    // arms stay in while he is between the devices
    const M = this.map, want = M && this.tuck !== false && M.dock && (Math.hypot(O[0] - M.dock.x, O[2] - M.dock.z) < M.dock.reach && !this.out && (this.state !== 'stand' || this.mode !== 'idle' || this.keep)) ? 1 : 0; { const w = 5, x = this.k - want, c = this.kv + w * x, e = Math.exp(-w * dt); this.k = want + (x + c * dt) * e; this.kv = (this.kv - w * c * dt) * e; }
    this.evaluate(this.u, O); if (this.cut) { this.t += 1 / 240; const r = this.state === 'stand' ? 0 : this.rate; const k0 = this.k, l0 = this.loose, h = 1 / 240; this.k += this.kv * h; this.loose += this.lv * h; this.evaluate(Math.min(1, this.u + r / 240), this.O2); this.k = k0; this.loose = l0; this.t -= 1 / 240; this.evaluate(this.u, O); const w = Walk.wrap(D[3] - O[3]) + O[3] - D[3]; D[3] += w; for (let k = 0; k < N; k++) { this.v0[k] = V[k] - (this.O2[k] - O[k]) * 240; this.x0[k] = D[k] + V[k] * dt - O[k]; } this.Tr = this.cut; this.arms = this.fresh; this.fresh = false; this.age = 0; this.cut = 0; } else this.age += dt;
    const T = this.Tr, a = this.age / T, tv = Math.min(T, .4), f = Walk.fade(a), g = tv * Walk.glide(this.age / tv); const aa = this.arms ? this.age / S.arms : a, fa = aa === a ? f : Walk.fade(aa), tp = Math.min(T, .2), fp = this.arms ? f : Walk.fade(this.age / tp), gp = this.arms ? g : tp * Walk.glide(this.age / tp); for (let k = 0; k < N; k++) { const n = O[k] + this.x0[k] * (k > 45 ? fp : k > 21 ? fa : f) + this.v0[k] * (k > 45 ? gp : g); V[k] = (n - D[k]) / dt; D[k] = n; }
    this.sway(dt); this.gaze(dt); this.dt = dt; this.compose(); this.dt = 0;
  }
  /** In a turn the hips go round evenly over all the small steps and a little after the shoulders, and he leans into the arc. */
  sway(dt) {
    const D = this.D; if (!(Math.abs(this.fy - D[3]) < 3)) { this.fy = D[3]; this.fv = 0; }
    const w = 20, x = this.fy - D[3], c = this.fv + w * x, e = Math.exp(-w * dt); this.fy = D[3] + (x + c * dt) * e; this.fv = (this.fv - w * c * dt) * e; this.dy = this.fy - D[3]; D[3] += this.dy;
    const to = -Math.max(-.075, Math.min(.075, this.fv * Math.hypot(this.V[0], this.V[2]) * .035)), k = 9, y = this.lean - to, q = this.ln + k * y, f = Math.exp(-k * dt); this.lean = to + (y + q * dt) * f; this.ln = (this.ln - k * q * dt) * f;
  }
  /** Head first, then the chest: they look where he is going. */
  gaze(dt) {
    const S = Walk.SET, y = this.D[3]; let h = y; if (this.look) h = Math.atan2(this.look.x - this.D[0], this.look.z - this.D[2]); else if (this.state === 'step') { const e = this.eye, dx = e[0] - this.D[0], dz = e[1] - this.D[2]; h = this.mode !== 'idle' && dx * dx + dz * dz > .2 ? Math.atan2(dx, dz) : this.face !== null && this.mode === 'go' ? this.face : this.s.phi[2]; } { const to = this.state === 'step' && (this.s.turn === 1 || this.s.turn === 2 || this.s.turn === 3) ? 1 : 0; this.turning += (to - this.turning) * (1 - Math.exp(-dt * (to ? 20 : 4))); } const lim = (S.head[0] + (S.corner.head - S.head[0]) * this.turning) * Math.PI / 180, d = Walk.wrap(h - y), way = this.state === 'step' ? this.s.phi[2] - y : 0, g0 = Math.abs(d) > 1.9 && Math.abs(way) > .1 ? Math.sign(way) * lim : Math.abs(d) > 2.7 && this.head ? Math.sign(this.head) * lim : lim * Math.tanh(d / lim), g = this.hg = this.hg + (g0 - this.hg) * (1 - Math.exp(-dt * 13)), w = S.look + (S.corner.look - S.look) * this.turning,   // over the shoulder to which he turns
      sp = (x, v, to) => { const q = x - to, c = v + w * q, e = Math.exp(-w * dt); this.r0 = to + (q + c * dt) * e; this.r1 = (v - w * c * dt) * e; };
    this.lead = g0 - this.head; sp(this.head, this.hv, g); this.head = this.r0; this.hv = this.r1; sp(this.nod, this.nv, this.look ? Math.max(-.2, Math.min(.35, Math.atan2(1.68 - this.look.y, Math.hypot(this.look.x - this.D[0], this.look.z - this.D[2])))) * .7 : this.state === 'step' ? .05 : 0); this.nod = this.r0; this.nv = this.r1;
  }
  // ------------------------------------------------ bones
  compose() {
    const { P, Q, D, a: t } = this, J = Walk.J, S = Walk.SET, chest = S.head[1] / S.head[0], id = this.idx, h = this.head, W = Walk; this.pelvis(D);
    for (let j = 0; j < J; j++) {
      const i = id[j], o = 4 + j * 3, b = this.base[j]; let y = D[o + 1], x = D[o]; if (j > 0 && j < 4) y += h * chest / 3; else if (j === 4) { y += h * (1 - chest) * .42; x += this.nod * .4; } else if (j === 5) { y += h * (1 - chest) * .58; x += this.nod * .6; }
      W.exp(t[0], x, y, D[o + 2]); W.mul(t[1], b, t[0]); if (!j) { this.heading(t[2]); W.mul(t[0], t[2], t[1]); P[0] = D[0]; P[1] = this.py; P[2] = D[2]; } else { const p = id[this.par[j]] * 4, q = p / 4 * 3, f = this.off[j]; for (let e = 0; e < 4; e++) t[3][e] = Q[p + e]; W.mul(t[0], t[3], t[1]); W.rot(t[4], t[3], f[0], f[1], f[2]); P[i * 3] = P[q] + t[4][0]; P[i * 3 + 1] = P[q + 1] + t[4][1]; P[i * 3 + 2] = P[q + 2] + t[4][2]; }
      const n = Math.hypot(t[0][0], t[0][1], t[0][2], t[0][3]); for (let e = 0; e < 4; e++) Q[i * 4 + e] = t[0][e] / n;
    }
    this.leg[0].out = this.leg[1].out = 0; for (let k = 0; k < 2; k++) this.limb(k); for (let i = 0; i < 3 && this.guard(); i++) { this.limb(0); this.limb(1); }
  }
  /** The last safeguard: legs that would touch give way to their own sides, the free ankle and the knees; a foot on the floor does not move. Returns false when there is room.
   *  Every pair of points of the two legs has its say, weighed by how much room it lacks, so the answer never jumps from one place to another. */
  guard() {
    const { s } = this, W = Walk, A = this.leg[0], B = this.leg[1], X = Math.cos(this.D[3]), Z = -Math.sin(this.D[3]), step = this.state === 'step', G = W.GUARD, n = G.length, a = this.dots[0], b = this.dots[1], turn = step ? s.near : 0; let w2 = 0, w3 = 0, ta = 0, tb = 0;
    this.points(A, a); this.points(B, b); const more = -.009 + G.turn * turn;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = G[i], q = G[j], shoe = p[0] === 2 || q[0] === 2; const two = shoe && p[0] === q[0]; if (shoe && !turn || p[0] + q[0] === 0 && i + j < 3) continue;
      const x = a[i * 3] - b[j * 3], y = a[i * 3 + 1] - b[j * 3 + 1], z = a[i * 3 + 2] - b[j * 3 + 2], l = x * X + z * Z, R = p[2] + q[2] + (two ? .002 : more), h = R * R - (x * x + y * y + z * z - l * l); if (h <= 0) continue;
      let d = Math.sqrt(h) - l; if (d <= 0) continue; if (l < 0) d *= Math.min(1, h / (R * R * .4)); if (shoe) d *= turn; const e = d * d; w2 += e; w3 += e * d; ta += e * p[3]; tb += e * q[3];
    }
    if (w2 < 1e-12) return false; ta /= w2; tb /= w2; const most = 1.7 * w3 / w2, z = .010, x = Math.min(.12, most * most / (most + z)), k = s.sw, w = step ? this.w : 0, m = step ? W.S(Math.min(w, 1 - w) * 6) : 0, t = k ? tb : ta, C = this.leg[k], sd = k ? -1 : 1, e = x * m * Math.max(0, .35 + .65 * t); C.A[0] += X * sd * e; C.A[2] += Z * sd * e;
    const r = x * (1 - .8 * m); A.out = Math.min(.7, A.out + r * (1.1 - Math.abs(ta)) * 7); B.out = Math.min(.7, B.out + r * (1.1 - Math.abs(tb)) * 7); return true;
  }
  /** Points of a leg the safeguard looks at: bone (0 thigh, 1 shin, 2 shoe), share along it, radius of jeans or shoe there, how far down the leg: -1 hip, 0 knee, 1 ankle. */
  static GUARD = Object.assign([[0, .55, .098, -.45], [0, .7, .092, -.3], [0, .85, .084, -.15], [1, 0, .070, 0], [1, .2, .066, .2], [1, .4, .064, .4], [1, .6, .062, .6], [1, .8, .060, .8], [1, 1, .057, 1], [2, -.3, .046, 1], [2, .15, .048, 1], [2, .6, .048, 1], [2, 1.05, .044, 1]], { turn: .060 });
  points(L, o) { const P = this.P, G = Walk.GUARD; for (let i = 0; i < G.length; i++) { const g = G[i], b = (g[0] === 0 ? L.th : g[0] === 1 ? L.sh : L.ft) * 3, c = (g[0] === 0 ? L.sh : g[0] === 1 ? L.ft : L.to) * 3; for (let e = 0; e < 3; e++) o[i * 3 + e] = P[b + e] + (P[c + e] - P[b + e]) * g[1]; } }
  /** Feet first: a leg that trails and cannot reach lifts its heel further, as people do. Then the hips as low as both legs can reach. */
  /** The way the hips look, with the lean. */
  heading(o) { const y = this.D[3] / 2, l = this.lean / 2, c = Math.cos(y), n = Math.sin(y), e = Math.cos(l), m = Math.sin(l); o[0] = n * m; o[1] = n * e; o[2] = c * m; o[3] = c * e; }
  pelvis(D) {
    const { a: t, s } = this, W = Walk, o = 4 + W.J * 3, g = this.loose; W.exp(t[0], D[4], D[5], D[6]); W.mul(t[1], this.base[0], t[0]); this.heading(t[2]); W.mul(t[5], t[2], t[1]); let y = D[1]; const e = .0026 + .012 * g;
    for (let k = 0; k < 2; k++) {
      const L = this.leg[k], R = (L.l1 + L.l2) * (.9995 - .003 * g - .006 * this.bent); let p = D[o + k]; const lift = D[o + 2 + k]; this.ankle(k, p, lift); const A = L.A; W.rot(t[4], t[5], L.hip[0], L.hip[1], L.hip[2]); const hx = D[0] + t[4][0], hy = D[1] + t[4][1], hz = D[2] + t[4][2];
      const w = this.state === 'step' && k === s.sw ? this.w : 0, m = g * W.S(this.land[k]) * (1 - W.S(w / .16)) * (1 - W.S(p / .06)) * W.S(((hx - A[0]) * L.dx + (hz - A[2]) * L.dz - .05) / .17); if (m > 1e-3) { const d0 = W.gap(hx, hy, hz, A), z = .016, x = d0 - R, cut = m * (x > z ? x : x < -z ? 0 : (x + z) * (x + z) / (4 * z)); if (cut > 1e-6) { const want = d0 - cut; let lo = Math.max(-1.08, p - .95), hi = p; for (let i = 0; i < 15; i++) { p = (lo + hi) / 2; this.ankle(k, p, lift); if (W.gap(hx, hy, hz, A) > want) hi = p; else lo = p; } } }
      // a foot in the air limits the hips by the place where it will land, more and more: so they sink before the leg is straight, not at once
      let ax = A[0], ay = A[1], az = A[2], part = 1; if (this.state === 'step' && k === s.sw) if (this.u < .45) part = 1 - W.S(w / .16); else { part = W.S((this.u - .45) / .55); const N = s.FN, c = Math.cos(N[2]), n = Math.sin(N[2]), q = L.p, h = this.sole; const l = Math.max(0, q); W.edge(L, l + (Math.max(l, .17 * s.A1) - l) * (1 - W.S((this.u - .65) / .35)), false, h); ax = N[0] + (L.dir[0] * c + L.dir[1] * n) * h.f - this.gx; ay = h.y; az = N[1] + (-L.dir[0] * n + L.dir[1] * c) * h.f - this.gz; }   // gx, gz: way of the hips until then
      const dx = hx - ax, dz = hz - az, x = y - (ay - t[4][1] + Math.sqrt(Math.max(.2, R * R - dx * dx - dz * dz))); y -= (x > e ? x : x < -e ? 0 : (x + e) * (x + e) / (4 * e)) * part;
    }
    // a little earlier in turns, so that a landing leg does not stop them at once
    { const F = s.FA, to = this.state === 'step' ? W.S((Math.max(Math.abs(s.FO[2] - F[2]), Math.abs(s.FG[2] - F[2]), Math.abs(D[3] - F[2])) - .2) / .4) : 0; this.bent += (to - this.bent) * (1 - Math.exp(-(this.dt || 0) * (to > this.bent ? 14 : 3))); }
    // how far the hips give way follows softly; only a standing leg at its full length is a hard limit
    const cut = D[1] - y, h = this.dt; if (h > 0) { const v = 26 + 6 * this.bent, x = this.sc - cut, q = this.sv + v * x, f = Math.exp(-v * h); this.sc = cut + (x + q * h) * f; this.sv = (this.sv - v * q * h) * f; } else { this.sc = cut; this.sv = 0; }
    y = D[1] - this.sc; for (let k = 0; k < 2; k++) { const air = this.state === 'step' && k === s.sw && this.w > .001, m = air ? this.u > .6 ? W.S((this.u - .66) / .32) : 1 - W.S(this.w / .16) : 1; if (!m) continue; const L = this.leg[k], A = L.A, a = W.S(this.land[k]), R = (L.l1 + L.l2) * (.9975 + .0022 * a); W.rot(t[4], t[5], L.hip[0], L.hip[1], L.hip[2]); const dx = D[0] + t[4][0] - A[0], dz = D[2] + t[4][2] - A[2], x = y - (A[1] - t[4][1] + Math.sqrt(Math.max(.2, R * R - dx * dx - dz * dz))), z = .006 - (.0044 - .0014 * this.bent) * a; y -= m * (x > z ? x : x < -z ? 0 : (x + z) * (x + z) / (4 * z)); }
    this.py = y;
  }
  ankle(k, p, lift) {
    const L = this.leg[k], s = this.s, W = Walk, A = L.A || (L.A = new Float64Array(3)), o = this.sole, swing = this.state === 'step' && k === s.sw, w = swing ? this.w : 0, moving = swing && w > 1e-5, F = this.state === 'step' ? swing ? s.FT : s.FA : this.foot[k], N = s.FN; let yaw = F[2], free = 0;
    if (p > 0) p = p < .16 ? p * p / .32 : p - .08; else if (!moving) p *= W.S(this.land[k]);   // the sole comes down softly and does not bounce off its heel
    let c = Math.cos(yaw), n = Math.sin(yaw), dx = L.dir[0] * c + L.dir[1] * n, dz = -L.dir[0] * n + L.dir[1] * c;
    if (!moving) { W.edge(L, p, p < 0, o); A[0] = F[0] + dx * o.f; A[2] = F[1] + dz * o.f; A[1] = o.y; }
    else {
      W.edge(L, p, true, o); let x = F[0] + dx * o.f, z = F[1] + dz * o.f; const y = o.y; free = W.S((this.u - s.uo) / W.SET.relax); const yn = N[2];   // angles are counted on, never wrapped: also past 180 degrees
      yaw = F[2] + (yn - F[2]) * W.S(w * 1.06 - .03); const cn = Math.cos(yn), sn = Math.sin(yn); W.edge(L, p, false, o); const X = N[0] + (L.dir[0] * cn + L.dir[1] * sn) * o.f, Z = N[1] + (-L.dir[0] * sn + L.dir[1] * cn) * o.f; A[0] = x + (X - x) * w; A[2] = z + (Z - z) * w; A[1] = y + (o.y - y) * w;
      const q = s.FA, d = s.a0 + (s.a1 - s.a0) * W.S((this.u - s.a2) / .3), t = d * 4 * w * (1 - w) * (k ? -1 : 1); if (t) { A[0] += Math.cos(q[2]) * t; A[2] -= Math.sin(q[2]) * t; }   // around the standing leg on his own side, not through it
    }
    const tp = W.toes(p, free); if (moving || lift > 1e-5) { A[1] += lift; if (moving) { const q = Math.min(1, Math.min(w, 1 - w) * 7), gap = A[1] + W.low(L, p, tp) - W.SET.clear * W.S(q), e = .004; A[1] += gap > .05 ? 0 : e * Math.log(1 + Math.exp(-gap / e)) * W.S(q * 1.5); } }
    c = Math.cos(yaw); n = Math.sin(yaw); dx = L.dir[0] * c + L.dir[1] * n; dz = -L.dir[0] * n + L.dir[1] * c; L.yaw = yaw; L.dx = dx; L.dz = dz; L.p = p; L.tp = tp; this.contact[k] = moving || lift > .002 ? 0 : 1;
  }
  limb(k) {
    const { P, Q, a: t } = this, L = this.leg[k], W = Walk, A = L.A, i = L.th * 3; W.rot(t[4], Q, L.hip[0], L.hip[1], L.hip[2]); const hx = P[0] + t[4][0], hy = P[1] + t[4][1], hz = P[2] + t[4][2]; let ux = A[0] - hx, uy = A[1] - hy, uz = A[2] - hz;
    if (this.state === 'step' && k === this.s.sw && this.w > .12) { const l = Math.sqrt(ux * ux + uy * uy + uz * uz), z = .007, x = l - (L.l1 + L.l2) * .9945, m = x < -z ? 0 : x > z ? x : (x + z) * (x + z) / (4 * z), q = m / l * W.S((this.w - .12) / .3) * (1 - W.S((this.u - .90) / .10)); if (q > 0) { A[0] -= ux * q; A[1] -= uy * q; A[2] -= uz * q; ux -= ux * q; uy -= uy * q; uz -= uz * q; } }   // the knee of a swinging leg never snaps straight
    const d = Math.min(Math.sqrt(ux * ux + uy * uy + uz * uz), (L.l1 + L.l2) * .9999); { const l = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= l; uy *= l; uz *= l; }
    const y = this.D[3] + W.wrap(L.yaw - this.D[3]) * .5, c = Math.cos(y), n = Math.sin(y); let fx = L.fwd[0] * c + L.fwd[2] * n, fy = L.fwd[1], fz = -L.fwd[0] * n + L.fwd[2] * c; { const e = fx * ux + fy * uy + fz * uz; fx -= e * ux; fy -= e * uy; fz -= e * uz; const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l; }
    if (L.out) { const e = k ? -L.out : L.out, q = Math.cos(e), r = -Math.sin(e), gx = uy * fz - uz * fy, gy = uz * fx - ux * fz, gz = ux * fy - uy * fx; fx = fx * q + gx * r; fy = fy * q + gy * r; fz = fz * q + gz * r; }   // the knee gives way to its own side
    const m = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L.l1 * L.l1 - m * m)), kx = hx + ux * m + fx * r, ky = hy + uy * m + fy * r, kz = hz + uz * m + fz * r;
    W.frame(t[0], kx - hx, ky - hy, kz - hz, fx, fy, fz); this.bone(L.th, hx, hy, hz, W.mul(t[1], t[0], L.q1)); W.frame(t[0], A[0] - kx, A[1] - ky, A[2] - kz, fx, fy, fz); this.bone(L.sh, kx, ky, kz, W.mul(t[1], t[0], L.q2)); L.knee = Math.acos(Math.max(-1, Math.min(1, ((kx - hx) * (A[0] - kx) + (ky - hy) * (A[1] - ky) + (kz - hz) * (A[2] - kz)) / (L.l1 * L.l2))));
    // foot and toes: turned about the axis across the shoe
    t[2][0] = t[2][2] = 0; t[2][1] = Math.sin(L.yaw / 2); t[2][3] = Math.cos(L.yaw / 2); const ax = L.dz, az = -L.dx, s = Math.sin(-L.p / 2), st = Math.sin(-L.tp / 2); t[0][0] = ax * s; t[0][1] = 0; t[0][2] = az * s; t[0][3] = Math.cos(L.p / 2); W.mul(t[1], t[0], t[2]); W.rot(t[4], t[1], L.toe[0], L.toe[1], L.toe[2]); W.mul(t[3], t[1], L.qf); this.bone(L.ft, A[0], A[1], A[2], t[3]); t[0][0] = ax * st; t[0][2] = az * st; t[0][3] = Math.cos(L.tp / 2); W.mul(t[1], t[0], t[2]); W.mul(t[3], t[1], L.qt); this.bone(L.to, A[0] + t[4][0], A[1] + t[4][1], A[2] + t[4][2], t[3]);
    // the edge that carries, for checks
    const e = this.planted[k]; e[3] = this.contact[k] ? L.p > .02 ? 1 : L.p < -.02 ? L.tp < -.02 ? 3 : 2 : 4 : 0;
  }
  /** The pose as target: writes places and rotations of the 22 bones, like Limbs.body and Limbs.arm do for the playing pose. The fingers stay with Rig.loosen. */
  bone(b, x, y, z, q) { const { P, Q } = this, p = b * 3, s = b * 4, l = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); P[p] = x; P[p + 1] = y; P[p + 2] = z; Q[s] = q[0] * l; Q[s + 1] = q[1] * l; Q[s + 2] = q[2] * l; Q[s + 3] = q[3] * l; }
  /** Fingers hang a little bent while he stands. now: at once, for the first picture. */
  fingers(now) { const v = Walk.SET.rest.fingers * (1 - this.loose) * (1 - this.k); for (const k of ['L', 'R']) { const s = this.rig.loose[k]; s.calm = v; if (now) { s.want = v; for (let f = 0; f < 5; f++) s.bend.fill(v * Rig.FINGERS.gain[f], f * 3, f * 3 + 3); } } }
  static gap(x, y, z, A) { x -= A[0]; y -= A[1]; z -= A[2]; return Math.sqrt(x * x + y * y + z * z); }
  write(rig = this.rig) { const { P, Q } = this; for (let i = 0; i < 22; i++) { rig.pos[i].set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); rig.rot[i].set(Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]); } }
  /** Takes over from any pose. pos, rot: bones now; pos1, rot1: h seconds earlier (for the speed), or nothing. */
  begin(pos, rot, pos1, rot1, h = 1 / 240, T = Walk.SET.begin) {
    const read = (p, r, O, feet) => {
      const W = Walk, t = this.a, q = i => { t[6][0] = r[i].x; t[6][1] = r[i].y; t[6][2] = r[i].z; t[6][3] = r[i].w; return t[6]; }; O[0] = p[0].x; O[1] = p[0].y; O[2] = p[0].z; W.rot(t[4], q(0), 0, 0, 1); const y = O[3] = Math.atan2(t[4][0], t[4][2]);
      for (let j = 0; j < W.J; j++) { const i = this.idx[j]; if (!j) { t[2][0] = t[2][2] = 0; t[2][1] = -Math.sin(y / 2); t[2][3] = Math.cos(y / 2); W.mul(t[1], t[2], q(0)); } else { const c = r[this.idx[this.par[j]]]; t[3][0] = -c.x; t[3][1] = -c.y; t[3][2] = -c.z; t[3][3] = c.w; W.mul(t[1], t[3], q(i)); } W.mul(t[0], this.inv[j], t[1]); W.log(t[0], O, 4 + j * 3); }
      for (let k = 0; k < 2; k++) { const L = this.leg[k], o = 4 + W.J * 3; W.rot(t[4], q(L.ft), L.dir[0], 0, L.dir[1]); const e = Math.asin(Math.max(-1, Math.min(1, t[4][1]))), a = Math.atan2(t[4][0], t[4][2]) - Math.atan2(L.dir[0], L.dir[1]); const g = Math.abs(e) < .012 ? 0 : e; O[o + k] = g > 0 ? g < .08 ? Math.sqrt(g * .32) : g + .08 : g; W.edge(L, g, g < 0, this.sole); O[o + 2 + k] = Math.max(0, p[L.ft].y - this.sole.y); if (O[o + 2 + k] < .003) O[o + 2 + k] = 0; if (feet) { const l = Math.hypot(t[4][0], t[4][2]) || 1, F = this.foot[k]; F[0] = p[L.ft].x - t[4][0] / l * this.sole.f; F[1] = p[L.ft].z - t[4][2] / l * this.sole.f; F[2] = W.wrap(a); } }
    };
    read(pos, rot, this.D, true); if (pos1) { read(pos1, rot1, this.V, false); for (let k = 0; k < this.NO; k++) this.V[k] = Math.max(-9, Math.min(9, (this.D[k] - (k === 3 ? this.D[3] + Walk.wrap(this.V[3] - this.D[3]) : this.V[k])) / h)); } else this.V.fill(0);
    const [L, R] = this.foot; R[2] = L[2] + Walk.wrap(R[2] - L[2]); const y = this.phi[2] = (L[2] + R[2]) / 2, mx = (L[0] + R[0]) / 2, mz = (L[1] + R[1]) / 2, c = Math.cos(y), n = Math.sin(y); this.phi[0] = mx - this.fx * c - this.fz * n; this.phi[1] = mz + this.fx * n - this.fz * c; this.state = 'stand'; this.mode = 'idle'; this.path = this.goal = null; this.u = 0; this.v = 0; this.k = this.kv = 0; this.head = this.hv = this.nod = this.nv = this.hg = 0; this.ph0 = -this.t * .43; this.Tr = 0; this.age = 1; this.fresh = true; this.sc = this.sv = 0; this.land[0] = this.land[1] = 1; this.seam(T);
  }
}
if (typeof module !== 'undefined') module.exports = { Walk };
