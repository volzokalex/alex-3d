// Eyes. A 12 mm ball is ray traced behind each lid opening inside the face shader: the white, the iris and the catchlight come from the scan, the lids follow the gaze a little.
class Eyes {
  constructor(d, texture, rig, camera) {
    const T = THREE; this.d = d; this.texture = texture; this.rig = rig; this.camera = camera; this.yaw = this.pitch = 0; this.ty = this.tp = 0; this.at = -1e9; this.last = 0; this.pointer = null; this.head = new T.Matrix4(); this.inv = new T.Matrix4(); this.shift = [new T.Vector2(), new T.Vector2()];
    const lids = new Float32Array(64 * 2 * 4); ['R', 'L'].forEach((k, e) => { for (let i = 0; i < 64; i++) { const o = (e * 64 + i) * 4; lids[o] = d.eyes[k].up[i]; lids[o + 1] = d.eyes[k].lo[i]; lids[o + 3] = 1; } }); this.lids = new T.DataTexture(lids, 64, 2, T.RGBAFormat, T.FloatType); this.lids.needsUpdate = true;
    const c1 = d.eyes.R.c, c2 = d.eyes.L.c; this.mid = new THREE.Vector3((c1[0] + c2[0]) / 2e3, 1.7 + (c1[1] + c2[1]) / 2e3, .098);   // between the eyes
    this.u = { eyeSkin: { value: null }, eyeIris: { value: null }, eyeLids: { value: this.lids }, eyeCam: { value: new T.Vector3() }, eyeRot: { value: [new T.Matrix3(), new T.Matrix3()] }, eyeMove: { value: [new T.Vector3(), new T.Vector3()] }, eyeHead: { value: new T.Matrix3() } };
  }
  async load() { const f = async s => { const t = await this.texture(s, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }; this.u.eyeSkin.value = await f(this.d.skin); this.u.eyeIris.value = await f(this.d.iris); }
  patch(s) {
    Object.assign(s.uniforms, this.u); const d = this.d, f = v => (+v).toFixed(4), E = ['R', 'L'].map(k => d.eyes[k]), B = d.box;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = position * 1000. - vec3(0., 1700., 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vEye; uniform sampler2D eyeSkin, eyeIris, eyeLids; uniform vec3 eyeCam, eyeMove[2]; uniform mat3 eyeRot[2], eyeHead; float eyeLid = 0., eyeIn = 0., eyePx = .05; vec3 eyeN = vec3(0., 0., 1.);
      vec2 lidAt(float x, int e, float a, float b) { float t = clamp((x - a) / (b - a), 0., 1.) * 63.; int i = int(min(floor(t), 62.)); return mix(texelFetch(eyeLids, ivec2(i, e), 0).xy, texelFetch(eyeLids, ivec2(i + 1, e), 0).xy, t - float(i)); }
      vec3 layer(vec2 p, float k) { vec2 u = vec2((p.x - ${f(B[0])}) / ${f(B[1] - B[0])}, (p.y - ${f(B[2])}) / ${f(B[3] - B[2])}); return textureLod(eyeSkin, vec2(u.x, clamp(u.y, .004, .996) * .5 + .5 - .5 * k), log2(max(1., eyePx / .06))).rgb; }
      vec3 lidShade(float d) { return 1. - vec3(.70, .74, .80) * exp(-max(d, 0.) / 1.2); }
      void eye(inout vec3 col, int e, vec2 ab, vec3 c, float r, mat3 R, vec3 mv) {
        vec2 p = vEye.xy; float mid = (ab.x + ab.y) * .5, s = (p.x - mid) / (ab.y - ab.x) * 2.; if (abs(s) > 1.5 || p.y < c.y - 12. || p.y > c.y + 13.) return;
        vec2 l0 = lidAt(p.x, e, ab.x, ab.y); float k = max(0., 1. - s * s / 1.0), bell = pow(k, .75); float U = l0.x + mv.x * bell, L = l0.y + mv.y * bell; L = min(L, U - .2 * bell);
        float top = l0.x + 5.5, bot = l0.y - 6.0, y = p.y; if (y > U) y = l0.x + (y - U) * max(0., top - l0.x) / max(.5, top - U); else if (y < L) y = l0.y - (L - y) * (l0.y - bot) / max(.5, L - bot); if (p.y > top || p.y < bot) y = p.y;
        float w = smoothstep(0., .12, abs(y - p.y)); if (w > 0.) col = mix(col, layer(vec2(p.x, y), 0.), w);   // skin of the lids slides with them
        eyeLid = max(eyeLid, smoothstep(l0.x + .9, l0.x - .5, p.y) * smoothstep(U - .1, U + .1, p.y) * smoothstep(.15, .8, l0.x - U));   // a lowered lid is lit as a lid, not as the eyeball that was scanned there
        float in1 = smoothstep(1., .9, abs(s)), upD = p.y - U, loD = L - p.y; if (upD > 0.) col *= 1. - .42 * in1 * exp(-upD / .42); else if (loD > 0.) col *= 1. - .13 * in1 * exp(-loD / .35);   // the lash roots darken the lid edge
        float aa = max(.09, eyePx * .8), open = smoothstep(-aa, aa, U - p.y) * smoothstep(-aa, aa, p.y - L) * step(abs(s), .999); if (open <= 0.) return;
        float dU = U - p.y, du0 = max(l0.x - p.y, 0.); vec3 white = layer(p, 1.) * .92; white *= min(vec3(1.), lidShade(dU) / lidShade(du0)); white *= mix(vec3(1.), lidShade(dU), smoothstep(.2, 1.2, abs(mv.x)) * .25);
        vec3 D = normalize(vEye - eyeCam), o = vEye - c; float b = dot(o, D), q = b * b - dot(o, o) + 144.; vec3 h = q > 0. ? o + D * (-b - sqrt(q)) : o - D * b; vec3 n = normalize(h), g = R * n; float rho = length(g.xy) * 12. / r;
        float ir = g.z > 0. ? 1. - smoothstep(.985, 1.075, rho) : 0.; vec2 iu = g.xy * 12. / r / ${f(d.ext)} * .5 + .5; iu = clamp(iu, .01, .99); vec3 it = textureLod(eyeIris, vec2((iu.x + float(e)) * .5, iu.y * .5 + .5), log2(max(1., eyePx / .043))).rgb * 1.3 * lidShade(dU);
        vec3 res = mix(white, it, ir); vec3 hs = n - .5 * (transpose(R) * vec3(0., 0., 1.) - vec3(0., 0., 1.)); vec2 hu = clamp(hs.xy * 12. / r / ${f(d.ext)} * .5 + .5, .01, .99); if (n.z > 0.) res += textureLod(eyeIris, vec2((hu.x + float(e)) * .5, hu.y * .5), log2(max(1., eyePx / .043))).rgb * ir;
        res *= 1. - .16 * exp(-dU / 2.) * (.6 + .4 * sin(p.x * 7. + 2. * sin(p.x * 3.1)) * smoothstep(.4, .1, eyePx));   // faint shadow of the lashes
        col = mix(col, res, open); eyeIn = open; eyeN = normalize(mix(vec3(0., -.12, 1.), n, .35)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      eyePx = max(fwidth(vEye.x), fwidth(vEye.y));
      ${E.map((e, i) => `eye(diffuseColor.rgb, ${i}, vec2(${f(e.a)}, ${f(e.b)}), vec3(${e.c.map(f).join(', ')}), ${f(e.r)}, eyeRot[${i}], eyeMove[${i}]);`).join('\n')}`)
      .replace('float roughnessFactor = vRough;', 'float roughnessFactor = mix(vRough, .42, eyeIn);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (eyeLid > 0.) normal = normalize(mix(normal, normalize(eyeHead * vec3(clamp(vEye.x / 90., -.4, .4), .42, .85)), eyeLid * .85));\nif (eyeIn > 0.) normal = normalize(mix(normal, normalize(eyeHead * eyeN), eyeIn));');
  }
  look(x, y, t) { this.pointer = [x, y]; this.at = t; clearTimeout(this.timer); this.timer = setTimeout(() => { this.home(); this.wake?.(); }, 4000); }   // home after a pause, without a running loop
  home() { this.pointer = null; }
  /** Fixed gaze in degrees, for tests. */
  force(yaw, pitch) { this.fixed = [yaw * Math.PI / 180, pitch * Math.PI / 180]; }
  /** The gaze still has to come home. */
  pending(t) { return !!this.busy; }
  /** Returns true while a new frame is needed. */
  update(t) {
    const T = THREE, dt = Math.min(.05, (t - this.last) / 1000); this.last = t; const c = this.camera, H = this.rig.matrix('head', this.head); this.inv.copy(H).invert(); const cam = c.position.clone().applyMatrix4(this.inv); this.u.eyeCam.value.set(cam.x * 1e3, cam.y * 1e3 - 1700, cam.z * 1e3); this.u.eyeHead.value.setFromMatrix4(new T.Matrix4().multiplyMatrices(c.matrixWorldInverse, H));
    let y = 0, p = 0;
    const mid = this.mid;
    if (this.fixed) [y, p] = this.fixed; else if (this.pointer) {   // a point between him and the viewer, under the cursor
      const w = mid.clone().applyMatrix4(H), f = c.getWorldDirection(new T.Vector3()), depth = w.clone().sub(c.position).dot(f), z = depth - Math.min(.75, depth * .5), r = new T.Vector3(this.pointer[0], this.pointer[1], .5).unproject(c).sub(c.position); r.multiplyScalar(z / r.dot(f)).add(c.position).applyMatrix4(this.inv).sub(mid);
      const front = Math.max(0, Math.min(1, (r.z / r.length() + .15) / .4)), soft = (v, m) => m * Math.tanh(v / m); y = soft(Math.atan2(r.x, Math.max(r.z, .05)), .50) * front; p = Math.atan2(r.y, Math.hypot(r.x, Math.max(r.z, .05))); p = soft(p, p > 0 ? .30 : .40) * front; }
    const far = Math.hypot(y - this.yaw, p - this.pitch), k = 1 - Math.exp(-dt * (this.pointer ? 13 : 6)); if (this.fixed) { this.yaw = y; this.pitch = p; } else { this.yaw += (y - this.yaw) * k; this.pitch += (p - this.pitch) * k; } if (far < 4e-4) { this.yaw = y; this.pitch = p; }
    const q = new T.Matrix4().makeRotationFromEuler(new T.Euler(-this.pitch, this.yaw, 0, 'YXZ')); for (const m of this.u.eyeRot.value) m.setFromMatrix4(q).transpose(); const d = 12 * Math.sin(this.pitch); for (const v of this.u.eyeMove.value) v.set(d < 0 ? d * .72 : d * .42, d < 0 ? d * .22 : d * .30, 0);
    return this.busy = far > 4e-4;
  }
}
