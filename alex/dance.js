// He dances: motion taken from video (dance-1.js .. dance-4.js), kept in beats, not in seconds, and locked to the clock of the music.
// Works on top of walk.js: the dance writes the same channels (Walk.D: pelvis, 14 joints, pitch and lift of the feet) and the same prints (Walk.foot), the bones are composed by Walk. While nobody dances nothing here runs.
// A planted foot is locked to the floor in the world. When he is steered, or a dance begins, the prints of the dance move away from the locked ones; the difference goes only while a foot is in the air: in its own step, or in a small extra one on the half beat.
class Dance {
  static SET = {
    bpm: 130, blend: .50, out: .60,          // beats per minute without sound; seconds to blend in and out
    follow: 7, most: .18,                    // how fast the dance catches up with the beat, 1/s; share by which it may run faster or slower for that
    fix: { near: .035, yaw: .16, far: .085, turn: .42, time: .30, lift: .040, soon: 1.1 },   // extra steps: allowed offset right after a start (for soon seconds) and later, metres and radians; seconds, metres
    turn: 1.15, move: .42, fast: 1.35,       // radians per second a travelling dance turns; m/s the others move by steps; share with Shift
    look: .95, wide: .30                     // metres ahead he looks for things in the way; room he likes to keep
  };
  static BALL = [[.13737, .13068], [.13621, -.09488]];   // from the ankle to the ball of the foot: metres, and the angle against the print (left, right)
  constructor(walker, P) {
    this.W = walker; this.P = P; this.w = walker.walk; this.clips = {}; this.on = null; this.phi = 0; this.dir = null; this.G = [0, 0, 0]; this.tidy = null; const w = this.w, me = this, N = this.N = w.NO;
    this.O = new Float64Array(N); this.x0 = new Float64Array(N); this.v0 = new Float64Array(N); this.v = new Float64Array(N); this.kn = [0, 0]; this.kx = [0, 0]; this.fwd = w.leg.map(l => Float64Array.from(l.fwd)); this.feet = [0, 1].map(() => ({ mode: 'hold', lock: [0, 0, 0], land: [0, 0, 0], e: [0, 0, 0], e0: [0, 0, 0], e1: [0, 0], t: 0, T: 1, at: [0, 0, 0], up: 0 })); this.c = new Float64Array(58); this.onchange = null;
    const up = w.update, ev = w.evaluate, steer = w.steer, to = w.walkTo, stop = w.stop, grabbed = walker.grabbed;
    w.update = dt => { if (me.on) me.step(dt); else { if (me.tidy) me.tidying(dt); me.ease(dt); up.call(w, dt); } };
    w.evaluate = (u, O) => { ev.call(w, u, O); const t = me.tidy; if (t && t.k !== null) O[4 + Walk.J * 3 + 2 + t.k] += t.up; return O; };
    w.steer = (x, z, fast) => { me.dir = x || z ? [x, z, !!fast] : null; if (!me.on) steer.call(w, x, z, fast); };
    w.walkTo = (...a) => { if (me.on) me.stop(true); me.dir = null; return to.apply(w, a); }; w.stop = () => { me.dir = null; if (!me.on) stop.call(w); };   // a key let go before the dance is not remembered after it
   
    const L = P.limbs, limit = L && L.limit; if (limit) L.limit = (k, loose, dt) => limit.call(L, k, loose || !!me.on, dt);   // the clips keep the ranges of limbs.js themselves; what is left (an arm whipping past the head) is corrected gently, never by a jump
    const drive = walker.steer; walker.steer = (x, z, fast) => { if (me.on && !x && !z) { me.dir = null; walker.held = null; walker.down = walker.aimed = false; walker.idle = 0; return; } drive.call(walker, x, z, fast); };   // let go near the gear: he goes on dancing there, he is not called back to his place
    // legs that cross: Walk looks at the shins only and pushes the knees at once; here shoes, shins and knees keep apart by their drawn widths, softly
    const guard = w.guard; this.push = [0, 1].map(() => new Float64Array(6)); w.guard = () => { if (me.on || me.tidy) return me.apart(w.dt || 0); let more = false; if (me.left) { me.left = false; for (let k = 0; k < 2; k++) if (me.push[k][2]) { w.leg[k].out += me.push[k][2]; more = true; } } return guard.call(w) || more; };
    walker.grabbed = () => { if (me.on) me.stop(true); grabbed.call(walker); };
  }
  /** After a dance the knees go back to their usual side, not at once. */
  ease(dt) { const e = Math.exp(-dt * 7); this.left = !this.tidy; for (let k = 0; k < 2; k++) { if (this.kn[k]) { this.kn[k] = Math.abs(this.kn[k]) < 1e-3 ? 0 : this.kn[k] * e; this.knee(k); } if (!this.tidy) { const p = this.push[k]; p[2] = Math.abs(p[2]) < 1e-3 ? 0 : p[2] * e; p[0] = p[1] = p[3] = p[4] = p[5] = 0; } } }
  knee(k) { const s = Math.sin(this.kn[k]), e = Math.cos(this.kn[k]), L = this.w.leg[k], b = this.fwd[k]; L.fwd[0] = b[0] * e + b[2] * s; L.fwd[1] = b[1]; L.fwd[2] = -b[0] * s + b[2] * e; }
  // ------------------------------------------------ legs
  /** Middles of the drawn trousers and shoes along a leg. Thigh and shin: share along the bone, metres forwards, half width. Shoe: metres along it, to the outside, half width. */
  static LEG = [[[.66, .005, .086], [.80, .006, .081], [.92, .005, .077]], [[0, 0, .072], [.14, -.014, .069], [.28, -.020, .067], [.42, -.020, .067], [.56, -.020, .066], [.70, -.016, .064], [.84, -.012, .062], [.96, -.004, .060]], [[-.03, 0, .049], [.03, 0, .052], [.09, .010, .053], [.15, .012, .052], [.20, .010, .046]]];
  points(k, o) {
    const w = this.w, L = w.leg[k], P = w.P, Q = w.Q, v = this.pv || (this.pv = new Float64Array(4)), q = this.pq || (this.pq = new Float64Array(4)), sd = k ? -1 : 1; let n = 0;
    for (let b = 0; b < 3; b++) { const i = b ? b > 1 ? L.ft : L.sh : L.th, j = b ? L.ft : L.sh, a = i * 3, z = j * 3; for (let e = 0; e < 4; e++) q[e] = Q[i * 4 + e]; for (const [t, f, r] of Dance.LEG[b]) { if (b < 2) { Walk.rot(v, q, 0, 0, f); for (let e = 0; e < 3; e++) o[n + e] = P[a + e] + (P[z + e] - P[a + e]) * t + v[e]; } else { Walk.rot(v, q, L.dir[0] * t + L.dir[1] * sd * f, -.055, L.dir[1] * t - L.dir[0] * sd * f); for (let e = 0; e < 3; e++) o[n + e] = P[a + e] + v[e]; } o[n + 3] = r; o[n + 4] = b ? b > 1 ? 1 : t : t - 1; n += 5; } }
  }
  /** Shoes, shins and knees never go through each other: a foot in the air goes round the other leg, knees give way, a foot on the floor stays. The clips themselves are free of it; this is for the changes between dances, the beginning and the end. */
  apart(dt) {
    const w = this.w, A = this.pa || (this.pa = [new Float64Array(80), new Float64Array(80)]), S = this.push, t = this.tidy, on = !!this.on, free = k => on ? this.feet[k].mode !== 'hold' : !!t && t.k === k, fr = [free(0), free(1)], W = [[0, 0, 0], [0, 0, 0]], gap = .010;
    for (let it = 0; it < 4; it++) {
      if (it) for (let k = 0; k < 2; k++) { const L = w.leg[k]; w.limb(k); } this.points(0, A[0]); this.points(1, A[1]); let s = 0, x = 0, y = 0, z = 0, d = 0, ta = 0, tb = 0; const [a, b] = A;
      for (let i = 0; i < 80; i += 5) for (let j = 0; j < 80; j += 5) { const X = a[i] - b[j], Y = a[i + 1] - b[j + 1], Z = a[i + 2] - b[j + 2], R = a[i + 3] + b[j + 3] + gap, l2 = X * X + Y * Y + Z * Z; if (l2 >= R * R || i < 10 && j < 10) continue; const l = Math.sqrt(l2) + 1e-6, n = R - l, g = n * n; s += g; d += g * n; x += g * X / l; z += g * Z / l; ta += g * a[i + 4]; tb += g * b[j + 4]; }
      if (s < 1e-9) break; d /= s; ta /= s; tb /= s; const l = Math.hypot(x, z) || 1e-9; x /= l; z /= l; const T = [ta, tb], m = Math.min(.04, d * 1.15);
      for (let k = 0; k < 2; k++) {
        const L = w.leg[k], sg = k ? -1 : 1, sh = fr[k] ? fr[1 - k] ? .5 : 1 : 0, foot = m * sh * Math.max(0, Math.min(1, T[k])), P = w.P, h = L.th * 3, q = L.sh * 3, f = L.ft * 3; if (foot) { W[k][0] += x * sg * foot; W[k][1] += z * sg * foot; L.A[0] += x * sg * foot; L.A[2] += z * sg * foot; }
        // the knee goes round the line from hip to ankle, to the side where there is room
        const ux = P[f] - P[h], uy = P[f + 1] - P[h + 1], uz = P[f + 2] - P[h + 2], u2 = ux * ux + uy * uy + uz * uz, kx = P[q] - P[h], ky = P[q + 1] - P[h + 1], kz = P[q + 2] - P[h + 2], c = (kx * ux + ky * uy + kz * uz) / u2, rx = kx - ux * c, ry = ky - uy * c, rz = kz - uz * c, r2 = rx * rx + ry * ry + rz * rz, l1 = Math.sqrt(u2), gx = (uy * rz - uz * ry) / l1, gz = (ux * ry - uy * rx) / l1, want = m * (sh ? .5 : fr[1 - k] ? .5 : 1) * (1 - Math.min(1, Math.abs(T[k])) * .8), e = want * sg * (x * gx + z * gz) / (r2 + .004);
        W[k][2] = Math.max(-.7, Math.min(.7, W[k][2] + (k ? e : -e))); L.out = W[k][2];
      }
    }
    // the answer follows softly, a foot that has come down keeps its place (see landing in step)
    for (let k = 0; k < 2; k++) { const o = S[k], L = w.leg[k], v = 38, e = Math.exp(-v * dt); L.A[0] -= W[k][0]; L.A[2] -= W[k][1]; for (let i = 0; i < 3; i++) { const X = o[i] - W[k][i], q = o[i + 3] + v * X; o[i] = W[k][i] + (X + q * dt) * e; o[i + 3] = (o[i + 3] - v * q * dt) * e; if (Math.abs(o[i]) < 1e-5 && Math.abs(o[i + 3]) < 1e-4) o[i] = o[i + 3] = 0; } L.A[0] += o[0]; L.A[2] += o[1]; L.out = o[2]; w.limb(k); } return false;
  }
  /** The way of a foot that is about to move: where it would run into the other shoe it goes round it in one bow, and it never comes down on it. at(u, o): its place without the bow at the share u of the way, and the other foot's. Returns [bow x, z, landing x, z]. */
  round(at) {
    const N = 8, B = Dance.BALL, p = [], q = [0, 0, 0], r = [0, 0, 0], need = .138; for (let i = 0; i <= N; i++) { at(i / N, q, r); p.push([...q, ...r]); }
    const clear = (i, x, z) => { const P = p[i]; let m = 9; for (const [f, g] of [[-.02, 0], [.06, 0], [.14, 0], [.18, 0]]) for (const h of [-.02, .06, .14, .18]) { const a = P[2] + this.away, b = P[5] + (this.away > 0 ? -.095 : .131); m = Math.min(m, Math.hypot(P[0] + x + Math.sin(a) * f - P[3] - Math.sin(b) * h, P[1] + z + Math.cos(a) * f - P[4] - Math.cos(b) * h)); } return m - need; };
    let lx = 0, lz = 0; for (let i = 0; i < 8; i++) { const c = clear(N, lx, lz); if (c >= 0) break; const P = p[N], X = P[0] + lx - P[3], Z = P[1] + lz - P[4], l = Math.hypot(X, Z) || 1; lx += X / l * (.004 - c); lz += Z / l * (.004 - c); }
    const dx = p[N][0] + lx - p[0][0], dz = p[N][1] + lz - p[0][1], l = Math.hypot(dx, dz), P = p[N >> 1]; let nx = l > .05 ? -dz / l : P[0] - P[3], nz = l > .05 ? dx / l : P[1] - P[4]; { const n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n; }
    const ok = a => { let m = 9; for (let i = 1; i < N; i++) { const u = i / N, s = Math.sin(Math.PI * u) ** 2, v = Walk.S(u); m = Math.min(m, clear(i, nx * a * s + lx * v, nz * a * s + lz * v)); } return m; }; let best = 0, most = ok(0); if (most < 0) {   // round on the foot's own side, as people do: the other way the legs would have to wind round each other
      const y = this.on ? this.G[2] + this.c[3] : this.w.D[3], own = (this.away > 0 ? 1 : -1) * (nx * Math.cos(y) - nz * Math.sin(y)) >= 0 ? 1 : -1; for (const [sg, n] of [[own, 16], [-own, 10]]) { for (let i = 1; i <= n && most < 0; i++) { const c = ok(sg * i * .02); if (c > most + .004) { most = c; best = sg * i * .02; } } if (most >= -.02) break; }
    } return [nx * best, nz * best, lx, lz];
  }
  // ------------------------------------------------ data
  static async unpack(d) {
    const z = new Uint8Array(await Load.inflate(d.z)), n = d.beats * d.q, C = d.scale.length, X = new Float32Array(n * C); for (let c = 0; c < C; c++) { let v = 0; const o = c * n * 2; for (let i = 0; i < n; i++) { const u = z[o + i] | z[o + n + i] << 8; v += u >>> 1 ^ -(u & 1); X[i * C + c] = v * d.scale[c]; } }
    const on = [new Uint8Array(n), new Uint8Array(n)], o = C * n * 2; for (let i = 0; i < n; i++) { on[0][i] = z[o + i] & 1; on[1][i] = z[o + i] >> 1 & 1; } return { n, q: d.q, beats: d.beats, C, X, on, D: d.way, mid: d.mid, travel: !!d.travel, grip: d.grip || 0 };
  }
  async add(id, d) { this.clips[id] = await Dance.unpack(d); }
  /** The turn from b to a, both rotation vectors at o, written to r: the short way round. */
  delta(a, b, o, r) { const t = this.qa; Walk.exp(t[0], -b[o], -b[o + 1], -b[o + 2]); Walk.exp(t[1], a[o], a[o + 1], a[o + 2]); Walk.log(Walk.mul(t[2], t[0], t[1]), r, o); }
  /** Channels at the beat p: 46 of the body, then per foot x, z, yaw, pitch, lift, knee. The way of one round is added past the end. */
  sample(K, p, c) {
    const { n, q, C, X, D } = K, x = p * q, i = Math.floor(x), f = x - i, f2 = f * f, f3 = f2 * f, w = [-.5 * f3 + f2 - .5 * f, 1.5 * f3 - 2.5 * f2 + 1, -1.5 * f3 + 2 * f2 + .5 * f, .5 * f3 - .5 * f2]; c.fill(0);
    for (let j = 0; j < 4; j++) { const m = i - 1 + j, r = Math.floor(m / n), o = (m - r * n) * C, g = w[j]; for (let k = 0; k < C; k++) c[k] += X[o + k] * g; if (r) { const a = r * D[0] * g, b = r * D[1] * g; c[0] += a; c[2] += b; c[46] += a; c[47] += b; c[52] += a; c[53] += b; } } const t = this.qa || (this.qa = [0, 0, 0, 0].map(() => new Float64Array(4))); for (let j = 0; j < Walk.J; j++) { const o = 4 + j * 3, m = j * 4; t[0][0] = K.mid[m]; t[0][1] = K.mid[m + 1]; t[0][2] = K.mid[m + 2]; t[0][3] = K.mid[m + 3]; Walk.mul(t[2], t[0], Walk.exp(t[1], c[o], c[o + 1], c[o + 2])); Walk.log(t[2], c, o); } return c;
  }
  stands(K, k, p) { const n = K.n, i = Math.floor(p * K.q + 1e-6); return K.on[k][(i % n + n) % n] && K.on[k][((i + 1) % n + n) % n]; }
  /** Beats until foot k comes down again. */
  until(K, k, p) { for (let i = 0; i < K.n; i++) if (this.stands(K, k, p + i / K.q)) return i / K.q; return 1; }
  // ------------------------------------------------ orders
  get can() { const W = this.W, w = this.w; return W.state === 'walk' && !W.resume && !W.homing && !(W.map.inDock(w.D[0], w.D[2]) || w.out); }
  /** The beat that will be heard when this picture is on the screen, or null in silence. */
  beat() { const b = this.P.heard(); return b === null ? null : b + .02 / this.spb; }
  /** Starts a dance, or goes over to another one. false: not here (at the gear, on the way home), or its data is not there yet. */
  start(id) {
    const K = this.clips[id], w = this.w, D = w.D, S = Dance.SET; if (!K || !this.can) return false; if (this.on === id) return true; const fresh = !this.on, b = this.beat();
    if (fresh) { if (w.state !== 'stand') { w.live(w.u); const s = w.s; for (let k = 0; k < 2; k++) { const L = w.leg[k], A = L.A, F = w.foot[k]; F[0] = A[0]; F[1] = A[2]; F[2] = L.yaw; w.contact[k] || (this.feet[k].air = true); this.flat(k, D); } if (w.mode === 'steer') this.dir = [Math.sin(w.way), Math.cos(w.way), w.pace > Walk.SET.speed]; } w.state = 'stand'; w.mode = 'idle'; w.path = w.goal = null; w.u = 0; this.tidy = null; if (b === null) this.phi = 0; this.free = 0; }
    const now = b === null ? fresh ? 0 : this.phi : b; this.phi = ((now % 4) + 4) % 4; this.on = id; this.age = 0; this.Tr = S.blend; const c = this.sample(K, this.phi, this.c), G = this.G; if (fresh) this.face = G[2] = D[3];
    { const s = Math.sin(G[2]), e = Math.cos(G[2]); G[0] = D[0] - (c[0] * e + c[2] * s); G[1] = D[2] - (-c[0] * s + c[2] * e); }
    this.pose(c); for (let i = 0; i < this.N; i++) { let d = D[i] - this.O[i]; if (i === 3) d = Walk.wrap(d); this.x0[i] = d; this.v0[i] = Math.max(-6, Math.min(6, w.V[i])); } for (let j = 0; j < Walk.J; j++) this.delta(D, this.O, 4 + j * 3, this.x0); for (let k = 0; k < 2; k++) this.kx[k] = this.kn[k] - c[46 + k * 6 + 5];
    for (let k = 0; k < 2; k++) { const f = this.feet[k], F = w.foot[k], t = this.target(c, k); for (let i = 0; i < 3; i++) { f.lock[i] = f.at[i] = F[i]; f.land[i] = c[46 + k * 6 + i]; f.e[i] = i === 2 ? Walk.wrap(F[2] - t[2]) : F[i] - t[i]; } const air = f.air || D[4 + Walk.J * 3 + 2 + k] > .006; f.air = false; f.up = 0; f.mode = 'hold'; if (air) this.lift(f, .26, 0); else if (!this.stands(K, k, this.phi)) this.swing(f, K, k); }
    this.hold = 0; if (this.onchange) this.onchange(id); return true;
  }
  /** Pitch and lift that belong to the ankle as it is now, for a foot that was on its way in a step. */
  flat(k, D) { const w = this.w, L = w.leg[k], o = 4 + Walk.J * 3; w.ankleRaw = null; const F = w.foot[k], s = w.sole; Walk.edge(L, L.p, L.p < 0, s); F[0] -= L.dx * s.f; F[1] -= L.dz * s.f; D[o + k] = L.p > 0 ? L.p < .08 ? Math.sqrt(L.p * .32) : L.p + .08 : L.p; D[o + 2 + k] = Math.max(0, L.A[1] - s.y); w.land[k] = 1; }
  /** Ends the dance: Walk takes the pose over with its speed. now: another order follows at once, so the feet are not set side by side. */
  stop(now = false) {
    if (!this.on) return; const w = this.w, K = this.clips[this.on]; this.on = null; w.state = 'stand'; w.mode = 'idle'; w.u = 0; w.v = 0; w.sc = w.sv = 0; w.loose = w.lv = 0; w.age = 1; w.Tr = 0; w.arms = w.fresh = false; const [L, R] = w.foot; R[2] = L[2] + Walk.wrap(R[2] - L[2]); const y = w.phi[2] = (L[2] + R[2]) / 2, c = Math.cos(y), n = Math.sin(y), mx = (L[0] + R[0]) / 2, mz = (L[1] + R[1]) / 2; w.phi[0] = mx - w.fx * c - w.fz * n; w.phi[1] = mz + w.fx * n - w.fz * c; w.D[3] = y + Walk.wrap(w.D[3] - y); for (let i = 0; i < this.N; i++) w.V[i] = Math.max(-7, Math.min(7, w.V[i])); for (const i of [48, 49]) w.V[i] = Math.max(w.V[i], -6 * w.D[i]); w.seam(Dance.SET.out);   // a foot just above the floor does not swing through it
    this.tidy = now ? null : { k: null, t: 0, wait: .12, up: 0, n: 0 }; const d = this.dir; if (d && !now) { this.tidy = null; w.steer(...d); } this.W.idle = 0; if (this.onchange) this.onchange(null);
  }
  /** After a dance the feet come back under him, one after the other. */
  tidying(dt) {
    const w = this.w, t = this.tidy; if (w.state !== 'stand' || w.mode !== 'idle') { this.tidy = null; return; } this.W.idle = 0; if (t.wait > 0) { t.wait -= dt; return; }
    if (t.k === null) { let most = 0; const G = [[0, 0, 0], [0, 0, 0]]; for (let k = 0; k < 2; k++) { w.print(w.phi, k, Walk.SET.width[0], G[k]); const F = w.foot[k], e = Math.hypot(F[0] - G[k][0], F[1] - G[k][1]) + .25 * Math.abs(Walk.wrap(F[2] - G[k][2])); if (e > Math.max(most, .025)) { most = e; t.k = k; } } if (t.k === null || t.n > 3) { this.tidy = null; return; } t.n++; t.t = 0; t.from = [...w.foot[t.k]]; t.to = G[t.k]; t.T = .30 + .25 * Math.min(1, most / .4); this.away = t.k ? -.095 : .131; const F = w.foot[t.k], O = w.foot[1 - t.k]; t.b = this.round((u, q, o) => { const s = Walk.S(u); for (let i = 0; i < 2; i++) q[i] = t.from[i] + (t.to[i] - t.from[i]) * s; q[2] = t.from[2] + Walk.wrap(t.to[2] - t.from[2]) * s; for (let i = 0; i < 3; i++) o[i] = O[i]; }); t.to = [t.to[0] + t.b[2], t.to[1] + t.b[3], t.to[2]]; }
    t.t += dt; const x = Math.min(1, t.t / t.T), s = Walk.S(x), F = w.foot[t.k], h = Math.sin(Math.PI * x); for (let i = 0; i < 2; i++) F[i] = t.from[i] + (t.to[i] - t.from[i]) * s; F[2] = t.from[2] + Walk.wrap(t.to[2] - t.from[2]) * s; F[0] += t.b[0] * h * h; F[1] += t.b[1] * h * h; t.up = .038 * h * h; if (x >= 1) { t.k = null; t.up = 0; t.wait = .04; }
  }
  // ------------------------------------------------ one moment
  /** The channels c of the dance as a pose in the world: O. */
  pose(c) { const O = this.O, G = this.G, s = Math.sin(G[2]), e = Math.cos(G[2]); O[0] = G[0] + c[0] * e + c[2] * s; O[1] = c[1]; O[2] = G[1] - c[0] * s + c[2] * e; O[3] = G[2] + c[3]; for (let i = 4; i < 46; i++) O[i] = c[i]; O[46] = this.pitch(c[49]); O[47] = this.pitch(c[55]); O[48] = Math.max(0, c[50]); O[49] = Math.max(0, c[56]); return O; }
  pitch(p) { return p > 0 ? p < .08 ? Math.sqrt(p * .32) : p + .08 : p; }   // Walk.ankle sets a heel down softly, this undoes it
  target(c, k) { const G = this.G, o = 46 + k * 6, s = Math.sin(G[2]), e = Math.cos(G[2]), t = this.tg || (this.tg = [0, 0, 0]); t[0] = G[0] + c[o] * e + c[o + 1] * s; t[1] = G[1] - c[o] * s + c[o + 1] * e; t[2] = G[2] + c[o + 2]; return t; }
  swing(f, K, k) { f.mode = 'swing'; f.t = 0; f.T = Math.max(.08, this.until(K, k, this.phi) * this.spb * .92); for (let i = 0; i < 3; i++) f.e0[i] = f.e[i]; f.e1[0] = f.e1[1] = 0; f.high = 0; this.bow(f, K, k); const d = Math.hypot(f.e[0], f.e[1]) + (f.b ? 2 * Math.hypot(f.b[0], f.b[1]) : 0); if (d > .05 && d / f.T > 1.5) this.lift(f, Math.max(.24, Math.min(.45, d / 1.5)), .03); }   // too far for the rest of this step: an own one
  lift(f, T, high, x = 0, z = 0) { f.mode = 'fix'; f.t = 0; f.T = T; f.high = high; for (let i = 0; i < 3; i++) f.e0[i] = f.e[i]; f.e1[0] = x; f.e1[1] = z; this.bow(f, this.clips[this.on], this.feet.indexOf(f)); }
  /** Only when the feet are not where the clip has them: the clip's own steps are clear. */
  bow(f, K, k) {
    const h = this.feet[1 - k]; f.b = null; if (Math.hypot(f.e[0], f.e[1]) + Math.hypot(h.e[0], h.e[1]) + .2 * Math.abs(f.e[2]) + .2 * Math.abs(h.e[2]) < .01) return; const c = this.c2 || (this.c2 = new Float64Array(58)), G = this.G; this.away = k ? -.095 : .131; const own = this.tg ? [...this.tg] : null;
    const r = this.round((u, q, o) => { this.sample(K, (this.phi + u * f.T / this.spb) % K.beats, c); const wrap = this.phi + u * f.T / this.spb >= K.beats, s = Math.sin(G[2]), e = Math.cos(G[2]), D = wrap ? K.D : [0, 0], v = 1 - Walk.S(u), t = this.target(c, k); q[0] = t[0] + D[0] * e + D[1] * s + f.e0[0] * v + f.e1[0] * (1 - v); q[1] = t[1] - D[0] * s + D[1] * e + f.e0[1] * v + f.e1[1] * (1 - v); q[2] = t[2] + f.e0[2] * v; if (h.mode === 'hold') { o[0] = h.at[0]; o[1] = h.at[1]; o[2] = h.at[2]; } else { const g = this.target(c, 1 - k); o[0] = g[0] + D[0] * e + D[1] * s + h.e[0] * v; o[1] = g[1] - D[0] * s + D[1] * e + h.e[1] * v; o[2] = g[2] + h.e[2] * v; } });
    if (own) for (let i = 0; i < 3; i++) this.tg[i] = own[i]; if (r.some(v => v)) { f.b = r; f.e1[0] += r[2]; f.e1[1] += r[3]; }
  }
  get spb() { const s = this.P.sound; return s && s.beat || 60 / Dance.SET.bpm; }
  step(dt) {
    const S = Dance.SET, w = this.w, K = this.clips[this.on], N = this.N, D = w.D, V = w.V, G = this.G, c = this.c, b = this.beat(); this.W.idle = this.W.still = 0; w.t += dt; this.age += dt; w.dy = w.ln = 0; w.fy = NaN; { const e = Math.exp(-dt * 6); w.lean *= e; w.bent *= e; }
    // the clock: the phase in the bar is the phase of the music, reached without a jump
    let r = 1; if (b !== null) { const e = ((b - this.phi + 2) % 4 + 4) % 4 - 2; this.late = e; const far = Math.max(0, Math.abs(e) - .25) * 4; r += Math.max(-Math.min(.8, S.most + far), Math.min(S.most + far, e * S.follow * this.spb)); }
    this.phi += dt / this.spb * r; if (this.phi >= K.beats) { this.phi -= K.beats; const s = Math.sin(G[2]), e = Math.cos(G[2]); G[0] += K.D[0] * e + K.D[1] * s; G[1] += -K.D[0] * s + K.D[1] * e; for (const f of this.feet) { f.land[0] -= K.D[0]; f.land[1] -= K.D[1]; } }
    const q0 = c[0], q2 = c[2]; this.sample(K, this.phi, c); this.lead(K, dt, c); this.pose(c);
    const a = this.age / this.Tr, tv = Math.min(this.Tr, .35), f0 = Walk.fade(a), g = tv * Walk.glide(this.age / tv); const old = this.old || (this.old = new Float64Array(N)); old.set(D); for (let i = 0; i < N; i++) { const add = this.x0[i] * f0 + this.v0[i] * g; if (i < 4 || i > 45) D[i] = this.O[i] + add; else this.v[i] = add; } for (let j = 0; j < Walk.J; j++) { const o = 4 + j * 3, t = this.qa; Walk.exp(t[0], this.O[o], this.O[o + 1], this.O[o + 2]); Walk.exp(t[1], this.v[o], this.v[o + 1], this.v[o + 2]); Walk.log(Walk.mul(t[2], t[0], t[1]), D, o); this.delta(D, old, o, V); } for (let i = 0; i < N; i++) V[i] = (i < 4 || i > 45 ? D[i] - old[i] : V[i]) / dt;
    // feet
    const half = (this.phi * 2) % 1, early = this.age < S.fix.soon, busy = this.feet.map(f => f.mode !== 'hold');
    for (let k = 0; k < 2; k++) {
      const f = this.feet[k], o = 46 + k * 6, t = this.target(c, k), on = this.stands(K, k, this.phi), A = f.at; f.up = 0;
      if (f.mode === 'hold' && !on) { this.swing(f, K, k); busy[k] = true; }
      if (f.mode === 'hold') {
        const B = Dance.BALL[k], y = f.lock[2] + B[1]; A[2] = f.lock[2] + c[o + 2] - f.land[2]; A[0] = f.lock[0] + B[0] * (Math.sin(y) - Math.sin(A[2] + B[1])); A[1] = f.lock[1] + B[0] * (Math.cos(y) - Math.cos(A[2] + B[1]));   // a foot that stands only turns, and only on its ball
         f.e[0] = A[0] - t[0]; f.e[1] = A[1] - t[1]; f.e[2] = Walk.wrap(A[2] - t[2]);
        const l = Math.hypot(f.e[0], f.e[1]), n = Math.abs(f.e[2]), F = S.fix, far = l / (early ? F.near : F.far) + 0 > 1 || n > (early ? F.yaw : F.turn), h = this.feet[1 - k], l2 = Math.hypot(h.e[0], h.e[1]) + .25 * Math.abs(h.e[2]);
        if (far && !busy[1 - k] && this.until2(K, k) > .5 && (early || half < .3 || l > .16) && l + .25 * n >= l2 * .999) { this.lift(f, F.time, F.lift * Math.min(1, .45 + l * 4), (this.vx || 0) * .22, (this.vz || 0) * .22); busy[k] = true; }
      }
      if (f.mode !== 'hold') {
        f.t += dt; const x = Math.min(1, f.t / f.T), v = 1 - Walk.S(x), h = Math.sin(Math.PI * x); for (let i = 0; i < 3; i++) f.e[i] = f.e0[i] * v + (i < 2 ? f.e1[i] * (1 - v) : 0); A[0] = t[0] + f.e[0]; A[1] = t[1] + f.e[1]; A[2] = t[2] + f.e[2]; f.up = f.high * h * h; if (f.b) { A[0] += f.b[0] * h * h; A[1] += f.b[1] * h * h; }
        if (f.mode === 'swing' ? on : x >= 1) { if (on) { f.mode = 'hold'; const p = this.push[k]; A[0] += p[0]; A[1] += p[1]; p[0] = p[1] = p[3] = p[4] = 0; for (let i = 0; i < 3; i++) { f.lock[i] = A[i]; f.land[i] = c[o + i]; } } else this.swing(f, K, k); }
      }
      const F = w.foot[k]; F[0] = A[0]; F[1] = A[1]; F[2] = A[2]; w.land[k] = 1; w.contact[k] = f.mode === 'hold' ? 1 : 0;
      this.kn[k] = c[o + 5] + this.kx[k] * f0; this.knee(k);
    }
    const d0 = D[48], d1 = D[49]; D[48] = Math.max(0, D[48]) + this.feet[0].up; D[49] = Math.max(0, D[49]) + this.feet[1].up; { const e = Math.exp(-dt * 6); w.head *= e; w.hv = 0; w.nod *= e; w.nv = 0; w.hg *= e; w.lead = 0; w.k *= e; w.loose *= e; } w.phi[0] = D[0]; w.phi[1] = D[2]; w.phi[2] = D[3]; w.dt = dt; w.compose(); w.dt = 0; D[48] = d0; D[49] = d1;
    if (K.grip) for (const l of Object.values(this.W.rig.loose)) l.want = Math.max(l.want, Math.min(K.grip, this.age));
  }
  /** Beats until the dance itself lifts foot k. */
  until2(K, k) { for (let i = 0; i < K.q * 2; i++) if (!this.stands(K, k, this.phi + i / K.q)) return i / K.q; return 2; }
  /** Where the dance goes: along the held direction, else on by itself; round things and back from the end of the floor. */
  lead(K, dt, c) {
    const S = Dance.SET, G = this.G, M = this.W.map, D = this.w.D, d = this.dir, body = M.S.body; let x = D[0], z = D[2]; this.vx = this.vz = 0;
    if (K.travel) {
      let h = this.face; if (d) h = Math.atan2(d[0], d[1]); const at = a => M.dist(x + Math.sin(a) * S.look, z + Math.cos(a) * S.look), near = a => Math.min(at(a), M.dist(x + Math.sin(a) * S.look * .5, z + Math.cos(a) * S.look * .5)); let y = G[2];
      if (near(h) < body + S.wide) { let best = -9, q = h; for (let i = 0; i < 24; i++) { const a = h + (i + 1 >> 1) * (i & 1 ? 1 : -1) * Math.PI / 12, v = Math.min(near(a), body + S.wide) * 3 - Math.abs(Walk.wrap(a - h)) * .12 - Math.abs(Walk.wrap(a - y)) * .10; if (v > best) { best = v; q = a; } } h = q; if (!d) this.face = h; }
      const e = Walk.wrap(h - y), v = this.yv = (this.yv || 0) + (Math.max(-S.turn, Math.min(S.turn, e * 2.2)) - (this.yv || 0)) * (1 - Math.exp(-dt * 6)), a = v * dt; if (a) { const s = Math.sin(a), n = Math.cos(a), X = G[0] - x, Z = G[1] - z; G[0] = x + X * n + Z * s; G[1] = z - X * s + Z * n; G[2] += a; }
    } else if (d) { const l = Math.hypot(d[0], d[1]) || 1, room = Math.max(...this.feet.map(f => Math.hypot(f.e[0], f.e[1]))), v = S.move * (d[2] ? S.fast : 1) * Math.max(0, Math.min(1, (.26 - room) / .1)); this.ma = (this.ma || 0) + (1 - (this.ma || 0)) * (1 - Math.exp(-dt * 4)); this.vx = d[0] / l * v * this.ma; this.vz = d[1] / l * v * this.ma; } else this.ma = 0;
    if (this.vx || this.vz) { G[0] += this.vx * dt; G[1] += this.vz * dt; }
    // never into a thing or over the edge: pushed back softly along the way out
    const m = M.dist(x, z); if (m < body) { const e = .05, gx = M.dist(x + e, z) - M.dist(x - e, z), gz = M.dist(x, z + e) - M.dist(x, z - e), l = Math.hypot(gx, gz) || 1, k = Math.min(.9, (body - m) * 9) * dt; G[0] += gx / l * k; G[1] += gz / l * k; }
  }
}
if (typeof module !== 'undefined') module.exports = { Dance };
