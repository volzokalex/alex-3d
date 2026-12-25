// Skeleton and dual quaternion skinning. Rest orientation of every bone is the identity, so a bone is a world position plus a rotation.
class Rig {
  constructor(d) {
    const T = THREE; this.bones = d.bones; this.extra = d.extra || []; const all = [...d.bones, ...this.extra]; this.n = all.length; this.id = Object.fromEntries(all.map((b, i) => [b.name, i])); this.axis = this.extra.map(b => new T.Vector3(...b.axis).normalize()); this.flex = { L: 1, R: 1 }; this.spring = { L: [1, 0], R: [1, 0] }; this.rest = all.map(b => new T.Vector3(...b.at));
    this.pos = this.rest.map(v => v.clone()); this.rot = this.rest.map(() => new T.Quaternion()); this.uniform = { value: Array.from({ length: this.n * 2 }, () => new T.Vector4()) }; this.off = this.rest.map((v, i) => all[i].parent < 0 ? v.clone() : v.clone().sub(this.rest[all[i].parent])); this.M = new T.Matrix4(); this.upload();
  }
  /** Forward kinematics from local rotations { name: Quaternion }, for tests. */
  fk(local, shift) {
    this.bones.forEach((b, i) => { const q = local[b.name], p = b.parent; if (p < 0) { this.pos[i].copy(this.rest[i]); if (shift) this.pos[i].add(shift); this.rot[i].identity(); if (q) this.rot[i].copy(q); } else { this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); this.rot[i].copy(this.rot[p]); if (q) this.rot[i].multiply(q); } });
    this.upload();
  }
  /** Pelvis position and joint rotations, and a blend towards them: limbs keep their length on the way. */
  local() { return { p: this.pos[0].clone(), q: this.bones.map((b, i) => b.parent < 0 ? this.rot[i].clone() : this.rot[b.parent].clone().invert().multiply(this.rot[i])) }; }
  ease(a, w) { const b = this.local(); this.pos[0].lerp(a.p, w); this.bones.forEach((o, i) => { const r = b.q[i].slerp(a.q[i], w), p = o.parent; if (p < 0) this.rot[i].copy(r); else { this.rot[i].copy(this.rot[p]).multiply(r); this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); } }); this.upload(); }
  /** Finger bones (no bodies of their own) follow the hand: relaxed curl times flex. */
  fingers() { const q = new THREE.Quaternion(), m = this.bones.length; this.extra.forEach((b, j) => { const i = m + j, p = b.parent; this.pos[i].copy(this.off[i]).applyQuaternion(this.rot[p]).add(this.pos[p]); this.rot[i].copy(this.rot[p]).multiply(q.setFromAxisAngle(this.axis[j], b.curl * this.flex[b.name.slice(-1)])); }); }
  /** Loose fingers lag behind a moving hand and settle without jitter. */
  loosen(dt) {
    for (const k of ['L', 'R']) { const i = this.id['hand' + k], s = this.spring[k], p = this.pos[i]; s.v = s.v || new THREE.Vector3(); s.p = s.p || p.clone(); const v = p.clone().sub(s.p).divideScalar(dt), a = v.clone().sub(s.v).divideScalar(dt); s.p.copy(p); s.v.lerp(v, .35);
      const m = this.axis[k === 'L' ? 6 : 21], nrm = this.off[this.id['Middle2' + k]].clone().cross(m).normalize().applyQuaternion(this.rot[i]), push = Math.max(-30, Math.min(30, a.multiplyScalar(.35).dot(nrm))), drop = 9.8 * -nrm.y; s[1] += dt * (160 * (1 - s[0]) - 15 * s[1] + 1.1 * push + 2.2 * drop); s[0] = Math.max(.45, Math.min(1.6, s[0] + s[1] * dt)); this.flex[k] = s[0]; }
  }
  upload() {
    this.fingers();
    const u = this.uniform.value, t = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) { const q = this.rot[i]; t.copy(this.rest[i]).applyQuaternion(q).negate().add(this.pos[i]); u[i * 2].set(q.x, q.y, q.z, q.w); u[i * 2 + 1].set(.5 * (t.x * q.w + t.y * q.z - t.z * q.y), .5 * (-t.x * q.z + t.y * q.w + t.z * q.x), .5 * (t.x * q.y - t.y * q.x + t.z * q.w), -.5 * (t.x * q.x + t.y * q.y + t.z * q.z)); }
  }
  /** Rest space to world for one bone. */
  matrix(name, out = this.M) { const i = this.id[name], t = new THREE.Vector3().copy(this.rest[i]).applyQuaternion(this.rot[i]).negate().add(this.pos[i]); return out.makeRotationFromQuaternion(this.rot[i]).setPosition(t); }
  head() { return `attribute vec4 bi, bw; uniform vec4 dq[${this.n * 2}]; vec4 skR, skD;
    void skinSetup() { ivec4 k = ivec4(bi + .5); vec4 r0 = dq[k.x * 2]; skR = r0 * bw.x; skD = dq[k.x * 2 + 1] * bw.x;
      for (int j = 1; j < 4; j++) { vec4 r = dq[k[j] * 2]; float s = dot(r, r0) < 0. ? -bw[j] : bw[j]; skR += r * s; skD += dq[k[j] * 2 + 1] * s; } float l = 1. / length(skR); skR *= l; skD *= l; }
    vec3 skinN(vec3 v) { return v + 2. * cross(skR.xyz, cross(skR.xyz, v) + skR.w * v); }
    vec3 dqP(vec4 r, vec4 d, vec3 v) { return v + 2. * cross(r.xyz, cross(r.xyz, v) + r.w * v) + 2. * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz)); }
    vec3 skinP(vec3 v) { vec3 p = dqP(skR, skD, v); ivec4 k = ivec4(bi + .5); float m = 0.; for (int j = 0; j < 4; j++) if (k[j] == ${this.id.upperL} || k[j] == ${this.id.upperR}) m += bw[j];
      m = 4. * m * (1. - m); if (m > .02) { vec3 l = vec3(0.); for (int j = 0; j < 4; j++) l += bw[j] * dqP(dq[k[j] * 2], dq[k[j] * 2 + 1], v); p = mix(p, l, m * .75); } return p; }\n`; }   // armpits: part linear, otherwise raised arms balloon
  /** Adds skinning to a shader; the last vertex change must stay in front of morphtarget_vertex. */
  patch(s) {
    s.uniforms.dq = this.uniform; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + this.head());
    if (s.vertexShader.includes('#include <beginnormal_vertex>')) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nskinSetup(); objectNormal = skinN(objectNormal);');
    s.vertexShader = s.vertexShader.replace('#include <morphtarget_vertex>', 'skinSetup(); transformed = skinP(transformed);\n#include <morphtarget_vertex>');
  }
  bind(mesh, d, bytes) {
    mesh.geometry.setAttribute('bi', new THREE.BufferAttribute(new Uint8Array(bytes(d.b)), 4)); mesh.geometry.setAttribute('bw', new THREE.BufferAttribute(new Uint8Array(bytes(d.w)), 4, true)); mesh.frustumCulled = false;
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => this.patch(s); mesh.customDepthMaterial = m;
  }
}
