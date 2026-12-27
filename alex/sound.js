// What the body plays. 'ember': the track EMBER as five loops on one bar grid; touching a body part switches its loop on, the next touch switches it off.
// 'synth': the earlier generated music (synth.js), loaded only when it is chosen here.
class Sound {
  static SET = {
    source: 'ember',                // 'ember' | 'synth'
    version: 17,                    // goes into the addresses of the audio files; raise it when they change
    layers: { core: 'groove', legs: 'bass', arms: 'chords', head: 'voice' },   // body part -> loop; the voice is speech and singing in turn
    master: .668,                   // -3.5 dB for everything, always the same: all loops together stay below full scale
    open: .03, close: .15,          // seconds a loop needs to appear and to go
    voice: { skip: 7, speech: 14, from: 3, period: 8, sung: 11 },   // speech: starts 7 beats into its loop, just before the first word, and lasts 14 bars; singing: its phrase stands at bar 3 of every 8, both phrases with the pause take 11 bars
    undo: 350,                      // ms: a second finger this soon after the first means the camera, so the first touch does not count
    body: { glow: 0, on: .5, beat: .5, held: .25 }   // off (.8 turns it back on): light at the parts that are on: whole, steady part, part that follows the loop, more while held
  };
  static PARTS = { head: /^(neck|head)$/, armR: /^(clav|upper|fore|hand)R$/, armL: /^(clav|upper|fore|hand)L$/, core: /^(pelvis|spine1|spine2|chest)$/, legL: /^(thigh|shin)L$/, legR: /^(thigh|shin)R$/, shoeL: /^(foot|toe)L$/, shoeR: /^(foot|toe)R$/ };
  static TIP = { head: 'head', armR: 'handR', armL: 'handL', core: 'chest', legL: 'shinL', legR: 'shinR', shoeL: 'footL', shoeR: 'footR' };
  static part(bone) { return Object.keys(Sound.PARTS).find(k => Sound.PARTS[k].test(bone)) || 'core'; }
  /** Parts that share a switch: both arms; both legs with the feet. */
  static group(part) { return part[0] === 'a' ? 'arms' : /^(leg|shoe)/.test(part) ? 'legs' : part; }
  static script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error('not loaded: ' + src)); }; document.head.append(s); }); }
  static async make() { if (Sound.SET.source !== 'synth') return new Ember(); await Sound.script('synth.js?v=' + Sound.SET.version); return new Synth(); }
}

