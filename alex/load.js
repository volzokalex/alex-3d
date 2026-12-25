// Reads the packed data files (build/10_pack.py): base64 -> deflate -> differences -> typed arrays. Works from file://, nothing is fetched.
const Load = {
  bytes(s) { if (typeof s !== 'string') return s.buffer || s; if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a.buffer; },
  inflate(s) { return new Response(new Blob([Load.bytes(s)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); },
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
  /** Once a buffer is on the GPU its copy in memory is dropped. */
  free(g) { g.computeBoundingSphere(); for (const a of [...Object.values(g.attributes), g.index]) if (a) a.onUpload(function () { this.array = null; }); }
};
