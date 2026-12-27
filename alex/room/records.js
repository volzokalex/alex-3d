// Vinyl: the disc with grooves that shine as real ones do, discs lying around a cabinet, a row of sleeves for a compartment of it.
// Files before this one: kit.js. Metres outside, millimetres inside. No pictures to load: labels and spines are drawn here.
// Cabinet space: origin in the middle of its front lower edge on the floor, x to the right of a person who looks at the front, y up, z out of the front.
const Records = (() => {
  const few = () => typeof BOOT !== 'undefined' && !!BOOT.lite, R = 150.8, GROOVE = 1.5, THICK = 1.95;   // mm: radius, height of the grooves over the underside, thickness of the rim
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ------------------------------------------------ the disc
  function discGeometry(T, seg) {
    const S = new Kit.Solid(), L = { color: [1, 1, 1] }, q = Math.SQRT1_2, rows = [[3.6, 1.9, 0, 1], [51, 1.9, 0, 1], [52, GROOVE, .3, .95], [147.6, GROOVE, -.12, .99], [149.5, THICK, .25, .97], [R, 1, 1, 0], [149.5, .05, .25, -.97], [3.6, .1, 0, -1]]; let last;
    for (const [r, y, nr, ny] of rows) { const row = Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(nr, ny); return S.vert([r * c, y, r * s], [nr / l * c, ny / l, nr / l * s], L); }); if (last) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; S.tri(last[i], last[j], row[i]); S.tri(row[i], last[j], row[j]); } last = row; }
    const g = S.geometry(T); for (const n of ['color', 'rm', 'uv']) g.deleteAttribute(n); return g;
  }
  /** Three label prints as ink masks in red, green and blue. Letters are drawn as shapes, so no font is needed. */
  let art; function labels(T) {
    if (art) return art; const n = few() ? 256 : 512, out = new Uint8Array(n * n * 4), draw = f => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.fillRect(0, 0, n, n); x.scale(n / 100, n / 100); x.translate(50, 50); x.fillStyle = x.strokeStyle = '#fff'; f(x); return x.getImageData(0, 0, n, n).data; };
    const line = (x, w, ...p) => { x.lineWidth = w; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }, ring = (x, r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); };
    const LET = { V: [[[0, 0], [.5, 1], [1, 0]]], L: [[[0, 0], [0, 1], [.85, 1]]], Z: [[[0, 0], [1, 0], [0, 1], [1, 1]]], K: [[[0, 0], [0, 1]], [[1, 0], [.02, .58]], [[.32, .40], [1, 1]]] };
    const word = (x, s, cx, cy, h, w, gap, b) => { x.lineJoin = 'miter'; x.miterLimit = 2; const all = s.length * w + (s.length - 1) * gap; const cut = s.indexOf('L') + 1; [...s].forEach((c, i) => { const l = cx - all / 2 + i * (w + gap) + (i < cut ? .9 : -.9), P = ([a, d]) => [l + b / 2 + a * (w - b), cy - h / 2 + b / 2 + d * (h - b)]; if (c === 'O') { x.lineWidth = b; x.beginPath(); x.ellipse(l + w / 2, cy, (w - b) / 2, (h - b) / 2, 0, 0, 7); x.stroke(); } else LET[c].forEach(p => line(x, b, ...p.map(P))); }); };
    const small = (x, X, y, w, seed) => { const d = dice(seed); for (let a = 0; a < w;) { const l = 1 + d() * 2.6; x.fillRect(X + a, y, Math.min(l, w - a), .75); a += l + .7; } };   // tiny type is only a grey line at this size
    const A = draw(x => { word(x, 'VOLZOK', 0, -21, 11, 9.4, 2.4, 2.5); ring(x, 47.5, .5); x.fillRect(-32, -11.4, 64, .5); small(x, -38, -1, 17, 3); small(x, -38, 1.6, 12, 4); small(x, 21, -1, 17, 5); small(x, 26, 1.6, 12, 6); for (let i = 0; i < 4; i++) small(x, -15 + i, 20 + i * 3, 30 - 2 * i, 10 + i); });
    const B = draw(x => { x.beginPath(); x.arc(0, 0, 50.5, 0, Math.PI); x.fill(); small(x, -20, -24, 40, 21); small(x, -14, -20.5, 28, 22); ring(x, 12, .5); }), C = draw(x => { for (const r of [47, 43, 39]) ring(x, r, 1.5); x.fillRect(-28, -17, 56, 5); small(x, -20, 18, 40, 31); small(x, -15, 21.5, 30, 32); });
    for (let i = 0; i < n * n; i++) { out[i * 4] = A[i * 4]; out[i * 4 + 1] = B[i * 4]; out[i * 4 + 2] = C[i * 4]; out[i * 4 + 3] = 255; }
    art = new T.DataTexture(out, n, n, T.RGBAFormat); art.magFilter = T.LinearFilter; art.minFilter = T.LinearMipmapLinearFilter; art.generateMipmaps = true; art.anisotropy = 8; art.needsUpdate = true; return art;
  }
  /** Vinyl. The walls of the grooves tilt the surface along the radius only, so a lamp becomes a bright fan through the middle; it stays with lamp and camera while the disc turns.
   *  spot: { value: Vector4(x, z in mm from the middle, not turning, radius, power) } light of a target lamp; spin: { value: angle } */
  function material(T, o = {}) {
    const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3 }), lite = few(); m.name = 'vinyl'; m.customProgramCacheKey = () => 'vinyl' + lite + !!o.spot + !!Kit.steady;
    m.onBeforeCompile = s => {
      s.uniforms.art = { value: labels(T) }; if (o.spot) { s.uniforms.spot = o.spot; s.uniforms.spin = o.spin; } if (Kit.steady) Environment.steady(T, s, Kit.steady);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 paper, ink; attribute vec2 kind; varying vec3 vL, vAX, vAZ, vPaper, vInk; varying vec2 vKind;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position * 1000.; vAX = normalMatrix * (mat3(instanceMatrix) * vec3(1., 0., 0.)); vAZ = normalMatrix * (mat3(instanceMatrix) * vec3(0., 0., 1.)); vPaper = paper; vInk = ink; vKind = kind;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vL, vAX, vAZ, vPaper, vInk; varying vec2 vKind; uniform sampler2D art; ${o.spot ? 'uniform vec4 spot; uniform float spin;' : ''}
        vec3 gT, gR; float gG, gW;
        float h1(float x) { return fract(sin(x * 91.17 + 3.1) * 4373.5); } float n1(float x) { float i = floor(x), f = x - i; return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }`)
        .replace('#include <color_fragment>', `float r = length(vL.xz), px = length(fwidth(vL)), paperOn = 1. - smoothstep(50. - px * .5, 50. + px * .5, r);
          float seed = vKind.y * 37., cut = smoothstep(57., 58.5, r) * (1. - smoothstep(146., 147.2, r)), silent = 1.;
          for (int i = 1; i < 6; i++) { float at = 58. + float(i) * 15.2 + (h1(float(i) + seed) - .5) * 9.; silent = min(silent, mix(1., smoothstep(.18, .30 + px, abs(r - at)), min(1., .5 / (.3 + px)))); }   // the pauses between the tracks
          float loud = .84 + .16 * n1(r * .8 + seed), fine = mix(.5, n1(r * 4.3 + seed) * .6 + n1(r * 11. + seed) * .4, 1. - smoothstep(.06, .5, px));
          vec4 mask = texture2D(art, vec2(vL.x, vL.z) / 100. + .5); float inkOn = vKind.x < .5 ? mask.r : vKind.x < 1.5 ? mask.g : mask.b;
          diffuseColor.rgb = mix(vec3(.0045, .0045, .005), mix(vPaper, vInk, inkOn), paperOn);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.16, .34, cut), .62, paperOn);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec2 d = vL.xz / max(r, .001); gR = normalize(d.x * vAX + d.y * vAZ); gG = cut * mix(.45, 1., silent) * (1. - paperOn); gW = loud * (.55 + .9 * fine);
            float a = atan(vL.z, vL.x); gT = normalize(cross(normal, gR) + normal * (.010 * sin(a * 2. + seed) + .012 * (n1(a * 9. + r * .02 + seed) - .5)) * step(.5, gG)); normal = normalize(normal + gR * (fine - .5) * .05 * gG); }`)
        .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        /** Share of light a far source sends to the eye: two opposite wedges of constant angle round the line of the half vector, dark elsewhere at any height of the camera. */
        vec3 wedge(vec3 l, vec3 n, vec3 v) {
          vec3 h = normalize(l + v); float th = dot(h, gT), rh = dot(h, gR), flat1 = th * th + rh * rh, a2 = th * th / (flat1 + .0012), graze = 1. - max(dot(n, v), 0.);
          vec3 tint = 1. + .05 * cos(6.283 * (rh * 3. + vec3(0., .33, .67)));   // the grooves split the light a little
          return tint * (.115 * exp(-a2 / .0075) + .026 * exp(-a2 / .05)) * exp(-flat1 / .55) * (1. + .8 * graze * graze * graze) * sqrt(max(dot(n, l), 0.)) * gG * gW; }
        void lightVinyl(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight o) {
          RE_Direct_Physical(l, p, n, v, cn, m, o); if (gG > .01) o.directSpecular += l.color * wedge(l.direction, n, v); }
        #undef RE_Direct
        #define RE_Direct lightVinyl`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          material.specularF90 = mix(mix(.18, .07, cut), .5, paperOn); material.specularColor *= mix(1., .55, cut);   // the grooves break up the mirror image of the room, also at a low angle`)
        .replace('#include <lights_fragment_end>', `
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          if (gG > .01) { vec3 far = normalize(vec3(-.55, .62, -.56)); reflectedLight.indirectSpecular += textureCubeUV(envMap, envMapRotation * far, .5).rgb * envMapIntensity * .30 * wedge(normalize((viewMatrix * vec4(far, 0.)).xyz), normal, normalize(vViewPosition)); }   // a second, faint wedge from the light of the room
        #endif
          #include <lights_fragment_end>${o.spot ? `
          { float c = cos(spin), k = sin(spin); vec2 q = vec2(vL.x * c - vL.z * k, vL.x * k + vL.z * c) - spot.xy; totalEmissiveRadiance += vec3(.55, .75, 1.) * spot.w * exp(-dot(q, q) / (spot.z * spot.z)) * (diffuseColor.rgb * 2. + .05 * gW); }` : ''}`);
    }; return m;
  }
  const PAPER = { sand: '#c9b68f', brick: '#8f3d2c', ink: '#22262b', teal: '#2f6062', ochre: '#b98327', grey: '#8d8f8c', plum: '#553347', cream: '#d8d0bd', blue: '#34507a', olive: '#6b6b3c' };
  /** list: [{ matrix (Matrix4, metres), paper, ink (names of PAPER or #rrggbb), print: 0 VOLZOK | 1 half | 2 rings }] -> one InstancedMesh. Every disc: underside at y 0, middle at the origin. */
  function discs(T, list, o = {}) {
    const g = discGeometry(T, o.seg || (few() ? 28 : 40)), mesh = new T.InstancedMesh(g, o.material || material(T, o), list.length), put = (n, k, f) => g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), k)), c = v => lin(PAPER[v] || v);
    put('paper', 3, d => c(d.paper || 'sand')); put('ink', 3, d => c(d.ink || 'ink')); put('kind', 2, (d, i) => [d.print || 0, d.seed ?? i + 1]); list.forEach((d, i) => mesh.setMatrixAt(i, d.matrix || new T.Matrix4())); mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere(); mesh.name = o.name || 'records'; return mesh;
  }

  // ------------------------------------------------ discs on the floor
  /** Places in metres, drawn in the order they fell. side: -1 left, 0 middle, 1 right corner of the cabinet, x and z from there; turn of the label in degrees. lean: stands on the floor against the cabinet side, z along that side, lean in degrees from upright. */
  const PLACES = [
    { side: -1, x: .02, z: .30, turn: 25, paper: 'brick', ink: 'cream', print: 1 }, { side: -1, x: .235, z: .40, turn: -70, paper: 'sand', print: 0 }, { side: -1, x: .13, z: .575, turn: 160, paper: 'teal', ink: 'cream', print: 2 },
    { side: -1, x: -.30, z: .20, turn: 80, paper: 'cream', ink: 'blue', print: 1 }, { side: -1, x: -.235, z: .47, turn: -20, paper: 'ochre', print: 0 },
    { side: 1, x: -.16, z: .27, turn: 200, paper: 'grey', ink: 'ink', print: 2 }, { side: 1, x: .06, z: .33, turn: 40, paper: 'blue', ink: 'cream', print: 0 },
    { side: -1, z: -.20, lean: 14, turn: 12, paper: 'olive', ink: 'cream', print: 0 }
  ];
  /** Resting plane y = h + a x + b z of a disc round its middle over the points [x, z, y] below it: the highest triangle of points that holds the middle. */
  function rest(P) {
    const plane = (A, B, C) => { const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-9) return null; const a = ((B[2] - A[2]) * (C[1] - A[1]) - (C[2] - A[2]) * (B[1] - A[1])) / d, b = ((B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2])) / d; return { a, b, h: A[2] - a * A[0] - b * A[1] }; };
    const holds = (A, B, C) => { const s = [[A, B], [B, C], [C, A]].map(([p, q]) => p[0] * q[1] - p[1] * q[0]); return s.every(v => v >= -1e-9) || s.every(v => v <= 1e-9); }, far = (a) => P.reduce((m, p) => { const v = p[0] * Math.cos(a) + p[1] * Math.sin(a); return v > m[0] ? [v, p] : m; }, [-1, null])[1];
    let t = [0, 2.1, 4.2].map(far), f = plane(...t); for (let k = 0; k < 80; k++) { let worst = 1e-7, w = null; for (const p of P) { const v = p[2] - f.h - f.a * p[0] - f.b * p[1]; if (v > worst) { worst = v; w = p; } } if (!w) break; let best = null; for (const n of [[w, t[1], t[2]], [t[0], w, t[2]], [t[0], t[1], w]]) if (holds(...n)) { const q = plane(...n); if (q && (!best || q.h > best.q.h)) best = { n, q }; } if (!best) break; t = best.n; f = best.q; } return f;
  }
  /** Matrices of the discs in cabinet space. */
  function lay(T, width, list = PLACES) {
    const r = R / 1000, t = THICK / 1000, down = [], ring = Array.from({ length: 72 }, (_, i) => [Math.cos(i / 36 * Math.PI) * r, Math.sin(i / 36 * Math.PI) * r]);
    return list.map(d => {
      const M = new T.Matrix4(), edge = (d.side || 0) * width / 2, spin = new T.Matrix4().makeRotationY((d.turn || 0) * Math.PI / 180), D = { ...d, matrix: M };
      if (d.lean) { const a = d.lean * Math.PI / 180, s = d.side, n = new T.Vector3(s * Math.cos(a), Math.sin(a), 0), x = new T.Vector3(0, 0, -s), z = new T.Vector3().crossVectors(x, n), back = 2 * r * Math.sin(a); M.makeBasis(x, n, z).setPosition(edge + s * (back / 2 + .0002), r * Math.cos(a), d.z); M.multiply(spin); D.foot = back; return D; }   // upper rim on the cabinet, lower rim on the floor
      const cx = edge + d.x, cz = d.z, over = (x, z) => down.reduce((h, q) => Math.hypot(x - q.x, z - q.z) <= r * 1.0001 ? Math.max(h, q.h + q.a * (x - q.x) + q.b * (z - q.z) + t) : h, 0), P = ring.map(([x, z]) => [x, z, over(cx + x, cz + z)]);
      for (const q of down) for (const [x, z] of ring) { const X = q.x + x - cx, Z = q.z + z - cz; if (X * X + Z * Z < r * r) P.push([X, Z, over(q.x + x, q.z + z)]); }
      const f = rest(P), n = new T.Vector3(-f.a, 1, -f.b).normalize(), x = new T.Vector3(1, f.a, 0).normalize(); M.makeBasis(x, n, new T.Vector3().crossVectors(x, n)).setPosition(cx, f.h + .0003, cz).multiply(spin); down.push({ x: cx, z: cz, ...f, h: f.h + .0003 }); return D;
    });
  }
  /** All loose discs round a cabinet of this width (metres). One draw call. */
  const floor = (T, width = .8, o = {}) => { const list = lay(T, width, o.places), m = discs(T, list, { ...o, name: 'records:floor' }); m.places = list; return m; };

  // ------------------------------------------------ sleeves in a compartment
  const MUTED = ['#5b4a3f', '#8b7a62', '#2c3136', '#46564f', '#6e3a30', '#a89a80', '#3a4456', '#74664e', '#1d1e20', '#57606a', '#8a5a3a', '#c0b69f', '#39302d', '#5f6b58', '#4a3546', '#b4aea0', '#27333a', '#7b7f80'];
  /** Drawn spines, 16 lines: 8 with dark type on a light ground, 8 with light type on a grey ground. */
  let type; function spines(T) { if (type) return type; const c = document.createElement('canvas'), w = 1024, h = 256; c.width = w; c.height = h; const x = c.getContext('2d'), d = dice(77); for (let i = 0; i < 16; i++) { const y = i * 16, dark = i < 8; x.fillStyle = dark ? '#fff' : '#808080'; x.fillRect(0, y, w, 16); const run = (a, b, size) => { x.fillStyle = dark ? 'rgba(30,28,26,.85)' : 'rgba(255,250,240,.95)'; for (; a < b; a += 2.2 + (d() < .16 ? size : 0)) { const l = size * (.35 + d() * .4), t = d() < .3 ? size : size * .7; x.fillRect(a, y + 8 - size / 2 + size - t, 1.7, t); if (d() < .6) x.fillRect(a, y + 8 + (d() < .5 ? -size / 2 + size - t : size / 2 - 1.5), l, 1.5); a += l; } }; if (i % 8 === 7) { x.fillStyle = dark ? '#999' : '#c0c0c0'; x.fillRect(0, y, 90, 16); } if (i % 8 !== 3) run(50 + d() * 60, 260 + d() * 200, 8); if (i % 4 !== 1) run(560 + d() * 80, 700 + d() * 120, 6.5); run(930, 985, 5.5); }
    type = new T.CanvasTexture(c); type.anisotropy = 8; return type; }
  /** Row for a compartment of inner width and height (metres). Origin: middle of the lower front edge of the compartment, spines look to +z, the row stands inside, behind z = 0. fill: share of the width taken. One draw call. */
  function row(T, width = .36, height = .345, o = {}) {
    const S = new Kit.Solid(), d = dice(o.seed || 5), W = width * 1000 - 3, high = Math.min(315, height * 1000 - 8), deep = Math.min(315, (o.depth || .33) * 1000 - 14), end = W * (o.fill ?? .97), all = [], lite = few(); let x = 0;
    while (true) { const t = d() < .14 ? 5 + d() * 2.5 : 2.6 + d() * 1.5; if (x + t > end) break; all.push([x, t]); x += t + .12 + (d() < .1 ? .7 : 0); }
    let free = W - x; all.forEach(([x0, t], i) => {
      const last = all.length - i, lean = o.fill < .93 && last < 5 ? Math.min(.16, free / high) * 1 : 0, out = d() < .09 ? 3 + d() * 9 : d() < .3 ? -d() * 3 : d() * 1.4, h = high - (d() < .2 ? 1.5 + d() * 3 : d() * .8), tilt = (d() - .5) * .0022 + lean, zf = -8 + out, zb = zf - deep, X = x0 - W / 2, skew = (d() - .5) * .8, color = lin(MUTED[Math.floor(d() * MUTED.length)]), v = 1 + (d() - .5) * .35;
      const kind = Math.floor(d() * 8) + (color[0] + color[1] + color[2] > .55 ? 0 : 8), gain = kind < 8 ? v : v / .2195, V = (kind + .5) / 16, half = Math.min(.42, t / 16) / 16, at = (xx, y, z) => [X + xx + y * tilt + (z - zf) / deep * skew, y, z], worn = v => color.map(c => Math.min(1, c * v)), look = (k, uv, rough = .62) => ({ color: color.map(c => Math.min(4, c * k)), rough, at: uv });
      const quad = (P, N, K, U) => { const id = P.map((p, i) => S.vert(at(...p), N[i] || N[0], look(Array.isArray(K) ? K[i] : K, U ? U[i] : [.52, .98]))); S.tri(id[0], id[1], id[2]); S.tri(id[2], id[1], id[3]); }, e = Math.min(.55, t * .2), n0 = [-.8, 0, .6], n1 = [.8, 0, .6], f = [0, 0, 1];
      const uv = (y, s) => [.02 + .96 * (1 - y / h), 1 - (V + s * half)]; quad([[e, 0, zf], [e, h, zf], [t - e, 0, zf], [t - e, h, zf]], [f, f, f, f], gain, [uv(0, 1), uv(h, 1), uv(0, -1), uv(h, -1)]);
      quad([[0, 0, zf - e], [0, h, zf - e], [e, 0, zf], [e, h, zf]], [n0, n0, f, f], [.25, .35, v, v]); quad([[t, 0, zf - e], [t, h, zf - e], [t - e, 0, zf], [t - e, h, zf]], [n1, n1, f, f], [.25, .35, v, v]);
      quad([[0, h, zf - e], [t, h, zf - e], [0, h, zb], [t, h, zb]], [[0, 1, 0]], [.8 * v, .8 * v, .12, .12]); if (out > 2.5 || i === 0 || lean || !lite) for (const [xs, n] of [[0, -1], [t, 1]]) quad([[xs, 0, zf - e], [xs, h, zf - e], [xs, 0, zf - 60], [xs, h, zf - 60]], [[n, 0, 0]], [.4 * v, .55 * v, .05, .05]);
    });
    S.box([-W / 2, 0, -8 - deep + 4], [W / 2, 1.2, -9], 0, { color: [.004, .004, .004], rough: .9, at: [.52, .98] }, 0);   // dark ground between the lower edges
    const m = new T.Mesh(S.geometry(T), Kit.material(T, spines(T), 'paint', { grain: 0 })); m.castShadow = m.receiveShadow = true; m.name = 'records:row'; m.count_ = all.length; return m;
  }
  return { R: R / 1000, GROOVE: GROOVE / 1000, THICK: THICK / 1000, PLACES, PAPER, lin, dice, discs, material, lay, floor, row };
})();
if (typeof module !== 'undefined') module.exports = Records;
