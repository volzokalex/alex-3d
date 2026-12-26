// His glasses: glossy black frame, almost black lenses. They ride on the head bone. Shape and seat come from build/8n_glasses.py.
class Glasses {
  static SET = {
    frame: { color: 0x0a0a0a, rough: .15, studio: .42, room: 1.0, wave: .022 },   // studio: share of the soft studio picture; room: the hall in the polish; wave: unevenness of hand polished acetate
    lens: { color: 0x0b0a09, rough: .06, studio: .05, lamps: .22, opacity: .958, near: .052, script: .52 },   // near: mirror strength looking straight at them; lamps: share of the big soft lights; opacity: the eyes are just there from close up
    slab: { pale: [.92, .84, .74], rest: 1.75, wide: .56, soft: .035 },   // the hall as the glasses show it while it is dark: tint and brightness of its lamp slabs, width as a share of their step, softness of their edges
    shade: .78,   // soft shadow of the worn glasses on the skin
    move: { time: 520, away: [0, .016, .075], tip: .20, open: .010 }   // ms; where they come from, metres before the face; how far the arms are raised and held apart
  };
  /** The four arms of the hall found with one division per wall, so nothing is drawn twice. */
  static room(n) {
    const H = Hall.SET, S = Glasses.SET.slab, f = x => x.toFixed(4); return `uniform vec3 gLit[${n * 2}]; uniform mat4 gCam; uniform float gRest;
      float band(float v, float h, float e) { return smoothstep(h + e, h - e, abs(v)); }
      vec3 slab(int i, float side) { return vec3(${S.pale.join(', ')}) * gRest + 2.2 * (1. - exp(-1.5 * mix(gLit[i * 2], gLit[i * 2 + 1], side))); }
      vec3 walls(vec2 o, vec2 d, float oy, float dy) {
        if (abs(d.x) < 1e-4) return vec3(0.); float s = sign(d.x), t = (${f(H.half)} * s - o.x) / d.x, a = abs(o.y + d.y * t), y = oy + dy * t; if (a < ${f(H.room)}) return vec3(0.);
        float q = (a - ${f(H.room)}) / ${f(H.pitch)}; int i = int(q); if (i >= ${H.slabs}) return vec3(0.); float w = fwidth(q); float e = ${f(S.soft)} + min(w < .4 ? w : .0, .3), far = exp(-.045 * t); vec3 c = slab(i + 3, s * .5 + .5) * band(fract(q) - .5, ${f(S.wide / 2)}, e) * far;
        return y < 0. ? c * .60 * exp(y * .10) : c * band(y - ${f(H.height / 2)}, ${f(H.height / 2)}, .15 + .02 * t) * (.75 + .25 * y / ${f(H.height)}); }
      vec3 corners(vec2 o, vec2 d, float oy, float dy) { if (abs(d.y) < 1e-4) return vec3(0.); float t = (${f(H.room)} * sign(d.y) - o.y) / d.y, x = abs(o.x + d.x * t), y = oy + dy * t; return slab(2, .5) * band(x - ${f((H.half + H.room) / 2)}, .82, .06) * band(y - ${f(H.height / 2)}, ${f(H.height / 2)}, .2) * .8; }
      vec3 hallIn(vec3 p, vec3 r) { return walls(p.xz, r.xz, p.y, r.y) + walls(p.zx, r.zx, p.y, r.y) + corners(p.xz, r.xz, p.y, r.y) + corners(p.zx, r.zx, p.y, r.y); }`;
  }
  constructor(d, rig, hall, camera) {
    const T = THREE, S = Glasses.SET, A = (s, K) => new K(Load.bytes(s)), O = d.origin, M = d.axes, f = x => x.toFixed(4), n = hall.n; this.rig = rig; this.on = false; this.k = 0; this.o = O; this.M = M;
    const geo = q => { const g = new T.BufferGeometry(), p = A(q.p, Int16Array), v = new Float32Array(p.length); for (let i = 0; i < v.length; i++) v[i] = p[i] * 1e-5 + (i % 3 === 1 ? 1.7 : 0); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setAttribute('normal', new T.BufferAttribute(A(q.n, Int16Array), 3, true)); g.setIndex(new T.BufferAttribute(A(q.i, v.length / 3 > 65535 ? Uint32Array : Uint16Array), 1)); if (q.dim) g.setAttribute('dim', new T.BufferAttribute(A(q.dim, Int8Array), 1, true)); if (q.at) g.setAttribute('at', new T.BufferAttribute(Float32Array.from(A(q.at, Int16Array), x => x / 1000), 4)); return g; };
    const pic = (s, w, h) => { const t = new T.DataTexture(A(s, Uint8Array), w, h, T.RedFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, script = { value: pic(d.script, 256, 256) };
    this.shade = { map: { value: pic(d.shade, 256, 128) }, k: { value: 0 }, box: d.box };
    const frame = new T.MeshStandardMaterial({ color: S.frame.color, roughness: S.frame.rough, metalness: 0, alphaToCoverage: true }), metal = new T.MeshStandardMaterial({ color: 0x8f8d88, roughness: .42, metalness: 1 }), lens = this.lens = new T.MeshStandardMaterial({ color: S.lens.color, roughness: S.lens.rough, metalness: 0, transparent: true, opacity: S.lens.opacity });
    const apart = this.apart = { value: 0 }, worn = this.worn = { value: 0 }, fold = this.fold = { value: new T.Vector2() }, hand = this.hand = { value: 0 }, cut = this.cut = { value: new T.Vector4(0, 0, 0, -1) }, seat = { value: this.pose = new T.Matrix4() }, u = this.u = { ...hall.uniforms, gCam: { value: camera.matrixWorld }, gRest: { value: S.slab.rest }, script }, room = Glasses.room(n), [[ry, rz], [ly, lz]] = d.tags;
    frame.onBeforeCompile = s => { Object.assign(s.uniforms, u, { worn, apart, fold, hand, seat, cut }); const V3 = a => `vec3(${a.map(x => x.toFixed(6)).join(', ')})`, turn = `const vec3 fO = ${V3([O[0] / 1e3, 1.7 + O[1] / 1e3, O[2] / 1e3])}, fX = ${V3(M.slice(0, 3))}, fY = ${V3(M.slice(3, 6))}, fZ = ${V3(M.slice(6))}; uniform vec2 fold; uniform mat4 seat;
      vec3 bent(vec3 v, float side, float move) { float a = (side > 0. ? fold.x : fold.y) * side, c = cos(a), s = sin(a); vec3 h = vec3(side * ${(Wear.HINGE[0] / 1e3).toFixed(5)}, 0., ${(Wear.HINGE[1] / 1e3).toFixed(5)}) * move, q = vec3(dot(v, fX), dot(v, fY), dot(v, fZ)) - h; q = vec3(c * q.x + s * q.z, q.y, c * q.z - s * q.x) + h; return q.x * fX + q.y * fY + q.z * fZ; }`;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + turn + '\nuniform float apart; attribute float dim; varying float vDim; varying vec3 vAt, vWorld, vSeat;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nif (dim < 0.) objectNormal = bent(objectNormal, sign(position.x - ${f(O[0] / 1e3)}), 0.);`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvDim = dim; vAt = vec3(position.x, position.y - 1.7, position.z) * 1e3; transformed.x += sign(position.x - ${f(O[0] / 1e3)}) * apart * clamp((.105 - position.z) / .13, 0., 1.); if (dim < 0.) transformed = fO + bent(transformed - fO, sign(position.x - ${f(O[0] / 1e3)}), 1.); vSeat = (seat * vec4(transformed, 1.)).xyz * 1e3 - vec3(0., 1700., 0.);`).replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float worn, hand; uniform vec4 cut; uniform sampler2D script; varying float vDim; varying vec3 vAt, vWorld, vSeat; ${room}
        float gh(float x) { return fract(sin(x * 91.17) * 4375.85); } float gn(float x) { float i = floor(x), t = x - i; return mix(gh(i), gh(i + 1.), t * t * (3. - 2. * t)); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + ${f(S.frame.wave)} * vec3(sin(vAt.x * .9 + 1.7 * sin(vAt.y * .5)) + .5 * sin(vAt.z * .7 + vAt.y), sin(vAt.y * 1.1 + 1.3 * sin(vAt.x * .37)) + .5 * sin(vAt.x * 1.9), 0.));`)
        // worn: strands of the side hair cross the arm and close over it; moving: the arms dissolve from their ends, so nothing sweeps past the ears
        .replace('#include <opaque_fragment>', `vec3 gN = normalize((gCam * vec4(normal, 0.)).xyz), gV = normalize(vWorld - cameraPosition), gR = reflect(gV, gN); float gF = .045 + .955 * pow(1. - clamp(-dot(gV, gN), 0., 1.), 5.);
        outgoingLight += hallIn(vWorld, gR) * gF * ${f(S.frame.room)} - reflectedLight.indirectSpecular * ${f(1 - S.frame.studio)};
        float gs = vAt.x > ${f(O[0])} ? 1. : -1.; vec2 gt = gs > 0. ? vec2(${f(lz)} - vAt.z, vAt.y - ${f(ly)}) : vec2(vAt.z - ${f(rz)} + 6.4, vAt.y - ${f(ry)}); gt = vec2(gt.x / 6.4, .5 - gt.y / ${f(6.4 * d.word)}); if (gt.x > 0. && gt.x < 1. && gt.y > 0. && gt.y < 1. && abs(gN.y) < .6) outgoingLight = mix(outgoingLight, vec3(.30, .29, .27), .75 * texture(script, vec2(gt.x * .4492, .7031 + gt.y * ${f(.4492 * d.word)})).r);
        outgoingLight *= vDim > 0. ? 1. - .93 * vDim : mix(1., .22, -vDim * smoothstep(.55, .92, 1. + dot(gV, gN)));
        outgoingLight = outgoingLight / (1. + 2.4 * max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)));   // no white rims where the light only grazes the edge
        #include <opaque_fragment>
        float gz = vSeat.z, gu = vSeat.y * .80 - gz * .60 + 1.2 * sin(gz * .13), gc = gn(gu * 1.6) * .5 + gn(gu * 4.3 + 7.) * .5, cover = smoothstep(70., 40., gz);
        if (dot(vec4(vWorld, 1.), cut) > 0.) discard; gl_FragColor.a *= hand > .5 ? mix(1., (1. - smoothstep(-.07, .07, cover * 1.25 - .12 - gc)) * smoothstep(-40., -10., gz), worn) : (1. - smoothstep(-.07, .07, cover * 1.25 - .12 - gc)) * smoothstep(mix(100., -40., worn), mix(116., -10., worn), vAt.z);`); };
    lens.onBeforeCompile = s => { Object.assign(s.uniforms, u, { cut });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at; varying vec4 vOn; varying vec3 vWorld;').replace('#include <project_vertex>', '#include <project_vertex>\nvOn = at; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D script; uniform vec4 cut; varying vec4 vOn; varying vec3 vWorld; ${room}`)
        .replace('#include <opaque_fragment>', `vec3 gN = normalize((gCam * vec4(normal, 0.)).xyz), gV = normalize(vWorld - cameraPosition); if (!gl_FrontFacing) gN = -gN; vec3 gR = reflect(gV, gN); float gF = ${f(S.lens.near)} + ${f(1 - S.lens.near)} * pow(1. - clamp(-dot(gV, gN), 0., 1.), 5.), gE = clamp(vOn.z / 20., 0., 1.);
        outgoingLight += hallIn(vWorld, gR) * gF * mix(1.25, .72, smoothstep(0., .7, gE)) - reflectedLight.indirectSpecular * ${f(1 - S.lens.studio)} - reflectedLight.directSpecular * ${f(1 - S.lens.lamps)};
        outgoingLight *= 1. - .75 * smoothstep(.075, .03, gE); diffuseColor.a = mix(diffuseColor.a, opacity / ${f(S.lens.opacity)}, max(clamp(gF * 1.2 - .06, 0., 1.), smoothstep(.10, .03, gE)));   // the shell goes dark where it sinks into the groove of the rim
        if (dot(vec4(vWorld, 1.), cut) > 0.) discard; if (vOn.w < 0.) { vec2 q = vec2((vOn.x + 21.3) / 12.8, (12.8 - vOn.y) / 9.45); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) outgoingLight = mix(outgoingLight, vec3(.42, .39, .35), ${f(S.lens.script)} * texture(script, vec2(q.x * .8984, q.y * .6641)).r); }
        #include <opaque_fragment>`); };
    { const i = d.lens.i, a = A(i, Uint16Array), b = new Uint16Array(a.length * 2); b.set(a); for (let j = 0; j < a.length; j += 3) { b[a.length + j] = a[j]; b[a.length + j + 1] = a[j + 2]; b[a.length + j + 2] = a[j + 1]; } d.lens.i = b.buffer; this.half = a.length; } this.meshes = [['frame', frame, 2], ['dots', metal, 2], ['lens', lens, 3]].map(([k, m, order]) => { const o = new T.Mesh(geo(d[k]), m); o.name = 'glasses-' + k; o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.castShadow = o.receiveShadow = false; o.raycast = () => {}; o.renderOrder = order; o.visible = false; return o; });
    this.fade = [[frame, 1], [metal, 1], [lens, S.lens.opacity]]; this.head = new T.Matrix4(); this.turn = new T.Matrix4(); this.centre = new T.Vector3(O[0] / 1e3, 1.7 + O[1] / 1e3, O[2] / 1e3); this.place(); Glasses.last = this;
  }
  /** Puts them where the head is now. */
  place() { const m = this.rig.matrix('head', this.head).multiply(this.pose); for (const o of this.meshes) o.matrixWorld.copy(m); }
  toggle(on = !this.on) { if (on === this.on) return on; this.on = on; this.from = this.k; this.t = performance.now(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.from = on ? 1 : 0; for (const o of this.meshes) o.visible = true; this.busy = true; return on; }
  /** One drawn frame while they move; true if the picture changed. */
  update(now) {
    if (!this.busy) return false; const S0 = Glasses.SET, S = S0.move, T = THREE, x = Math.min(1, Math.max(0, (now - this.t) / S.time)), e = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, k = this.k = this.from + ((this.on ? 1 : 0) - this.from) * e, far = 1 - k, c = this.centre;
    this.pose.makeTranslation(c.x + S.away[0] * far, c.y + S.away[1] * far, c.z + S.away[2] * far).multiply(this.turn.makeRotationX(S.tip * far)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    this.worn.value = Math.max(0, 1 - far * 6); this.shade.k.value = S0.shade * Math.max(0, 1 - far * 2.5); this.apart.value = S.open * Math.min(1, far * 3.5); const a = this.on ? Math.min(1, k * 2.2) : Math.min(1, Math.max(0, (k - .55) * 2.6));   // taken off they are gone before the arms pass the ears
    for (const [m, full] of this.fade) { const t = a < 1 || full < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = full * a; }
    if (x === 1) { this.busy = false; if (!this.on) for (const o of this.meshes) o.visible = false; } return true;
  }
  /** The loose lock lies on the glasses: its collision field with the front of the frame and everything behind it filled. */
  field(sdf) {
    const D = sdf.dim, out = new Int8Array(sdf.d), O = this.o, M = this.M, u = sdf.unit * 1e3, st = sdf.s * 1e3, x0 = sdf.o[0] * 1e3, y0 = sdf.o[1] * 1e3 - 1700, z0 = sdf.o[2] * 1e3;
    for (let i = 0; i < D[0]; i++) for (let j = 0; j < D[1]; j++) for (let k = 0; k < D[2]; k++) {
      const a = x0 + i * st - O[0], b = y0 + j * st - O[1], c = z0 + k * st - O[2]; if (Math.abs(b) > 45 || c < -60) continue; const X = Math.abs(M[0] * a + M[1] * b + M[2] * c), Y = M[3] * a + M[4] * b + M[5] * c, Z = M[6] * a + M[7] * b + M[8] * c;
      const lens = Math.hypot((X - 33.6) / 26, Y / 17), oval = (lens - 1) * 17, bar = Math.max(Math.abs(Y - 4.5) - 3.3, X - 68.5), flat = Math.min(oval, bar), front = Z + 10.2 * Math.pow(X / 68, 2.1) - 2.4, back = -front - 24, q = Math.max(front, back); const s = flat > 0 && q > 0 ? Math.hypot(flat, q) : Math.max(flat, q), v = Math.round(s / u), at = (i * D[1] + j) * D[2] + k; if (v < out[at]) out[at] = Math.max(-127, v);
    }
    return out;
  }
}
