// Guide-strand hair: 220 chains of 8 nodes, position based, driven by the head matrix.
// Rest shape is the swept-back style at upright gravity, so nothing moves while the head is still.
// Bowed or tilted, the style gives way: long locks hang under their own weight, short ones at the temples and the nape stay close.
class HairSim {
  constructor(d, bytes) {
    const g = d.guides; this.n = g.n; this.m = g.nodes; const N = this.N = g.n * g.nodes;
    this.rest = new Float32Array(bytes(g.p)); this.om = new Float32Array(bytes(g.w)); this.x = new Float32Array(this.rest); this.v = new Float32Array(N * 3); this.p = new Float32Array(N * 3); this.t = new Float32Array(N * 3);
    this.len = new Float32Array(N); this.total = new Float32Array(g.n);
    for (let i = 0; i < g.n; i++) for (let k = 1; k < g.nodes; k++) { const a = (i * g.nodes + k) * 3, l = Math.hypot(this.rest[a] - this.rest[a - 3], this.rest[a + 1] - this.rest[a - 2], this.rest[a + 2] - this.rest[a - 1]); this.len[a / 3] = l; this.total[i] += l; }
    this.span = new Float32Array(N); for (let i = 0; i < g.n; i++) for (let k = 2; k < g.nodes; k++) { const a = (i * g.nodes + k) * 3, q = this.rest; this.span[a / 3] = Math.hypot(q[a] - q[a - 6], q[a + 1] - q[a - 5], q[a + 2] - q[a - 4]); }
    const s = d.sdf; this.sdf = { ...s, d: new Int8Array(bytes(s.d)) }; this.tmp = [0, 0, 0, 0]; this.gap = new Float32Array(N);
    for (let j = 0; j < N; j++) this.gap[j] = Math.min(.0035, this.dist(this.rest[j * 3], this.rest[j * 3 + 1], this.rest[j * 3 + 2]));
    this.data = new Float32Array(N * 4); this.stuck = new Float32Array(g.n); this.restData = new Float32Array(N * 4); for (let j = 0; j < N; j++) for (let q = 0; q < 3; q++) this.restData[j * 4 + q] = this.rest[j * 3 + q]; this.H = null; this.energy = 0;
    this.knobs = { stiffness: 1, gravity: 1, drag: 1.1, reach: 1 };
    this.ease();
    this.write();
  }
  dist(x, y, z, near = 1e9) {   // trilinear signed distance and gradient in head space; no gradient for points further away than near
    const s = this.sdf, D = s.dim, t = this.tmp, fx = (x - s.o[0]) / s.s, fy = (y - s.o[1]) / s.s, fz = (z - s.o[2]) / s.s;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= D[0] - 1 || fy >= D[1] - 1 || fz >= D[2] - 1) { t[0] = t[1] = t[2] = 0; return .025; }
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b = fy - j, c = fz - k, q = s.d, X = D[1] * D[2], Y = D[2], o = i * X + j * Y + k;
    const c00 = q[o] * (1 - c) + q[o + 1] * c, c01 = q[o + Y] * (1 - c) + q[o + Y + 1] * c, c10 = q[o + X] * (1 - c) + q[o + X + 1] * c, c11 = q[o + X + Y] * (1 - c) + q[o + X + Y + 1] * c;
    const e0 = c00 * (1 - b) + c01 * b, e1 = c10 * (1 - b) + c11 * b, u = s.unit, far = (e0 * (1 - a) + e1 * a) * u; if (far >= near) return far;
    t[0] = e1 - e0; t[1] = (c01 - c00) * (1 - a) + (c11 - c10) * a; t[2] = ((q[o + 1] - q[o]) * (1 - b) + (q[o + Y + 1] - q[o + Y]) * b) * (1 - a) + ((q[o + X + 1] - q[o + X]) * (1 - b) + (q[o + X + Y + 1] - q[o + X + Y]) * b) * a;
    const l = Math.sqrt(t[0] * t[0] + t[1] * t[1] + t[2] * t[2]) || 1; t[0] /= l; t[1] /= l; t[2] /= l; return far;
  }
  // bend: how far the weight turns a long lock away from the style; grip: length held up by the root, m; out, lift (sides, middle): a lock pushed back against its own direction goes aside and up over the hair instead of folding;
  // together: pull towards the neighbouring locks, 1/s2; calm, swing: damping at rest and in a fast move; tilt: seconds until the weight takes over and lets go
  static SET = { bend: [.6, 3], grip: .085, out: .22, lift: [.38, .28], part: .06, together: 70, calm: .46, swing: .20, tilt: [.13, .26] };
  /** What the step needs to know about every lock: how loose it is, its own character, its neighbours. Works for any set of guides. */
  ease() {
    const { n, m, N, rest, len, total, om } = this, K = this.K = 4, q = rest, step01 = (v, a, b) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    this.arc = new Float32Array(N); this.slack = new Float32Array(n); this.own = new Float32Array(n); this.mate = new Uint16Array(n * K); this.d = new Float32Array(N * 3); this.dir = new Float32Array(N * 3); this.lay = new Float32Array(N * 3); const near8 = []; this.way = new Float32Array(n); this.stay = new Float32Array(n); this.give = new Float32Array(N); this.sag = new Float64Array(3); this.act = 0; const S = HairSim.SET;
    for (let i = 0; i < n; i++) {
      for (let j = 1; j < m; j++) this.arc[i * m + j] = this.arc[i * m + j - 1] + len[i * m + j];
      this.slack[i] = step01(total[i], .06, .125) * (1 - step01(om[i], 12.6, 15)); this.own[i] = .88 + .24 * ((i * .61803399) % 1);   // short or stiff locks (temples, behind the ears, nape) keep the old small play
      for (let j = 1; j < m; j++) { const g = i * m + j, a = g * 3; for (let c = 0; c < 3; c++) this.dir[a + c] = (q[a + c] - q[a + c - 3]) / (len[g] || 1); this.give[g] = this.slack[i] * step01(this.arc[g] - len[g] / 2, 0, S.grip) * (.7 + .5 * j / m); }
      this.stay[i] = 1 - step01(q[i * m * 3 + 2], .015, .075);   // roots behind the crown: bowed, the lock keeps lying on the back of the head
      this.way[i] = Math.max(-1, Math.min(1, q[i * m * 3] / S.part));
      const o = i * m * 3, h = o + (m >> 1) * 3, e = o + (m - 1) * 3, far = [];
      for (let k = 0; k < n; k++) if (k !== i) { const a = k * m * 3, b = a + (m >> 1) * 3, c = a + (m - 1) * 3; far.push([Math.hypot(q[a] - q[o], q[a + 1] - q[o + 1], q[a + 2] - q[o + 2]) + Math.hypot(q[b] - q[h], q[b + 1] - q[h + 1], q[b + 2] - q[h + 2]) + .6 * Math.hypot(q[c] - q[e], q[c + 1] - q[e + 1], q[c + 2] - q[e + 2]), k]); }
      far.sort((a, b) => a[0] - b[0]); for (let k = 0; k < K; k++) this.mate[i * K + k] = far[Math.min(k, far.length - 1)][1] * m * 3; near8.push([i, i, ...far.slice(0, 8).map(e => e[1])]);
    }
    // the lay of the hair around a lock, without its own waves: the weight turns this, the waves are carried along
    for (let i = 0; i < n; i++) for (let j = 1; j < m; j++) { const a = (i * m + j) * 3; let X = 0, Y = 0, Z = 0; for (const e of near8[i]) for (let c = Math.max(1, j - 1); c <= Math.min(m - 1, j + 1); c++) { const b = (e * m + c) * 3; X += this.dir[b]; Y += this.dir[b + 1]; Z += this.dir[b + 2]; } const l = Math.hypot(X, Y, Z) || 1; this.lay[a] = X / l; this.lay[a + 1] = Y / l; this.lay[a + 2] = Z / l; }
  }
  /** One fixed step. H: column-major 4x4 that takes rest head space to world. Works in world space, so inertia comes for free. */
  step(dt, H) {
    const { n, m, rest, x, v, p, t, d, len, gap, span, dir, lay, give, sag, mate, K, tmp: T } = this, k = this.knobs, S = HairSim.SET, first = !this.H; if (first) { this.H = Float32Array.from(H); for (let j = 0; j < this.N; j++) this.toWorld(H, rest, j * 3, x, j * 3); d.fill(0); sag.fill(0); this.act = 0; }
    const H0 = H[0], H1 = H[1], H2 = H[2], H4 = H[4], H5 = H[5], H6 = H[6], H8 = H[8], H9 = H[9], H10 = H[10], HX = H[12], HY = H[13], HZ = H[14];
    const G = 9.81 * k.gravity, held = H5 > 0 ? H5 : 0, gx = H4 * G * held, gy = -G + H5 * G * held, gz = H6 * G * held, level = Math.abs(gx) + Math.abs(gy) + Math.abs(gz) < .4;   // gravity minus the part the style itself carries; the further the head tilts, the less it carries
    const h = this.H, moved = Math.abs(HX - h[12]) + Math.abs(HY - h[13]) + Math.abs(HZ - h[14]) > 1, c0 = H4 * 1.8 + HX, c1 = H5 * 1.8 + HY, c2 = H6 * 1.8 + HZ, side = H0 * .1, side2 = H2 * .1;   // the crown and one ear tell how fast the head moves
    const speed = first || moved ? 0 : (Math.hypot(c0 - h[4] * 1.8 - h[12], c1 - h[5] * 1.8 - h[13], c2 - h[6] * 1.8 - h[14]) + Math.hypot(side - h[0] * .1, side2 - h[2] * .1)) / dt; h.set(H);
    // the same weight in head space, in g, taking over with a short delay: it bends the style itself, see below
    const go = 1 - Math.exp(-dt / S.tilt[H5 < this.up ? 0 : 1]); this.up = H5; const g0 = -H1 * k.gravity, g1 = (held * held * held - H5) * k.gravity, g2 = -H9 * k.gravity; sag[0] += (g0 - sag[0]) * go; sag[1] += (g1 - sag[1]) * go; sag[2] += (g2 - sag[2]) * go;
    if (Math.abs(sag[0]) + Math.abs(sag[1]) + Math.abs(sag[2]) < 2e-5) sag.fill(0); const s0 = sag[0], s1 = sag[1], s2 = sag[2], tilt = Math.sqrt(s0 * s0 + s1 * s1 + s2 * s2), hangs = Math.min(1, tilt / .4), bend = S.bend[0] + S.bend[1] * tilt;
    const busy = Math.min(1, speed / .9); this.act += (busy - this.act) * (1 - Math.exp(-dt / (busy > this.act ? .04 : .30))); const act = this.act, zeta = S.calm + (S.swing - S.calm) * act;
    let en = 0, fast = 0;
    for (let i = 0; i < n; i++) {
      const o = i * m, free = this.stuck[i] > .35, F = this.slack[i], W = 1 - F, bent = hangs * F, own = this.own[i], way = this.way[i] * S.out, stay = this.stay[i], rise = S.lift[0] + S.lift[1] * (1 - Math.abs(this.way[i])), base = this.om[i] * k.stiffness * (1 + (own - 1) * F), pull = S.together * F;   // a lock caught behind an ear is let back through after a moment
      let X = 0, Y = 0, Z = 0;
      for (let j = 0, a = o * 3; j < m; j++, a += 3) {
        if (j < 1 || F === 0) { X = rest[a]; Y = rest[a + 1]; Z = rest[a + 2]; } else {   // the style under weight: every segment turns towards the floor, little at the root, most at the tip; what presses into the head slides along it
          const y = Y - 1.75, z = Z - .005, R = 1 / (Math.sqrt(X * X + y * y + z * z) || 1), n0 = X * R, n1 = y * R, n2 = z * R, u = Math.min(0, s0 * n0 + s1 * n1 + s2 * n2), f0 = s0 - n0 * u, f1 = s1 - n1 * u, f2 = s2 - n2 * u, l0 = lay[a], l1 = lay[a + 1], l2 = lay[a + 2], r = Math.max(0, -(f0 * l0 + f1 * l1 + f2 * l2)), up = r * rise, e = give[o + j] * bend * (1 - stay * Math.min(1, r * 3));
          let w0 = l0 + e * (f0 + up * n0 + r * way), w1 = l1 + e * (f1 + up * n1), w2 = l2 + e * (f2 + up * n2); const l = 1 / (Math.sqrt(w0 * w0 + w1 * w1 + w2 * w2) || 1); w0 *= l; w1 *= l; w2 *= l;
          const v0 = dir[a], v1 = dir[a + 1], v2 = dir[a + 2], c0 = l1 * w2 - l2 * w1, c1 = l2 * w0 - l0 * w2, c2 = l0 * w1 - l1 * w0, dot = Math.max(-.96, l0 * w0 + l1 * w1 + l2 * w2), g = (c0 * v0 + c1 * v1 + c2 * v2) / (1 + dot), L = len[o + j];   // shortest turn from lay to w, applied to the segment
          X += (v0 * dot + c1 * v2 - c2 * v1 + c0 * g) * L; Y += (v1 * dot + c2 * v0 - c0 * v2 + c1 * g) * L; Z += (v2 * dot + c0 * v1 - c1 * v0 + c2 * g) * L;
        }
        const t0 = t[a] = H0 * X + H4 * Y + H8 * Z + HX, t1 = t[a + 1] = H1 * X + H5 * Y + H9 * Z + HY, t2 = t[a + 2] = H2 * X + H6 * Y + H10 * Z + HZ;
        if (moved) { x[a] = t0; x[a + 1] = t1; x[a + 2] = t2; v[a] = v[a + 1] = v[a + 2] = 0; d[a] = d[a + 1] = d[a + 2] = 0; }
        if (j < 1) { p[a] = t0; p[a + 1] = t1; p[a + 2] = t2; continue; }
        const s = j / (m - 1), w = base + (1 - s) * (1 - s) * 34 * k.stiffness, w2 = w * w, c = 2 * zeta * w + k.drag, den = 1 / (1 + c * dt + (w2 + pull) * dt * dt);   // implicit spring to the style, stable at any stiffness
        let m0 = 0, m1 = 0, m2 = 0; if (pull > 0) { for (let q = i * K, e = q + K; q < e; q++) { const b = mate[q] + j * 3; m0 += d[b]; m1 += d[b + 1]; m2 += d[b + 2]; } m0 *= pull / K; m1 *= pull / K; m2 *= pull / K; }   // neighbours carry each other along, so the hair moves as one mass
        const d0 = x[a] - t0, d1 = x[a + 1] - t1, d2 = x[a + 2] - t2, all = w2 + pull;
        v[a] = (v[a] + dt * (gx * W + m0 - all * d0)) * den; v[a + 1] = (v[a + 1] + dt * (gy * W + m1 - all * d1)) * den; v[a + 2] = (v[a + 2] + dt * (gz * W + m2 - all * d2)) * den;
        p[a] = x[a] + v[a] * dt; p[a + 1] = x[a + 1] + v[a + 1] * dt; p[a + 2] = x[a + 2] + v[a + 2] * dt;
      }
      for (let it = 0; it < 4; it++) for (let j = 1; j < m; j++) {
        const a = (o + j) * 3, b = a - 3;
        let dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = (l - len[o + j]) / l, wa = j === 1 ? 1 : .62, wb = 1 - wa;
        p[a] -= dx * e * wa; p[a + 1] -= dy * e * wa; p[a + 2] -= dz * e * wa; if (wb) { p[b] += dx * e * wb; p[b + 1] += dy * e * wb; p[b + 2] += dz * e * wb; }
        if (j > 1) {   // bending: a lock may curve, but not fold up on itself
          const c = a - 6; dx = p[a] - p[c]; dy = p[a + 1] - p[c + 1]; dz = p[a + 2] - p[c + 2]; const Q = span[o + j] * (.985 - .10 * bent), q = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
          if (q < Q) { const f = (Q - q) / q * .8, u = j === 2 ? 1 : .7, w = j === 2 ? 0 : .3; p[a] += dx * f * u; p[a + 1] += dy * f * u; p[a + 2] += dz * f * u; p[c] -= dx * f * w; p[c + 1] -= dy * f * w; p[c + 2] -= dz * f * w; }
        }
        if (free) continue;   // collision in head space
        const X = p[a] - HX, Y = p[a + 1] - HY, Z = p[a + 2] - HZ, D = this.dist(H0 * X + H1 * Y + H2 * Z, H4 * X + H5 * Y + H6 * Z, H8 * X + H9 * Y + H10 * Z, gap[o + j]) - gap[o + j];
        if (D < 0) { const r = Math.min(-D, .012), n0 = T[0] * r, n1 = T[1] * r, n2 = T[2] * r; p[a] += H0 * n0 + H4 * n1 + H8 * n2; p[a + 1] += H1 * n0 + H5 * n1 + H9 * n2; p[a + 2] += H2 * n0 + H6 * n1 + H10 * n2; }
      }
      for (let j = 1, a = o * 3 + 3; j < m; j++, a += 3) {
        const b = a - 3, L = len[o + j]; let dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, z = l > L * 1.03 ? L * 1.03 / l : l < L * .9 ? L * .9 / l : 1; if (z !== 1) { p[a] = p[b] + dx * z; p[a + 1] = p[b + 1] + dy * z; p[a + 2] = p[b + 2] + dz * z; }
      }
      for (let j = 1, a = o * 3 + 3; j < m; j++, a += 3) {   // the style holds together: a lock swings out only so far from where it hangs, more at the tip than at the root
        const s = j / (m - 1), most = (.004 + (.034 + .022 * F) * s * s) * k.reach, dx = p[a] - t[a], dy = p[a + 1] - t[a + 1], dz = p[a + 2] - t[a + 2], q = Math.sqrt(dx * dx + dy * dy + dz * dz), soft = most * (.5 + .3 * F);
        if (q > soft) { const e = (soft + (most - soft) * (1 - Math.exp(-(q - soft) / (most - soft)))) / q; p[a] = t[a] + dx * e; p[a + 1] = t[a + 1] + dy * e; p[a + 2] = t[a + 2] + dz * e; }
      }
      let off = 0, sp = 0;
      for (let j = 1, a = o * 3 + 3; j < m; j++, a += 3) {
        let q = 0, r = 0; for (let c = a; c < a + 3; c++) { let u = (p[c] - x[c]) / dt; u = u > 12 ? 12 : u < -12 ? -12 : u; v[c] = u; x[c] = p[c]; const g = d[c] = p[c] - t[c]; q += Math.abs(g); r += Math.abs(u); }
        if (q > off) off = q; if (r > sp) sp = r; const e = q * (1 - .5 * F) + .02 * r; if (!(e <= en)) en = e;   // energy feeds the sound: a hanging lock counts half, as loud as before
      }
      if (sp > fast) fast = sp;
      if (!level || off < .0008) this.stuck[i] = 0; else if (sp < .06 || free) this.stuck[i] += dt;
      const a = o * 3; x[a] = p[a]; x[a + 1] = p[a + 1]; x[a + 2] = p[a + 2];
    }
    if (!Number.isFinite(en)) { this.H = null; this.v.fill(0); this.stuck.fill(0); en = 1; }   // start over from the rest shape
    this.energy = en; this.still = fast < .004 ? (this.still || 0) + dt : 0; return en;   // seconds without visible motion
  }
  toWorld(H, s, a, d, b) { const x = s[a], y = s[a + 1], z = s[a + 2]; d[b] = H[0] * x + H[4] * y + H[8] * z + H[12]; d[b + 1] = H[1] * x + H[5] * y + H[9] * z + H[13]; d[b + 2] = H[2] * x + H[6] * y + H[10] * z + H[14]; }
  /** Displacement from the rest shape in head space, rgba32f: xyz + strand length. */
  write() {
    const { x, rest, data, n, m, total } = this, H = this.H;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = (i * m + j) * 3, b = (i * m + j) * 4; let lx = x[a], ly = x[a + 1], lz = x[a + 2]; if (H) { const X = lx - H[12], Y = ly - H[13], Z = lz - H[14]; lx = H[0] * X + H[1] * Y + H[2] * Z; ly = H[4] * X + H[5] * Y + H[6] * Z; lz = H[8] * X + H[9] * Y + H[10] * Z; } data[b] = lx - rest[a]; data[b + 1] = ly - rest[a + 1]; data[b + 2] = lz - rest[a + 2]; data[b + 3] = total[i]; }
    return data;
  }
  reset() { this.H = null; this.stuck.fill(0); this.v.fill(0); this.x.set(this.rest); this.write(); }
}

