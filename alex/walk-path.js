// Where he can walk: simple footprints of the things on the floor, a distance field over them and a way around them.
// Shapes: { poly: [[x, z], ...] } convex, { a: [x, z], b: [x, z], r } rod or leg, { c: [x, z], r } round. Optional pad: metres that are added to the distance (a cable needs less room than a table).
class WalkMap {
  static SET = { body: .335, bound: typeof Room !== 'undefined' ? Room.bound : 3.2, cell: .06 };   // metres: half his width with hanging arms; how far from the middle the floor is lit; grid
  /** dock: a place inside the furniture with one way in and out: { x, z, facing, gate: [x, z] }. */
  constructor(shapes, opt = {}) {
    const S = { ...WalkMap.SET, ...opt }; this.S = S; this.shapes = shapes; this.packs = WalkMap.packs(shapes); this.dock = opt.dock || null; const n = this.n = Math.ceil(2 * S.bound / S.cell) + 1, F = this.F = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = this.dist(this.at(i), this.at(j));
    // only what can be reached from the gate counts as free
    const seen = this.open = new Uint8Array(n * n), g = this.dock ? this.dock.gate : [0, -1.5], q = [this.cell(...this.closest(g[0], g[1], k => F[k] >= S.body))]; seen[q[0]] = 1;
    while (q.length) { const k = q.pop(), i = k % n, j = (k / n) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, m = y * n + x; if (x < 0 || y < 0 || x >= n || y >= n || seen[m] || F[m] < S.body) continue; seen[m] = 1; q.push(m); } }
  }
  at(i) { return i * this.S.cell - this.S.bound; }
  cell(x, z) { const n = this.n, f = v => Math.max(0, Math.min(n - 1, Math.round((v + this.S.bound) / this.S.cell))); return f(z) * n + f(x); }
  /** Distance to the nearest thing or to the end of the floor, metres. */
  dist(x, z) {
    let d = this.S.bound + this.S.body - Math.hypot(x, z);
    for (const P of this.packs) { if (Math.hypot(x - P.x, z - P.z) - P.r > d) continue; for (const s of P.list) {
      let e; if (s.poly) { let out = 1e9, inside = true; const p = s.poly; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const ax = p[k][0], az = p[k][1], bx = p[i][0] - ax, bz = p[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))); out = Math.min(out, Math.hypot(x - ax - bx * t, z - az - bz * t)); if (((x - ax) * bz - (z - az) * bx) * (s.turn || (s.turn = WalkMap.turn(p))) > 0) inside = false; } e = inside ? -out : out; }
      else { const a = s.a || s.c, b = s.b || a, bx = b[0] - a[0], bz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * bx + (z - a[1]) * bz) / (bx * bx + bz * bz || 1))); e = Math.hypot(x - a[0] - bx * t, z - a[1] - bz * t) - s.r; }
      e += s.pad || 0; if (e < d) d = e;
    } } return d;
  }
  /** Shapes that lie together, with a circle round each pack: what is far away is not asked one by one. */
  static packs(shapes) {
    const pts = s => s.poly || (s.a ? [s.a, s.b] : [s.c]), out = [], by = new Map(); for (const s of shapes) { const p = pts(s), x = p.reduce((a, q) => a + q[0], 0) / p.length, z = p.reduce((a, q) => a + q[1], 0) / p.length, k = Math.round(x / .8) + ' ' + Math.round(z / .8); if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
    for (const list of by.values()) { const all = list.flatMap(pts), x = all.reduce((a, q) => a + q[0], 0) / all.length, z = all.reduce((a, q) => a + q[1], 0) / all.length; out.push({ x, z, r: Math.max(...list.flatMap(s => pts(s).map(q => Math.hypot(q[0] - x, q[1] - z) + (s.r || 0)))), list }); } return out;
  }
  static turn(p) { let a = 0; for (let i = 0, k = p.length - 1; i < p.length; k = i++) a += p[k][0] * p[i][1] - p[i][0] * p[k][1]; return Math.sign(a) || 1; }
  closest(x, z, ok) { const n = this.n; let b = -1, m = 1e9; for (let k = 0; k < n * n; k++) if (ok(k)) { const d = (this.at(k % n) - x) ** 2 + (this.at((k / n) | 0) - z) ** 2; if (d < m) { m = d; b = k; } } return b < 0 ? [x, z] : [this.at(b % n), this.at((b / n) | 0)]; }
  free(x, z) { return this.dist(x, z) >= this.S.body - .012 && this.open[this.cell(x, z)] === 1; }
  /** How far the floor is free from a point in a direction, up to max. edge: the end of the lit floor stops him, not a thing; out: how straight he goes over it. */
  along(x, z, dx, dz, max) { const S = this.S, o = this.ray || (this.ray = { free: 0, edge: false, out: 0 }); o.free = max; o.edge = false; for (let t = .06; t <= max; t += .06) { const X = x + dx * t, Z = z + dz * t; if (this.dist(X, Z) >= S.body - .03) continue; const l = Math.hypot(X, Z); o.free = t - .06; o.edge = l > S.bound; o.out = (dx * X + dz * Z) / l; break; } return o; }
  /** First free floor behind the things in this direction, or null. */
  beyond(x, z, dx, dz, from) { for (let t = from + .12; t < 2 * this.S.bound; t += .06) { const X = x + dx * t, Z = z + dz * t; if (Math.hypot(X, Z) > this.S.bound) return null; if (this.free(X, Z) && !this.inDock(X, Z) && this.free(X + dx * .1, Z + dz * .1)) return [X, Z]; } return null; }
  /** The point itself, or the nearest one where he can stand. */
  nearest(x, z) { return this.free(x, z) ? [x, z] : this.closest(x, z, k => this.open[k] === 1); }
  inDock(x, z) { const d = this.dock; return !!d && Math.hypot(x - d.x, z - d.z) < d.reach; }
  sight(a, b, r = this.S.body - .015) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / .04); for (let i = 0; i <= n; i++) if (this.dist(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < r) return false; return true; }
  /** Points of the way from a to b, both included; null when there is none. */
  route(a, b) {
    if (this.sight(a, b)) return [a, b];
    const n = this.n, F = this.F, s = this.cell(...this.nearest(...a)), t = this.cell(...b), G = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), heap = [[0, s]], tx = t % n, ty = (t / n) | 0; G[s] = 0;
    const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
    while (heap.length) { const k = pop()[1]; if (done[k]) continue; done[k] = 1; if (k === t) break; const i = k % n, j = (k / n) | 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { if (!x && !y || i + x < 0 || j + y < 0 || i + x >= n || j + y >= n) continue; const m = (j + y) * n + i + x; if (!this.open[m] || done[m]) continue; const c = G[k] + Math.hypot(x, y) * (1 + .8 * Math.max(0, 1 - (F[m] - this.S.body) / .15)); if (c < G[m]) { G[m] = c; from[m] = k; push([c + Math.hypot(i + x - tx, j + y - ty), m]); } } }
    if (from[t] < 0 && s !== t) return null; let p = [b]; for (let k = from[t]; k >= 0; k = from[k]) p.unshift([this.at(k % n), this.at((k / n) | 0)]); p[0] = a;
    const o = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = p.length - 1; while (j > i + 1 && !this.sight(p[i], p[j])) j--; o.push(p[j]); i = j; } p = o;   // pulled tight
    for (let r = 0; r < 3; r++) { const c = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const m = (u, v, w) => [u[0] + (v[0] - u[0]) * w, u[1] + (v[1] - u[1]) * w], x = m(p[i], p[i - 1], .25), y = m(p[i], p[i + 1], .25); if (this.sight(x, y, this.S.body - .05)) c.push(x, y); else c.push(p[i]); } c.push(p[p.length - 1]); p = c; } return p;   // corners rounded
  }
  /** Footprints of the studio, read from its layout. paths: ways of the cables, [[x, y, z], ...] each. */
  static studio(Layout, Furniture, spots, paths = []) {
    const out = [], t = Furniture.TABLE, b = Furniture.BOX, box = o => ({ poly: [[o.x0, o.z0], [o.x1, o.z0], [o.x1, o.z1], [o.x0, o.z1]] }); out.push(box(t), box(b));
    for (const id in spots) { const s = spots[id], d = Layout.DEVICES[id], m = Layout.place(s.at, s.face, s.tilt); out.push({ poly: [[-d.w / 2, 0], [d.w / 2, 0], [d.w / 2, -d.d], [-d.w / 2, -d.d]].map(([x, z]) => { const p = m.point([x, 0, z]); return [p[0], p[2]]; }) }); }
    for (const [A, B, r] of Furniture.rods(spots)) out.push({ a: [A[0], A[2]], b: [B[0], B[2]], r, pad: Math.max(A[1], B[1]) < .12 ? .12 : 0 });   // flat feet of the stands: the shoulders may pass over them
    for (const p of paths) for (let i = 1; i < p.length; i++) out.push({ a: [p[i - 1][0], p[i - 1][2]], b: [p[i][0], p[i][2]], r: .01, pad: .16 });
    if (typeof Room !== 'undefined') out.push(...Room.shapes()); return out;
  }
}
if (typeof module !== 'undefined') module.exports = { WalkMap };
