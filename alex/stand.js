// How he stands at the gear: a step position with the weight over the front foot, the rear foot on its ball, the trunk leaning from the hips; and the foot that taps the beat.
// A state of its own: Stand.set(false) brings back the plain stance of the scan (needed later for walking). Limbs asks for the offsets, player.js moves the time on.
const Stand = {
  SET: {
    front: 'L',
    step: { front: [.004, .095], rear: [-.012, -.140] },   // metres from the feet of the scan: sideways, forwards
    heel: 33,                                              // degrees the rear heel is up; the shoe bends at the ball of the foot
    pelvis: [.018, -.012, .044],                           // metres; to the front foot, down (soft knees), forwards
    lean: { pelvis: 5.5, spine1: 2, spine2: 2, chest: 1.5, neck: 1.5, head: 4 },   // degrees; the head looks down to the gear
    turn: -3,                                              // degrees the hips follow the rear leg
    change: .9,                                            // seconds to take or leave the position
    tap: { up: 11, toe: 5, low: .55, rest: .17, half: .3, rise: [.30, .70], drop: .80, fade: 1.6 },   // degrees at the ankle and at the ball; weakest tap; share of bars without a tap and of phrases with every second beat only; phase of one beat; seconds to start and stop
    shift: { every: [14, 32], x: .013, z: .010, side: 1.1, speed: 2.2 }   // seconds between two shifts of the weight; metres, degrees, 1/s
  },
  on: true, k: 1, lift: 0, live: 0, weight: { now: 0, v: 0, goal: 0, next: 9 },
  set(on) { this.on = on; },
  /** 0..1, always the same for one beat of the song. */
  dice(n, s = 1) { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); },
  /** How strongly the foot strikes on beat n, 0: it stays down. */
  strength(n) { const T = this.SET.tap, bar = Math.floor(n / 4); if (this.dice(bar, 2) < T.rest && this.dice(bar - 1, 2) >= T.rest) return 0; if (this.dice(Math.floor(bar / 4), 3) < T.half && n % 2) return 0; return T.low + (1 - T.low) * (.35 * (n % 2 ? 0 : 1) + .65 * this.dice(n, 4)); },
  /** Height of the toes, 0..1, at the beat position b: down exactly on every whole number. */
  wave(b) { const T = this.SET.tap, n = Math.floor(b), x = b - n, S = v => v * v * (3 - 2 * v), a = this.strength(n + 1); if (x < T.rise[0]) return 0; if (x < T.rise[1]) return a * S((x - T.rise[0]) / (T.rise[1] - T.rise[0])); if (x < T.drop) return a; return a * (1 - ((x - T.drop) / (1 - T.drop)) ** 2); },
  /** beat: position in the track that is heard now, or null in silence. */
  step(dt, beat, calm) {
    const S = this.SET, W = this.weight; this.k += Math.max(-dt / S.change, Math.min(dt / S.change, (this.on ? 1 : 0) - this.k)); this.live += Math.max(-dt / S.tap.fade, Math.min(dt / S.tap.fade, (beat !== null && !calm ? 1 : 0) - this.live)); if (beat !== null) this.beat = beat; this.lift = this.live > 0 && beat !== null ? this.wave(beat) * this.live : this.lift * Math.exp(-dt * 14);
    W.next -= dt; if (W.next < 0 && !calm) { const r = Math.random(); W.goal = W.goal ? (r < .6 ? 0 : -W.goal) : r < .65 ? 1 : -.8; W.next = S.shift.every[0] + (S.shift.every[1] - S.shift.every[0]) * Math.random(); } const w = S.shift.speed, x = W.now - W.goal, c = W.v + w * x, e = Math.exp(-w * dt); W.now = W.goal + (x + c * dt) * e; W.v = (W.v - w * c * dt) * e;
  },
  /** Offsets for trunk and pelvis: metres and degrees, already faded. */
  body() { const S = this.SET, k = this.ease(), w = this.weight.now * k, s = S.front === 'L' ? 1 : -1, o = this.o || (this.o = {}); o.k = k; o.x = S.pelvis[0] * s * k + w * S.shift.x * s; o.y = S.pelvis[1] * k; o.z = S.pelvis[2] * k + w * S.shift.z; o.side = w * S.shift.side * s; o.turn = S.turn * s * k; for (const n in S.lean) o[n] = S.lean[n] * k; return o; },
  ease() { const k = this.k; return k * k * (3 - 2 * k); },
  /** Ankle and ball of one foot. A, Ta: places in the scan; Q, Qt: their turns. Writes { a, q, t, qt }. still: without the tap, for the ragdoll and the hand targets. */
  foot(side, A, Q, Ta, Qt, out, still) {
    const S = this.SET, front = side === S.front, k = this.ease(), s = side === 'L' ? 1 : -1, d = S.step[front ? 'front' : 'rear'], v = this.v || (this.v = [0, 0, 0, 0].map(() => new THREE.Vector3())), r = this.r || (this.r = [new THREE.Quaternion(), new THREE.Quaternion()]), dir = v[0].copy(Ta).sub(A).setY(0).normalize(), ax = v[1].set(0, 1, 0).cross(dir), D = Math.PI / 180;
    out.a.copy(A); out.t.copy(Ta); out.q.copy(Q); out.qt.copy(Qt); for (const p of [out.a, out.t]) { p.x += d[0] * s * k; p.z += d[1] * k; p.y += this.k > 0 && this.k < 1 ? .03 * Math.sin(Math.PI * this.k) * (front ? Math.max(0, 1 - this.k * 2) : Math.max(0, this.k * 2 - 1)) * 2 : 0; }
    if (front) { const l = still ? 0 : this.lift * k; if (l > 1e-4) { const T = S.tap, H = v[2].copy(out.a).addScaledVector(dir, -.036).setY(0); r[0].setFromAxisAngle(ax, -T.up * l * D); for (const p of [out.a, out.t]) p.sub(H).applyQuaternion(r[0]).add(H); out.q.premultiply(r[0]); r[1].setFromAxisAngle(ax, -T.toe * l * D); out.qt.premultiply(r[0]).premultiply(r[1]); } }   // the heel stays where it is
    else { r[0].setFromAxisAngle(ax, S.heel * k * D); out.a.sub(out.t).applyQuaternion(r[0]).add(out.t); out.q.premultiply(r[0]); }   // turns over the ball, the toes stay flat
    return out;
  }
};