// The loose front lock: every strand is a chain of its own that hangs under real gravity, not a spring to a shape on the head.
// Only the root is held. Lengths are solved exactly; a preload keeps the drawn S while the head is upright and still.
// A strong backward toss carries it over the hairline onto the combed hair, where friction holds it for a moment.
class LooseLock {
  static SET = { bend: [95, 14], drag: 4.4, together: 26, skin: .12, hair: .75, toss: .165, whip: 185, rest: [.5, 1.5], back: .10, slide: 5, nod: .55, peel: 150 };   // own stiffness at root and tip, rad/s; air; pull of a strand towards the others; friction on skin and on hair; head speed that throws it, m/s; angular push, rad/s2; seconds on the hair; tilt that keeps it there
  constructor(d, p, field, rnd = Math.random) {
    const n = this.n = d.n, m = this.m = d.nodes, N = n * m; this.rest = new Float32Array(p); this.sdf = { ...d.sdf, d: field }; this.rnd = rnd; this.tmp = [0, 0, 0];
    this.x = new Float64Array(this.rest); this.p = new Float64Array(N * 3); this.v = new Float64Array(N * 3); this.q = new Float64Array(N * 4); this.old = new Float64Array(N * 3); this.lam = new Float64Array(m); this.cp = new Float64Array(m); this.dir = new Float64Array(m * 3); this.len = new Float64Array(n); this.d0 = new Float64Array(N * 3); this.pre = new Float64Array(N * 3); this.gap = new Float64Array(N); this.data = new Float32Array(N * 8); this.H = null; this.vel = [0, 0, 0]; this.on = new Uint8Array(N);
    this.s = Array.from({ length: n }, (_, i) => ({ drag: [1, .84, 1.14, .92][i % 4], stiff: [1, 1.25, .8, 1.1][i % 4], lay: 0, hold: 0, stay: 1, toss: -1, push: 1, wait: 0, land: 0, up: 0, soft: 1, fall: 0 })); this.awake = 0; this.stats = null;
    for (let i = 0; i < n; i++) {
      const o = i * m; let L = 0; for (let j = 1; j < m; j++) { const a = (o + j) * 3, r = this.rest, X = r[a] - r[a - 3], Y = r[a + 1] - r[a - 2], Z = r[a + 2] - r[a - 1], l = Math.hypot(X, Y, Z); L += l; this.d0.set([X / l, Y / l, Z / l], a); } this.len[i] = L / (m - 1);
      // what holds the drawn shape against gravity: the part of the weight below a node that its own two segments do not carry
      for (let j = 1; j < m; j++) { const a = (o + j) * 3, D = this.d0, T = k => 9.81 * (m - k) * Math.max(.15, -D[(o + k) * 3 + 1]), t0 = T(j), t1 = j < m - 1 ? T(j + 1) : 0; for (let k = 0; k < 3; k++) this.pre[a + k] = (k === 1 ? 9.81 : 0) - (j < m - 1 ? t1 * D[a + 3 + k] : 0) + t0 * D[a + k]; }
      for (let j = 0; j < m; j++) { const a = (o + j) * 3; this.gap[o + j] = Math.min(.0036, this.dist(this.rest[a], this.rest[a + 1], this.rest[a + 2]) - .0004); this.q[(o + j) * 4 + 3] = 1; }
    }
    if (d.pre) this.pre.set(d.pre); this.write();
  }
  /** Corrects the preload until the resting lock has the drawn shape. Run once while building (8l_lock_rest.mjs). */
  settle(rounds = 40) { const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; let e = 0; for (let k = 0; k < rounds; k++) { for (let i = 0; i < 90; i++) this.step(1 / 120, I); e = 0; for (let a = 0; a < this.rest.length; a++) { const w = this.rest[a] - this.old[a]; e = Math.max(e, Math.abs(w)); this.pre[a] += w * 90; } } this.reset(); return e; }
  dist(x, y, z) {
    const s = this.sdf, D = s.dim, t = this.tmp, fx = (x - s.o[0]) / s.s, fy = (y - s.o[1]) / s.s, fz = (z - s.o[2]) / s.s; if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx < D[0] - 1 && fy < D[1] - 1 && fz < D[2] - 1)) { t[0] = t[1] = t[2] = 0; return .025; }
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b = fy - j, c = fz - k, q = s.d, X = D[1] * D[2], Y = D[2], o = i * X + j * Y + k, A = 1 - a, B = 1 - b, C = 1 - c, u = s.unit, e = this.e8 || (this.e8 = new Float64Array(8)); e[0] = q[o]; e[1] = q[o + 1]; e[2] = q[o + Y]; e[3] = q[o + Y + 1]; e[4] = q[o + X]; e[5] = q[o + X + 1]; e[6] = q[o + X + Y]; e[7] = q[o + X + Y + 1];
    const y0 = (e[0] * C + e[1] * c), y1 = (e[2] * C + e[3] * c), y2 = (e[4] * C + e[5] * c), y3 = (e[6] * C + e[7] * c); t[0] = (y2 - y0) * B + (y3 - y1) * b; t[1] = (y1 - y0) * A + (y3 - y2) * a; t[2] = ((e[1] - e[0]) * B + (e[3] - e[2]) * b) * A + ((e[5] - e[4]) * B + (e[7] - e[6]) * b) * a;
    const l = Math.hypot(t[0], t[1], t[2]) || 1; t[0] /= l; t[1] /= l; t[2] /= l; return ((y0 * B + y1 * b) * A + (y2 * B + y3 * b) * a) * u;
  }
  /** One fixed step; H takes rest head space to world, column-major. */
  step(dt, H) {
    const { n, m, rest, x, p, v, q, d0, pre, old } = this, S = LooseLock.SET, W = (a, b, c, o, k) => { o[k] = H[0] * a + H[4] * b + H[8] * c + H[12]; o[k + 1] = H[1] * a + H[5] * b + H[9] * c + H[13]; o[k + 2] = H[2] * a + H[6] * b + H[10] * c + H[14]; };
    const h = this.H, jump = h && Math.hypot(H[12] - h[12], H[13] - h[13], H[14] - h[14]) > .5; if (!h || jump) { for (let a = 0; a < x.length; a += 3) W(rest[a], rest[a + 1], rest[a + 2], x, a); v.fill(0); old.set(rest); for (const s of this.s) { s.lay = 0; s.toss = -1; } this.H = Float64Array.from(H); this.vel.fill(0); }
    // speed of the hairline, seen from the head: + back, + up
    const c0 = [.03, 1.83, .11], g = this.H, sm = 1 - Math.exp(-dt / .022); for (let k = 0; k < 3; k++) { const now = H[k] * c0[0] + H[4 + k] * c0[1] + H[8 + k] * c0[2] + H[12 + k], was = g[k] * c0[0] + g[4 + k] * c0[1] + g[8 + k] * c0[2] + g[12 + k]; this.vel[k] += ((now - was) / dt - this.vel[k]) * sm; } this.H.set(H);
    const V = this.vel, back = -(V[0] * H[8] + V[1] * H[9] + V[2] * H[10]), up = V[0] * H[4] + V[1] * H[5] + V[2] * H[6], lean = H[9]; this.turn = (this.turn || 0) + ((h && !jump ? (lean - this.was) / dt : 0) - (this.turn || 0)) * sm; this.was = lean; const drive = .85 * back + .50 * Math.max(0, up) + .10 * Math.max(0, this.turn); this.drive = drive; let fast = 0, deep = 0, busy = false;   // lean: + when the face points up; its rate counts too, so a jerk of the chin upwards works as well as a pull straight back
    for (let i = 0; i < n; i++) {
      if (this.hide && this.hide[i]) continue; const o = i * m, s = this.s[i], L = this.len[i], c = S.drag * s.drag, g0 = S.toss * s.push;
      let top = 0; for (let j = 7; j < m; j++) top += this.on[o + j] === 2 ? 1 : 0; top /= m - 7;
      if (s.toss < 0 && s.wait <= 0 && top < .3 && drive > g0) { s.toss = 0; s.power = Math.min(1.25, .86 + .5 * (drive - g0)) * (.95 + .1 * this.rnd()); const lead = this.s[i - i % 4]; if (lead === s || lead.wait <= 0 && lead.toss < 0) lead.base = S.rest[0] + .2 + (S.rest[1] - S.rest[0] - .4) * this.rnd(); s.stay = (lead.base || 1) + .4 * (this.rnd() - .5); s.lay = 0; } s.wait -= dt;
      const r0 = (o + 1) * 3, rx = x[r0], ry = x[r0 + 1], rz = x[r0 + 2]; let whip = 0, light = 1;
      if (s.toss >= 0) { s.toss += dt; const a = (o + m - 5) * 3, X = x[a] - rx, Y = x[a + 1] - ry, Z = x[a + 2] - rz, fz = (X * H[8] + Y * H[9] + Z * H[10]) / (L * (m - 6)), fy = (X * H[4] + Y * H[5] + Z * H[6]) / (L * (m - 6)), over = fz < -.25 && fy > -.3; const e = Math.min(1, s.toss / .05); whip = over ? 0 : S.whip * s.power * e * (fy > .5 ? .35 : 1); light = 1 - .6 * e; if (over || s.toss > .42) { s.toss = -1; s.land = over ? .6 : 0; s.wait = .5; s.push = .9 + .25 * this.rnd(); } }
      if (s.land > 0) { s.land -= dt; light = 1.5; }
      if (top > .35) { s.up += dt; if (lean < S.back) s.lay += dt; if (drive < -S.nod && s.up > .45) s.lay = 9; } else if (top < .1) { s.up = 0; s.lay = Math.max(0, s.lay - dt * 2); }   // the head coming back to its stance is not a nod
      const late = Math.max(0, Math.min(1, (s.lay - s.stay) / .25)), mu = S.hair * (1 - late) + .03 * late, slide = top > .05 ? S.slide * late : 0;
      if (late > 0 && top > .1) s.fall = .9; else s.fall = Math.max(0, s.fall - dt); const firm = Math.min(1, s.fall / .5);
      if (firm > 0 && s.toss < 0) { const a = (o + m - 4) * 3, fz = ((x[a] - rx) * H[8] + (x[a + 1] - ry) * H[9] + (x[a + 2] - rz) * H[10]) / (L * (m - 5)); if (fz < .25) { whip = -S.peel * Math.min(1, late * 2 + .3); light = Math.min(light, .3); } }
      const press = s.land > 0 || (top > .3 && late < .1) ? 14 : 0; const lying = s.toss >= 0 || s.land > 0 || top > .3; s.soft += ((lying ? .02 + .5 * late : 1) - s.soft) * (1 - Math.exp(-dt / .09)); if (top > .35) busy = true;   // folded back it does not push itself off the hair
      let R0 = 0, R1 = 0, R2 = 0, R3 = 1; q[o * 4] = q[o * 4 + 1] = q[o * 4 + 2] = 0; q[o * 4 + 3] = 1;   // bend carried from the root, in head space
      for (let j = 0; j < 2; j++) { const a = (o + j) * 3; W(rest[a], rest[a + 1], rest[a + 2], p, a); }
      const w = this.w3 || (this.w3 = new Float64Array(3)), b = this.b3 || (this.b3 = new Float64Array(3)), e = this.e3 || (this.e3 = new Float64Array(3)), rot = (a, b, c2, to) => { const tx = 2 * (R1 * c2 - R2 * b), ty = 2 * (R2 * a - R0 * c2), tz = 2 * (R0 * b - R1 * a); to[0] = a + R3 * tx + R1 * tz - R2 * ty; to[1] = b + R3 * ty + R2 * tx - R0 * tz; to[2] = c2 + R3 * tz + R0 * ty - R1 * tx; };
      for (let j = 1; j < m; j++) {
        const a = (o + j) * 3, X = x[a] - x[a - 3], Y = x[a + 1] - x[a - 2], Z = x[a + 2] - x[a - 1]; let l = Math.hypot(X, Y, Z) || 1e-9; e[0] = (X * H[0] + Y * H[1] + Z * H[2]) / l; e[1] = (X * H[4] + Y * H[5] + Z * H[6]) / l; e[2] = (X * H[8] + Y * H[9] + Z * H[10]) / l; rot(d0[a], d0[a + 1], d0[a + 2], w);   // where the segment would point without bending further
        if (j > 1) {
          rot(pre[a], pre[a + 1], pre[a + 2], b); const u = (j - 2) / (m - 3), om = (1 + 1.6 * firm) * (S.bend[1] + (S.bend[0] - S.bend[1]) * (1 - u) ** 5) * s.stiff * Math.sqrt(s.soft), o2 = om * om, tx = x[a - 3] + (H[0] * w[0] + H[4] * w[1] + H[8] * w[2]) * L, ty = x[a - 2] + (H[1] * w[0] + H[5] * w[1] + H[9] * w[2]) * L, tz = x[a - 1] + (H[2] * w[0] + H[6] * w[1] + H[10] * w[2]) * L;
          const k = Math.max(0, H[5]) * Math.max(0, w[0] * d0[a] + w[1] * d0[a + 1] + w[2] * d0[a + 2]) * (lying ? .1 : 1 - .7 * firm); s.k = s.k ?? 1; const kk = s.k, dn = press; if (j === 2) s.k += (k - s.k) * (1 - Math.exp(-dt / .08));
          const P0 = (H[0] * b[0] + H[4] * b[1] + H[8] * b[2]) * kk, P1 = (H[1] * b[0] + H[5] * b[1] + H[9] * b[2]) * kk, P2 = (H[2] * b[0] + H[6] * b[1] + H[10] * b[2]) * kk;
          const qx = x[a] - rx, qy = x[a + 1] - ry, qz = x[a + 2] - rz, ax = H[0], ay = H[1], az = H[2], den = 1 / (1 + c * dt + o2 * dt * dt), sl = this.on[o + j] === 2 ? slide : 0;
          const mate = i - i % 4, tog = S.together * (1 + 5 * firm); let mx = 0, my = 0, mz = 0; for (let k2 = 0; k2 < 4; k2++) { const b2 = ((mate + k2) * m + j) * 3, b3 = a; mx += (x[b2] - x[b3]) - (H[0] * (rest[b2] - rest[b3]) + H[4] * (rest[b2 + 1] - rest[b3 + 1]) + H[8] * (rest[b2 + 2] - rest[b3 + 2])); my += (x[b2 + 1] - x[b3 + 1]) - (H[1] * (rest[b2] - rest[b3]) + H[5] * (rest[b2 + 1] - rest[b3 + 1]) + H[9] * (rest[b2 + 2] - rest[b3 + 2])); mz += (x[b2 + 2] - x[b3 + 2]) - (H[2] * (rest[b2] - rest[b3]) + H[6] * (rest[b2 + 1] - rest[b3 + 1]) + H[10] * (rest[b2 + 2] - rest[b3 + 2])); }
          v[a] = (v[a] + dt * (P0 + o2 * (tx - x[a]) - whip * (ay * qz - az * qy) + sl * H[8] - dn * H[4] + tog * mx / 4)) * den; v[a + 1] = (v[a + 1] + dt * (P1 - 9.81 * light + o2 * (ty - x[a + 1]) - whip * (az * qx - ax * qz) + sl * H[9] - dn * H[5] + tog * my / 4)) * den; v[a + 2] = (v[a + 2] + dt * (P2 + o2 * (tz - x[a + 2]) - whip * (ax * qy - ay * qx) + sl * H[10] - dn * H[6] + tog * mz / 4)) * den;
          p[a] = x[a] + v[a] * dt; p[a + 1] = x[a + 1] + v[a + 1] * dt; p[a + 2] = x[a + 2] + v[a + 2] * dt;
        }
        // shortest turn from the unbent direction to the real one, added to the frame
        let cx = w[1] * e[2] - w[2] * e[1], cy = w[2] * e[0] - w[0] * e[2], cz = w[0] * e[1] - w[1] * e[0], cw = 1 + w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; if (j < 2) { cx = cy = cz = 0; cw = 1; } if (cw < .02) { cw = .02; } l = 1 / Math.hypot(cx, cy, cz, cw); cx *= l; cy *= l; cz *= l; cw *= l;
        const n0 = cw * R0 + cx * R3 + cy * R2 - cz * R1, n1 = cw * R1 - cx * R2 + cy * R3 + cz * R0, n2 = cw * R2 + cx * R1 - cy * R0 + cz * R3, n3 = cw * R3 - cx * R0 - cy * R1 - cz * R2; l = 1 / Math.hypot(n0, n1, n2, n3); R0 = n0 * l; R1 = n1 * l; R2 = n2 * l; R3 = n3 * l; { const z = (o + j) * 4; q[z] = R0; q[z + 1] = R1; q[z + 2] = R2; q[z + 3] = R3; }
      }
      for (let it = 0; it < 5; it++) { this.lengths(o, L); this.fold(o, L, firm); this.touch(o, H, mu, S.skin, it === 4); }
      for (let j = 2; j < m; j++) { const a = (o + j) * 3, X = p[a] - p[a - 3], Y = p[a + 1] - p[a - 2], Z = p[a + 2] - p[a - 1], l = Math.hypot(X, Y, Z) || 1e-9, e = Math.max(L * .985, Math.min(L * 1.015, l)) / l; if (e !== 1) { p[a] = p[a - 3] + X * e; p[a + 1] = p[a - 2] + Y * e; p[a + 2] = p[a - 1] + Z * e; } this.out(o + j, H); }
      for (let j = 0; j < m; j++) { const a = (o + j) * 3; let f = 0; for (let k = 0; k < 3; k++) { const w = Math.max(-7, Math.min(7, (p[a + k] - x[a + k]) / dt)); v[a + k] = w; f += w * w; x[a + k] = p[a + k]; } fast = Math.max(fast, f); const X = p[a] - H[12], Y = p[a + 1] - H[13], Z = p[a + 2] - H[14]; old[a] = H[0] * X + H[1] * Y + H[2] * Z; old[a + 1] = H[4] * X + H[5] * Y + H[6] * Z; old[a + 2] = H[8] * X + H[9] * Y + H[10] * Z; if (this.stats) deep = Math.min(deep, this.dist(old[a], old[a + 1], old[a + 2]) - Math.min(0, this.gap[o + j])); }
    }
    fast = Math.sqrt(fast); if (!Number.isFinite(fast)) { this.H = null; fast = 1; } if (this.stats) this.stats.push(deep); this.fast = fast; this.still = (fast < .004 || (this.edge && this.settled(H, dt))) && !busy ? (this.still || 0) + dt : 0; return fast;
  }
  /** Lying on the rim of the glasses the lock may tremble by half a millimetre for ever: with the head still and no node leaving 0.9 mm for a while, that is rest. */
  settled(H, dt) {
    const { old } = this, s = this.spot || (this.spot = { p: new Float64Array(old.length).fill(9), h: new Float64Array(16), t: 0 }); let far = 0; for (let k = 0; k < 16; k++) far = Math.max(far, Math.abs(H[k] - s.h[k]) * 3); for (let k = 0; k < old.length; k++) far = Math.max(far, Math.abs(old[k] - s.p[k]));
    if (far > .0009) { s.p.set(old); s.h.set(H); s.t = 0; return false; } return (s.t += dt) > .8;
  }
  /** Segment lengths, solved for the whole chain at once. */
  lengths(o, L) {
    const { m, p, lam, cp, dir } = this;
    for (let j = 2; j < m; j++) { const a = (o + j) * 3, X = p[a] - p[a - 3], Y = p[a + 1] - p[a - 2], Z = p[a + 2] - p[a - 1], l = Math.hypot(X, Y, Z) || 1e-9, k = j * 3; dir[k] = X / l; dir[k + 1] = Y / l; dir[k + 2] = Z / l; lam[j] = l - L; }
    for (let j = 2; j < m; j++) { const k = j * 3, up = j < m - 1 ? -(dir[k] * dir[k + 3] + dir[k + 1] * dir[k + 4] + dir[k + 2] * dir[k + 5]) : 0, lo = j > 2 ? -(dir[k] * dir[k - 3] + dir[k + 1] * dir[k - 2] + dir[k + 2] * dir[k - 1]) : 0, D = (j === 2 ? 1 : 2) + 1e-6 - (j > 2 ? lo * cp[j - 1] : 0); cp[j] = up / D; lam[j] = (lam[j] - (j > 2 ? lo * lam[j - 1] : 0)) / D; }
    for (let j = m - 2; j > 1; j--) lam[j] -= cp[j] * lam[j + 1];
    for (let j = 2; j < m; j++) { const a = (o + j) * 3, k = j * 3, s = lam[j], t = j < m - 1 ? lam[j + 1] : 0; for (let r = 0; r < 3; r++) p[a + r] += -s * dir[k + r] + (t ? t * dir[k + 3 + r] : 0); }
  }
  /** Hair bends in an arc, it does not crease: neighbouring segments keep an open angle and four of them never close to a loop. */
  fold(o, L, firm) {
    const { m, p } = this; for (const [g, lim] of firm > 0 ? [[2, 1.97], [4, 3.86], [8, 6.6], [12, 8.4]] : [[2, 1.86], [4, 3.25]]) for (let j = g + 1; j < m; j++) { const a = (o + j) * 3, b = a - g * 3, X = p[a] - p[b], Y = p[a + 1] - p[b + 1], Z = p[a + 2] - p[b + 2], l = Math.hypot(X, Y, Z) || 1e-9, r0 = this.rest, D = Math.min(L * lim, (firm > 0 ? 1 : .97) * Math.hypot(r0[a] - r0[b], r0[a + 1] - r0[b + 1], r0[a + 2] - r0[b + 2])); if (l < D) { const f = (D - l) / l * .8, w = j - g < 2 ? 0 : .5, u = 1 - w; p[a] += X * f * u; p[a + 1] += Y * f * u; p[a + 2] += Z * f * u; p[b] -= X * f * w; p[b + 1] -= Y * f * w; p[b + 2] -= Z * f * w; } }
  }
  /** Contact with skin and hair, with friction against the moving head. */
  touch(o, H, mu, skin, last) {
    const { m, p, old, gap, on, tmp: T } = this;
    for (let j = 2; j < m; j++) {
      const a = (o + j) * 3, X = p[a] - H[12], Y = p[a + 1] - H[13], Z = p[a + 2] - H[14]; let lx = H[0] * X + H[1] * Y + H[2] * Z, ly = H[4] * X + H[5] * Y + H[6] * Z, lz = H[8] * X + H[9] * Y + H[10] * Z; const d = this.dist(lx, ly, lz) - (ly > 1.835 && lz < .10 ? -.0008 : gap[o + j]); if (last) on[o + j] = 0; if (d >= .0008) continue;
      const hair = ly > 1.835 && T[1] > .3; if (last) on[o + j] = hair ? 2 : 1; if (d >= 0) continue; const r = Math.min(-d, .020); lx += T[0] * r; ly += T[1] * r; lz += T[2] * r;
      let mx = lx - old[a], my = ly - old[a + 1], mz = lz - old[a + 2]; const nn = mx * T[0] + my * T[1] + mz * T[2]; mx -= nn * T[0]; /* with the grain of the combed hair it slides back easily, against the grain it catches */ my -= nn * T[1]; mz -= nn * T[2]; const t = Math.hypot(mx, my, mz), f = t > 1e-9 ? Math.min(1, (hair ? (mz < 0 ? .04 : mu) : skin) * r / t) : 0; lx -= mx * f; ly -= my * f; lz -= mz * f;
      p[a] = H[0] * lx + H[4] * ly + H[8] * lz + H[12]; p[a + 1] = H[1] * lx + H[5] * ly + H[9] * lz + H[13]; p[a + 2] = H[2] * lx + H[6] * ly + H[10] * lz + H[14];
    }
  }
  /** Last word of a step: the node leaves the skin, whatever the length correction did. */
  out(k, H) {
    const { p, tmp: T } = this, a = k * 3; for (let it = 0; it < 2; it++) {
      const X = p[a] - H[12], Y = p[a + 1] - H[13], Z = p[a + 2] - H[14], lx = H[0] * X + H[1] * Y + H[2] * Z, ly = H[4] * X + H[5] * Y + H[6] * Z, lz = H[8] * X + H[9] * Y + H[10] * Z, d = this.dist(lx, ly, lz) - (ly > 1.835 && lz < .10 ? -.0008 : Math.min(0, this.gap[k])); if (d >= 0) return;
      const r = Math.min(-d, .020), nx = T[0] * r, ny = T[1] * r, nz = T[2] * r; p[a] += H[0] * nx + H[4] * ny + H[8] * nz; p[a + 1] += H[1] * nx + H[5] * ny + H[9] * nz; p[a + 2] += H[2] * nx + H[6] * ny + H[10] * nz;
    }
  }
  /** For the shader, in head space: first n rows place + segment length, next n rows turn from the rest shape. */
  write() { const { n, m, data, q, H } = this, N = n * m, s = H ? this.old : this.rest; for (let k = 0; k < N; k++) { data[k * 4] = s[k * 3]; data[k * 4 + 1] = s[k * 3 + 1]; data[k * 4 + 2] = s[k * 3 + 2]; data[k * 4 + 3] = this.len[k / m | 0]; for (let r = 0; r < 4; r++) data[(N + k) * 4 + r] = q[k * 4 + r]; } return data; }
  reset() { this.H = null; this.q.fill(0); for (let k = 3; k < this.q.length; k += 4) this.q[k] = 1; this.write(); }
}
