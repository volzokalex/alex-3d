// Eyelashes: thin tapered ribbons rooted on the lid edges of the scan. One draw call for both eyes; they ride on the head bone and on the lids moved by eyes.js.
class Lashes {
  /** Everything worth tuning. Lengths and widths in millimetres, angles in degrees, colours sRGB. */
  static SET = {
    upper: { count: 98, rows: 3, length: 6.9, width: .102, start: -16, curl: 74, fan: [-16, 44] },   // start: slope at the root, curl: how far it turns up towards the tip, fan: inner corner .. outer corner
    lower: { count: 24, rows: 2, length: 2.6, width: .040, start: -52, curl: 38, fan: [-12, 36] },
    clump: .66, root: [26, 17, 12], tip: [62, 42, 28], opacity: .96, seed: 11
  };
  constructor(d, eyes, rig) {
    const T = THREE, S = Lashes.SET, N = 7, pos = [], tan = [], root = [], zs = [], info = [], shut = [], index = []; let seed = S.seed; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + (b - a) * rnd(), D = Math.PI / 180;
    for (const k of ['R', 'L']) for (const kind of ['upper', 'lower']) {
      const e = d.eyes[k], o = S[kind], up = kind === 'upper', out = k === 'R' ? -1 : 1, inner = k === 'R' ? e.b : e.a, outer = k === 'R' ? e.a : e.b, at = (arr, x) => { const t = Math.max(0, Math.min(62.999, (x - e.a) / (e.b - e.a) * 63)), i = Math.floor(t); return arr[i] + (arr[i + 1] - arr[i]) * (t - i); }, all = [];
      for (let i = 0; i < o.count; i++) {
        const u = (up ? .19 : .22) + (up ? .79 : .73) * Math.max(0, Math.min(1, (i + rr(-1.6, 1.6)) / (o.count - 1))), x = inner + (outer - inner) * u, row = i % o.rows, grow = Math.min(1, .36 + .76 * u) * (u > .93 ? .86 : 1), len = o.length * grow * (up ? rr(.50, 1.16) : rr(.55, 1.15)) * (rnd() < .16 ? .6 : 1), fan = (o.fan[0] + (o.fan[1] - o.fan[0]) * u + rr(-1, 1) * (up ? 21 : 17)) * D * out, s0 = o.start + rr(-1, 1) * (up ? 12 : 13) + (up ? row * 5 : 0), curl = o.curl * rr(.70, 1.10) * (up ? .62 + .38 * Math.min(1, u * 1.6) : 1), P = [new T.Vector3()];
        for (let j = 1; j < N; j++) { const t = (j - .5) / (N - 1), a = (s0 + curl * Math.pow(t, up ? 1.05 : 1.2)) * D; P.push(P[j - 1].clone().add(new T.Vector3(Math.cos(a) * Math.sin(fan), Math.sin(a), Math.cos(a) * Math.cos(fan)).multiplyScalar(len / (N - 1)))); }
        all.push({ x, row, P, tone: rnd(), w: o.width * rr(.82, 1.12) });
      }
      for (let i = 0; i < all.length;) {   // neighbours whose tips stick together
        const n = 2 + Math.floor(rnd() * 3), g = all.slice(i, i + n); i += n; if (rnd() > S.clump || g.length < 2) continue; const m = new T.Vector3(); g.forEach(l => m.add(l.P[N - 1]).add(new T.Vector3(l.x, 0, 0))); m.multiplyScalar(1 / g.length);
        g.forEach(l => { const v = m.clone().sub(new T.Vector3(l.x, 0, 0)).sub(l.P[N - 1]).multiplyScalar(rr(.45, .8)); l.P.forEach((p, j) => p.addScaledVector(v, Math.pow(j / (N - 1), 1.8))); });
      }
      const mid = (e.a + e.b) / 2;
      for (const l of all) {
        const sx = (l.x - mid) / (e.b - e.a) * 2, bell = Math.pow(Math.max(0, 1 - sx * sx), .75), y = at(up ? e.up : e.lo, l.x) + (up ? 1 : -1) * (.02 + l.row * .20), z = (up ? e.zu : e.zl).map(a => at(a, l.x) + .10), b = pos.length / 3, gap = at(e.up, l.x) - at(e.lo, l.x), low = at(e.zl[1], l.x) + .10;
        for (let j = 0; j < N; j++) { const p = l.P[j], t = l.P[Math.min(N - 1, j + 1)].clone().sub(l.P[Math.max(0, j - 1)]).normalize(), f = j / (N - 1), w = l.w * (1 - .86 * Math.pow(f, 1.4)); for (const s of [-1, 1]) { pos.push(p.x, p.y, p.z); tan.push(t.x, t.y, t.z); root.push(l.x, y, up ? bell : -bell - 1e-4, w); zs.push(...z); info.push(s, f, l.tone); shut.push(gap, bell, up ? low : z[1]); } if (j) index.push(b + j * 2 - 2, b + j * 2 - 1, b + j * 2, b + j * 2, b + j * 2 - 1, b + j * 2 + 1); }
      }
    }
    const g = new T.BufferGeometry(), A = (n, a, c) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), c)); A('position', pos, 3); A('tan', tan, 3); A('root', root, 4); A('zs', zs, 3); A('info', info, 3); A('shut', shut, 3); g.setIndex(index); this.count = info.length / 3 / (N * 2);
    const c = v => new T.Color().setRGB(v[0] / 255, v[1] / 255, v[2] / 255, T.SRGBColorSpace), low = Math.max(1, Math.abs(d.shift.up[0])), high = d.shift.up[2], lo2 = Math.abs(d.shift.lo[0]), hi2 = d.shift.lo[2];
    this.material = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { move: { value: eyes.u.eyeMove.value[0] }, eyeShut: eyes.u.eyeShut, res: { value: new T.Vector2(1, 1) }, rootC: { value: c(S.root) }, tipC: { value: c(S.tip) }, opacity: { value: S.opacity } },
      vertexShader: `attribute vec3 tan, zs, info, shut; uniform float eyeShut; attribute vec4 root; uniform vec3 move; uniform vec2 res; varying float vSide, vAlong, vTone, vCover;
        void main() {
          bool up = root.z > 0.; float dy = (up ? move.x : move.y) * abs(root.z); vec2 span = up ? vec2(${low.toFixed(3)}, ${high.toFixed(3)}) : vec2(${lo2.toFixed(3)}, ${hi2.toFixed(3)});
          float z = dy < 0. ? mix(zs.y, zs.x, min(1.3, -dy / span.x)) : mix(zs.y, zs.z, min(1.3, dy / span.y)), open0 = max(.2 * shut.y, shut.x + (move.x - move.y) * shut.y), sh = open0 * eyeShut * (up ? -${(1 - Eyes.BLINK.low).toFixed(3)} : ${Eyes.BLINK.low.toFixed(3)}); z = mix(z, shut.z + (up ? .5 : 0.), eyeShut); float a = (dy + sh * (up ? .72 : 1.)) / 12. * (up ? 1.0 : .8), c = cos(a), s = sin(a); mat3 R = mat3(1., 0., 0., 0., c, -s, 0., s, c);   // the lash turns with its lid around the eyeball
          vec3 p = vec3(root.x, root.y + dy + sh, z) + R * position; vec4 v = modelViewMatrix * vec4(p * .001 + vec3(0., 1.7, 0.), 1.), q = projectionMatrix * v, r = projectionMatrix * (modelViewMatrix * vec4((p + R * tan * .2) * .001 + vec3(0., 1.7, 0.), 1.));
          vec2 d = (r.xy / r.w - q.xy / q.w) * res; d = length(d) > 1e-5 ? normalize(d) : vec2(1., 0.); float px = root.w * .001 * projectionMatrix[1][1] / q.w * res.y * .5, wide = max(px, 1.1);   // never thinner than a pixel: far away it turns paler instead of flickering
          vCover = pow(min(1., px / wide), up ? .62 : .85); q.xy += vec2(-d.y, d.x) * info.x * (wide * .5 + .5) / res * 2. * q.w; vSide = info.x * (wide + 1.) / wide; vAlong = info.y; vTone = info.z; gl_Position = q; }`,
      fragmentShader: `uniform vec3 rootC, tipC; uniform float opacity; varying float vSide, vAlong, vTone, vCover;
        void main() { float e = fwidth(vSide), a = (1. - smoothstep(1. - e * .5, 1. + e * .5, abs(vSide))) * vCover * opacity * (1. - .45 * smoothstep(.72, 1., vAlong)); if (a < .003) discard; vec3 c = mix(rootC, tipC, smoothstep(.15, 1., vAlong)) * (.78 + .5 * vTone); gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    const m = this.mesh = new T.Mesh(g, this.material); m.name = 'lashes'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.raycast = () => {}; m.renderOrder = 2;
    m.onBeforeRender = r => { rig.matrix('head', m.matrixWorld); r.getDrawingBufferSize(this.material.uniforms.res.value); };
  }
}
