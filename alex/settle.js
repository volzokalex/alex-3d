// The way back from a pull to his own movement. The pose he had when physics let go is kept as an offset from the pose he should have; the offset starts with the speed he really had and fades to nothing. Whatever the new pose does meanwhile, nothing jumps, and it can be left again at any moment.
class Settle {
  /** Share of an offset that is left at s = 0..1: starts and ends at rest, also in acceleration. */
  static fade(s) { return s >= 1 ? 0 : 1 - s * s * s * (10 + s * (6 * s - 15)); }
  /** Way that a starting speed still causes, in units of speed x time: gathered at once, lost softly. */
  static glide(s) { return s >= 1 ? 0 : s + s * s * s * (-6 + s * (8 - 3 * s)); }
  static log(q, out) { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z), k = l < 1e-9 ? 2 * s : 2 * Math.atan2(l, q.w * s) / l * s; return out.set(q.x * k, q.y * k, q.z * k); }
  static exp(v, out) { const a = v.length(), k = a < 1e-9 ? .5 : Math.sin(a / 2) / a; return out.set(v.x * k, v.y * k, v.z * k, Math.cos(a / 2)); }
  /** ph: the ragdoll at this moment. motion: speeds of the bones as they were shown, evened out; the ones inside physics jump while a hand touches the gear. T: seconds for the offset, Tv: for the speed. */
  constructor(ph, bones, motion, T, Tv = .5) {
    const V = THREE.Vector3, Q = THREE.Quaternion, h = this.h = 1 / 240; this.t = 0; this.T = T; this.Tv = Tv; this.off = new Map(); this.a = new V(); this.b = new Q(); this.c = new Q(); this.p = []; this.r = []; this.pp = []; this.pr = []; const w = new V();
    ph.bodies.forEach((b, i) => { const p = ph.P(i), r = ph.Q(i), m = motion[i]; this.p[i] = p; this.r[i] = r; this.pp[i] = p.clone().addScaledVector(m.v, -h); this.pr[i] = Settle.exp(w.copy(m.w).multiplyScalar(-h), new Q()).multiply(r); });   // now, and a moment ago
    this.l = []; this.pl = []; bones.forEach((o, i) => { if (!this.r[i]) return; const k = o.parent; this.l[i] = k < 0 ? this.r[i] : this.r[k].clone().invert().multiply(this.r[i]); this.pl[i] = k < 0 ? this.pr[i] : this.pr[k].clone().invert().multiply(this.pr[i]); });
  }
  /** Speed of the origin of a body. */
  speed(i, out) { return out.copy(this.p[i]).sub(this.pp[i]).divideScalar(this.h); }
  get left() { return Settle.fade(this.t / this.T); }
  get done() { return this.t > this.T * 1.2; }
  value(o, k, out) { const T = this.T * k, V = Math.min(T, this.Tv); return out.copy(o.x).multiplyScalar(Settle.fade(this.t / T)).addScaledVector(o.v, V * Settle.glide(this.t / V)); }
  /** Moves the point p by what is left. now, was: where it was shown. k: longer or shorter than the others. */
  move(name, p, now, was, k = 1) { name += '.at'; let o = this.off.get(name); if (!o) this.off.set(name, o = { x: now.clone().sub(p), v: now.clone().sub(was).divideScalar(this.h) }); return p.add(this.value(o, k, this.a)); }
  turn(name, q, now, was, k = 1) {
    let o = this.off.get(name); if (!o) { const x = Settle.log(this.b.copy(q).invert().multiply(now), new THREE.Vector3()), v = Settle.log(this.b.copy(q).invert().multiply(was), new THREE.Vector3()); v.sub(x).divideScalar(-this.h).clampLength(0, 14); this.off.set(name, o = { x, v }); } return q.multiply(Settle.exp(this.value(o, k, this.a), this.c)); }
  /** An angle in radians. */
  angle(name, now, was, k = 1) { let o = this.off.get(name); if (!o) { const w = a => Math.atan2(Math.sin(a), Math.cos(a)); this.off.set(name, o = { x: w(now()), v: 0 }); o.v = Math.max(-10, Math.min(10, w(o.x - was()) / this.h)); } const T = this.T * k, V = Math.min(T, this.Tv); return o.x * Settle.fade(this.t / T) + o.v * V * Settle.glide(this.t / V); }
}
/** A foot on its way to its place: a low arc, from the speed it has, onto the ball or the whole sole as the stance wants it. */
class Step {
  constructor(p, q, v, w, home, turn, front, T, toe) { this.p0 = p.clone(); this.q0 = q.clone(); this.x = p.clone().sub(home); this.v = v.clone().clampLength(0, 2); this.home = home; this.turn = turn; this.front = front; const d = this.x.length(); this.T = T || .50 + .80 * Math.min(1, d); this.Tv = Math.min(this.T, .34); this.up = Math.max(0, .055 * Math.min(1, Math.hypot(this.x.x, this.x.z) * 5) - .4 * Math.max(0, this.x.y)); this.r = Settle.log(new THREE.Quaternion().copy(turn).invert().multiply(q), new THREE.Vector3()); this.w = w.clone().applyQuaternion(new THREE.Quaternion().copy(q).invert()).clampLength(0, 6); this.a = new THREE.Vector3(); this.b = new THREE.Quaternion(); if (toe) { this.toe = toe; this.floor = this.a.copy(this.toe).applyQuaternion(turn).y + home.y - .006; } this.low = Math.max(0, this.x.y) / (.19 * Math.max(1e-3, -this.v.y)); }
  at(t, p, q) { const s = Math.min(1, t / this.T), f = Settle.fade(Math.min(1, s / .75)), fy = Settle.fade(s ** 1.25), g = this.Tv * Settle.glide(t / this.Tv), y = Math.min(this.Tv, this.low), b = Math.sin(Math.PI * s) ** 2; p.copy(this.home).addScaledVector(this.x, f); p.y = this.home.y + this.x.y * fy;   /* over its place first, then down: what touches the floor does not slide */ p.x += this.v.x * g; p.z += this.v.z * g; p.y += (this.v.y < 0 ? this.v.y * y * Settle.glide(t / Math.max(1e-3, y)) : this.v.y * g) + this.up * b; q.copy(this.turn).multiply(Settle.exp(this.a.copy(this.r).multiplyScalar(f).addScaledVector(this.w, g), this.b)); if (this.front) q.premultiply(this.b.setFromAxisAngle(this.a.set(1, 0, 0), -.13 * THREE.MathUtils.smoothstep(p.y - this.home.y, 0, .035) * (1 - f) * Math.min(1, 4 * s)));   /* heel first, never deeper than the floor */ if (this.toe) { const y = this.a.copy(this.toe).applyQuaternion(q).y + p.y - this.floor; if (y < .006) p.y += y < -.006 ? -y : (.006 - y) ** 2 / .024; }   // the tip of the shoe stays above the floor
    return s >= 1; }
}
