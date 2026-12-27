// Pouf armchair after SKLUM "Thiago": a sewn bag in the form of a low armchair, 110 wide, 115 deep, 60 cm high, seat at 30 cm. Metres; own space: middle of its foot on the floor, the one who sits looks to +Z.
// Pouf.build(THREE, { lite, steady, color }) -> mesh with .pouf: { weight, back, body, step(dt), top(x, z), rest }.
//   weight 0..1: load on the seat (dent, sides bulge), back 0..1: load on the backrest. body: list of balls [x, y, z, r] in its own space that press into it, or null. Loads act at once, the bag comes back slowly.
// No pictures: ribs, seams and small folds are drawn by the shader.
const Pouf = (() => {
  const COLOR = 0x886e4e;   // wheat brown: the one place for the colour of the corduroy
  const SET = {
    rib: .0046,                          // metres from rib to rib
    dent: .085, bulge: .020, rim: .010,  // metres: soft hollow of a full load, how far sides and front come out, how far the seat rises round him
    lean: .035,                          // metres the backrest gives way by its own number
    back: [.75, 5.5, .22],               // coming back after a load: seconds of the quick part, of the slow part, share of the slow part
    round: 3,                            // how round the seams are
    soft: .012,                          // metres over which cloth leaves a body
    cells: { across: 32, deep: 24, along: 30, high: 15 }, lite: .62   // cells of the net: across the seat; seat depth and back height; along an arm; height of the walls. Panels share the count of a common seam
  };
  // corners of the pattern, right half mirrored: C front corner of the seat, T top of the back, S inner corner of the seat, A and B on the floor in front and behind
  const PT = { C: [.452, .288, .455], T: [.340, .592, -.425], S: [.300, .222, -.150], A: [.440, 0, .440], B: [.425, 0, -.440] };
  const at = k => { const [x, y, z] = PT[k[0]]; return [k[1] === '-' ? -x : x, y, z]; };
  // middle of a sewn edge against the straight line, for +X; edges across the middle have no x
  const BOW = { 'C+T+': [.030, -.010, .015], 'C+S+': [-.020, -.012, 0], 'S+T+': [-.018, -.010, -.020], 'A+C+': [.012, 0, .018], 'B+T+': [.018, 0, -.020], 'A+B+': [.028, 0, 0], 'C-C+': [0, .006, .026], 'S-S+': [0, -.012, -.035], 'T-T+': [0, -.006, -.018], 'A-A+': [0, 0, .018], 'B-B+': [0, 0, -.018] };
  const bow = (a, b) => { const flip = s => s.replace(/[+-]/g, c => c === '+' ? '-' : '+'); for (const [k, m] of [[a + b, 1], [b + a, 1], [flip(a + b), -1], [flip(b + a), -1]]) if (BOW[k]) return [BOW[k][0] * m, BOW[k][1], BOW[k][2]]; return [0, 0, 0]; };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const edge = (a, b) => { const p = at(a), q = at(b), m = bow(a, b); return t => { const k = 4 * t * (1 - t); return [p[0] + (q[0] - p[0]) * t + m[0] * k, p[1] + (q[1] - p[1]) * t + m[1] * k, p[2] + (q[2] - p[2]) * t + m[2] * k]; }; };
  // panels: corners round (u along the first side), how far the filling pushes the middle out (metres and direction), direction the ribs run
  const PANELS = [
    ['seat', ['C-', 'C+', 'S+', 'S-'], [0, .085, .012], [0, 0, 1]],
    ['back', ['S-', 'S+', 'T+', 'T-'], [0, .030, .080], [0, .66, -.75]],
    ['arm', ['C+', 'T+', 'S+', 'S+'], [-.022, .092, .020], [-.10, .28, -.95]], ['arm', ['C-', 'T-', 'S-', 'S-'], [.022, .092, .020], [.10, .28, -.95]],
    ['front', ['A-', 'A+', 'C+', 'C-'], [0, 0, .094], [0, 1, 0]],
    ['side', ['A+', 'B+', 'T+', 'C+'], [.080, .012, 0], [0, 1, 0]], ['side', ['A-', 'B-', 'T-', 'C-'], [-.080, .012, 0], [0, 1, 0]],
    ['rear', ['B-', 'B+', 'T+', 'T-'], [0, .010, -.098], [0, 1, 0]]
  ];
  const S01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function sew(lite) {
    const pos = [], uv = [], hem = [], idx = [], kind = [], rim = [], weld = []; let count = 0; const q = lite ? SET.lite : 1;
    for (const [name, c, puff, run] of PANELS) {
      const N = SET.cells, [ku, kv] = { seat: ['across', 'deep'], back: ['across', 'deep'], arm: ['along', 'deep'], front: ['across', 'high'], side: ['along', 'high'], rear: ['across', 'high'] }[name], nu = Math.round(N[ku] * q), nv = Math.round(N[kv] * q), tri = c[2] === c[3], e0 = edge(c[0], c[1]), e1 = edge(c[1], c[2]), e2 = tri ? null : edge(c[3], c[2]), e3 = edge(c[0], c[3]), p = c.map(at), first = pos.length / 3;
      const n = unit(cross(add(p[1], p[0], -1), add(p[2], p[0], -1))), side = unit(cross(run, n)), out = dot(n, puff) < 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        // points are denser at the seams, where the cloth is rounder
        const w = x => x + .070 * Math.sin(2 * Math.PI * x) * -1, u = w(i / nu), v = w(j / nv); let o;
        if (tri) { const a = e0(u), s = p[2], g = [0, 1].map(k => [e3, e1][k](v)), base = add(add(p[0], add(p[1], p[0], -1), u), add(s, add(p[0], add(p[1], p[0], -1), u), -1), v); const d0 = add(a, add(p[0], add(p[1], p[0], -1), u), -1), d3 = add(g[0], add(p[0], add(s, p[0], -1), v), -1), d1 = add(g[1], add(p[1], add(s, p[1], -1), v), -1); o = add(add(add(base, d0, 1 - v), d3, 1 - u), d1, u); }
        else { const a = e0(u), b = e2(u), l = e3(v), r = e1(v); o = [0, 1, 2].map(k => a[k] * (1 - v) + b[k] * v + l[k] * (1 - u) + r[k] * u - (p[0][k] * (1 - u) * (1 - v) + p[1][k] * u * (1 - v) + p[2][k] * u * v + p[3][k] * (1 - u) * v)); }
        // filled cloth: steep at the seams, flat in the middle; the lower hem lies on the floor
        const rim0 = i === 0 || j === 0 || i === nu || j === nv, f = x => Math.pow(Math.max(0, 4 * x * (1 - x)), .50), k = rim0 ? 0 : tri ? f(u) * Math.pow(Math.max(0, 1 - (2 * v - .86) ** 2 * (v > .43 ? .769 : 1.352)), .62) : f(u) * f(v); o = add(o, puff, k); if (name === 'seat') o[1] += .012 * S01(v) * k; if (o[1] < 0) o[1] = 0;
        // large soft folds: they leave the inner corners and hang in the sides
        const X = Math.abs(o[0]), wave = name === 'side' ? .0045 * Math.sin(o[2] * 21 + o[1] * 9) * Math.sin(o[1] * 7) * k : name === 'arm' ? .0040 * Math.sin(u * 23 + v * 5) * v * k : name === 'front' ? .0035 * Math.sin(o[0] * 17 + 1.3) * k : name === 'rear' ? .004 * Math.sin(o[0] * 15 + o[1] * 8) * k : name === 'back' ? .0035 * Math.sin(X * 24 + v * 4) * (1 - v) * k : .003 * Math.sin(X * 19 - o[2] * 11) * k; o = add(o, puff, wave / .06);
        pos.push(...o); uv.push(tri ? v * .44 : dot(o, side), tri ? u * 1.05 : dot(o, unit(run))); const dl = (x, l) => Math.min(x, 1 - x) * l, wu = Math.hypot(...add(p[1], p[0], -1)), wv = Math.hypot(...add(p[3], p[0], -1)); hem.push(Math.min(dl(u, wu * (tri ? 1 - v * .98 : 1)), name === 'front' || name === 'side' || name === 'rear' ? Math.min((1 - v) * wv, v * wv + .012) : tri ? Math.min(v * .42, (1 - v) * .42 + .02) : dl(v, wv))); kind.push(name);
        let id = -1; if (i === 0 || j === 0 || i === nu || j === nv) { id = rim.find(r => Math.abs(r[0] - o[0]) + Math.abs(r[1] - o[1]) + Math.abs(r[2] - o[2]) < 2e-4)?.[3] ?? -1; if (id < 0) { id = count++; rim.push([...o, id]); } } else id = count++; weld.push(id);
      }
      const W = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * W + i, t = out ? [a, a + W, a + 1, a + 1, a + W, a + W + 1] : [a, a + 1, a + W, a + 1, a + W + 1, a + W]; for (let m = 0; m < 6; m += 3) { const [x, y, z] = t.slice(m, m + 3); if (weld[x] !== weld[y] && weld[y] !== weld[z] && weld[x] !== weld[z]) idx.push(x, y, z); } }
    }
    // the filling rounds the seams off: points near a seam move to the middle of their neighbours; what lies on the floor stays there
    { const near = Array.from({ length: count }, () => new Set()), one = [], h = []; weld.forEach((w, i) => { one[w] = i; h[w] = hem[i]; }); for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = weld[idx[i + a]], v = weld[idx[i + b]]; near[u].add(v); near[v].add(u); }
      let X = one.map(i => pos.slice(i * 3, i * 3 + 3)); for (let r = 0; r < SET.round * (lite ? 1 : 2); r++) X = X.map((p, w) => { const k = .55 * Math.exp(-h[w] / .035), m = [0, 0, 0]; if (!near[w].size) return p; for (const v of near[w]) for (let e = 0; e < 3; e++) m[e] += X[v][e] / near[w].size; return [p[0] + (m[0] - p[0]) * k, p[1] < .001 ? 0 : p[1] + (m[1] - p[1]) * k, p[2] + (m[2] - p[2]) * k]; }); weld.forEach((w, i) => { for (let e = 0; e < 3; e++) pos[i * 3 + e] = X[w][e]; }); }
    return { pos: new Float32Array(pos), uv: new Float32Array(uv), hem: new Float32Array(hem), idx: new Uint16Array(idx), kind, weld: Uint16Array.from(weld), n: count };
  }
  /** Corduroy: ribs with a dark ground between them, a seam line with small puckers, the pale edge of the pile against the light. */
  function material(T, o) {
    const m = new T.MeshStandardMaterial({ color: new T.Color(o.color ?? COLOR), roughness: .94, metalness: 0, envMapIntensity: .9 }); m.shadowSide = T.DoubleSide; m.customProgramCacheKey = () => 'pouf' + (o.lite ? 1 : 0) + (o.steady ? 1 : 0);
    m.onBeforeCompile = s => {
      if (o.steady && typeof Environment !== 'undefined') Environment.steady(T, s, o.steady);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hem, shade; varying vec2 vRib; varying float vHem, vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRib = uv; vHem = hem; vShade = shade;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vRib; varying float vHem, vShade; float cordH, cordN, ribs;
        float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
        float cloth() {   // height of the cloth, metres
          float r = vRib.x / ${SET.rib}, far = 1. - smoothstep(.14, .36, fwidth(r)), c = cos(6.28319 * r); cordH = far; cordN = .5 + .5 * c;
          float tuft = far * .00012 * soft2(vec2(r * 3., vRib.y * 900.));
          float pull = exp(-vHem / .045), wrinkle = pull * .0075 * (soft2(vRib * vec2(38., 24.)) - .5), drape = .011 * (soft2(vRib * vec2(8., 5.)) + .45 * soft2(vRib * vec2(19., 12.) + 7.) - .72), seam = -.0030 * exp(-vHem * vHem / .0000068);
          ribs = far * .00085 * 2.2 * pow(.5 - .5 * c, 1.2) * -.5 * sin(6.28319 * r) * 6.28319; return tuft + wrinkle + drape + seam; }`)
        .replace('#include <normal_fragment_maps>', `{ float h = cloth(); vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float d = dot(dx, a); vec2 g = clamp(vec2(dFdx(h), dFdy(h)), -.004, .004) + ribs * vec2(dFdx(vRib.x), dFdy(vRib.x)) / ${SET.rib}; normal = normalize(abs(d) * normal - sign(d) * (g.x * a + g.y * b)); }
          { float ground = mix(.93, mix(.50, 1.10, smoothstep(.02, .62, cordN)), cordH), nap = (.90 + .20 * soft2(vRib * vec2(13., 7.))) * (.965 + .07 * soft2(vec2(vRib.x * 110., vRib.y * 6.))), line = mix(1., .42, exp(-vHem * vHem / .0000050)), edge = 1. - .22 * exp(-vHem / .018); float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); diffuseColor.rgb *= ground * nap * line * edge * vShade * (1. + .80 * rim); }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vShade; reflectedLight.directSpecular *= .35;');
    }; return m;
  }
  function build(T, o = {}) {
    o = { lite: typeof BOOT !== 'undefined' && !!BOOT.lite, ...o }; const D = sew(o.lite), N = D.pos.length / 3, W = D.n, g = new T.BufferGeometry(), A = (a, n) => new T.BufferAttribute(a, n), P0 = D.pos, P = Float32Array.from(P0), NR = new Float32Array(N * 3), SH = new Float32Array(N).fill(1), idx = D.idx;
    g.setAttribute('position', A(P, 3)); g.setAttribute('normal', A(NR, 3)); g.setAttribute('uv', A(D.uv, 2)); g.setAttribute('hem', A(D.hem, 1)); g.setAttribute('shade', A(SH, 1)); g.setIndex(A(idx, 1)); for (const k of ['position', 'normal', 'shade']) g.attributes[k].setUsage(T.DynamicDrawUsage);
    const normals = () => { NR.fill(0); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], p = y * w - z * v, q = z * u - x * w, r = x * v - y * u; for (const j of [a, b, c]) { NR[j] += p; NR[j + 1] += q; NR[j + 2] += r; } } for (let i = 0; i < N * 3; i += 3) { const l = Math.hypot(NR[i], NR[i + 1], NR[i + 2]) || 1; NR[i] /= l; NR[i + 1] /= l; NR[i + 2] /= l; } };
    normals(); const M = new Float32Array(W * 3), one = new Int32Array(W).fill(-1), list = Array.from({ length: W }, () => []); for (let i = 0; i < N; i++) { const w = D.weld[i]; list[w].push(i); if (one[w] < 0) one[w] = i; for (let k = 0; k < 3; k++) M[w * 3 + k] -= NR[i * 3 + k]; }
    // where each point can be pushed: into the filling; seams go the middle way, so nothing opens
    const open = new Uint8Array(W); for (let w = 0; w < W; w++) { const l = Math.hypot(M[w * 3], M[w * 3 + 1], M[w * 3 + 2]) || 1; for (let k = 0; k < 3; k++) M[w * 3 + k] /= l; open[w] = list[w].some(i => /seat|back|arm/.test(D.kind[i])) || P0[one[w] * 3 + 1] > .16 && P0[one[w] * 3 + 2] > .3 ? 1 : 0; if (open[w]) { const kinds = list[w].map(i => D.kind[i]), y = kinds.includes('back') && !kinds.includes('seat') ? .1 : .55; M[w * 3 + 1] -= y; const n = Math.hypot(M[w * 3], M[w * 3 + 1], M[w * 3 + 2]); for (let k = 0; k < 3; k++) M[w * 3 + k] /= n; } }
    const near = Array.from({ length: W }, () => new Set()); for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const u = D.weld[idx[i + a]], v = D.weld[idx[i + b]]; near[u].add(v); near[v].add(u); } const nb = near.map(s => Uint16Array.from(s));
    const need = new Float32Array(W), quick = new Float32Array(W), slow = new Float32Array(W), tmp = new Float32Array(W); let last = [-1, -1], calm = 0;
    // round shade in the inner corners, and under a body: open sky over a point, roughly
    const nook = Float32Array.from({ length: W }, (_, w) => { const i = one[w] * 3, x = Math.abs(P0[i]), y = P0[i + 1], z = P0[i + 2]; return (1 - .30 * S01((.10 - Math.hypot(x - .33, (y - .27) * 1.2, (z + .16) * .5)) / .10 + .2) * (z < .3 ? 1 : 0)) * (.62 + .38 * S01(y / .10)); });
    const pouf = {
      weight: 0, back: 0, body: null, rest: P0, tris: idx.length / 3, moved: true, depth: 0,
      /** Moves the bag on by dt seconds. Returns true when its form has changed. */
      step(dt) {
        const w = this.weight, l = this.back, B = this.body, S = SET; if (!B && Math.abs(w - last[0]) + Math.abs(l - last[1]) < 1e-5 && calm > 4 * S.back[1]) return false; calm = B || w !== last[0] || l !== last[1] ? 0 : calm + dt; last = [w, l]; const e1 = Math.exp(-dt / S.back[0]), e2 = Math.exp(-dt / S.back[1]);
        for (let v = 0; v < W; v++) {
          need[v] = 0; if (!open[v]) continue; const i = one[v] * 3, x = P0[i], y = P0[i + 1], z = P0[i + 2], mx = M[v * 3], my = M[v * 3 + 1], mz = M[v * 3 + 2]; let n = 0;
          if (w) { const a = Math.exp(-((x / .25) ** 4 + ((z - .10) / .30) ** 4)) * S01((.44 - y) / .1), r = Math.hypot(x / 1.05, z - .10); n = w * (S.dent * a - S.rim * Math.exp(-(((r - .36) / .08) ** 2)) * S01((.42 - y) / .1)); }
          if (l) n = Math.max(n, l * S.lean * Math.exp(-((x / .24) ** 4)) * S01((y - .24) / .12) * S01((-.05 - z) / .1));
          if (B) for (const b of B) { const X = x - b[0], Y = y - b[1], Z = z - b[2], d2 = X * X + Y * Y + Z * Z, R = b[3] + S.soft, t = X * mx + Y * my + Z * mz, h = R * R - (d2 - t * t); if (h <= 0) continue; const s = Math.sqrt(h) - t; if (s <= 0) continue; const f = Math.min(1, h / (R * R * .22)), k = (s - S.soft) * (f < 1 ? f * (2 - f) : 1); if (k > n) n = k; }
          need[v] = n;
        }
        // cloth is taut: it does not follow every hollow between two limbs
        for (let r = 0; r < 3; r++) { for (let v = 0; v < W; v++) { if (!open[v]) { tmp[v] = 0; continue; } const L = nb[v]; let s = 0; for (let i = 0; i < L.length; i++) s += need[L[i]]; tmp[v] = Math.max(need[v], s / L.length * .97); } need.set(tmp); }
        let most = 0, go = 0; for (let v = 0; v < W; v++) { const n = need[v]; quick[v] *= e1; slow[v] *= e2; const have = quick[v] + slow[v]; if (n >= have) { quick[v] = n * (1 - S.back[2]); slow[v] = n * S.back[2]; } else if (n < 0) { quick[v] = Math.max(quick[v], 0); if (have < 1e-4) { quick[v] = n; slow[v] = 0; } } const d = quick[v] + slow[v]; tmp[v] = d; if (d > most) most = d; }
        this.depth = most; const sw = this.swell = (this.swell || 0) + ((w * .8 + l * .2) - (this.swell || 0)) * (1 - Math.exp(-dt * (w > (this.swell || 0) ? 9 : 1.6)));
        for (let v = 0; v < W; v++) {
          const i0 = one[v] * 3, x = P0[i0], y = P0[i0 + 1], z = P0[i0 + 2], d = tmp[v], h = S01(y / .06) * S01((.50 - y) / .24), sd = S01((Math.abs(x) - .34) / .16), fr = S01((z - .36) / .16), re = S01((-.40 - z) / .14), b = S.bulge * sw * h;
          let X = x + M[v * 3] * d + Math.sign(x) * sd * b, Y = y + M[v * 3 + 1] * d, Z = z + M[v * 3 + 2] * d + (fr * .8 - re * .6) * b; if (Y < .012 && y > .05) Y = .012; const s = nook[v] * (1 - .42 * S01(d / .13)); for (const i of list[v]) { P[i * 3] = X; P[i * 3 + 1] = Y; P[i * 3 + 2] = Z; SH[i] = s; }
          go += Math.abs(d);
        }
        normals(); for (const k of ['position', 'normal', 'shade']) g.attributes[k].needsUpdate = true; if (!B && go / W < 2e-5 && !w && !l) calm = 1e9; return true;
      },
      /** Height of the cloth over a place, as it is now, and the direction out of it: { y, n } or null. */
      top(x, z, o = { y: 0, n: [0, 1, 0] }) {
        let best = -1; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ax = P[a] - x, az = P[a + 2] - z, bx = P[b] - x, bz = P[b + 2] - z, cx = P[c] - x, cz = P[c + 2] - z; if (ax > 0 && bx > 0 && cx > 0 || ax < 0 && bx < 0 && cx < 0 || az > 0 && bz > 0 && cz > 0 || az < 0 && bz < 0 && cz < 0) continue; const u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx, s = u + v + w; if (Math.abs(s) < 1e-12 || u / s < 0 || v / s < 0 || w / s < 0) continue; const y = (P[a + 1] * u + P[b + 1] * v + P[c + 1] * w) / s; if (y > best) { best = y; for (let k = 0; k < 3; k++) o.n[k] = (NR[a + k] * u + NR[b + k] * v + NR[c + k] * w) / s; } }
        if (best < 0) return null; o.y = best; return o;
      }
    };
    const m = new T.Mesh(g, material(T, o)); m.name = 'pouf'; m.castShadow = m.receiveShadow = true; g.boundingSphere = new T.Sphere(new T.Vector3(0, .3, 0), .9); m.pouf = pouf; pouf.step(0); return m;
  }
  /** Its outline on the floor for the map he walks by: a place { x, z, turn } (turn in degrees, 0: its front looks to +Z). */
  const shape = ({ x, z, turn = 0 }) => { const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { id: 'pouf', poly: [[-.53, -.55], [.53, -.55], [.54, .54], [-.54, .54]].map(([i, j]) => [x + i * c + j * s, z - i * s + j * c]) }; };
  return { COLOR, SET, build, shape, size: { w: 1.10, d: 1.15, h: .60, seat: .30 } };
})();
if (typeof module !== 'undefined') module.exports = { Pouf };
