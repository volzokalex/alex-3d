// Skeleton and dual quaternion skinning. Rest orientation of every bone is the identity, so a bone is a world position plus a rotation.
class Rig {
  constructor(d) {
    const T = THREE; this.bones = d.bones; this.extra = d.extra || []; const all = [...d.bones, ...this.extra]; this.n = all.length; this.id = Object.fromEntries(all.map((b, i) => [b.name, i])); this.axis = this.extra.map(b => new T.Vector3(...b.axis).normalize()); this.fan = this.extra.map(b => b.fan && new T.Vector3(...b.fan).normalize()); this.along = this.extra.map(b => b.along && new T.Vector3(...b.along).normalize()); this.restless = false; this.rest = all.map(b => new T.Vector3(...b.at));
    this.pos = this.rest.map(v => v.clone()); this.rot = this.rest.map(() => new T.Quaternion()); this.uniform = { value: Array.from({ length: this.n * 2 }, () => new T.Vector4()) }; this.off = this.rest.map((v, i) => all[i].parent < 0 ? v.clone() : v.clone().sub(this.rest[all[i].parent])); this.M = new T.Matrix4();
    this.loose = Object.fromEntries(['L', 'R'].map(k => { const v = () => new T.Vector3(), fan = this.fan[this.extra.findIndex(b => b.name === 'Middle1' + k)], along = this.off[this.id['Middle2' + k]].clone().normalize(), side = this.axis[this.extra.findIndex(b => b.name === 'Middle1' + k)]; return [k, { bend: new Float64Array(15), v: new Float64Array(5), sway: 0, sv: 0, want: 0, now: v(), tmp: v(), was: v(), dir: v(), back: side.clone().cross(along).normalize(), across: fan.clone().cross(along).normalize() }]; }));
    this.upload();
  }
  /** Forward kinematics from local rotations { name: Quaternion }, for tests. */
  fk(local, shift) {
    this.bones.forEach((b, i) => { const q = local[b.name], p = b.parent; if (p < 0) { this.pos[i].copy(this.rest[i]); if (shift) this.pos[i].add(shift); this.rot[i].identity(); if (q) this.rot[i].copy(q); } else { this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); this.rot[i].copy(this.rot[p]); if (q) this.rot[i].multiply(q); } });
    this.upload();
  }
  /** Pelvis position and joint rotations, and a blend towards them: limbs keep their length on the way. */
  local() { return { p: this.pos[0].clone(), q: this.bones.map((b, i) => b.parent < 0 ? this.rot[i].clone() : this.rot[b.parent].clone().invert().multiply(this.rot[i])) }; }
  ease(a, w) { const b = this.local(); this.pos[0].lerp(a.p, w); this.bones.forEach((o, i) => { const r = b.q[i].slerp(a.q[i], w), p = o.parent; if (p < 0) this.rot[i].copy(r); else { this.rot[i].copy(this.rot[p]).multiply(r); this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); } }); this.upload(); }
  /** How loose fingers move. Bend goes from -1 (open) over 0 (relaxed) to 1 (fist). Order: thumb, index, middle, ring, little finger. */
  static FINGERS = { beat: [11, 14, 13, 12, 11.5], damp: .42,   // own swing of each finger, radians per second; how soon it stops
    gain: [.80, .90, 1, 1.1, 1.25], heavy: .017,                // how much each one gives way; bend per m/s2 of the hand
    delay: [.045, .06],                                         // seconds the middle and the last joint are behind
    grip: .42, fast: [1.0, 3.6],                                // closing on a fast pull, between these speeds in m/s
    held: .16, sway: .007 };                                    // closing while the hand itself is pulled; sideways swing, radians per m/s2
  /** Finger bones have no bodies of their own: they follow the hand and bend inside natural limits only. */
  fingers() {
    const q = this.fq || (this.fq = new THREE.Quaternion()), m = this.bones.length, at = (p, a) => a < 0 ? p[1] + (p[0] - p[1]) * -a : p[1] + (p[2] - p[1]) * a;
    this.extra.forEach((b, j) => { const i = m + j, p = b.parent, s = this.loose[b.name.slice(-1)], f = (j % 15) / 3 | 0, a = f || s.bend[j % 15] < 0 ? s.bend[j % 15] : s.bend[j % 15] ** 1.5; this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); this.rot[i].copy(this.rot[p]); if (b.fan) this.rot[i].multiply(q.setFromAxisAngle(this.fan[j], at(b.side, a) + s.sway * (f ? 1 : .4))); this.rot[i].multiply(q.setFromAxisAngle(this.axis[j], at(b.pose, a))); if (b.twist) this.rot[i].multiply(q.setFromAxisAngle(this.along[j], at(b.twist, a))); });
  }
  /** Sets both hands (or one) to one bend, for tests. */
  grip(a, k) { for (const s of k ? [this.loose[k]] : Object.values(this.loose)) { s.bend.fill(a); s.v.fill(0); s.sway = s.sv = 0; } this.upload(); }
  /** One physics step of the loose fingers (the stance at the first step counts as level): they stay behind a moving hand, hang with gravity, close a little on a fast pull and settle softly. */
  loosen(dt, grabs) {
    const F = Rig.FINGERS, T = THREE; let most = 0;
    for (const k of ['L', 'R']) {
      const i = this.id['hand' + k], s = this.loose[k], R = this.rot[i], p = s.now.copy(this.off[this.id['Middle1' + k]]).applyQuaternion(R).add(this.pos[i]); if (!s.old) { s.old = p.clone(); s.vel = new T.Vector3(); s.acc = new T.Vector3(); }
      const v = s.tmp.copy(p).sub(s.old).divideScalar(dt); s.old.copy(p); if (v.length() > 25) v.set(0, 0, 0); const w = 1 - Math.exp(-dt / .018); s.was.copy(s.vel); s.vel.lerp(v, w); s.acc.lerp(s.was.sub(s.vel).divideScalar(-dt), w);
      const back = s.dir.copy(s.back).applyQuaternion(R), push = Math.max(-34, Math.min(34, s.acc.dot(back) + 9.8 * (back.y - (s.level ??= back.y)))), speed = s.vel.length(), t = Math.max(0, Math.min(1, (speed - F.fast[0]) / (F.fast[1] - F.fast[0]))); let held = s.calm || 0; if (grabs) for (const g of grabs.values()) if (g.name === 'hand' + k) held = F.held * (1 + Math.min(1.5, g.target.distanceTo(g.from) * 3));
      const want = F.grip * t * t * (3 - 2 * t) + held; s.want += (want - s.want) * (1 - Math.exp(-dt / (want > s.want ? .07 : .28)));
      for (let f = 0; f < 5; f++) { const b = F.beat[f], j = f * 3; s.v[f] += dt * (b * b * (s.want * F.gain[f] + F.heavy * F.gain[f] * push - s.bend[j]) - 2 * F.damp * b * s.v[f]); let a = s.bend[j] + s.v[f] * dt; if (a > .95 || a < -.9) { a = Math.max(-.9, Math.min(.95, a)); s.v[f] *= -.2; } s.bend[j] = a; for (const n of [1, 2]) s.bend[j + n] += (s.bend[j + n - 1] - s.bend[j + n]) * (1 - Math.exp(-dt / F.delay[n - 1])); most = Math.max(most, Math.abs(a), Math.abs(s.bend[j + 2]), Math.abs(s.v[f]) * .1); }
      const side = Math.max(-25, Math.min(25, s.acc.dot(s.dir.copy(s.across).applyQuaternion(R)))); s.sv += dt * (150 * (F.sway * side - s.sway) - 11 * s.sv); s.sway = Math.max(-.14, Math.min(.14, s.sway + s.sv * dt)); most = Math.max(most, Math.abs(s.sway), s.want);
    }
    this.restless = most > .004; if (!this.restless) for (const s of Object.values(this.loose)) { s.want = s.sway = s.sv = 0; s.bend.fill(0); s.v.fill(0); }
  }
  upload() {
    if (this.hold) { this.due = true; return; } this.fingers(); this.stale = true;
    const u = this.uniform.value, t = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) { const q = this.rot[i]; t.copy(this.rest[i]).applyQuaternion(q).negate().add(this.pos[i]); u[i * 2].set(q.x, q.y, q.z, q.w); u[i * 2 + 1].set(.5 * (t.x * q.w + t.y * q.z - t.z * q.y), .5 * (-t.x * q.z + t.y * q.w + t.z * q.x), .5 * (t.x * q.y - t.y * q.x + t.z * q.w), -.5 * (t.x * q.x + t.y * q.y + t.z * q.z)); }
  }
  /** The bones for all shaders: block number 0, which is what a program takes when nobody tells it another one. */
  block() { return `layout(std140) uniform Bones { vec4 dq[${this.n * 2}]; };`; }
  /** Before a picture is drawn: the bones go to the card, once and only if they have moved. */
  send(gl) {
    if (!this.stale) return; this.stale = false; const u = this.uniform.value, d = this.flat || (this.flat = new Float32Array(this.n * 8)); for (let i = 0, k = 0; i < u.length; i++) { const v = u[i]; d[k++] = v.x; d[k++] = v.y; d[k++] = v.z; d[k++] = v.w; }
    if (!this.store) { this.store = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, this.store); gl.bufferData(gl.UNIFORM_BUFFER, d, gl.DYNAMIC_DRAW); } else { gl.bindBuffer(gl.UNIFORM_BUFFER, this.store); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, d); } gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.store);
  }
  /** Rest space to world for one bone. */
  matrix(name, out = this.M) { const i = this.id[name], t = new THREE.Vector3().copy(this.rest[i]).applyQuaternion(this.rot[i]).negate().add(this.pos[i]); return out.makeRotationFromQuaternion(this.rot[i]).setPosition(t); }
  head() { return `attribute vec4 bi, bw; ${this.block()} vec4 skR, skD;
    void skinSetup() { ivec4 k = ivec4(bi + .5); vec4 r0 = dq[k.x * 2]; skR = r0 * bw.x; skD = dq[k.x * 2 + 1] * bw.x;
      for (int j = 1; j < 4; j++) { vec4 r = dq[k[j] * 2]; float s = dot(r, r0) < 0. ? -bw[j] : bw[j]; skR += r * s; skD += dq[k[j] * 2 + 1] * s; } float l = 1. / length(skR); skR *= l; skD *= l; }
    vec3 skinN(vec3 v) { return v + 2. * cross(skR.xyz, cross(skR.xyz, v) + skR.w * v); }
    vec3 dqP(vec4 r, vec4 d, vec3 v) { return v + 2. * cross(r.xyz, cross(r.xyz, v) + r.w * v) + 2. * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); }
    vec3 skinP(vec3 v) { vec3 p = dqP(skR, skD, v); ivec4 k = ivec4(bi + .5); float m = 0.; for (int j = 0; j < 4; j++) if (k[j] == ${this.id.upperL} || k[j] == ${this.id.upperR}) m += bw[j];
      m = 4. * m * (1. - m); if (m > .02) { vec3 l = vec3(0.); for (int j = 0; j < 4; j++) l += bw[j] * dqP(dq[k[j] * 2], dq[k[j] * 2 + 1], v); p = mix(p, l, m * .75); } return p; }\n`; }   // armpits: part linear, otherwise raised arms balloon
  /** Adds skinning to a shader; the last vertex change must stay in front of morphtarget_vertex. */
  patch(s) {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + this.head());
    if (s.vertexShader.includes('#include <beginnormal_vertex>')) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nskinSetup(); objectNormal = skinN(objectNormal);');
    s.vertexShader = s.vertexShader.replace('#include <morphtarget_vertex>', 'skinSetup(); transformed = skinP(transformed);\n#include <morphtarget_vertex>');
  }
  bind(mesh, d, bytes) {
    mesh.geometry.setAttribute('bi', new THREE.BufferAttribute(new Uint8Array(bytes(d.b)), 4)); mesh.geometry.setAttribute('bw', new THREE.BufferAttribute(new Uint8Array(bytes(d.w)), 4, true)); mesh.frustumCulled = false;
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => this.patch(s); mesh.customDepthMaterial = m;
  }
}
