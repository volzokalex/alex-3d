// Poses of the player without physics: trunk, legs and arms from a few numbers. Used by player.js and by the generator of the hand targets (tools/places.js).
// How near a point is to the trunk or the head. Each bone is a stack of convex outlines cut from the hull the ragdoll collides with, so both know the same body. Made once, asked often.
class Trunk {
  static N = 32; static ROWS = 9; static BONES = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'];
  constructor(rig, hulls) {
    const N = Trunk.N, M = Trunk.ROWS; this.rig = rig; this.c = Array.from({ length: N }, (_, i) => Math.cos(i / N * 2 * Math.PI)); this.s = Array.from({ length: N }, (_, i) => Math.sin(i / N * 2 * Math.PI)); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.n = new THREE.Vector3();
    this.parts = Trunk.BONES.map(name => {
      const h = hulls[name], P = []; for (let k = 0; k < h.length; k += 3) P.push([h[k], h[k + 1], h[k + 2]]); const ys = P.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), rows = [];
      for (let j = 0; j < M; j++) { const y = lo + (hi - lo) * (.02 + .96 * j / (M - 1)), cut = []; for (const a of P) if (a[1] <= y) for (const b of P) if (b[1] > y) { const t = (y - a[1]) / (b[1] - a[1]); cut.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]); } rows.push(Float64Array.from(this.c, (c, i) => cut.reduce((m, p) => Math.max(m, p[0] * c + p[1] * this.s[i]), -9))); }
      return { i: rig.id[name], lo, hi, rows, r: Math.max(...P.map(p => Math.hypot(...p))) };
    });
  }
  /** Metres from p to the body, negative inside; out: the direction away from it. */
  near(p, out) {
    let best = 9; const { rig, c, s, q } = this, N = Trunk.N, M = Trunk.ROWS - 1;
    for (const o of this.parts) { const l = this.p.copy(p).sub(rig.pos[o.i]), far = l.length() - o.r; if (far > best) continue; l.applyQuaternion(q.copy(rig.rot[o.i]).invert()); const y = Math.max(0, Math.min(1, (l.y - o.lo) / (o.hi - o.lo))) * M, j = Math.min(M - 1, Math.floor(y)), t = y - j, a = o.rows[j], b = o.rows[j + 1]; let d = -9, w = 0; for (let i = 0; i < N; i++) { const e = l.x * c[i] + l.z * s[i] - a[i] - (b[i] - a[i]) * t; if (e > d) { d = e; w = i; } }
      const v = Math.max(l.y - o.hi, o.lo - l.y), e = v > 0 ? Math.hypot(Math.max(0, d), v) : Math.max(d, v); if (e < best) { best = e; if (out) out.set(c[w], 0, s[w]).applyQuaternion(rig.rot[o.i]); } }
    return best;
  }
  /** How deep an arm is in the body, metres, 0 when free: elbow, forearm, wrist, knuckles with the thickness of sleeve and hand. */
  deep(E, W, H, more = 0) { const p = this.w || (this.w = new THREE.Vector3()); let m = 0; const t = r => { const d = r + more - this.near(p); if (d > 0) m += d; }; p.copy(E); t(.045); p.lerpVectors(E, W, .35); t(.040); p.lerpVectors(E, W, .7); t(.040); p.copy(W); t(.030); if (H) { p.copy(H); t(.018); } return m; }
  /** Way of a wrist from a to b round the body, always on the side s of its own arm: a taut string over the body, room metres away from it. extra(p) may move a point too (gear). Returns the points. */
  string(a, b, s, room, extra) {
    const T = THREE, { rig } = this, ch = rig.pos[rig.id.chest], f = new T.Vector3(0, 0, 1).applyQuaternion(rig.rot[rig.id.chest]), y = Math.atan2(f.x, f.z), c = Math.cos(y), n = Math.sin(y), N = 18, X = [];
    const polar = p => { const x = p.x - ch.x, z = p.z - ch.z; let g = Math.atan2((x * c - z * n) * s, x * n + z * c); if (g < -Math.PI * .5) g += 2 * Math.PI; return [g, Math.hypot(x, z), p.y]; }, at = (g, r, h) => new T.Vector3(ch.x + r * (Math.sin(g) * s * c + Math.cos(g) * n), h, ch.z + r * (-Math.sin(g) * s * n + Math.cos(g) * c));
    const A = polar(a), B = polar(b); for (let i = 0; i <= N; i++) { const t = i / N, g = A[0] + (B[0] - A[0]) * t, h = A[2] + (B[2] - A[2]) * t; let r = A[1] + (B[1] - A[1]) * t; if (i && i < N) for (let q = 0; q < 24 && this.near(at(g, r, h)) < room; q++) r += .025; X.push(i ? i < N ? at(g, r, h) : b.clone() : a.clone()); }
    const m = new T.Vector3(), out = new T.Vector3(); for (let k = 0; k < 60; k++) for (let i = 1; i < N; i++) { m.addVectors(X[i - 1], X[i + 1]).multiplyScalar(.5); X[i].lerp(m, .6); const d = this.near(X[i], out), w = room * Math.min(1, i / 3); if (d < w) X[i].addScaledVector(out, w - d); if (extra) extra(X[i], i / N); }
    return X;
  }
}
class Limbs {
  constructor(rig, stance, spots) {
    const T = THREE; this.rig = rig; this.spots = spots; this.id = rig.id; this.v = Array.from({ length: 24 }, () => new T.Vector3()); this.q = Array.from({ length: 8 }, () => new T.Quaternion()); this.m = [new T.Matrix4(), new T.Matrix4()]; this.D = Math.PI / 180;
    // the stance: the settled ragdoll, so that touching him starts without a jump
    this.stance = stance.map(([p, q]) => ({ p: p.clone(), q: q.clone() })); this.base = rig.bones.map((b, i) => b.parent < 0 ? stance[i][1].clone() : stance[b.parent][1].clone().invert().multiply(stance[i][1]));
    this.trunkBones = ['spine1', 'spine2', 'chest', 'clavL', 'clavR', 'neck', 'head'].map(n => this.id[n]); this.len = {};
    for (const k of ['L', 'R']) { const at = n => rig.rest[this.id[n + k]], ra = at('fore').clone().sub(at('upper')), rf = at('hand').clone().sub(at('fore')), rh = rig.rest[this.id['Middle1' + k]].clone().sub(at('hand')); this.len[k] = { ra, rf, rh, bend: ra.clone().cross(rf), back: rig.loose[k].back.clone().negate(), a: ra.length(), f: rf.length(), thigh: at('shin').distanceTo(at('thigh')), shin: at('foot').distanceTo(at('shin')) }; }
    this.rods = Furniture.rods(spots); this.table = Furniture.TABLE; this.trunk = new Trunk(rig, DATA.rig.hull);
  }
  /** Turn that brings the frame (along a, normal b) to (along c, normal d). */
  turn(a, b, c, d, out) { const T = THREE, f = (u, n, m) => { const x = new T.Vector3().copy(u).normalize(), z = new T.Vector3().copy(n).addScaledVector(x, -n.dot(x)).normalize(), y = new T.Vector3().crossVectors(z, x); return m.makeBasis(x, y, z); }; const A = f(a, b, this.m[0]).transpose(), C = f(c, d, this.m[1]); return out.setFromRotationMatrix(C.multiply(A)); }
  /** Trunk, head and legs. t: yaw, lean, side (degrees), px, py, pz (metres), hy, hp (head: turn and nod), cl, cr (shoulders forward), breath (0..1). from: settle.js, what is left of the pose physics left him in. */
  body(t, from) {
    const { rig, id, D, base, stance } = this, O = Stand.body(), q = this.q[0], e = this.e || (this.e = new THREE.Euler()), P = rig.pos, R = rig.rot;
    const hips = Math.sign(t.yaw) * Math.min(18, Math.max(Math.abs(t.yaw) * .2, Math.abs(t.yaw) - 24)), sy = (t.yaw - hips) / 3, sl = t.lean * .8 / 3;
    P[0].copy(stance[0].p); P[0].x += t.px + O.x; P[0].y += t.py + O.y - .004 * Math.min(1, Math.abs(hips) / 6 + Math.abs(t.px) * 60); P[0].z += t.pz + O.z - t.lean * .0022; R[0].copy(stance[0].q).premultiply(q.setFromEuler(e.set((t.lean * .2 + O.pelvis) * D, (hips + O.turn) * D, -(t.side + O.side) * .5 * D, 'YXZ'))); if (from) { from.move('hip', P[0], from.p[0], from.pp[0], .85); from.turn('hip', R[0], from.r[0], from.pr[0], .85); }
    const b = t.breath, si = t.side + O.side, y3 = sy - O.turn / 3, add = { spine1: [sl + O.spine1, y3, si * .2], spine2: [sl + O.spine2 - b * .25, y3, si * .3], chest: [sl + O.chest - b * .65, y3, si * .3], clavL: [0, -t.cl, b * .7], clavR: [0, t.cr, -b * .7], neck: [t.hp * .42 + b * .4 + O.neck, t.hy * .42, -si * .4 + (t.hr || 0) * .5], head: [t.hp * .58 + b * .3 + O.head, t.hy * .58, -si * .3 + (t.hr || 0) * .5] };
    for (const i of this.trunkBones) { const n = rig.bones[i].name, p = rig.bones[i].parent, a = add[n]; q.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')); const l = this.q[1].copy(base[i]).multiply(q); if (from) from.turn(n, l, from.l[i], from.pl[i], n === 'neck' || n === 'head' ? 1.1 : 1); P[i].copy(rig.off[i]).applyQuaternion(R[p]).add(P[p]); R[i].copy(R[p]).multiply(l); }
    for (const k of ['L', 'R']) this.leg(k, from);
  }
  leg(k, from) {   // the feet stay where stand.js puts them, the knee gives way forwards
    const { rig, id, stance, len } = this, th = id['thigh' + k], sh = id['shin' + k], ft = id['foot' + k], to = id['toe' + k], P = rig.pos, R = rig.rot, [H, F, u, x, K, a0, a1, fwd] = this.v, L = len[k]; H.copy(rig.off[th]).applyQuaternion(R[0]).add(P[0]); const O = Stand.foot(k, stance[ft].p, stance[ft].q, stance[to].p, stance[to].q, this.sole || (this.sole = { a: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), qt: new THREE.Quaternion() }), this.still); if (from) { const low = O.a.y, l = this.q[4].copy(O.q).invert(), t = this.v[20].copy(O.t).sub(O.a).applyQuaternion(l); from.move('foot' + k, O.a, from.p[ft], from.pp[ft], .85); O.a.y = Math.max(O.a.y, low); from.turn('foot' + k, O.q, from.r[ft], from.pr[ft], .85); O.t.copy(t).applyQuaternion(O.q).add(O.a); O.qt.copy(O.q).multiply(this.q[5].copy(stance[ft].q).invert().multiply(stance[to].q)); }   /* the toe follows from the floor: sole.js */ F.copy(O.a); u.copy(F).sub(H); const d = Math.min(u.length(), (L.thigh + L.shin) * .99999); u.normalize(); const a = (L.thigh ** 2 - L.shin ** 2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L.thigh ** 2 - a * a)); fwd.copy(stance[sh].p).sub(stance[th].p); x.copy(stance[ft].p).sub(stance[th].p).normalize(); fwd.addScaledVector(x, -fwd.dot(x)); if (fwd.length() < .004 || fwd.z < 0) fwd.set(0, 0, 1); fwd.addScaledVector(u, -fwd.dot(u)).normalize();
    if (from) { const lean = p => { const a = this.v[20].copy(p[ft]).sub(p[th]).normalize(), b = this.v[21].copy(p[sh]).sub(p[th]); b.addScaledVector(a, -b.dot(a)); if (b.length() < .012) return 0; const f = this.v[22].copy(fwd).addScaledVector(a, -fwd.dot(a)).normalize(); return Math.atan2(this.v[23].crossVectors(f, b).dot(a), f.dot(b)); }; fwd.applyAxisAngle(u, from.angle('knee' + k, () => lean(from.p), () => lean(from.pp), .85)); }   // the knee points where it pointed
    K.copy(H).addScaledVector(u, a).addScaledVector(fwd, r);
    const one = (i, from0, to0, from1, to1) => { a0.copy(to0).sub(from0); a1.copy(to1).sub(from1); P[i].copy(from1); R[i].copy(stance[i].q).premultiply(this.turn(a0, fwd, a1, fwd, this.q[2])); };
    one(th, stance[th].p, stance[sh].p, H, K); one(sh, stance[sh].p, stance[ft].p, K, F); if (from) for (const [n, i] of [['thigh', th], ['shin', sh]]) from.turn(n + k, R[i], from.r[i], from.pr[i], .85); P[ft].copy(F); R[ft].copy(O.q); P[to].copy(O.t); R[to].copy(O.qt);
  }
  /** Where an elbow points by itself for a wrist in the direction a from the shoulder: back and a little out while the hand is low, down when it is in front. angle turns it round that line, outwards positive. */
  hang(k, a, angle, out) { return out.set((k === 'L' ? 1 : -1) * .7, 0, -1).normalize().applyQuaternion(this.q[6].setFromUnitVectors(this.v[17].set(0, -1, 0), a)).applyAxisAngle(a, angle); }
  /** The planned direction of the elbow, a little more or less when the body stands otherwise than planned and the elbow would lie in it. o keeps the correction, which never jumps. */
  keep(o, k, W, pole, dt) {
    const V = this.kv || (this.kv = Array.from({ length: 5 }, () => new THREE.Vector3())), [S, a, w, E, h] = V; this.shoulder(k, S); a.copy(W).sub(S).normalize(); const test = x => { this.elbow(k, S, w.copy(W), h.copy(pole).applyAxisAngle(a, x), E); return this.trunk.deep(E, w, null, .004); };
    const now = o.fix || 0; let to = 0; if (test(0) > 0) { let m = 1e9; for (let i = -6; i <= 6; i++) { const x = i * .14, c = test(x) * 60 + Math.abs(x) * .25 + Math.abs(x - now) * .5; if (c < m) { m = c; to = x; } } } { const m = 3 * dt; o.fix = now + Math.max(-m, Math.min(m, (to - now) * (1 - Math.exp(-dt * 22)))); } pole.applyAxisAngle(a, o.fix);
  }
  /** Where the arm starts, from the pose of the shoulder blade. */
  shoulder(k, out) { const { rig, id } = this, c = id['clav' + k]; return out.copy(rig.off[id['upper' + k]]).applyQuaternion(rig.rot[c]).add(rig.pos[c]); }
  /** Elbow for a shoulder S, wrist W and a direction the elbow points to. Pulls W back when it is out of reach; returns how much was missing. */
  elbow(k, S, W, pole, E) { const L = this.len[k], u = this.v[8].copy(W).sub(S), max = (L.a + L.f) * .9985, l = u.length(), d = Math.min(max, Math.max(l, Math.sqrt(L.a ** 2 + L.f ** 2 - 1.6383 * L.a * L.f))); u.normalize(); if (d !== l) W.copy(S).addScaledVector(u, d); const a = (L.a ** 2 - L.f ** 2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, L.a ** 2 - a * a)), p = this.v[9].copy(pole).addScaledVector(u, -pole.dot(u)); if (p.lengthSq() < 1e-6) p.set(0, -1, 0).addScaledVector(u, u.y); p.normalize(); E.copy(S).addScaledVector(u, a).addScaledVector(p, r); return l - d; }
  /** Writes one arm into the rig. */
  arm(k, W, Q, pole) {
    const { rig, id } = this, L = this.len[k], [, , , , , , , , , , S, E, a, f, n, h] = this.v, i = b => id[b + k]; this.shoulder(k, S); const miss = this.elbow(k, S, W, pole, E); a.copy(E).sub(S); f.copy(W).sub(E); n.crossVectors(a, f); if (n.lengthSq() < 1e-10) n.copy(L.bend);
    const R = rig.rot, P = rig.pos; this.turn(L.ra, L.bend, a, n, R[i('upper')]); P[i('upper')].copy(S); P[i('fore')].copy(E); P[i('hand')].copy(W); R[i('hand')].copy(Q); h.copy(L.back).applyQuaternion(Q); const fore = this.turn(L.rf, L.bend, f, n, R[i('fore')]), roll = this.turn(L.rf, L.back, f, h, this.q[3]); fore.slerp(roll, .6); return miss;
  }
  /** Angles of an arm as it is in the rig, degrees, in the frame of the chest: up (0 hanging, 90 level), fore (to the front, behind him negative), side (outwards), rot (turn of the upper arm: forearm inwards positive, outwards negative, 0 straight ahead for a hanging arm and up for a level one), bend, twist (forearm: palm down positive), flex and dev (wrist). */
  joints(k, out = this.jo || (this.jo = {})) {
    const { rig, id } = this, L = this.len[k], s = k === 'L' ? 1 : -1, D = 180 / Math.PI, V = this.jv || (this.jv = Array.from({ length: 9 }, () => new THREE.Vector3())), [a, f, r, h, b, d, n, u, w] = V, c = id.chest, Q = (this.jq ||= new THREE.Quaternion()).copy(rig.rot[c]).multiply((this.jr ||= this.stance[c].q.clone().invert())).invert(), P = rig.pos, H = rig.rot[id['hand' + k]], cl = x => Math.max(-1, Math.min(1, x));
    a.copy(P[id['fore' + k]]).sub(P[id['upper' + k]]).normalize().applyQuaternion(Q); f.copy(P[id['hand' + k]]).sub(P[id['fore' + k]]).normalize().applyQuaternion(Q); h.copy(L.rh).normalize().applyQuaternion(H).applyQuaternion(Q); b.copy(L.back).normalize().applyQuaternion(H).applyQuaternion(Q);
    out.up = Math.acos(cl(-a.y)) * D; out.fore = Math.atan2(a.z, Math.hypot(a.y, a.x * .3) * (a.y > 0 ? -1 : 1)) * D; out.side = Math.asin(cl(a.x * s)) * D; out.bend = Math.acos(cl(a.dot(f))) * D;
    const g = 1 / Math.max(.05, 1 - a.y); r.set(a.x * a.z * -g, 0, 0); r.set(-a.x * a.z * g, a.z, 1 - a.z * a.z * g); w.copy(f).addScaledVector(a, -f.dot(a)); out.rot = w.lengthSq() < .01 ? 0 : -s * Math.atan2(n.crossVectors(r, w).dot(a), r.dot(w)) * D * -1;
    d.crossVectors(b, h); b.addScaledVector(h, -b.dot(h)).normalize(); out.flex = Math.asin(cl(f.dot(b))) * D; out.dev = Math.asin(cl(f.dot(d.normalize()))) * D * s; n.crossVectors(a, f).multiplyScalar(k === 'R' ? 1 : -1).normalize(); u.copy(a).negate(); u.addScaledVector(f, -u.dot(f)).normalize(); out.twist = Math.atan2(b.dot(u), b.dot(n)) * D; return out;
  }
  /** What a human arm can do, degrees. The upper arm turns outwards less while it hangs than while it is raised; behind the back it turns further inwards. */
  static RANGE = { out: [58, 95], in: [88, 72], back: 70, bend: 145, twist: [-85, 112], wrist: 62, soft: 10 };
  static range(up, fore) { const R = Limbs.RANGE, x = Math.max(0, Math.min(1, (up - 15) / 75)), s = x * x * (3 - 2 * x), b = Math.max(0, Math.min(1, -fore / 45)), h = Math.max(0, Math.min(1, (up - 85) / 30)) * (1 - b); return [-(R.out[0] + (R.out[1] - R.out[0]) * s + 45 * h), R.in[0] + (R.in[1] - R.in[0]) * s + 25 * b + 65 * h]; }   // over the head, in front, the shoulder blade turns along: wider (recorded dances reach it)
  /** How far an angle x is outside [lo, hi]; the last `soft` degrees already count, more and more. */
  static over(x, lo, hi, soft) { const e = x > hi - soft ? x - hi + soft : x < lo + soft ? x - lo - soft : 0, a = Math.abs(e); return a ? Math.sign(e) * a * a / (a + soft) : 0; }
  /** The one rule for both arms, after every way of posing them (playing, going back, glasses, walking): the hand stays where it is, the elbow goes round the line from shoulder to hand until the upper arm is turned as a joint allows. Nothing is touched inside the range. Returns degrees of the correction. */
  limit(k, loose = false, dt = 1 / 60) {
    const { rig, id } = this, P = rig.pos, o = (this.done ||= {})[k] ||= [new THREE.Vector3(9, 9, 9), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()], Q = rig.rot[id['hand' + k]], b = [id['upper' + k], id['fore' + k], id['hand' + k]]; if (Math.abs(o[3].dot(Q)) > 1 - 1e-12 && b.every((i, n) => o[n].distanceToSquared(P[i]) < 1e-16)) return 0;   // the same pose sent twice is corrected once
    const d = this.bound(k, loose, dt); b.forEach((i, n) => o[n].copy(P[i])); o[3].copy(Q); return d;
  }
  bound(k, loose, dt) { const d = this.turned(k, loose, dt), { rig, id } = this, j = this.joints(k, this.lj || (this.lj = {})), R = Limbs.RANGE, g = Math.hypot(j.flex, j.dev), e = Limbs.over(g, -999, R.wrist, R.soft); if (e > .05) { const V = this.lw || (this.lw = [new THREE.Vector3(), new THREE.Vector3()]), Q = rig.rot[id['hand' + k]], f = V[0].copy(rig.pos[id['hand' + k]]).sub(rig.pos[id['fore' + k]]).normalize(), h = V[1].copy(this.len[k].rh).normalize().applyQuaternion(Q); Q.premultiply((this.lq ||= new THREE.Quaternion()).setFromAxisAngle(h.cross(f).normalize(), e * Math.PI / 180)); } return d; }
  wrongBy(k) {
    const { rig, id } = this, P = rig.pos, R = Limbs.RANGE, iu = id['upper' + k], ie = id['fore' + k], ih = id['hand' + k], V = this.lv || (this.lv = { E: new THREE.Vector3(), u: new THREE.Vector3(), p: new THREE.Vector3(), W: new THREE.Vector3(), side: { L: 0, R: 0 }, j: {} }), j = this.joints(k, V.j); if (j.bend < 6) { V.side[k] = 0; return 0; }
    const high = Math.max(0, Math.min(1, ((this.danced && this.danced[k] ? 115 : 150) - j.up) / 30)), bent = Math.min(1, (j.bend - 6) / 20) * high, wrong = o => { const [lo, hi] = Limbs.range(o.up, o.fore); return Limbs.over(o.rot, lo, hi, R.soft) * bent; }, bad = wrong(j); if (Math.abs(bad) < .02) { V.side[k] = 0; return 0; }
    V.E.copy(P[ie]); V.W.copy(P[ih]); V.u.copy(V.W).sub(P[iu]).normalize(); V.p.copy(V.E).sub(P[iu]); const at = d => { P[ie].copy(V.p).applyAxisAngle(V.u, d * Math.PI / 180).add(P[iu]); const o = this.joints(k, V.j), [lo, hi] = Limbs.range(o.up, o.fore); return Math.max(lo + R.soft * .5 - o.rot, o.rot - hi + R.soft * .5); };
    let d = 0, sgn = V.side[k]; const find = s => { let a = 0; for (let x = 6; x <= 180; x += 6) { if (at(s * x) <= 0) { let b = x; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (at(s * m) <= 0) b = m; else a = m; } return b; } a = x; } return 1e9; }; const l = sgn >= 0 ? find(1) : 1e9, r = sgn <= 0 ? find(-1) : 1e9; let best = Math.min(l, r); if (best > 180) { P[ie].copy(V.E); V.side[k] = 0; return 0; } sgn = l <= r ? 1 : -1; if (best > 4) V.side[k] = sgn; const share = Math.min(1, Math.abs(bad) / (R.soft * .25 + 1e-6)); d = sgn * best * share * high;   // a recorded dance keeps its own raised arm; straight up the turn of the upper arm has no meaning any more
    P[ie].copy(V.E); return d;
  }
  /** Takes the elbow round by what is wrong. While the ragdoll has the arm this is only the picture's last correction: small and never sudden. */
  turned(k, loose, dt) {
    let d = this.wrongBy(k); const V = this.lv, o = V.d || (V.d = { L: 0, R: 0 }); { const g = loose ? Math.max(-90, Math.min(90, d)) : d, m = (360 + 10 * Math.min(45, Math.abs(g - o[k]))) * dt; d = o[k] + Math.max(-m, Math.min(m, g - o[k])); } o[k] = d; if (Math.abs(d) < .01) return 0;
    const { rig, id } = this, P = rig.pos, S = P[id['upper' + k]]; V.W.copy(P[id['hand' + k]]); V.u.copy(V.W).sub(S).normalize(); V.p.copy(P[id['fore' + k]]).sub(S).applyAxisAngle(V.u, d * Math.PI / 180); this.arm(k, V.W, (this.lq ||= new THREE.Quaternion()).copy(rig.rot[id['hand' + k]]), V.p); return d;
  }
  /** Turn of the hand for its pointing direction and the surface it lies over (palm looks along -n). */
  hand(k, dir, n, out) { const L = this.len[k]; return this.turn(L.rh, L.back, dir, n, out); }
  /** What stands near a point, kept in cells of 5 cm: the search for a way asks thousands of times. null: nothing within 6 cm. */
  cell(p) {
    const i = Math.floor(p.x * 20), j = Math.floor(p.y * 20), k = Math.floor(p.z * 20), key = (i + 200) * 160000 + (j + 200) * 400 + k + 200, M = this.cells || (this.cells = new Map()); let c = M.get(key); if (c !== undefined) return c;
    const q = [(i + .5) / 20, (j + .5) / 20, (k + .5) / 20], far = .0434 + .06, t = this.table; this.parts = this.parts || Object.entries(this.spots).map(([id, s]) => Layout.field({ [id]: s })); const gear = this.parts.filter(f => f(q) < far), rods = this.rods.filter(([A, B, r]) => { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], u = q[0] - A[0], v = q[1] - A[1], w = q[2] - A[2], s = Math.max(0, Math.min(1, (u * x + v * y + w * z) / (x * x + y * y + z * z))); return Math.hypot(u - x * s, v - y * s, w - z * s) - r < far; });
    const table = Math.hypot(Math.max(t.x0 - q[0], 0, q[0] - t.x1), Math.max(t.top - t.thick - q[1], 0, q[1] - t.top), Math.max(t.z0 - q[2], 0, q[2] - t.z1)) < far; c = gear.length || rods.length || table ? { gear, rods } : null; M.set(key, c); return c;
  }
  /** Distance to devices, table and rods, 0 inside, at most 6 cm. */
  free(p) {
    const c = this.cell(p); if (!c) return .06; let d = .06; if (c.gear.length) { const a = this.pa || (this.pa = [0, 0, 0]); a[0] = p.x; a[1] = p.y; a[2] = p.z; for (const f of c.gear) d = Math.min(d, f(a)); } const t = this.table, dx = Math.max(t.x0 - p.x, 0, p.x - t.x1), dy = Math.max(t.top - t.thick - p.y, 0, p.y - t.top), dz = Math.max(t.z0 - p.z, 0, p.z - t.z1); d = Math.min(d, Math.hypot(dx, dy, dz));
    for (const [A, B, r] of c.rods) { const x = B[0] - A[0], y = B[1] - A[1], z = B[2] - A[2], u = p.x - A[0], v = p.y - A[1], w = p.z - A[2], s = Math.max(0, Math.min(1, (u * x + v * y + w * z) / (x * x + y * y + z * z))), e = Math.hypot(u - x * s, v - y * s, w - z * s) - r; if (e < d) d = Math.max(0, e); } return d;
  }
  /** How deep (metres, summed) an arm runs into the gear. hand: also palm and knuckles. */
  hits(k, S, E, W, Q, hand = true) {
    const p = this.v[16]; let bad = 0; const test = (r) => { const d = this.free(p); if (d < r) bad += r - d; };
    for (let i = 0; i <= 6; i++) { p.lerpVectors(E, W, i / 6); test(.040 - .008 * i / 6); } for (let i = 3; i <= 5; i++) { p.lerpVectors(S, E, i / 5); test(.046); }
    if (hand) for (const [a, b] of [[.5, 0], [1, -.22], [1, .22], [1.0, 0]]) { const L = this.len[k]; p.copy(L.rh).multiplyScalar(a).addScaledVector(this.v[17].crossVectors(L.rh, L.back), b * 2).applyQuaternion(Q).add(W); test(.022); } return bad;
  }
  /** Best elbow direction for a hand at W, Q with the trunk turned by yaw, or null when a joint limit or the gear is in the way. */
  fit(k, S, W, Q, yaw) {
    const H = Reach.HARD, Z = Reach.EASY, A = Reach.ARM[k], D = this.D, L = this.len[k], u = new THREE.Vector3().copy(W).sub(S), l = u.length(); if (l > (L.a + L.f) * .996) return null; u.normalize(); const side = new THREE.Vector3().crossVectors(u, new THREE.Vector3(0, 1, 0)).normalize(), down = new THREE.Vector3().crossVectors(side, u), arr = v => [v.x, v.y, v.z], hd = arr(new THREE.Vector3().copy(L.rh).applyQuaternion(Q)), E = new THREE.Vector3(), w2 = new THREE.Vector3(); let best = null;
    const c0 = [A.s * .76, -.16, .60], cy = Math.cos(yaw * D), sn = Math.sin(yaw * D), cone = [c0[0] * cy + c0[2] * sn, c0[1], -c0[0] * sn + c0[2] * cy];
    for (let g = -90; g <= 90; g += 10) { const pole = new THREE.Vector3().addScaledVector(down, -Math.cos(g * D)).addScaledVector(side, Math.sin(g * D)); this.elbow(k, S, w2.copy(W), pole, E); const ua = arr(E.clone().sub(S)), fa = arr(W.clone().sub(E)), flex = Reach.ang(ua, fa); if (flex < H.elbow[0] || flex > H.elbow[1] || Reach.ang(ua, cone) > H.cone) continue; const wrist = Reach.ang(fa, hd); if (wrist > 46) continue; const sp = flex < 20 ? 0 : Reach.spin(ua, fa, yaw, A.s); if (sp < H.spin[0] || sp > H.spin[1]) continue; if (Reach.inBody(arr(E), arr(W), yaw)) continue; const hit = this.hits(k, S, E, W, Q, false); if (hit > .001) continue;
      const raise = Reach.ang(ua, [0, -1, 0]), easy = raise <= Z.raise + 8 && sp >= Z.spin[0] && sp <= Z.spin[1] && flex >= Z.elbow[0] && wrist <= Z.wrist, load = (raise / 90) ** 2 + (Math.max(0, 40 - flex) / 40) ** 2 + (Math.max(0, flex - 110) / 40) ** 2 + (wrist / 45) ** 2 + Math.max(0, l / (L.a + L.f) - .93) * 12 + (easy ? 0 : .8); if (!best || load < best.load) best = { pole, load, easy }; } return best;
  }
}
// Skin points on the palm side and end of each last finger joint, from its bone, rest pose, in 0.1 mm: thumb to little finger; read from data/hands.js.
Limbs.PAD = {L:[[[-94,-77,92],[60,-275,123],[49,-126,-67],[-39,-193,50],[93,-157,54],[-25,-226,153],[-47,-126,-33],[40,-204,3],[-70,-141,129],[84,-233,60]],[[86,-45,-45],[84,-174,94],[-39,-88,51],[46,-149,-20],[137,-165,13],[36,-110,107],[22,-90,-57],[8,-153,40],[120,-107,-23],[5,-55,98]],[[94,-63,-44],[99,-183,99],[-16,-112,43],[127,-172,-12],[43,-170,14],[44,-120,111],[20,-102,-39],[109,-210,39],[82,-126,-41],[48,-172,84]],[[3,-88,75],[173,-208,5],[80,-95,-63],[83,-181,78],[53,-169,-11],[-2,-116,-6],[139,-157,-41],[105,-216,26],[36,-142,71],[132,-208,72]],[[71,-40,-75],[132,-182,26],[6,-103,33],[89,-143,-56],[24,-98,-51],[81,-134,62],[158,-152,-36],[55,-159,6],[127,-97,-61],[105,-183,-21]]],R:[[[88,-84,92],[-74,-277,110],[-51,-121,-74],[30,-196,43],[-101,-156,44],[11,-232,144],[44,-127,-36],[-48,-202,-7],[60,-148,126],[-95,-231,48]],[[-86,-40,-50],[-94,-175,84],[34,-91,49],[-50,-146,-28],[-143,-160,1],[-44,-112,101],[-23,-86,-62],[-15,-154,34],[-123,-101,-32],[-11,-59,96]],[[-94,-58,-50],[-110,-183,87],[10,-114,39],[-133,-166,-24],[-49,-169,5],[-52,-123,104],[-23,-100,-44],[-117,-207,26],[-85,-121,-49],[-57,-173,75]],[[-9,-90,71],[-180,-201,-10],[-81,-89,-70],[-92,-181,68],[-58,-167,-20],[-2,-116,-10],[-143,-150,-52],[-113,-213,13],[-44,-143,64],[-142,-206,59]],[[-69,-35,-79],[-139,-178,14],[-11,-104,29],[-92,-137,-65],[-25,-95,-56],[-88,-133,53],[-162,-144,-48],[-61,-157,-2],[-128,-90,-69],[-111,-178,-32]]]};
for (const k in Limbs.PAD) Limbs.PAD[k] = Limbs.PAD[k].map(f => f.map(p => new THREE.Vector3(...p).multiplyScalar(1e-4)));
