// The light set for phones: reads lite/*.bin made by tools/lite.cjs and hands the same DATA to the viewer as the full files do. Used only when BOOT.lite is set. Loaded after sound.js and before sleeves.js.
const Lite = {
  K: { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array },
  /** File -> tree; pictures become Blobs, packed arrays stay packed until they are needed. */
  tree(buf) { const n = new DataView(buf).getUint32(0, true), at = 4 + n, fill = o => { for (const k in o) { const v = o[k]; if (!v || typeof v !== 'object') continue; if (v.$) { const [p, l, kind] = v.$; o[k] = kind === 'z' ? new Uint8Array(buf, at + p, l) : new Blob([new Uint8Array(buf, at + p, l)], { type: kind }); } else if (!Array.isArray(v)) fill(v); } return o; }; return fill(JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)))); },
  async arrays(d) {
    const z = new Uint8Array(await new Response(new Blob([d.z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), out = {}; d.z = null;
    for (const [name, [type, c, n, , at]] of Object.entries(d.arrays)) { const a = out[name] = new Lite.K[type](n * c), s = a.BYTES_PER_ELEMENT;
      for (let k = 0; k < c; k++) { const o = at + k * n * s; let v = 0, j = k; if (s === 1) for (let i = 0; i < n; i++, j += c) a[j] = v = v + z[o + i] & 255; else if (s === 2) for (let i = 0; i < n; i++, j += c) { const u = z[o + i] | z[o + n + i] << 8; a[j] = v = v + (u >>> 1 ^ -(u & 1)) | 0; } else for (let i = 0; i < n; i++, j += c) { const u = z[o + i] | z[o + n + i] << 8 | z[o + 2 * n + i] << 16 | z[o + 3 * n + i] << 24; a[j] = v = v + (u >>> 1 ^ -(u & 1)) | 0; } } }
    return out;
  },
  async small(buf) { const d = Lite.tree(buf), l = d.lists; if (l) { delete d.lists; for (const [k, a] of Object.entries(await Lite.arrays(l))) { const p = k.split('.'), last = p.pop(), s = l.step[k]; let o = d; for (const q of p) o = o[q] = o[q] || {}; o[last] = s ? Float32Array.from(a, v => v * s) : a; } } return d; },
  /** Middle lines of the ribbons -> the arrays strands() expects. */
  hair(d, a) {
    const n = d.ribbons, M = d.points, C = M / 2, V = n * M, o = { ...a, p: new Uint16Array(V * 3), n: new Int8Array(V * 3), g: new Int8Array(V * 3), gi: new Uint8Array(V * 4), gw: new Uint8Array(V * 4), arc: new Uint16Array(V), t: new Uint16Array(V * 2), c: new Uint8Array(V * 3) }, size = [0, 1, 2].map(k => (d.hi[k] - d.lo[k]) / 65535), q = new Float32Array(C * 3), ct = Math.cos(d.tilt), st = Math.sin(d.tilt);
    for (let r = 0; r < n; r++) {
      for (let k = 0; k < 3; k++) { let v = q[k] = a.first[r * 3 + k]; for (let j = 1; j < C; j++) q[j * 3 + k] = v += a.st[(r * (C - 1) + j - 1) * 3 + k] * 8; }
      for (let j = 0; j < C; j++) {
        const u = Math.max(0, j - 1) * 3, w = Math.min(C - 1, j + 1) * 3; let gx = (q[w] - q[u]) * size[0], gy = (q[w + 1] - q[u + 1]) * size[1], gz = (q[w + 2] - q[u + 2]) * size[2]; const gl = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1); gx *= gl; gy *= gl; gz *= gl;
        const i = r * C + j; let x = a.nm[i * 2] / 126, y = a.nm[i * 2 + 1] / 126, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const e = x; x = (1 - Math.abs(y)) * (e < 0 ? -1 : 1); y = (1 - Math.abs(e)) * (y < 0 ? -1 : 1); } const nl = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= nl; y *= nl; z *= nl;
        let sx = gy * z - gz * y, sy = gz * x - gx * z, sz = gx * y - gy * x; const sl = 1 / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1); sx *= sl; sy *= sl; sz *= sl; const wide = a.wd[i] * .008 / 255, f = j / (C - 1);
        for (let e = 0; e < 2; e++) { const v = r * M + j * 2 + e, h = e - .5, tl = e ? st : -st; o.p[v * 3] = q[j * 3] + sx * wide * h / size[0]; o.p[v * 3 + 1] = q[j * 3 + 1] + sy * wide * h / size[1]; o.p[v * 3 + 2] = q[j * 3 + 2] + sz * wide * h / size[2];
          o.n[v * 3] = (x * ct + sx * tl) * 127; o.n[v * 3 + 1] = (y * ct + sy * tl) * 127; o.n[v * 3 + 2] = (z * ct + sz * tl) * 127; o.g[v * 3] = gx * 127; o.g[v * 3 + 1] = gy * 127; o.g[v * 3 + 2] = gz * 127;
          for (let k = 0; k < 3; k++) { o.gi[v * 4 + k] = a.gi[r * 3 + k]; o.c[v * 3 + k] = a.c[r * 6 + k] * (1 - f) + a.c[r * 6 + 3 + k] * f; } o.gi[v * 4 + 3] = a.wd[i]; for (let k = 0; k < 4; k++) o.gw[v * 4 + k] = a.gw[r * 4 + k]; o.arc[v] = a.arc[r * 2] * (1 - f) + a.arc[r * 2 + 1] * f; o.t[v * 2] = a.t[r * 4 + e]; o.t[v * 2 + 1] = a.t[r * 4 + 2] * (1 - f) + a.t[r * 4 + 3] * f; }
      }
    }
    o.pattern = new Uint8Array((C - 1) * 6); for (let j = 0; j < C - 1; j++) o.pattern.set([j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2], j * 6); for (const k of ['first', 'st', 'nm', 'wd']) delete o[k]; return o;
  },
  /** One triangle with the material of a part: the phone compiles its shader while the real part is still loading. */
  stub(name) { const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==', raw = { p: new Uint16Array(9), n: new Int16Array(9), t: new Uint16Array(6), r: new Uint8Array(3), i: new Uint32Array([0, 1, 2]), b: new Uint8Array(12), w: new Uint8Array(12) }; if (name !== 'body') raw.u = new Uint8Array(3); if (name === 'head') raw.cloth = new Uint8Array(3); return { lite: true, raw, lo: [0, 0, 0], hi: [1, 1, 1], map: px, bump: px }; },
  /** Called before the viewer starts: small parts are complete, the large ones may still be on their way. */
  async start() {
    const B = BOOT.bins;
    for (const n of ['body', 'head', 'face', 'hair', 'shoeL', 'shoeR']) DATA[n] = B[n].then(b => { const d = Lite.tree(b); d.lite = true; return DATA[n] = d; });
    await Promise.all(['eyes', 'glasses', 'hands'].map(async n => { DATA[n] = await Lite.small(await B[n]); DATA[n].lite = true; })); DATA.handskin = URL.createObjectURL(DATA.hands.skinPicture); BOOT.bins = null;
  },
  /** Loops: decoded, found to the sample with the stored piece of the original, cut out. */
  cut(ctx, b, f, pad) {
    const k = b.sampleRate / 44100, s = atob(f.ref), n = s.length / 2, ref = new Float32Array(n), x = b.getChannelData(0), y = b.getChannelData(b.numberOfChannels - 1), at0 = f.at + pad, R = 5000, get = v => { v *= k; const i = v | 0, t = v - i; return (x[i] + y[i]) * (1 - t) + ((x[i + 1] || 0) + (y[i + 1] || 0)) * t; }; for (let i = 0; i < n; i++) { const v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; ref[i] = v > 32767 ? v - 65536 : v; }
    const w = new Float32Array(n + 2 * R); for (let i = 0; i < w.length; i++) w[i] = get(Math.max(0, at0 - R + i)); let best = -1e30, shift = 0; const score = (d, step) => { let c = 0, e = 1e-9; for (let i = 0; i < n; i += step) { const v = w[i + d]; c += ref[i] * v; e += v * v; } return c / Math.sqrt(e); };
    for (let d = 0; d < 2 * R; d++) { const c = score(d, 4); if (c > best) { best = c; shift = d; } } best = -1e30; const near = shift; for (let d = Math.max(0, near - 8); d <= Math.min(2 * R, near + 8); d++) { const c = score(d, 1); if (c > best) { best = c; shift = d; } }
    if (Lite.shift === undefined) Lite.shift = shift; else if (Math.abs(shift - Lite.shift) <= 2) shift = Lite.shift;   // the drums come first and are exact; the slow waves of the bass can be off by a sample
    let e = 0; for (const v of ref) e += v * v; Lite.found = { ...Lite.found, [f.name]: [shift - R, +(best / Math.sqrt(e)).toFixed(3)] }; const N = Math.round(f.samples * k), start = Math.round((pad + shift - R) * k), out = ctx.createBuffer(b.numberOfChannels, N, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) { const v = b.getChannelData(c), F = Math.min(512, start); out.copyToChannel(v.subarray(start, start + N), c); const o = out.getChannelData(c); for (let i = 0; i < F; i++) { const t = (i + 1) / F; o[N - F + i] = o[N - F + i] * (1 - t) + v[start - F + i] * t; } } return out;   // the last 12 ms pass into the sound before the first sample, so the seam has no step
  }
};
if (BOOT.lite) { const full = Load.arrays, small = Load.small; Load.arrays = async d => d.raw ? d.raw : d.lite ? (d.points ? Lite.hair(d, await Lite.arrays(d)) : Lite.arrays(d)) : full(d); Load.small = async o => o && o.lite ? o : small(o); }
if (BOOT.lite || BOOT.web) Ember.prototype.load = async function () {   // a computer on a web address gets lite/sound-web (192 kbit/s) instead of the lossless files
  const from = BOOT.lite ? 'lite/sound' : 'lite/sound-web', get = async f => { const r = await fetch(`${from}/${f}?v=${BOOT.v}`); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
  await Promise.race([BOOT.whenReady, new Promise(r => setTimeout(r, 8000))]);   // the gear first, then the sound
  const M = this.meta = await (await get('index.json')).json(); this.bar = M.barSeconds; this.beat = this.bar / 4; this.step = this.beat / 4; this.length = 16 * this.bar; if (!this.ctx) return;
  for (const n of ['groove', 'bass', 'chords', 'speech', 'sung']) try {
    const b = await (await get(n + '.m4a')).arrayBuffer(), full = await new Promise((ok, no) => { const p = this.ctx.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); }), buf = Lite.cut(this.ctx, full, { ...M.files[n], name: n }, M.pad); this.env[n] = this.envelope(buf); this.buf[n] = buf; this.settle();
  } catch (e) { this.failed.add(n); console.error(`EMBER: "${n}" cannot be played`, e); this.settle(); }
};
