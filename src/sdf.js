// Signed-distance helpers and a sparse surface-nets mesher.
// All character parts are sculpted as distance functions and meshed at load time.
(function () {
  const { abs, sqrt, min, max, floor } = Math;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };

  function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
    x = (x - cx) / rx; y = (y - cy) / ry; z = (z - cz) / rz;
    const k0 = sqrt(x * x + y * y + z * z);
    if (k0 < 1e-4) return -min(rx, ry, rz);
    const a = x / rx, b = y / ry, c = z / rz;
    return k0 * (k0 - 1) / sqrt(a * a + b * b + c * c);
  }
  function ellipse(x, z, rx, rz) {
    x /= rx; z /= rz;
    const k0 = sqrt(x * x + z * z);
    if (k0 < 1e-4) return -min(rx, rz);
    const a = x / rx, c = z / rz;
    return k0 * (k0 - 1) / sqrt(a * a + c * c);
  }
  // Tapered capsule
  function capsule(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const px = x - ax, py = y - ay, pz = z - az;
    const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    const ex = px - dx * h, ey = py - dy * h, ez = pz - dz * h;
    return sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * h);
  }
  // Catmull-Rom interpolation of a table [[key, v0, v1...], ...]; writes into out
  function profile(tab, y, out) {
    const n = tab.length;
    if (y <= tab[0][0]) { for (let c = 1; c < tab[0].length; c++) out[c - 1] = tab[0][c]; return out; }
    if (y >= tab[n - 1][0]) { for (let c = 1; c < tab[0].length; c++) out[c - 1] = tab[n - 1][c]; return out; }
    let i = 0; while (tab[i + 1][0] < y) i++;
    const p1 = tab[i], p2 = tab[i + 1], p0 = tab[max(i - 1, 0)], p3 = tab[min(i + 2, n - 1)];
    const h = p2[0] - p1[0], t = (y - p1[0]) / h, t2 = t * t, t3 = t2 * t;
    for (let c = 1; c < p1.length; c++) {
      const m1 = (p2[c] - p0[c]) / (p2[0] - p0[0] || 1) * h, m2 = (p3[c] - p1[c]) / (p3[0] - p1[0] || 1) * h;
      out[c - 1] = (2 * t3 - 3 * t2 + 1) * p1[c] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[c] + (t3 - t2) * m2;
    }
    return out;
  }

  // Value noise, range -1..1
  const P = new Float32Array(4096); let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 4096; i++) P[i] = rnd() * 2 - 1;
  const hash = (i, j, k) => P[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 7 & 4095];
  function noise(x, y, z) {
    const i = floor(x), j = floor(y), k = floor(z);
    let u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    return mix(
      mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
      mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
  }

  // Mesh the zero level of f inside [lo, hi]. Coarse blocks far from the surface are skipped.
  function mesh(f, lo, hi, cell) {
    const B = 4;
    const n = [0, 1, 2].map(a => Math.ceil((hi[a] - lo[a]) / cell / B) * B + 1);
    const [nx, ny, nz] = n, sy = nx, sz = nx * ny;
    const g = new Float32Array(nx * ny * nz).fill(1);
    const done = new Uint8Array(nx * ny * nz);
    const reach = cell * B * 0.87 * 1.7 + 0.006;
    const active = [];
    for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
      const d = f(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell);
      const near = abs(d) < reach;
      if (near) active.push(i, j, k);
      for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
        const q = i + a + (j + b) * sy + (k + c) * sz;
        if (done[q]) continue;
        if (near) { g[q] = f(lo[0] + (i + a) * cell, lo[1] + (j + b) * cell, lo[2] + (k + c) * cell); done[q] = 1; }
        else g[q] = d;
      }
    }
    const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
    const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
    const edges = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    const cells = [];
    for (let t = 0; t < active.length; t += 3)
      for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
        const i = active[t] + a, j = active[t + 1] + b, k = active[t + 2] + c, q = i + j * sy + k * sz;
        let m = 0; for (let e = 0; e < 8; e++) if (g[q + corner[e]] < 0) m |= 1 << e;
        if (m === 0 || m === 255) continue;
        let x = 0, y = 0, z = 0, cnt = 0;
        for (let e = 0; e < 24; e += 2) {
          const p = edges[e], r = edges[e + 1], gp = g[q + corner[p]], gr = g[q + corner[r]];
          if (gp < 0 === gr < 0) continue;
          const s = gp / (gp - gr);
          x += mix(p & 1, r & 1, s); y += mix(p >> 1 & 1, r >> 1 & 1, s); z += mix(p >> 2, r >> 2, s); cnt++;
        }
        vid[q] = pos.length / 3;
        pos.push(lo[0] + (i + x / cnt) * cell, lo[1] + (j + y / cnt) * cell, lo[2] + (k + z / cnt) * cell);
        cells.push(i, j, k);
      }
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    };
    for (let t = 0; t < cells.length; t += 3) {
      const i = cells[t], j = cells[t + 1], k = cells[t + 2], q = i + j * sy + k * sz, s = g[q] < 0;
      if (j > 0 && k > 0 && s !== g[q + 1] < 0) quad(vid[q], vid[q - sy], vid[q - sy - sz], vid[q - sz], s);
      if (i > 0 && k > 0 && s !== g[q + sy] < 0) quad(vid[q], vid[q - sz], vid[q - sz - 1], vid[q - 1], s);
      if (i > 0 && j > 0 && s !== g[q + sz] < 0) quad(vid[q], vid[q - 1], vid[q - 1 - sy], vid[q - sy], s);
    }
    // Snap vertices to the true surface and take normals from the field
    const V = pos.length / 3, nor = new Float32Array(V * 3), e = cell * 0.35;
    for (let v = 0; v < V; v++) {
      const o = v * 3; let x = pos[o], y = pos[o + 1], z = pos[o + 2], a, b, c, l;
      for (let it = 0; it < 2; it++) {
        a = f(x + e, y, z) - f(x - e, y, z); b = f(x, y + e, z) - f(x, y - e, z); c = f(x, y, z + e) - f(x, y, z - e);
        l = sqrt(a * a + b * b + c * c) || 1;
        if (it) break;
        const s = clamp(f(x, y, z) / max(l / (2 * e), 0.4), -cell * 0.5, cell * 0.5) / l;
        x -= a * s; y -= b * s; z -= c * s;
      }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      nor[o] = a / l; nor[o + 1] = b / l; nor[o + 2] = c / l;
    }
    return { pos: new Float32Array(pos), nor, idx: new Uint32Array(idx) };
  }
  window.SDF = { clamp, mix, smooth, smin, smax, ellipsoid, ellipse, capsule, profile, noise, mesh, rnd };
})();
