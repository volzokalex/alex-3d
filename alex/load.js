// Reads the packed data files (build/10_pack.py): base64 -> deflate -> differences -> typed arrays. Works from file://, nothing is fetched.
const Load = {
  bytes(s) { if (typeof s !== 'string') return s.buffer || s; if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a.buffer; },
  inflate(s) { return new Response(new Blob([Load.bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); },
  /** A pause for the picture when more than ms have passed since the last one: const rest = Load.rest(); ... if (rest.due()) await rest.now(); */
  rest(ms = 4) { let t = performance.now(); return { due: () => performance.now() - t > ms, now: () => new Promise(r => setTimeout(() => { t = performance.now(); r(); })) }; },
  /** Like inflate, in small pieces while he already moves. */
  async gently(s) { const N = 65536, rest = Load.rest(), parts = []; for (let i = 0; i < s.length; i += N) { parts.push(Load.bytes(s.slice(i, i + N))); if (rest.due()) await rest.now(); } return new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); },
  /** All arrays of one file: { name: typed array }. */
  async arrays(d) {
    const z = new Uint8Array(await Load.inflate(d.z)), out = {}, K = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array }; d.z = null;
    for (const [name, [type, c, n, delta, at]] of Object.entries(d.arrays)) {
      const a = out[name] = new K[type](n * c), s = a.BYTES_PER_ELEMENT; if (!delta) { a.set(z.subarray(at, at + n * c)); continue; }
      for (let k = 0; k < c; k++) { const o = at + k * n * s; let v = 0, j = k;
        if (s === 1) for (let i = 0; i < n; i++, j += c) a[j] = v = v + z[o + i] & 255;
        else if (s === 2) for (let i = 0; i < n; i++, j += c) { const u = z[o + i] | z[o + n + i] << 8; a[j] = v = v + (u >>> 1 ^ -(u & 1)) | 0; }
        else for (let i = 0; i < n; i++, j += c) { const u = z[o + i] | z[o + n + i] << 8 | z[o + 2 * n + i] << 16 | z[o + 3 * n + i] << 24; a[j] = v = v + (u >>> 1 ^ -(u & 1)) | 0; } }
    }
    return out;
  },
  /** Long strings marked with ~ inside small files. */
  async small(o) { await Promise.all(Object.keys(o).map(async k => { const v = o[k]; if (typeof v === 'string' && v[0] === '~') o[k] = new Uint8Array(await Load.inflate(v.slice(1))); else if (v && typeof v === 'object' && !Array.isArray(v)) await Load.small(v); })); return o; },
  positions(q, lo, hi) { const p = new Float32Array(q.length); for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) p[i + k] = lo[k] + q[i + k] / 65535 * (hi[k] - lo[k]); return p; },
  /** Triangles joined over cells of s metres: { a triangle list on the same points }. Points of one cell and one bone become one of them. keep: points on the seams of the texture stay, so nothing opens there. */
  coarse(p, ix, bones, s, keep) {
    const n = p.length / 3, to = new Uint32Array(n), size = Load.table(n * 2), head = new Int32Array(size).fill(-1), next = new Int32Array(n), X = new Int32Array(n), Y = new Int32Array(n), Z = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const x = X[i] = Math.floor(p[i * 3] / s), y = Y[i] = Math.floor(p[i * 3 + 1] / s), z = Z[i] = Math.floor(p[i * 3 + 2] / s); if (keep && keep[i]) { to[i] = i; continue; }
      const h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0 & size - 1; let j = head[h]; while (j >= 0 && (X[j] !== x || Y[j] !== y || Z[j] !== z || bones[j * 4] !== bones[i * 4] || keep && keep.chart[j] !== keep.chart[i])) j = next[j]; if (j < 0) { next[i] = head[h]; head[h] = i; j = i; } to[i] = j; }
    const out = new ix.constructor(ix.length); let o = 0; for (let i = 0; i < ix.length; i += 3) { const a = to[ix[i]], b = to[ix[i + 1]], c = to[ix[i + 2]]; if (a !== b && b !== c && a !== c) { out[o++] = a; out[o++] = b; out[o++] = c; } } return out.subarray(0, o);
  },
  /** Places of a hash table for n entries: a power of two. */
  table(n) { return 1 << Math.max(8, Math.ceil(Math.log2(n))); },
  /** Points that must not move: the ones on an open edge or a texture seam. chart: number of the connected piece a point belongs to. */
  seams(p, ix) {
    const n = p.length / 3, up = new Uint32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) up[i] = i; for (let i = 0; i < ix.length; i += 3) { const a = root(ix[i]), b = root(ix[i + 1]); if (b !== a) up[b] = a; const c = root(ix[i + 2]); if (c !== a) up[c] = a; }
    const keep = new Uint8Array(n), size = Load.table(ix.length), a = new Int32Array(size).fill(-1), b = new Int32Array(size), c = new Uint8Array(size); keep.chart = up; for (let i = 0; i < n; i++) up[i] = root(i);
    for (let i = 0; i < ix.length; i++) { const u = ix[i], v = ix[i % 3 === 2 ? i - 2 : i + 1], lo = Math.min(u, v), hi = Math.max(u, v); let h = (Math.imul(lo, 73856093) ^ Math.imul(hi, 19349663)) >>> 0 & size - 1; while (a[h] >= 0 && (a[h] !== lo || b[h] !== hi)) h = h + 1 & size - 1; a[h] = lo; b[h] = hi; c[h]++; }
    for (let h = 0; h < size; h++) if (a[h] >= 0 && c[h] === 1) keep[a[h]] = keep[b[h]] = 1; return keep;
  },
  /** All triangle lists one after the other in one buffer; which part is drawn is a matter of the draw range. */
  levels(g, bones, far, cast, ground) {
    const p = g.attributes.position.array, ix = g.index.array, l = [ix, Load.coarse(p, ix, bones, far, Load.seams(p, ix)), Load.coarse(p, ix, bones, cast)]; if (BOOT.lite) l.push(Load.coarse(p, l[2], bones, ground));   // phones: a pixel of the outline on the floor covers 12 mm of him, and it is blurred
    const all = new ix.constructor(l.reduce((s, a) => s + a.length, 0)), at = {}; let o = 0;
    ['full', 'far', 'cast', 'floor'].slice(0, l.length).forEach((k, i) => { all.set(l[i], o); at[k] = [o, l[i].length]; o += l[i].length; }); g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(...at.full); return at;
  },
  /** Once a buffer is on the GPU its copy in memory is dropped. */
  free(g) { g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) if (a) a.onUpload(function () { this.array = null; }); }
};
if (window.Slim) Slim.hook(Load);   // slim set, added by build/slim/slim.cjs