class Ember {
  constructor() {
    this.S = Sound.SET; this.on = true; this.state = 'off'; this.ctx = null; this.buf = {}; this.env = {}; this.failed = new Set(); this.meta = null;
    this.held = new Set(); this.latched = new Set(); this.touched = {}; this.runs = {}; this.voice = null; this.zero = null;
    this.level = 0; this.struck = -9; this.force = 0; this.beatAt = -1; this.step = .25; this.lead = { t: -9 }; this.p = {}; for (const k in Sound.PARTS) this.p[k] = { held: false, pull: 0, main: 0 };
  }
  // ------------------------------------------------ loading, after the figure is on the screen
  prepare() { this.open(); this.loading = this.load().catch(e => console.error('EMBER: not available', e)); }
  open() {
    if (this.ctx && this.ctx.state !== 'closed') return true; const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    try { this.ctx = new C({ latencyHint: 'interactive', sampleRate: 44100 }); } catch { try { this.ctx = new C(); } catch { return false; } }
    const c = this.ctx; this.out = c.createGain(); this.out.gain.value = this.S.master; if (typeof Space !== 'undefined') Space.make(c, this.out, c.destination, { phone: BOOT.lite }); else this.out.connect(c.destination); c.onstatechange = () => { if (c.state === 'running') this.settle(); }; if (c.state === 'running') c.suspend().catch(() => {}); return true;
  }
  async load() {
    const v = '?v=' + this.S.version; await Sound.script('data/loops/meta.js' + v); const M = this.meta = window.EMBER_LOOPS_META; this.bar = M.barSeconds; this.beat = this.bar / 4; this.step = this.beat / 4; this.length = 16 * this.bar; if (!this.ctx) return;
    for (const n of ['groove', 'bass', 'chords', 'speech', 'sung']) try {
      await Sound.script(`data/loops/${n}.js${v}`); const t = window.EMBER_LOOPS[n]; delete window.EMBER_LOOPS[n]; const b = await this.bytes(t); const buf = await new Promise((ok, no) => { const p = this.ctx.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); });
      this.env[n] = this.envelope(buf); this.buf[n] = buf; this.settle();
    } catch (e) { this.failed.add(n); console.error(`EMBER: "${n}" cannot be played, this browser may not decode FLAC`, e); this.settle(); }
  }
  /** Base64 to bytes in small pieces, so that a drag stays smooth meanwhile. */
  async bytes(t) { const N = 262144, o = new Uint8Array(t.length / 4 * 3 - (t.endsWith('==') ? 2 : t.endsWith('=') ? 1 : 0)); for (let i = 0, k = 0; i < t.length; i += N) { const s = atob(t.slice(i, i + N)); for (let j = 0; j < s.length; j++) o[k++] = s.charCodeAt(j); await new Promise(r => setTimeout(r)); } return o.buffer; }
  /** Loudness of a loop 50 times a second, for the light. */
  envelope(buf) { const w = buf.sampleRate / 50, a = buf.getChannelData(0), b = buf.getChannelData(buf.numberOfChannels - 1), e = new Float32Array(Math.ceil(a.length / w)); for (let i = 0; i < e.length; i++) { let s = 0, m = 0; for (let j = i * w | 0, z = Math.min(a.length, j + w); j < z; j += 4, m++) s += a[j] * a[j] + b[j] * b[j]; e[i] = Math.sqrt(s / (2 * m || 1)); } return e; }
  // ------------------------------------------------ playing
  has(group) { const n = this.S.layers[group]; return (n === 'voice' ? ['speech', 'sung'] : [n]).every(x => this.buf[x] || this.failed.has(x)); }
  get playing() { return this.held.size + this.latched.size > 0; }
  source(n, g, when, offset, loop, length) { if (!this.buf[n]) return null; const s = this.ctx.createBufferSource(); s.buffer = this.buf[n]; s.loop = loop; s.connect(g); if (loop) s.start(when, offset); else s.start(when, offset, Math.min(length, s.buffer.duration - offset)); s.onended = () => s.disconnect(); return s; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(this.out); return g; }
  ramp(p, v, t, d) { const x = p.value; p.cancelScheduledValues(t); p.setValueAtTime(x, t); p.linearRampToValueAtTime(v, t + d); }
  fade(g, list) { const t = this.ctx.currentTime, d = this.S.close; this.ramp(g.gain, 0, t, d); let last; for (const s of list) if (s) { try { s.stop(t + d + .02); } catch {} last = s; } if (last) last.onended = () => { list.forEach(s => s && s.disconnect()); g.disconnect(); }; else g.disconnect(); }
  soon() { const c = this.ctx, sr = c.sampleRate; return (Math.ceil(c.currentTime * sr) + Math.ceil(sr * .012)) / sr; }
  /** Brings what sounds in line with what is switched on. Groove, bass and chords run silently from bar 1 with the clock, so they join in place. */
  settle() {
    const c = this.ctx; if (!c || !this.meta) return; const any = this.latched.size > 0, go = any && this.on && !document.hidden, t = c.currentTime; let fresh = false; clearTimeout(this.sleep);
    if (!any && this.zero !== null) { for (const n in this.runs) this.fade(this.runs[n].g, [this.runs[n].s]); this.runs = {}; this.zero = null; this.beatAt = -1; }
    if (any && this.zero === null && [...this.latched].some(g => this.has(g))) { this.zero = this.soon(); fresh = true; }
    if (this.zero !== null) for (const g in this.S.layers) { const n = this.S.layers[g]; if (n === 'voice' || !this.buf[n]) continue; let r = this.runs[n]; const want = this.latched.has(g);
      if (!r) { const sr = c.sampleRate, L = Math.round(this.length * sr), when = fresh ? this.zero : this.soon(), k = Math.round((when - this.zero) * sr) % L; r = this.runs[n] = { g: this.gain(), open: false }; r.s = this.source(n, r.g, when, k / sr, true); }
      if (r.open !== want) { r.open = want; if (want && fresh) r.g.gain.value = 1; else this.ramp(r.g.gain, want ? 1 : 0, t, want ? this.S.open : this.S.close); } }
    const sing = this.latched.has('head') && this.zero !== null && this.has('head'); if (!sing && this.voice) { clearInterval(this.voice.timer); this.fade(this.voice.g, this.voice.list.map(x => x.s)); this.voice = null; }
    if (sing && !this.voice) { this.voice = { g: this.gain(1), list: [] }; this.speak(fresh ? 0 : this.next()); this.voice.timer = setInterval(() => this.plan(), 400); } else if (this.voice) this.plan();
    this.state = any && this.on ? 'on' : 'rest';
    // the whole output opens and closes only for the sound button and a hidden page, and the clock stands still when nothing is needed
    if (go && this.zero !== null) { if (!this.up) { this.up = true; if (c.state !== 'running') { this.out.gain.cancelScheduledValues(t); this.out.gain.setValueAtTime(this.S.master, t); } else this.ramp(this.out.gain, this.S.master, t, .004); } if (c.state !== 'running') c.resume().catch(() => {}); }
    else if (c.state === 'running') { if (this.up) { this.up = false; this.off = performance.now() + this.S.close * 1000 + 60; if (any) this.ramp(this.out.gain, 0, t, this.S.close); } const rest = (this.off || 0) - performance.now(); if (rest > 0) this.sleep = setTimeout(() => this.settle(), rest + 5); else c.suspend().catch(() => {}); } else this.up = false;
  }
  // ------------------------------------------------ the voice: speech and singing in turn, each from a bar line
  time(bar) { return this.zero + Math.round(bar * this.bar * this.ctx.sampleRate) / this.ctx.sampleRate; }
  next() { return Math.max(0, Math.ceil((this.soon() - this.zero) / this.bar)); }
  part(n, bar, offset, bars) { const t = this.time(bar); this.voice.list.push({ n, bar, end: bar + bars, t, offset, s: this.source(n, this.voice.g, t, offset, false, 99) }); }
  speak(bar) { const V = this.S.voice; this.part('speech', bar, V.skip * this.beat, V.speech); }
  /** The sung phrase belongs to one place of the chords. With chords or bass on it waits for that place, alone it starts at once. */
  sing(bar) { const V = this.S.voice, tied = this.tied(); if (tied) bar += ((V.from - bar) % V.period + V.period) % V.period; this.part('sung', bar, V.from * this.bar, V.sung); }
  tied() { return this.latched.has('arms') || this.latched.has('legs'); }
  plan() {
    const v = this.voice, V = this.S.voice; if (!v || this.zero === null) return; const now = (this.ctx.currentTime - this.zero) / this.bar; v.list = v.list.filter(x => x.end + 2 > now); let l = v.list[v.list.length - 1];
    if (l.n === 'sung' && this.tied() && (l.bar - V.from) % V.period && l.end > now) { const g = this.gain(1), old = v.list.pop(); this.fade(v.g, [old.s, ...v.list.map(x => x.t + .1 < this.ctx.currentTime ? x.s : null)]); v.g = g; this.sing(Math.max(old.bar, this.next())); return; }   // chords or bass came in under a singing that stood elsewhere
    if (l.end - now < 1) (l.n === 'speech' ? this.sing(l.end) : this.speak(l.end));
  }
  get waiting() { return this.latched.has('head') && (!this.voice || this.ctx.currentTime < this.voice.list[0].t); }
  // ------------------------------------------------ touch
  /** One touch, however long and wherever it is dragged, turns the part's loop on or off. */
  grab(bone) { const k = Sound.part(bone); this.held.add(k); this.p[k].held = true; this.touched[k] = performance.now(); this.flip(k); }
  flip(k) { const g = Sound.group(k); if (this.latched.has(g)) this.latched.delete(g); else this.latched.add(g); this.settle(); }
  undo(bone) { this.flip(Sound.part(bone)); }
  release(bone) { const k = Sound.part(bone); this.held.delete(k); this.p[k].held = false; }
  clear() { this.latched.clear(); this.settle(); }
  shake() {}
  /** Called inside a touch: a phone lets sound start only there. */
  wake() { if (!this.on || document.hidden || !this.open()) return false; if (this.ctx.state !== 'running') this.ctx.resume().then(() => { this.unlocked = true; this.settle(); }).catch(() => {}); return true; }
  rest() { this.settle(); }
  toggle(on = !this.on) { this.on = on; this.settle(); return on; }
  // ------------------------------------------------ what the light needs
  /** Context time that is heard right now. */
  heard() { const c = this.ctx; return c.currentTime - (c.outputLatency || c.baseLatency || 0); }
  loud(group) {
    const n = this.S.layers[group]; if (!this.latched.has(group) || this.zero === null || this.ctx.state !== 'running') return 0; const h = this.heard(), at = (n, x) => { const e = this.env[n], i = Math.floor(x * 50); return e && i >= 0 && i < e.length ? e[i] : 0; };
    if (n !== 'voice') return h < this.zero ? 0 : at(n, (h - this.zero) % this.length); let s = 0; if (this.voice) for (const x of this.voice.list) if (h >= x.t) s = Math.max(s, at(x.n, h - x.t + x.offset)); return s;
  }
  /** Body parts that are on. */
  lit() { const o = []; for (const g of this.latched) o.push(...(g === 'arms' ? ['armL', 'armR'] : g === 'legs' ? ['legL', 'legR'] : [g])); return o; }
  sense(rig, ph) {
    if (ph) { const now = new Map(); for (const g of ph.grabs.values()) { const k = Sound.part(g.name); now.set(k, Math.max(now.get(k) || 0, Math.min(1, g.target.distanceTo(g.from) / .55))); } this.held = new Set(now.keys()); for (const k in this.p) { const p = this.p[k]; p.held = now.has(k); p.pull += ((now.get(k) || 0) - p.pull) * .3; p.main = p.pull; } }
    if (this.state !== 'on' || this.zero === null || this.ctx.state !== 'running') { this.level *= .9; return; }
    let s = 0; for (const g of this.latched) s += this.loud(g) ** 2; s = Math.min(1, Math.sqrt(s) * 3.2); this.level += (s - this.level) * (s > this.level ? .5 : .12);
    // the light strikes on the beat of the track, as strong as the loops are there
    const i = Math.floor((this.heard() - this.zero - this.meta.downbeat) / this.beat); if (i >= 0 && i !== this.beatAt) { this.beatAt = i; this.struck = this.ctx.currentTime; this.force = .22 + .78 * Math.min(1, Math.max(s, this.level)); }
  }
  shine() {
    const o = {}, B = this.S.body, now = performance.now(), put = (k, v) => { o[k] = Math.max(o[k] || 0, v); };
    for (const g of this.latched) { const wait = g === 'head' && this.waiting, v = wait ? .3 + .3 * (.5 - .5 * Math.cos(now / 1000 * 2 * Math.PI / (this.beat ? this.beat * 2 : 1))) : B.on + B.beat * Math.min(1, this.loud(g) * 4); for (const k of g === 'arms' ? ['armL', 'armR'] : g === 'legs' ? ['legL', 'legR'] : [g]) put(k, v + (this.held.has(k) ? B.held : 0)); }
    for (const k in this.touched) { const f = .5 * Math.exp((this.touched[k] - now) / 250); if (f > .01) put(k, f); } return o;
  }
}
