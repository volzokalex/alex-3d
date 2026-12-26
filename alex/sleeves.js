// Rounds the elbows of the jacket. The scanned sleeve hangs flat, 8 cm behind the joint, with a ridge down its back; when the arm bends, the ridge becomes a sharp corner.
// Loaded between rig.js and viewer.js. Works on the arrays of the body while they are unpacked and on the skinning text of the shader; the data files and rig.js stay as they are. ?sleeves=0 shows them unchanged.
class Sleeves {
  static SET = { up: .105, down: .085,        // metres above and below the elbow over which the sleeve turns
    reach: .17, ring: 40, along: .032,        // half length of the rounded part; how far it is evened out around the arm (degrees) and along it (metres)
    round: 1, soft: .7 };                    // share of the ridge that is taken away; share of plain linear bending, which pulls the outside of a bent elbow in
  static fix(d, a, rig) {
    const id = Object.fromEntries(rig.bones.map((b, i) => [b.name, i])), S = Sleeves.SET, n = a.b.length / 4, step = [0, 1, 2].map(k => (d.hi[k] - d.lo[k]) / 65535), pos = i => [0, 1, 2].map(c => d.lo[c] + a.p[i * 3 + c] * step[c]);
    const sub = (p, q) => p.map((v, i) => v - q[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = p => { const l = Math.hypot(...p) || 1; return p.map(v => v / l); }, ease = t => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t);
    const moved = new Map(); let most = 0;
    for (const k of ['L', 'R']) {
      const U = id['upper' + k], F = id['fore' + k], E = rig.bones[F].at, u = unit(sub(rig.bones[id['hand' + k]].at, rig.bones[U].at)), x = unit(cross(u, [0, 0, 1])), y = cross(u, x), list = [];
      for (let i = 0; i < n; i++) {
        let ju = -1, jf = -1, sum = 0; for (let j = 0; j < 4; j++) { const w = a.w[i * 4 + j]; if (!w) continue; if (a.b[i * 4 + j] === U) { ju = j; sum += w; } else if (a.b[i * 4 + j] === F) { jf = j; sum += w; } } if (sum < 8) continue;
        const p = sub(pos(i), E), s = dot(p, u); if (Math.abs(s) < S.reach + .04 && sum > 200) list.push({ i, s, x: dot(p, x), y: dot(p, y), w: ease((sum - 200) / 50) });
        if (s < -S.up || s > S.down) continue; const t = ease((s + S.up) / (S.up + S.down));
        for (const [j, set] of [[ju, v => ju = v], [jf, v => jf = v]]) if (j < 0) for (let m = 0; m < 4; m++) if (!a.w[i * 4 + m] && m !== ju && m !== jf) { set(m); break; } if (ju < 0 || jf < 0) continue;
        const f = Math.round(sum * t); a.b[i * 4 + ju] = U; a.b[i * 4 + jf] = F; a.w[i * 4 + ju] = sum - f; a.w[i * 4 + jf] = f;
      }
      // radius of the sleeve over length and angle, around its own middle line; the difference between a coarse and a fine average is the ridge
      const A = 72, B = 56, L = S.reach + .04, bin = s => Math.max(0, Math.min(B - 1.001, (s + L) / (2 * L) * (B - 1))), box = Array.from({ length: B }, () => [9, -9, 9, -9]);
      for (const v of list) { const b = box[Math.round(bin(v.s))]; b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); }
      const mid = box.map((_, j) => { let sx = 0, sy = 0, m = 0; box.forEach((b, q) => { if (b[1] < b[0]) return; const g = Math.exp(-((q - j) ** 2) / 18); sx += g * (b[0] + b[1]) / 2; sy += g * (b[2] + b[3]) / 2; m += g; }); return [sx / m, sy / m]; }), centre = s => { const f = bin(s), j = f | 0, t = f - j; return [0, 1].map(c => mid[j][c] * (1 - t) + mid[j + 1][c] * t); };
      const R = new Float64Array(A * B), W = new Float64Array(A * B); for (const v of list) { const c = centre(v.s); v.dx = v.x - c[0]; v.dy = v.y - c[1]; v.r = Math.hypot(v.dx, v.dy); v.f = (Math.atan2(v.dy, v.dx) / (2 * Math.PI) + 1) % 1 * A; const o = Math.round(bin(v.s)) * A + Math.round(v.f) % A; R[o] += v.r; W[o]++; }
      const blur = (sa, sb) => { let r = R, w = W; for (const [sig, rows] of [[sa, 0], [sb, 1]]) { const r2 = new Float64Array(A * B), w2 = new Float64Array(A * B), h = Math.ceil(sig * 2.5); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) for (let q = -h; q <= h; q++) { const jj = rows ? j + q : j; if (jj < 0 || jj >= B) continue; const o = jj * A + (rows ? i : (i + q + A * 4) % A), g = Math.exp(-q * q / (2 * sig * sig)); r2[j * A + i] += g * r[o]; w2[j * A + i] += g * w[o]; } r = r2; w = w2; } return r.map((v, i) => v / (w[i] || 1)); };
      const cell = 2 * L / (B - 1), fine = blur(1, .004 / cell), flat = blur(S.ring / (360 / A), S.along / cell), diff = flat.map((v, i) => v - fine[i]);
      for (const v of list) { const w = v.w * S.round * ease((S.reach - Math.abs(v.s)) / .07); if (!w || v.r < .01) continue; const f = bin(v.s), j = f | 0, t = f - j, i0 = v.f | 0, g = v.f - i0, i1 = (i0 + 1) % A, at = q => diff[q * A + i0 % A] * (1 - g) + diff[q * A + i1] * g, e = w * (at(j) * (1 - t) + at(j + 1) * t); most = Math.max(most, Math.abs(e)); moved.set(v.i, x.map((_, c) => (x[c] * v.dx + y[c] * v.dy) / v.r * e)); }
    }
    // the cloth takes the new slope: every stored normal turns as its surface turned
    const key = i => a.p[i * 3] + a.p[i * 3 + 1] * 65536 + a.p[i * 3 + 2] * 4294967296, old = new Map(), now = new Map(), add = (m, q, v) => { const o = m.get(q); if (o) for (let c = 0; c < 3; c++) o[c] += v[c]; else m.set(q, [...v]); };
    for (let f = 0; f < a.i.length; f += 3) { const t = [a.i[f], a.i[f + 1], a.i[f + 2]]; if (!t.some(i => moved.has(i))) continue; const P = t.map(pos), Q = P.map((p, j) => { const m = moved.get(t[j]); return m ? p.map((v, c) => v + m[c]) : p; }), n0 = cross(sub(P[1], P[0]), sub(P[2], P[0])), n1 = cross(sub(Q[1], Q[0]), sub(Q[2], Q[0])); for (const i of t) { add(old, key(i), n0); add(now, key(i), n1); } }
    for (const i of moved.keys()) { const g = old.get(key(i)), h = now.get(key(i)); if (!g) continue; const p = unit(g), q = unit(h), c = cross(p, q), e = dot(p, q); if (e < -.5) continue; const m = [0, 1, 2].map(j => a.n[i * 3 + j]), cm = cross(c, m), k = dot(c, m) / (1 + e), r = unit([0, 1, 2].map(j => m[j] * e + cm[j] + c[j] * k)); for (let j = 0; j < 3; j++) a.n[i * 3 + j] = Math.round(r[j] * 32767); }
    for (const [i, m] of moved) for (let c = 0; c < 3; c++) a.p[i * 3 + c] = Math.max(0, Math.min(65535, Math.round(a.p[i * 3 + c] + m[c] / step[c])));
    Sleeves.report = moved.size + ' vertices, at most ' + (most * 1000).toFixed(1) + ' mm';
  }
  /** Adds the elbows to the part of the skinning that treats the armpits: partly linear bending where upper arm and forearm meet. */
  static shader(text, id) {
    const mark = 'return p; }\n', at = text.lastIndexOf(mark); if (at < 0) return text;
    return text.slice(0, at) + ['L', 'R'].map(k => `{ float a = 0., b = 0.; for (int j = 0; j < 4; j++) { if (k[j] == ${id['upper' + k]}) a += bw[j]; if (k[j] == ${id['fore' + k]}) b += bw[j]; } float e = 4. * a * b; if (e > .02) { vec3 l = vec3(0.); for (int j = 0; j < 4; j++) l += bw[j] * dqP(dq[k[j] * 2], dq[k[j] * 2 + 1], v); p = mix(p, l, e * ${Sleeves.SET.soft.toFixed(2)}); } } `).join('') + text.slice(at);
  }
}
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('sleeves') !== '0') {
  const arrays = Load.arrays, head = Rig.prototype.head;
  Load.arrays = async d => { const a = await arrays(d); if (d === DATA.body && a.b && !d.sleeves) Sleeves.fix(d, a, DATA.rig); return a; };
  Rig.prototype.head = function () { return Sleeves.shader(head.call(this), this.id); };
}
