// The light on the man follows the music, and only the gear switches the music. Wraps sound.js and neon.js, which stay as they are. Loaded after neon.js and before viewer.js.
class Pulse {
  static SET = {
    bodySwitchesLayers: false,   // true: a touch of the body turns its loop on or off again, and the coloured light comes with the touch
    floor: .34,                  // brightness of the coloured light between two hits, 1 is the brightness neon.js gives
    top: 1.4,                    // all layers together add no more than this
    // what every layer adds at its loudest, [light on the left, light on the right] of the view
    core: [1.10, .75],           // bass drum: up within rise seconds, down with fall
    legs: [.25, .95],            // bass: its loudness, evened out over wave seconds
    arms: [.50, .50],            // pad: slow breath, bars long
    head: [.85, .35],            // voice: its phrases, evened out over phrase seconds
    rise: .035, fall: .19, wave: .12, breath: 2, phrase: .14,
    quiet: .25                   // share of all movement when the system asks for less motion
  };
  static calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; static cache = new WeakMap();
  /** Loudness of a loop 50 times a second, evened out, the loudest moment is 1. */
  static curve(e, sec) { let c = this.cache.get(e); if (c) return c; c = new Float32Array(e.length); const s = sec * 50, h = Math.ceil(s * 2.5), n = e.length, w = Array.from({ length: h * 2 + 1 }, (_, i) => Math.exp(-((i - h) ** 2) / (2 * s * s))), sum = w.reduce((a, b) => a + b); let top = 1e-6; for (let i = 0; i < n; i++) { let v = 0; for (let j = -h; j <= h; j++) v += w[j + h] * e[(i + j + n) % n]; c[i] = v / sum; top = Math.max(top, c[i]); } for (let i = 0; i < n; i++) c[i] /= top; this.cache.set(e, c); return c; }
  /** Strength of the drum on every beat of the loop. */
  static beats(e, beat, first) { let c = this.cache.get(e); if (c) return c; const n = Math.round(e.length / 50 / beat); c = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.round((first + i * beat) * 50); for (let j = 0; j < 4; j++) c[i] = Math.max(c[i], e[(a + j) % e.length]); } const top = Math.max(...c, 1e-6); for (let i = 0; i < n; i++) c[i] = Math.min(1, c[i] / top * 1.1); this.cache.set(e, c); return c; }
  /** What every layer does at the moment that is heard: 0..1 each. */
  static now(s) {
    const o = this.last = { core: 0, legs: 0, arms: 0, head: 0 }, S = this.SET; if (!s.latched || !s.latched.size || s.zero === null || !s.ctx || s.ctx.state !== 'running') return o; const h = s.heard(), t = h - s.zero; if (t < 0) return o; const x = t % s.length, on = g => s.latched.has(g), env = g => s.env[s.S.layers[g]];
    if (on('core') && env('core')) { const f = s.meta.downbeat, b = this.beats(env('core'), s.beat, f), u = (x - f + s.length) % s.length, i = Math.floor(u / s.beat), p = u - i * s.beat; o.core = b[i % b.length] * (p < S.rise ? p / S.rise : Math.exp(-(p - S.rise) / S.fall)); }
    if (on('legs') && env('legs')) { const c = this.curve(env('legs'), S.wave); o.legs = c[Math.floor(x * 50) % c.length]; }
    if (on('arms')) o.arms = .5 - .5 * Math.cos(2 * Math.PI * t / (s.bar * S.breath));
    if (on('head')) { let v = 0; if (s.voice) for (const q of s.voice.list) { const e = s.env[q.n]; if (!e || h < q.t) continue; const c = this.curve(e, S.phrase); v = Math.max(v, c[Math.floor((h - q.t + q.offset) * 50)] || 0); } o.head = v; }
    return o;
  }
}
{ const S = Pulse.SET, grab = Ember.prototype.grab, undo = Ember.prototype.undo, step = Neon.prototype.step, dress = Neon.prototype.dress;
  Ember.prototype.grab = function (bone) { if (S.bodySwitchesLayers) return grab.call(this, bone); const k = Sound.part(bone); this.held.add(k); this.p[k].held = true; };
  Ember.prototype.undo = function (bone) { if (S.bodySwitchesLayers) undo.call(this, bone); };
  Neon.prototype.step = function (dt, camera, middle, ph, sound) { this.music = sound; if (S.bodySwitchesLayers || ph && ph.test) return step.call(this, dt, camera, middle, ph, sound); const p = sound.p; sound.p = null; try { return step.call(this, dt, camera, middle, null, sound); } finally { sound.p = p; } };   // neon.js would change the red light with the pull on the trunk (sound.p.core)
  Neon.prototype.dress = function (camera, middle, dt) { const m = this.beatOf = Pulse.now(this.music), k = Pulse.calm ? S.quiet : 1, g = this.gain || (this.gain = [1, 1]); if (this.music.zero !== null && this.music.state === 'on') this.lights.forEach((l, i) => { let v = S.floor; let a = 0; for (const n in m) a += S[n][i] * m[n]; v += S.top * (1 - Math.exp(-a / S.top)); g[i] = 1 + (v - 1) * k; l.intensity *= g[i]; }); dress.call(this, camera, middle, dt); };
}
