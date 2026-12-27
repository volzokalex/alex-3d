// The music comes out of the monitors. Loudness, treble and room follow the man, left and right follow the camera; at the gear the mix is untouched.
// One path whose numbers are neutral at the gear: levels, soft shelves, a head shade, a little reverb. No HRTF (measured: 11 to 17 dB of colour, this: 1.5) and no time difference between the ears:
// even 0.08 ms takes 7 to 10 dB out of the upper middle as soon as the two sides meet, on loudspeakers or in mono. ?space=0: off, ?space=0.5: half as strong. Loaded before viewer.js.
class Space {
  static SET = {
    strength: .7,                      // 0: the plain mix everywhere, 1: full; .7 is Alex's wish
    monitors: [['monitorL', 0, 1], ['monitorR', 1, 1], ['nearL', 0, .25], ['nearR', 1, .25]],   // place in room.js, channel, share of the power
    sweet: [1.2, 5],                   // metres from his place at the gear: untouched up to the first, fully in the room from the second
    up: [5.4, 5], down: 1.1, floor: -6.5,  // dB: most in front of a monitor and how fast it is reached; steepness and end of the fall with the distance
    side: 9, join: .85,                 // dB: most that the nearer monitor stands out against the other; how far the other channel moves over to it, so that the whole music comes from the one he stands at
    pan: .85, turn: .5, soft: 1.2,     // widest place of one channel, widest shift of the whole picture (1 = one ear only); metres that round off passing close by
    back: [.40, -13, 1900],            // behind a monitor: share of the power, dB and Hz of the treble shelf
    air: -.5, rear: -2.5,              // dB of treble per metre beyond the gear; when the monitor is behind the camera
    ear: [-5, 3200],                   // the far ear at the widest shift: dB and Hz of its shade
    bass: 160, deep: [0, .6],        // Hz: below it hardly any direction; share of the gain and of the fall with the distance
    room: { most: .10, seconds: .9, late: .017, low: 220, high: 3400 },   // reverb: level at the far edge, length, start, band
    alike: .6,                         // how alike the two channels are above the bass (measured), for even loudness while the channels move together
    phone: { pan: .5, turn: .3 },      // phone: no reverb, no shade
    glide: .07, every: .03             // seconds
  };
  static query = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('space');
  static on = this.query === null || +this.query > 0;
  static it = null;
  static S(a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

  /** Puts itself between input and output. If anything is missing in this browser the two are connected directly. */
  static make(context, input, output, { phone = false } = {}) {
    this.it = null; if (this.on) try { return this.it = new Space(context, input, output, phone); } catch (e) { console.error('Space: plain sound', e); try { input.disconnect(); } catch {} }
    input.connect(output); return null;
  }
  /** Once per picture. man: { x, z }, his place on the floor; camera: of three.js. */
  static step(dt, { man, camera }) { if (this.it && man && camera) this.it.step(dt, man, camera.matrixWorld.elements); }
  /** His place in the world in every state of the walk. */
  static where(walker, rig) { const p = this.place || (this.place = { x: 0, y: 0, z: 0 }), h = rig.pos[0], s = walker && walker.state; if (s === 'gear') { p.x = p.z = 0; return p; } p.x = h.x; p.y = h.y; p.z = h.z; if (s === 'pull') walker.outP(p); return p; }

  constructor(c, input, output, phone) {
    const S = Space.SET, gain = v => { const g = c.createGain(); g.gain.value = v; return g; }, filter = (type, f, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; else { b.gain.value = 0; try { b.gain.automationRate = 'k-rate'; } catch {} } return b; };
    this.c = c; this.phone = phone; this.strength = Space.query === null ? S.strength : Math.min(1, +Space.query || 0); this.at = -9; this.params = [];
    this.src = S.monitors.map(([id, ch, w]) => { const p = Room.at(id), a = p.turn * Math.PI / 180; return { x: p.x, z: p.z, fx: Math.sin(a), fz: Math.cos(a), ch, w }; }); this.zero = 0; this.zero = this.power(0, 0).sum;
    const param = (p, v) => { this.params.push({ p, v }); return p; }, two = gain(1); two.channelCount = 2; two.channelCountMode = 'explicit'; two.channelInterpretation = 'speakers';   // a loop with one channel must reach both
    const dry = gain(1), wet = gain(0), split = c.createChannelSplitter(2), low = filter('lowpass', S.bass, -6.02), deep = c.createChannelSplitter(2), join = c.createChannelMerger(2), sum = [gain(1), gain(1)];
    param(dry.gain, 1); param(wet.gain, 0);
    const shelf = [0, 1].map(i => { const f = filter('highshelf', S.back[2]); split.connect(f, i); param(f.gain, 0); return f; });
    for (const from of [shelf, null]) for (let ch = 0; ch < 2; ch++) for (let e = 0; e < 2; e++) { const v = from && ch === e ? 1 : 0, g = gain(v); if (from) from[ch].connect(g); else deep.connect(g, ch); g.connect(sum[e]); param(g.gain, v); }   // ear = matrix of the channels + what the bass needs more or less
    sum.forEach((g, e) => { let n = g; if (!phone) { n = filter('highshelf', S.ear[1]); g.connect(n); param(n.gain, 0); } n.connect(join, 0, e); });
    // a rounded ceiling for the spatial path only, straight up to -1.4 dB: near a monitor it takes the tips of the drum strokes; no compressor: that would be late by 6 ms and change the level
    const half = gain(.5), cap = c.createWaveShaper(), n = 8193, curve = new Float32Array(n), k = .85, r = .14; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); curve[i] = a <= k ? x : Math.sign(x) * (k + r * Math.tanh((a - k) / r)); } cap.curve = curve;
    if (!phone) { const send = gain(0), hall = c.createConvolver(); hall.normalize = false; hall.buffer = this.hall(); send.channelCount = 1; send.channelCountMode = 'explicit'; two.connect(send); send.connect(hall); param(send.gain, 0);
      const a = gain(.7), b = gain(-.7), e = gain(.7), d = c.createDelay(.05); d.delayTime.value = .013; hall.connect(a); hall.connect(d); a.connect(join, 0, 0); a.connect(join, 0, 1); d.connect(e); e.connect(join, 0, 0); d.connect(b); b.connect(join, 0, 1); }   // one reverb for both ears, made wide by a late copy with opposite signs: in mono the copy is gone
    two.connect(split); two.connect(low); low.connect(deep); join.connect(half); half.connect(cap); cap.connect(wet); wet.connect(output); dry.connect(output); two.connect(dry); input.connect(two);
  }
  /** A small dark hall: noise that dies away, the treble first. The same in every visit. */
  hall() {
    const c = this.c, R = Space.SET.room, sr = c.sampleRate, n = Math.round(R.seconds * sr), from = Math.round(R.late * sr), b = c.createBuffer(1, n, sr); let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
    const a = b.getChannelData(0); let l = 0, m = 0, h = 0, e = 0; const q = 1 - Math.exp(-2 * Math.PI * R.low / sr); for (let i = from; i < n; i++) { const t = (i - from) / (n - from), p = 1 - Math.exp(-2 * Math.PI * R.high * Math.exp(-1.7 * t) / sr); l += (rnd() - l) * p; m += (l - m) * p; h += (m - h) * q; a[i] = (m - h) * Math.exp(-6.5 * t) * Math.min(1, t * 60) * Math.min(1, (1 - t) * 20); e += a[i] * a[i]; } e = 1 / Math.sqrt(e); for (let i = from; i < n; i++) a[i] *= e;
    return b;
  }
  /** What of each monitor arrives at a place on the floor: power per channel, treble, share of every monitor. */
  power(x, z) {
    const S = Space.SET, o = this.o || (this.o = { e: [0, 0], sum: 0, high: [0, 0], part: [] }); o.e[0] = o.e[1] = o.high[0] = o.high[1] = 0;
    this.src.forEach((s, i) => { const dx = x - s.x, dz = z - s.z, d2 = dx * dx + dz * dz + .16, t = Space.S(-.65, .45, (dx * s.fx + dz * s.fz) / Math.sqrt(d2)), e = s.w * (S.back[0] + (1 - S.back[0]) * t) / d2; o.part[i] = e; o.e[s.ch] += e; o.high[s.ch] += e * 10 ** (S.back[1] * (1 - t) / 10); });
    o.sum = o.e[0] + o.e[1]; for (const i of [0, 1]) o.high[i] = 10 * Math.log10(o.high[i] / o.e[i]); return o;
  }
  /** Channel to ear, [LL, LR, RL, RR]: places pl, pr (-1 left, 1 right), weights al, ar; the loudness is g whatever the places are. */
  matrix(pl, pr, al, ar, alike, g) { const q = Math.PI / 4, a = al * Math.cos((pl + 1) * q), b = al * Math.sin((pl + 1) * q), c = ar * Math.cos((pr + 1) * q), d = ar * Math.sin((pr + 1) * q), k = g * Math.sqrt(2 / (a * a + b * b + c * c + d * d + 2 * alike * (a * c + b * d))); return [a * k, b * k, c * k, d * k]; }

  /** All numbers for one place and one look. m: matrixWorld of the camera. Order as in the constructor. */
  aim(x, z, m) {
    const S = Space.SET, P = this.phone ? S.phone : S, r = Math.hypot(x, z), w = this.strength * Space.S(S.sweet[0], S.sweet[1], r); if (w < 1e-4) return this.params.map((_, i) => i === 0 || i === 4 || i === 7 ? 1 : 0);
    const o = this.power(x, z), lift = 10 * Math.log10(o.sum / this.zero), G = w * (lift > 0 ? S.up[0] * (1 - Math.exp(-lift / S.up[1])) : Math.max(S.floor, S.down * lift));
    let rx = m[0], rz = m[2]; const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; const fx = rz, fz = -rx, p = [0, 0], rear = [0, 0]; let far = 0;   // right hand and look of the camera on the floor
    this.src.forEach((s, i) => { const dx = s.x - x, dz = s.z - z, a = dx * rx + dz * rz, b = dx * fx + dz * fz, k = o.part[i] / o.e[s.ch]; p[s.ch] += k * P.pan * Math.tanh(1.6 * a / Math.hypot(a, b, S.soft)) / Math.tanh(1.6); rear[s.ch] += k * Space.S(1, -2, (s.x - m[12]) * fx + (s.z - m[14]) * fz); if (s.w === 1) far += Math.hypot(dx, dz) / 2; });
    p[0] = -1 + (p[0] + 1) * w; p[1] = 1 + (p[1] - 1) * w;
    const near = w * S.side * Math.tanh(10 * Math.log10(o.e[0] / o.e[1]) / 14), al = 10 ** (near / 40), ar = 1 / al, to = near > 0 ? 0 : 1, n = near / S.side; p[1 - to] += (p[to] - p[1 - to]) * S.join * Math.tanh(2.2 * n * n); const mean = (al * al * p[0] + ar * ar * p[1]) / (al * al + ar * ar), shift = P.turn * Math.tanh(mean / P.turn), fit = v => Math.max(-1, Math.min(1, v));
    const M = this.matrix(fit(p[0] - mean + shift), fit(p[1] - mean + shift), al, ar, S.alike, 10 ** (G / 20)), B = this.matrix(fit(p[0] - mean), fit(p[1] - mean), al ** .3, ar ** .3, 1, 10 ** (G * S.deep[G > 0 ? 0 : 1] / 20));
    const k = Space.S(0, .1, w), air = S.air * Math.max(0, far - 3.84), v = [1 - k, k]; for (const i of [0, 1]) v.push(w * (o.high[i] + air + S.rear * rear[i])); v.push(...M, ...B.map((b, i) => b - M[i]));
    if (!this.phone) { const s = shift / S.turn; for (const e of [Math.max(0, s), Math.max(0, -s)]) v.push(e * S.ear[0]); v.push(w * S.room.most * (.15 + .85 * Space.S(3.5, 9, far))); } return v;
  }
  /** Every number glides and lands exactly, also when no further picture is drawn. */
  step(dt, man, m) {
    const S = Space.SET, t = this.c.currentTime, run = this.c.state === 'running' || this.c.startRendering; if (run && t - this.at < S.every && t >= this.at) return; this.at = t; const v = this.aim(man.x, man.z, m);
    this.params.forEach((q, i) => { const x = v[i]; if (Math.abs(x - q.v) < 1e-5 && (x === q.v || x !== 0 && x !== 1)) return; q.v = x; q.p.cancelScheduledValues(t); if (run && t > 0) { q.p.setTargetAtTime(x, t, S.glide); q.p.setValueAtTime(x, t + S.glide * 14); } else q.p.setValueAtTime(x, t); });
  }
}
