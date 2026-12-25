// Guide-strand hair: 220 chains of 8 nodes, position based, driven by the head matrix.
// Rest shape is the swept-back style at upright gravity, so nothing moves while the head is still.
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
    this.knobs = { stiffness: 1, damping: .30, gravity: 1, drag: 1.1 };
    this.write();
  }
  dist(x, y, z) {   // trilinear signed distance and gradient in head space
    const s = this.sdf, D = s.dim, t = this.tmp, fx = (x - s.o[0]) / s.s, fy = (y - s.o[1]) / s.s, fz = (z - s.o[2]) / s.s;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= D[0] - 1 || fy >= D[1] - 1 || fz >= D[2] - 1) { t[0] = t[1] = t[2] = 0; return .025; }
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b = fy - j, c = fz - k, q = s.d, X = D[1] * D[2], Y = D[2], o = i * X + j * Y + k;
    const c00 = q[o] * (1 - c) + q[o + 1] * c, c01 = q[o + Y] * (1 - c) + q[o + Y + 1] * c, c10 = q[o + X] * (1 - c) + q[o + X + 1] * c, c11 = q[o + X + Y] * (1 - c) + q[o + X + Y + 1] * c;
    const e0 = c00 * (1 - b) + c01 * b, e1 = c10 * (1 - b) + c11 * b, u = s.unit;
    t[0] = e1 - e0; t[1] = (c01 - c00) * (1 - a) + (c11 - c10) * a; t[2] = ((q[o + 1] - q[o]) * (1 - b) + (q[o + Y + 1] - q[o + Y]) * b) * (1 - a) + ((q[o + X + 1] - q[o + X]) * (1 - b) + (q[o + X + Y + 1] - q[o + X + Y]) * b) * a;
    const l = Math.hypot(t[0], t[1], t[2]) || 1; t[0] /= l; t[1] /= l; t[2] /= l; return (e0 * (1 - a) + e1 * a) * u;
  }
  /** One fixed step. H: column-major 4x4 that takes rest head space to world. Works in world space, so inertia comes for free. */
  step(dt, H) {
    const { n, m, rest, x, v, p, t, len, gap } = this, k = this.knobs, first = !this.H; if (first) { this.H = Float32Array.from(H); for (let j = 0; j < this.N; j++) this.toWorld(H, rest, j * 3, x, j * 3); }
    const G = 9.81 * k.gravity, gx = H[4] * G, gy = -G + H[5] * G, gz = H[6] * G;   // gravity minus the part already contained in the rest shape
    const h = this.H, moved = Math.abs(H[12] - h[12]) + Math.abs(H[13] - h[13]) + Math.abs(H[14] - h[14]) > 1; this.H.set(H); let en = 0, fast = 0;
    for (let i = 0; i < n; i++) {
      const o = i * m, free = this.stuck[i] > .35;   // a lock caught behind an ear is let back through after a moment
      for (let j = 0; j < m; j++) {
        const a = (o + j) * 3; this.toWorld(H, rest, a, t, a); if (moved) { x[a] = t[a]; x[a + 1] = t[a + 1]; x[a + 2] = t[a + 2]; v[a] = v[a + 1] = v[a + 2] = 0; }
        if (j < 1) { p[a] = t[a]; p[a + 1] = t[a + 1]; p[a + 2] = t[a + 2]; continue; }
        const s = j / (m - 1), w = (this.om[i] + (1 - s) * (1 - s) * 34) * k.stiffness, w2 = w * w, c = 2 * k.damping * w + k.drag, den = 1 / (1 + c * dt + w2 * dt * dt);   // implicit spring to the style, stable at any stiffness
        for (let q = 0; q < 3; q++) { const f = q === 0 ? gx : q === 1 ? gy : gz; v[a + q] = (v[a + q] + dt * (f - w2 * (x[a + q] - t[a + q]))) * den; p[a + q] = x[a + q] + v[a + q] * dt; }
      }
      for (let it = 0; it < 4; it++) for (let j = 1; j < m; j++) {
        const a = (o + j) * 3, b = a - 3; let dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2]; const l = Math.hypot(dx, dy, dz) || 1e-9, e = (l - len[o + j]) / l, wa = j === 1 ? 1 : .62, wb = j === 1 ? 0 : .38;
        p[a] -= dx * e * wa; p[a + 1] -= dy * e * wa; p[a + 2] -= dz * e * wa; p[b] += dx * e * wb; p[b + 1] += dy * e * wb; p[b + 2] += dz * e * wb;
        if (j > 1) {   // bending: a lock may curve, but not fold up on itself
          const c = a - 6; dx = p[a] - p[c]; dy = p[a + 1] - p[c + 1]; dz = p[a + 2] - p[c + 2]; const L = this.span[o + j], q = Math.hypot(dx, dy, dz) || 1e-9;
          if (q < L * .985) { const f = (L * .985 - q) / q * .8, u = j === 2 ? 1 : .7, w = j === 2 ? 0 : .3; p[a] += dx * f * u; p[a + 1] += dy * f * u; p[a + 2] += dz * f * u; p[c] -= dx * f * w; p[c + 1] -= dy * f * w; p[c + 2] -= dz * f * w; }
        }
        // collision in head space
        const X = p[a] - H[12], Y = p[a + 1] - H[13], Z = p[a + 2] - H[14], lx = H[0] * X + H[1] * Y + H[2] * Z, ly = H[4] * X + H[5] * Y + H[6] * Z, lz = H[8] * X + H[9] * Y + H[10] * Z;
        const d = free ? 0 : this.dist(lx, ly, lz) - gap[o + j]; if (d < 0) { const T = this.tmp, r = Math.min(-d, .012); p[a] += (H[0] * T[0] + H[4] * T[1] + H[8] * T[2]) * r; p[a + 1] += (H[1] * T[0] + H[5] * T[1] + H[9] * T[2]) * r; p[a + 2] += (H[2] * T[0] + H[6] * T[1] + H[10] * T[2]) * r; }
      }
      for (let j = 1; j < m; j++) { const a = (o + j) * 3, b = a - 3, dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], dz = p[a + 2] - p[b + 2], l = Math.hypot(dx, dy, dz) || 1e-9, L = len[o + j], e = l > L * 1.03 ? L * 1.03 / l : l < L * .9 ? L * .9 / l : 1; if (e !== 1) { p[a] = p[b] + dx * e; p[a + 1] = p[b + 1] + dy * e; p[a + 2] = p[b + 2] + dz * e; } }
      let off = 0, sp = 0;
      for (let j = 1; j < m; j++) { const a = (o + j) * 3; for (let q = 0; q < 3; q++) { let u = (p[a + q] - x[a + q]) / dt; u = u > 12 ? 12 : u < -12 ? -12 : u; v[a + q] = u; x[a + q] = p[a + q]; } off = Math.max(off, Math.abs(x[a] - t[a]) + Math.abs(x[a + 1] - t[a + 1]) + Math.abs(x[a + 2] - t[a + 2])); sp = Math.max(sp, Math.abs(v[a]) + Math.abs(v[a + 1]) + Math.abs(v[a + 2])); en = Math.max(en, Math.abs(x[a] - t[a]) + Math.abs(x[a + 1] - t[a + 1]) + Math.abs(x[a + 2] - t[a + 2]) + .02 * (Math.abs(v[a]) + Math.abs(v[a + 1]) + Math.abs(v[a + 2]))); }
      fast = Math.max(fast, sp);
      if (Math.abs(gx) + Math.abs(gy) + Math.abs(gz) > 2 || off < .0008) this.stuck[i] = 0; else if (sp < .06 || free) this.stuck[i] += dt;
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
