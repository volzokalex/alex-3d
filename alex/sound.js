// The figure as an instrument: pulled parts of the body play voices that share one clock and one harmony. Pure Web Audio, every tone is computed here.
class Sound {
  /** Everything musical. Levels are linear, times in seconds unless noted, notes are pitch classes (0 = C) or MIDI numbers. */
  static SET = {
    bpm: 64, loose: .022,           // slow, and never exactly on the grid (seconds)
    hold: 2,                        // a tense chord waits for the hand to let go, at most this many times its own length
    glide: [.9, 2.2],               // seconds the pad voices need to move to the next chord: lowest voice .. highest voice
    density: 1,                     // how many notes: .5 sparse .. 1.5 busy
    // the character of the synthesiser and the hall
    drift: 4.5,                     // slow independent pitch drift of every oscillator, cents
    fall: 28,                       // how far the lead sinks at the end of a phrase, cents
    swell: [.10, .42],              // opening of the brass filter on a note, seconds: fast hand .. slow hand
    dark: .5,                       // 0 bright .. 1 dark, moves all filters
    hall: 1,                        // size of the hall: 1 = rooms.far.seconds
    warmth: .30,                    // gentle saturation
    // The composition. One bar is 4 beats (about 3.75 s). pad: four voices, low to high; the same place in the next chord is the same voice.
    // lead: note/beats, a dash is a pause. tense: waits for the release, then goes to the next chord that is not tense. or: another ending, every other time.
    // scale: what the small voices may use besides chord tones (notes a semitone from a chord tone are left out by themselves).
    songs: [
      { name: 'Night', tint: 0xffc68c, scale: 'D E F G A Bb C', chords: [
        { n: 'Dm9',       bars: 2, bass: 'D',  pad: 'F3 A3 C4 E4',  lead: 'A4/3 D5/1 C5/3 -/1' },
        { n: 'Bbmaj7',    bars: 2, bass: 'Bb', pad: 'F3 A3 D4 F4',  lead: 'C5/3 D5/1 A4/3 -/1' },
        { n: 'Gm9',       bars: 2, bass: 'G',  pad: 'F3 Bb3 D4 F4', lead: 'A4/1 Bb4/3 G5/3 F5/1' },
        { n: 'Asus4(b9)', bars: 2, bass: 'A',  pad: 'E3 Bb3 D4 E4', lead: 'F5/1 E5/4 D5/3', tense: true },
        { n: 'A7',        bars: 2, bass: 'A',  pad: 'E3 A3 C#4 E4', lead: 'D5/2 C#5/4 G4/2', tense: true },
        { n: 'Dm(add9)',  bars: 3, bass: 'D',  pad: 'F3 A3 D4 E4',  lead: 'E5/2 D5/6 -/4', or:
        { n: 'D(add9)',   bars: 3, bass: 'D',  pad: 'F#3 A3 D4 E4', lead: 'E5/2 F#5/6 -/4' } }] },
      { name: 'Rain', tint: 0xffb878, scale: 'D E F G A B C', chords: [
        { n: 'Dm9',       bars: 2, bass: 'D',  pad: 'F3 A3 C4 E4',  lead: 'E5/3 D5/1 A4/3 -/1' },
        { n: 'G13/D',     bars: 2, bass: 'D',  pad: 'F3 B3 D4 E4',  lead: 'A4/2 B4/3 D5/2 -/1' },
        { n: 'Fmaj9',     bars: 2, bass: 'F',  pad: 'G3 A3 C4 E4',  lead: 'D5/2 C5/4 -/2' },
        { n: 'A9sus4',    bars: 2, bass: 'A',  pad: 'G3 B3 D4 E4',  lead: 'G4/2 E5/4 D5/2', tense: true },
        { n: 'A7(b9)',    bars: 2, bass: 'A',  pad: 'G3 Bb3 C#4 E4', lead: 'D5/2 C#5/3 Bb4/3', tense: true },
        { n: 'Dm(add9)',  bars: 3, bass: 'D',  pad: 'F3 A3 D4 E4',  lead: 'A4/3 E5/2 D5/4 -/3', or:
        { n: 'Fmaj9',     bars: 3, bass: 'F',  pad: 'G3 A3 C4 E4',  lead: 'A4/3 D5/1 C5/5 -/3' } }] },
      { name: 'Towers', tint: 0xff9a68, scale: 'D F G A Bb C', chords: [
        { n: 'Dm7',       bars: 2, bass: 'D',  pad: 'F3 A3 C4 D4',  lead: 'A4/3 D5/1 C5/3 -/1' },
        { n: 'Ebmaj13',   bars: 2, bass: 'Eb', pad: 'G3 Bb3 C4 D4', lead: 'C5/2 Bb4/4 -/2' },
        { n: 'Gm11',      bars: 2, bass: 'G',  pad: 'F3 Bb3 C4 D4', lead: 'Bb4/1 D5/3 F5/3 -/1' },
        { n: 'Bbmaj9',    bars: 2, bass: 'Bb', pad: 'F3 A3 C4 D4',  lead: 'A4/2 A5/3 F5/3' },
        { n: 'Asus4(b9)', bars: 2, bass: 'A',  pad: 'E3 Bb3 D4 E4', lead: 'F5/2 E5/4 -/2', tense: true },
        { n: 'A7(b9)',    bars: 2, bass: 'A',  pad: 'E3 Bb3 C#4 E4', lead: 'D5/2 C#5/4 E5/2', tense: true },
        { n: 'D(add9)',   bars: 3, bass: 'D',  pad: 'F#3 A3 D4 E4', lead: 'E5/2 F#5/6 -/4', or:
        { n: 'Dm(add9)',  bars: 3, bass: 'D',  pad: 'F3 A3 D4 E4',  lead: 'E5/2 D5/6 -/4' } }] },
      { name: 'Morning', tint: 0x9fd6cf, scale: 'F G A Bb C D E', chords: [
        { n: 'Bbmaj9',    bars: 2, bass: 'Bb', pad: 'F3 A3 C4 D4',  lead: 'D5/3 F5/1 E5/3 -/1' },
        { n: 'C/Bb',      bars: 2, bass: 'Bb', pad: 'E3 G3 C4 E4',  lead: 'E5/2 D5/2 C5/3 -/1' },
        { n: 'Am7',       bars: 2, bass: 'A',  pad: 'E3 G3 C4 E4',  lead: 'G4/2 E5/4 -/2' },
        { n: 'Dm9',       bars: 2, bass: 'D',  pad: 'F3 A3 C4 E4',  lead: 'E5/3 D5/4 -/1' },
        { n: 'Gm7',       bars: 2, bass: 'G',  pad: 'F3 Bb3 D4 F4', lead: 'D5/2 Bb4/2 G5/4' },
        { n: 'C9sus4',    bars: 2, bass: 'C',  pad: 'F3 Bb3 D4 F4', lead: 'F5/4 D5/4', tense: true },
        { n: 'C9',        bars: 2, bass: 'C',  pad: 'E3 Bb3 D4 E4', lead: 'F5/2 E5/4 D5/2', tense: true },
        { n: 'Fmaj7',     bars: 3, bass: 'F',  pad: 'E3 A3 C4 E4',  lead: 'D5/2 C5/6 -/4', or:
        { n: 'Dm9',       bars: 3, bass: 'D',  pad: 'F3 A3 C4 E4',  lead: 'D5/2 A4/6 -/4' } }] }],
    level: { bass: .27, sub: .20, pad: .34, lead: .95, ep: .62, bits: .30, hair: .17, pulse: .62, tom: .50, bed: .16, far: .20 },
    highs: .71,                     // all high voices together (lead, electric piano, bells, drops, shimmer)
    softness: { attack: .005, top: .45, slope: 4, cut: -3.5, stack: 3 },   // of the high voices: shortest attack, how much of the velocity above one half remains, dB per octave above 1.5 kHz, dB around 3.8 kHz, most notes in one 1/16
    delaySend: { pad: .08, lead: .34, ep: .40, bits: .30, hair: .25, pulse: 0, tom: .06, far: .25 },
    reverbSend: { pad: .80, lead: .85, ep: .85, bits: .80, hair: 1.1, pulse: 1.0, tom: 1.1, bed: .6, far: 1.2 },   // at middle distance; the stage below moves it
    body: {                         // the figure is the source, the camera is the listener
      space: 1,                     // echoes and hall against the direct sound: 0 dry .. 2 mostly space
      spread: 2.4,                  // left-right exaggeration of his narrow figure
      zoom: 1,                      // how much the distance of the camera changes the sound (1: about 7 dB from closest to farthest)
      behind: .45,                  // how much duller from behind
      doppler: 1,                   // 0 off, 1: a few cents on a fast swing
      glow: .34 },                  // light at the part that sounds
    stage: {                        // where the voices stand. x: -1 left .. 1 right, d: 0 at the listener .. 1 far away
      width: .85, depth: 1,         // depth 0: everything in the middle, 1: full way from near to far
      speed: 1,                     // how fast the echoes wander
      distant: .42,                 // chance per bar of a far answer (bell, bloom, choir, sliding strings, thunder)
      near: .14, middle: .50, far: .92,
      home: { pad: .62, lead: .42, ep: .60, bits: .66, hair: .80, pulse: .40, tom: .48, bed: .86, far: .93 } },
    bass: { level: 1, growl: .6,    // loudness of the whole bass; growl: 0 smooth .. 1 snarling at the full pull
      swell: [.15, .55],            // how long the filter opens on a note, seconds: fast .. slow movement
      low: 36, glide: [.30, 1.1], wide: .45, vibrato: 9, space: .16 },   // low: lowest note (a sine sounds one octave below), glide fast..slow, width of the saws, vibrato cents at the limit, share in the hall
    lead: { late: .75, slide: 1.4 },      // seconds before the vibrato comes by itself, slide of the resolution in semitones
    // How the body plays. axis: side -1..1 (for a limb: across the body .. outwards), out 0..1 (any way sideways), up -1..1, fwd -1..1, pull, speed, fold, flex, shake 0..1,
    // tilt, nod, turn -1..1. The value goes from .. to; curve below 1 makes the first part of the movement stronger. log: equal steps for the ear.
    controls: {
      core: { cutoff:  ['side', 130, 2300, .60, 'log'],    // bass filter, Hz: closed .. growling
              octave:  ['up',   -1, 1, 1],                 // above .35 the bass plays an octave higher
              sub:     ['up',   1.15, .30, .8],            // weight of the low sine
              level:   ['pull', .50, 1, .6],               // loudness and
              drive:   ['pull', .10, 1, .8],               // growl
              tremolo: ['speed', 0, .65, 1.4],             // depth, in 1/8
              water:   ['fold', 17000, 230, .6, 'log'] },  // folded forward the whole mix goes under water, Hz
      armL: { rate:    ['up',   0, 5.99, 1],               // number in arpRates
              octaves: ['out',  1, 2.6, .8],               // range of the arpeggio
              gate:    ['fwd',  .10, 1.7, .8, 'log'],      // length of a note, seconds: short .. overlapping
              filter:  ['pull', 280, 5200, .6, 'log'],     // Hz
              level:   ['pull', .60, 1.15, .6],
              cross:   ['side', 1, -1, 1] },               // hand across the body: above .30 groups of three, above .65 of five
      armR: { register: ['up',  -1, 1, 1],                 // below -.56 a harmony note under the melody, above .72 one over it
              vibrato: ['out',  4, 42, .8],                // cents
              slide:   ['out',  .8, 3, .8],                // semitones a new note slides up from
              bright:  ['pull', -1900, 2000, .6],           // filter shift, cents
              level:   ['pull', .42, 1, .6] },
      fingers: { vibrato: .35, gate: .30 },         // closing fingers: right hand deepens the vibrato, left hand shortens the notes, by this share at a full fist; relaxed fingers change nothing
      head: { vowel:   ['tilt', -1, 1, .7],
              cutoff:  ['nod',  -2200, 2200, .6],          // filter shift of the pad, cents (looking up opens)
              turn:    ['turn', -.6, .6, .7],              // where pad and echoes point
              hall:    ['pull', .75, 1.9, .7] },           // share of the big hall
      legL: { size:    ['up',   21, 45, .8],               // the deep drum: note, snapped to root or fifth; the higher the leg, the smaller the drum
              strike:  ['pull', .50, 1, .7],               // strength
              bright:  ['pull', .30, 1.25, .7],            // skin and mallet
              figure:  ['side', -.6, 3.6, .8] },           // 0 single, 1 du-DUM, 2 triple, 3 roll that grows into the next accent
      legR: { size:    ['up',   26, 50, .8],               // the answering toms
              strike:  ['pull', .45, .95, .7],
              bright:  ['pull', .35, 1.3, .7],
              figure:  ['side', -.6, 3.6, .8],
              delay:   ['fwd',  0, 2.99, 1] },             // number in delay.times
      shoes: { grain:  ['flex', .9, .14, .7, 'log'],       // seconds
              freeze:  ['flex', .1, 1, .8] },
      arms:  { space:  ['apart', .35, 1.5, .8] } },        // both arms held: together near and dry .. apart wide open hall
    drums: { level: 1, tune: 0,     // tune: semitones up or down for all drums
      decay: 1, hall: 1,            // length of the body, share in the hall
      density: .95 },               // how often a figure comes when it may
    arpRates: [1, 2, 3, 4, 6, 8],   // notes per beat: 1/4, 1/8, 1/8 triplet, 1/16, 1/16 triplet, 1/32
    range: { lead: [55, 82], ep: [57, 86], hair: [81, 96] },
    delay: { times: [[2.6667, 4], [3, 4], [4, 6]], feedback: .40, low: 240, high: 2300, level: .50 },     // left, right in 1/16
    rooms: { near: { seconds: .7, pre: .050, level: .40 }, mid: { seconds: 1.9, pre: .030, level: .55 }, far: { seconds: 9, pre: .006, level: 1.0 } }, reverb: { low: 130, high: 5200, shimmer: .07 },
    glitch: .30,                    // rare: a note that freezes or blooms backwards into the hall
    build: 75, idle: 16, fade: 26,  // seconds of playing to full layers, seconds without touch before the music thins out, seconds for the fade
    master: 1.0, ceiling: .84, voices: 26
  };
  static PARTS = { head: /^(neck|head)$/, armR: /^(clav|upper|fore|hand)R$/, armL: /^(clav|upper|fore|hand)L$/, core: /^(pelvis|spine1|spine2|chest)$/, legL: /^(thigh|shin)L$/, legR: /^(thigh|shin)R$/, shoeL: /^(foot|toe)L$/, shoeR: /^(foot|toe)R$/ };
  static TIP = { head: 'head', armR: 'handR', armL: 'handL', core: 'chest', legL: 'shinL', legR: 'shinR', shoeL: 'footL', shoeR: 'footR' };
  static VOICE = { head: 'pad', armR: 'lead', armL: 'ep', legR: 'tom', legL: 'pulse', shoeL: 'bits', shoeR: 'bits' };
  static part(bone) { return Object.keys(Sound.PARTS).find(k => Sound.PARTS[k].test(bone)) || 'core'; }

  constructor(o = {}) {
    this.on = true; this.log = o.log ? [] : null; this.seed = o.seed || (Math.random() * 2147483646 | 0) + 1; this.S = JSON.parse(JSON.stringify(Sound.SET)); this.raw = null; this.ctx = null; this.live = []; this.flash = []; this.state = 'off';
    this.p = {}; for (const k in Sound.PARTS) this.p[k] = { held: false, pull: 0, height: .5, speed: 0, pan: 0, up: 0, tilt: 0, act: 0, jerk: 0, a: {}, k: {} };
    this.arms = { a: {}, k: {} }; this.songs = Sound.compose(this.S); this.si = 0; this.pass = 0; this.ci = 0; this.cb = 0; this.behind = 0; this.hair = 0; this.fedAt = 0; this.energy = 0; this.played = 0; this.idle = 0; this.fed = 0;
  }
  rnd() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647; }

  // ------------------------------------------------ tones, computed once in small portions while the page is quiet
  static *tones(rate = 48000) {
    let s = 7; const rnd = () => { s = s * 16807 % 2147483647; return s / 1073741823.5 - 1; }, out = { rate }, hz = m => 440 * 2 ** ((m - 69) / 12);
    const finish = (a, tail = .03) => { let m = 0, dc = 0; for (const v of a) dc += v; dc /= a.length; for (let i = 0; i < a.length; i++) { a[i] -= dc * Math.min(1, i / 200); m = Math.max(m, Math.abs(a[i])); } const n = Math.round(tail * rate); for (let i = 0; i < a.length; i++) a[i] *= Math.min(1, i / 48) / m * Math.min(1, (a.length - 1 - i) / n); return a; };
    out.ep = {}; for (const m of [57, 67, 77]) {   // electric piano: a soft hammer, a tine that dies quickly, a long round tone
      const L = Math.round(rate * 3.6), a = new Float32Array(L), w = 2 * Math.PI * hz(m) / rate, z = (m - 57) / 20; for (let i = 0; i < L; i++) { const t = i / rate, k = Math.exp(-t * (1.15 + .5 * z)), b = Math.exp(-t * 3.4), q = Math.exp(-t * 19); a[i] = Math.min(1, t / .005) * (k * Math.sin(w * i + (.18 + (.95 - .4 * z) * b) * Math.sin(w * i)) + .10 * (1 - .6 * z) * q * Math.sin(w * i * 7.02) + .16 * k * Math.sin(w * i * 1.0016)); } out.ep[m] = finish(a, .4); }
    yield;
    out.bell = {}; for (const m of [76, 88]) { const L = Math.round(rate * 4.6), a = new Float32Array(L); for (const [r, g, q] of [[1, 1, .8], [1.0017, .5, .7], [2.002, .30, 1.3], [3.005, .12, 2.2], [4.17, .06, 5], [.5, .10, .9]]) { const w = 2 * Math.PI * hz(m) * r / rate; if (w > 2.7) continue; const c = 2 * Math.cos(w), k = Math.exp(-q * 1.25 / rate); let y1 = 0, y2 = -Math.sin(w), e = g; for (let i = 0; i < L; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; a[i] += y2 * e; e *= k; } } out.bell[m] = finish(a, .2); }
    yield;
    { const L = Math.round(rate * .16), a = new Float32Array(L), w = 2 * Math.PI * hz(93) / rate; for (let i = 0; i < L; i++) a[i] = Math.sin(Math.PI * i / L) ** 2 * (Math.sin(w * i) + .2 * Math.sin(2 * w * i)); out.grain = { 93: finish(a, .01) }; }
    { const src = out.ep[67], L = Math.round(rate * 1.7), a = new Float32Array(L); for (let i = 0; i < L; i++) a[i] = src[L - i] * (i / L) ** 1.6; out.back = { 67: finish(a, .05) }; }
    { const L = Math.round(rate * .12), a = new Float32Array(L), w = 2 * Math.PI * hz(88) / rate; for (let i = 0; i < L; i++) { const t = i / rate; a[i] = Math.min(1, t / .002) * Math.sin(w * i * (1 + .06 * Math.exp(-t * 60))) * Math.exp(-t * 42); } out.drop = { 88: finish(a, .02) }; }
    { const L = Math.round(rate * .9), a = new Float32Array(L); let l = 0, h = 0; for (let i = 0; i < L; i++) { const t = i / rate; l += (rnd() - l) * .16; h += (l - h) * .035; a[i] = (l - h) * Math.min(1, t / .010) * (Math.exp(-t * 16) + .30 * Math.exp(-t * 4)); } out.breath = finish(a, .1); }
    { const L = Math.round(rate * 5), a = new Float32Array(L); let ph = 0, l = 0, l2 = 0; for (let i = 0; i < L; i++) { const t = i / rate; ph += 2 * Math.PI * (36.71 + 26 * Math.exp(-t * 16)) / rate; l += (rnd() - l) * .012; l2 += (l - l2) * .02; a[i] = Math.min(1, t / .006) * Math.sin(ph) * Math.exp(-t * 1.5) * .8 + l2 * 5 * Math.min(1, t / .05) * Math.exp(-t * .95) * (1 + .5 * Math.sin(t * 9 + 2 * Math.sin(t * 3))); } out.boom = finish(a, .5); }
    out.tom = {}; for (const m of [29, 34, 40, 46]) {   // big drum: the pitch falls fast, two overtones of a skin, driven a little
      const L = Math.round(rate * 2.6), a = new Float32Array(L), f0 = hz(m), D = 1.75 - (m - 29) * .035; let ph = 0, n = 0; for (let i = 0; i < L; i++) { const t = i / rate; ph += 2 * Math.PI * f0 * (1 + 1.25 * Math.exp(-t * 34) + .07 * Math.exp(-t * 6)) / rate; n += (rnd() - n) * .05; const b = Math.exp(-t * 3.2 / D), x = b * Math.sin(ph) + .42 * Math.exp(-t * 7) * Math.sin(ph * 1.504) + .26 * Math.exp(-t * 10) * Math.sin(ph * 2.0) + .12 * Math.exp(-t * 15) * Math.sin(ph * 2.96) + .5 * n * Math.exp(-t * 26); a[i] = Math.min(1, t / .0015) * Math.tanh(1.9 * x); } out.tom[m] = finish(a, .3); yield; }
    { const L = Math.round(rate * .22), a = new Float32Array(L); let y1 = 0, y2 = 0, h = 0; const w = 2 * Math.PI * 270 / rate, R = .985; for (let i = 0; i < L; i++) { const t = i / rate, x = rnd(), y = x + 2 * R * Math.cos(w) * y1 - R * R * y2; y2 = y1; y1 = y; h += (x - h) * .22; a[i] = Math.min(1, t / .0008) * (y * .09 * Math.exp(-t * 28) + h * .55 * Math.exp(-t * 95)); } out.skin = finish(a, .03); }
    { const L = rate * 6, a = new Float32Array(L), F = rate; let p0 = 0, p1 = 0, p2 = 0; for (let i = 0; i < L + F; i++) { const n = rnd(); p0 += (n - p0) * .02; p1 += (n - p1) * .09; p2 += (n - p2) * .35; const v = p0 * 3 + p1 + p2 * .3; if (i < L) a[i] = v * Math.min(1, i / F); else a[i - L + 0] += v * (1 - (i - L) / F); } let m = 0; for (const v of a) m = Math.max(m, Math.abs(v)); for (let i = 0; i < L; i++) a[i] /= m; out.wind = a; }
    yield;
    {   // far voices: a sung vowel that swells and dies
      const L = Math.round(rate * 3.4), a = new Float32Array(L), f0 = hz(69), form = f => Math.exp(-(((f - 640) / 190) ** 2)) + .55 * Math.exp(-(((f - 1120) / 230) ** 2)) + .16 * Math.exp(-(((f - 2600) / 420) ** 2)); for (const cents of [-7, 6]) for (let h = 1; h < 8; h++) { const f = f0 * h * 2 ** (cents / 1200), w = 2 * Math.PI * f / rate, c = 2 * Math.cos(w), g = (form(f) + .12) / h; let y1 = 0, y2 = -Math.sin(w); for (let i = 0; i < L; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; a[i] += y * g; } } for (let i = 0; i < L; i++) a[i] *= Math.sin(Math.PI * Math.pow(i / L, .8)) ** 2; out.choir = { 69: finish(a, .1) }; }
    yield;
    out.room = {}; for (const [name, R] of Object.entries(Sound.SET.rooms)) { if (name !== 'mid') continue; const L = Math.round(rate * R.seconds), pair = []; for (let ch = 0; ch < 2; ch++) {   // three bands of noise, the high ones die sooner
      const a = new Float32Array(L); let l1 = 0, l2 = 0, e = 0; const T = R.seconds, k1 = Math.exp(-6.9 / (T * .95) / rate), k2 = Math.exp(-6.9 / (T * .62) / rate), k3 = Math.exp(-6.9 / (T * .27) / rate), rise = 90 / T; let g1 = 1, g2 = 1, g3 = 1;
      for (let i = 0; i < L; i++) { const n = rnd(); l1 += (n - l1) * .055; l2 += (n - l2) * .33; const on = 1 - Math.exp(-i / rate * rise); a[i] = on * (l1 * 1.7 * g1 + (l2 - l1) * .9 * g2 + (n - l2) * .32 * g3); g1 *= k1; g2 *= k2; g3 *= k3; }
      const z = Math.round(L * .13); for (let i = L - z; i < L; i++) a[i] *= (L - i) / z; for (const v of a) e += v * v; e = 1 / Math.sqrt(e); for (let i = 0; i < L; i++) a[i] *= e; pair.push(a); yield; } out.room[name] = pair; }
    return out;
  }
  prepare() {   // called when the figure is on the screen
    const it = Sound.tones(), idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 60), go = () => { if (this.raw) return; const r = it.next(); if (!r.done) return idle(go); this.raw = r.value; const all = [], walk = o => { if (o instanceof Float32Array || Array.isArray(o)) all.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); }; walk(this.raw); const one = () => { if (this.ctx) return; if (!all.length) { if (this.on && !document.hidden) this.open_(); return; } this.wrap(all.pop(), this.raw.rate); idle(one); }; idle(one); }; idle(go);
  }

  // ------------------------------------------------ live glitch: keeps the last seconds of the mix and replays pieces of it
  static WORKLET = `registerProcessor('glitch', class extends AudioWorkletProcessor {
    constructor() { super(); this.N = 1 << 18; this.r = [new Float32Array(this.N), new Float32Array(this.N)]; this.q = []; this.c = null; this.hold = [0, 0]; this.ph = 0; this.port.onmessage = e => { if (e.data === 'clear') { this.q = []; this.c = null; for (const a of this.r) a.fill(0); } else if (this.q.length < 8) this.q.push(e.data); }; }
    at(a, x) { const i = Math.floor(x), f = x - i, M = this.N - 1; return a[i & M] * (1 - f) + a[(i + 1) & M] * f; }
    process(inp, out) {
      const I = inp[0], O = out[0], Sh = out[1], M = this.N - 1, n = O[0].length, L = I[0], R = I[1] || I[0], G = Math.round(sampleRate * .13);
      for (let i = 0; i < n; i++) {
        const f = currentFrame + i, x0 = L ? L[i] : 0, x1 = R ? R[i] : 0; this.r[0][f & M] = x0; this.r[1][f & M] = x1;
        if (!this.c && this.q.length && f >= this.q[0].at) { this.c = this.q.shift(); this.c.at = Math.max(this.c.at, f); this.c.pos = 0; }
        let y0 = x0, y1 = x1; const c = this.c;
        if (c) {
          const k = f - c.at, S = c.slice, E = 5200; let v0 = x0, v1 = x1, g = 1;
          if (c.kind === 'freeze') { const h = S >> 1, u = k % S, u2 = (k + h) % S, a = Math.sin(Math.PI * u / S) ** 2; v0 = a * this.at(this.r[0], c.at - S + u) + (1 - a) * this.at(this.r[0], c.at - S + u2); v1 = a * this.at(this.r[1], c.at - S + u) + (1 - a) * this.at(this.r[1], c.at - S + u2); }
          else if (c.kind === 'bloom') { const q = k / c.dur; g = .25 + .9 * q; v0 = this.at(this.r[0], c.at - 1 - k); v1 = this.at(this.r[1], c.at - 1 - k); }
          const w = Math.max(0, Math.min(1, k / E, (c.dur - k) / E)); y0 += (v0 * g - y0) * w; y1 += (v1 * g - y1) * w; if (k >= c.dur) this.c = null;
        }
        O[0][i] = y0; O[1][i] = y1;
        if (Sh) { this.ph = (this.ph + 1) % G; const p = this.ph / G, p2 = (p + .5) % 1, a = Math.sin(Math.PI * p) ** 2, b = 1 - a, d1 = (1 - p) * G + 2, d2 = (1 - p2) * G + 2; Sh[0][i] = a * this.at(this.r[0], f - d1) + b * this.at(this.r[0], f - d2); Sh[1][i] = a * this.at(this.r[1], f - d1) + b * this.at(this.r[1], f - d2); }
      }
      return true; } });
  // the far room: eight feedback delays with damping, slightly moving, fed through diffusers
  registerProcessor('hall', class extends AudioWorkletProcessor {
    constructor(o) { super(); const T = o.processorOptions.seconds, k = sampleRate / 48000 * (o.processorOptions.scale || 1); this.len = [2473, 2767, 3217, 3557, 3907, 4327, 4793, 5261].map(v => Math.round(v * k * 1.25)); this.N = 16384; this.d = this.len.map(() => new Float32Array(this.N)); this.g = Float64Array.from(this.len, l => Math.pow(10, -3 * l / (T * sampleRate))); this.lp = new Float64Array(8); this.v = new Float64Array(8); this.w = 0; this.t = 0; this.ap = [142, 379, 672, 1031, 157, 397, 653, 1009].map(v => ({ b: new Float32Array(Math.round(v * k)), i: 0 })); }
    dif(x, a) { for (let j = a; j < a + 4; j++) { const p = this.ap[j], b = p.b, y = b[p.i], v = x + .62 * y; b[p.i] = v; x = y - .62 * v; if (++p.i === b.length) p.i = 0; } return x; }
    process(inp, out) {
      const I = inp[0], O = out[0], n = O[0].length, M = this.N - 1, d = this.d, v = this.v, lp = this.lp, m0 = 14 * Math.sin(this.t * .47), m1 = 14 * Math.sin(this.t * .71 + 1), m2 = 14 * Math.sin(this.t * .33 + 2), m3 = 14 * Math.sin(this.t * .59 + 3); this.t += n / sampleRate; const mod = [m0, 0, m1, 0, m2, 0, m3, 0], old = this.mod || mod;
      for (let i = 0; i < n; i++) {
        const a = this.dif(I[0] ? I[0][i] : 0, 0), b = this.dif(I[1] ? I[1][i] : I[0] ? I[0][i] : 0, 4), f = i / n; let s = 0;
        for (let j = 0; j < 8; j++) { let x; if (mod[j] !== 0) { const p = this.w - this.len[j] - 16 - old[j] - (mod[j] - old[j]) * f, q = Math.floor(p), u = p - q; x = d[j][q & M] * (1 - u) + d[j][(q + 1) & M] * u; } else x = d[j][(this.w - this.len[j]) & M]; lp[j] += (x - lp[j]) * (.27 - .010 * j); x = (lp[j] * .88 + x * .12) * this.g[j]; v[j] = x < 1e-12 && x > -1e-12 ? 0 : x; s += v[j]; }
        s *= .25; for (let j = 0; j < 8; j++) d[j][this.w & M] = v[j] - s + (j & 1 ? b : a) * .35; this.w = (this.w + 1) & 0x3fffffff;
        O[0][i] = v[0] - v[2] + v[4] - v[6] + .35 * (v[1] - v[5]); O[1][i] = v[1] - v[3] + v[5] - v[7] + .35 * (v[2] - v[6]);
      }
      this.mod = mod; return true; } });`;

  // ------------------------------------------------ signal path
  build(ctx) {
    const S = this.S, c = this.ctx = ctx, G = (g = 1) => { const n = c.createGain(); n.gain.value = g; return n; }, F = (type, f, q = .7) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; for (const x of ['frequency', 'Q', 'gain', 'detune']) try { n[x].automationRate = 'k-rate'; } catch {} return n; }, chain = (...a) => { a.reduce((x, y) => (x.connect(y), y)); return a[a.length - 1]; };
    if (!this.raw || this.raw.rate !== c.sampleRate) { const it = Sound.tones(c.sampleRate); let r; do r = it.next(); while (!r.done); this.raw = r.value; }
    const wrap = a => this.wrap(a, c.sampleRate), T = this.raw, many = o => Object.entries(o).map(([m, a]) => ({ m: +m, b: wrap(a) }));
    this.tone = { ep: many(T.ep), bell: many(T.bell), grain: many(T.grain), back: many(T.back), drop: many(T.drop), choir: many(T.choir), breath: [{ m: 0, b: wrap(T.breath) }], boom: [{ m: 0, b: wrap(T.boom) }], tom: many(T.tom), skin: [{ m: 0, b: wrap(T.skin) }] };
    this.step = 60 / S.bpm / 4;
    // master: gentle glue, then a curve that cannot pass the ceiling
    this.out = G(0); const shape = c.createWaveShaper(), cur = new Float32Array(4097), C = S.ceiling, K = C * .62; for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 1, a = Math.abs(x) * 2, y = a < K ? a : K + (C - K) * Math.tanh((a - K) / (C - K)); cur[i] = Math.sign(x) * y; } shape.curve = cur;
    const glue = c.createDynamicsCompressor(); glue.threshold.value = -17; glue.ratio.value = 2.4; glue.attack.value = .014; glue.release.value = .26; glue.knee.value = 14; this.pre = G(.52); this.water = F('lowpass', 17000, 1); this.deep = F('lowpass', 17000, -3); chain(this.pre, this.water, this.deep, F('highpass', 26, .6), F('peaking', 260, .8), glue, this.out, G(.5), shape, c.destination); this.glue = glue; this.shape = shape;
    // music (all but bass and hits) runs through the glitch, the room and the echo are added after it so they stay whole
    this.mix = G(1); this.wet = G(1); this.wet.connect(this.pre); this.duck = G(1); this.under = G(1); this.duck.connect(this.under); this.under.connect(this.mix); this.mix.connect(this.wet);
    const R = S.reverb; this.room = {}; this.small = null; for (const [n, q] of Object.entries(S.rooms)) { const i = G(1); this.room[n] = i; if (n === 'far') { const a = F('highpass', R.low, .6), b = F('lowpass', R.high * .7, .5), g = G(q.level); chain(i, a, b); g.connect(this.pre); this.hall = { from: b, to: g }; continue; } const pre = c.createDelay(.2), g = G(q.level); pre.delayTime.value = q.pre; chain(i, F('highpass', R.low, .6), F('lowpass', R.high, .5), pre, g); (this.small = this.small || []).push(g); }
    // echo: the first repeat comes from the other side, every next one crosses over, gets darker and goes deeper into the far room
    const D = S.delay, tap = T => { const i = G(1), o = G(1), l = [0, 1].map(n => { const d = c.createDelay(2), g = G(n ? 0 : 1); d.delayTime.value = T * this.step; chain(i, d, g, o); return { d, g }; }); return { i, o, l }; }, A = tap(D.times[1][0]), Z = tap(D.times[1][1]), f1 = G(D.feedback), f2 = G(D.feedback), pan = v => { const p = c.createStereoPanner(); p.pan.value = v; return p; }, cross = c.createChannelSplitter(2), eh = F('highpass', D.low, .5); this.echo = G(1); this.taps = [A.l, Z.l]; this.taps.now = 0; this.tap = 1; this.tapped = 0; this.open = G(1); this.turned = pan(0);
    this.echo.channelCount = 2; this.echo.channelCountMode = 'explicit'; chain(this.echo, eh, F('lowpass', D.high, .5)).connect(cross); cross.connect(Z.i, 0); cross.connect(A.i, 1);
    const la = F('lowpass', D.high * .75, .5), lb = F('lowpass', D.high * .75, .5), ha = F('highpass', D.low, .5), hb = F('highpass', D.low, .5); chain(A.o, la, ha, f1, Z.i); chain(Z.o, lb, hb, f2, A.i); const eo = G(D.level); chain(A.o, pan(-.62), eo); chain(Z.o, pan(.62), eo); chain(eo, this.open, this.turned, this.pre); const e1 = G(.22), e2 = G(.55), e3 = pan(.4), e4 = pan(-.4); eo.connect(e1); e1.connect(this.room.mid); f1.connect(e3); e3.connect(e2); f2.connect(e4); e4.connect(e2); e2.connect(this.room.far);
    const sway = c.createOscillator(), sd = G(.0009); sway.frequency.value = .31; sway.connect(sd); for (const l of [...A.l, ...Z.l]) sd.connect(l.d.delayTime); sway.start(); this.forever = [sway];
    // one bus per voice: tone -> air and height -> left and right with a tiny time difference -> direct sound and three rooms
    this.bus = {}; this.where = {}; let turn = 0; const bus = (k, to, cut = 18000) => {
      const b = { in: G(1), f: F('lowpass', cut, .7), g: G(S.level[k]) }; if (S.stage.home[k] === undefined) { chain(b.in, b.f, b.g, to); this.bus[k] = b; return b; }
      b.air = F('lowpass', 9000, .5); b.top = F('highshelf', 5200); b.sp = c.createChannelSplitter(2); b.gl = G(.7); b.gr = G(.7); b.tl = c.createDelay(.02); b.tr = c.createDelay(.02); b.tl.delayTime.value = b.tr.delayTime.value = .0036; b.mg = c.createChannelMerger(2); b.dry = G(.4); b.room = { near: G(0), mid: G(0), far: G(0) }; b.g.channelCount = 2; b.g.channelCountMode = 'explicit'; b.high = ['lead', 'ep', 'bell', 'bits', 'hair'].includes(k); if (b.high) b.g.gain.value *= S.highs; const soft = F('peaking', 3800, .65); soft.gain.value = b.high ? S.softness.cut : 0; chain(b.in, b.f, b.air, b.top, soft, b.g, b.sp); b.away = c.createStereoPanner(); b.mg.connect(b.away); b.sp.connect(b.gl, 0); b.sp.connect(b.gr, 1); b.gl.connect(b.tl); b.gr.connect(b.tr); b.tl.connect(b.mg, 0, 0); b.tr.connect(b.mg, 0, 1); b.mg.connect(b.dry); b.dry.connect(to); for (const n in b.room) { (n === 'far' ? b.away : b.mg).connect(b.room[n]); b.room[n].connect(this.room[n]); } if (S.delaySend[k]) chain(b.mg, G(S.delaySend[k]), this.echo);
      const n = ++turn * 1.7; this.where[k] = { x: 0, d: S.stage.home[k], h: 0, w: 0, fly: 0, side: 0, seed: n, T: [8.7 + n * 1.13, 23.3 + n * 1.31, 13.1 + n * .97, 39.1 - n * .83] }; this.bus[k] = b; return b; };
    const hi = this.mix; bus('bass', this.pre); bus('sub', this.pre, 900); bus('pad', this.duck, 5200); bus('lead', hi, 6500); bus('ep', hi, 3400); bus('tom', this.pre, 6500); bus('bits', hi, 6000); bus('hair', hi, 8000); bus('pulse', this.pre, 5000); bus('bed', this.duck, 3600); bus('far', this.duck, 5500);
    this.curl = { L: 0, R: 0 }; this.loose = []; this.loosened = 0; const osc = (type, f, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(); this.forever.push(o); return o; };
    const pulse = (() => { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let h = 1; h < n; h++) re[h] = 2 / (h * Math.PI) * Math.sin(Math.PI * h * .30); return c.createPeriodicWave(re, im); })(), pw = (f, det) => { const o = osc('sine', f, det); o.setPeriodicWave(pulse); return o; };
    // bass: four saws and a pulse, drive, a 24 dB filter that growls, drive again; below 120 Hz everything is mono, a clean sine an octave lower carries the weight
    { const Q = S.bass, h = this.hz(38), sat = k => { const w = c.createWaveShaper(), v = new Float32Array(1025); for (let i = 0; i < 1025; i++) v[i] = Math.tanh((i / 512 - 1) * k) / Math.tanh(k); w.curve = v; w.oversample = '2x'; return w; };
      const B = this.bass = { o: [], s: osc('sine', h / 2), drive: G(.3), f1: F('lowpass', 150, 3), f2: F('lowpass', 210, 0), push: G(.7), v: G(0), sub: G(0), vib: G(0), fm: G(0), beat: G(0), bend: c.createConstantSource(), out: G(S.level.bass * Q.level), m: 38 }, l = osc('sine', 4.8); B.bend.offset.value = 0; B.bend.start(); l.connect(B.vib);
      for (const [type, det, x] of [['saw', -9, -1], ['saw', -3, .45], ['saw', 4, -.45], ['saw', 11, 1], ['pulse', 1, 0]]) { const o = type === 'saw' ? osc('sawtooth', h, det) : pw(h, det), g = G(type === 'saw' ? .30 : .26), q = pan(x * Q.wide); B.vib.connect(o.detune); B.bend.connect(o.detune); chain(o, g, q, B.drive); B.o.push(o); }
      // the filter is moved by half of the played pitch (snarl) and by two slow unrelated waves (uneven beating)
      B.half = osc('sine', h / 2); B.half.connect(B.fm); const b1 = osc('sine', 2.3), b2 = osc('sine', 3.7); b1.connect(B.beat); b2.connect(B.beat); for (const f of [B.f1, B.f2]) { f.detune.automationRate = 'a-rate'; B.fm.connect(f.detune); B.beat.connect(f.detune); }
      chain(B.drive, sat(2.4), B.f1, B.f2, B.push, sat(1.9), F('lowpass', 2800, -3), B.trem = G(1), B.v); const mono = G(1); mono.channelCount = 1; mono.channelCountMode = 'explicit'; chain(B.v, mono, F('lowpass', 120, -6), B.out); B.pan = pan(0); chain(B.v, F('highpass', 120, -6), G(-1.7), B.pan, B.out); chain(B.s, B.sub, B.yield = G(1), B.out); B.out.connect(this.pre);
      const sp = G(Q.space); chain(B.v, F('highpass', 240, 0), sp); sp.connect(this.room.mid); sp.connect(this.room.far); }
    const warm = () => { const w = c.createWaveShaper(), k = .2 + 2.5 * S.warmth, v = new Float32Array(1025); for (let i = 0; i < 1025; i++) v[i] = Math.tanh((i / 512 - 1) * k) / k; w.curve = v; return w; };
    // brass and choir: four slow voices, two layers each, through a low-pass that swells open, and beside it through three vowel formants
    { const P = this.pad = { o: [], n: [57, 62, 64, 69], mix: G(.17), l1: F('lowpass', 420, 2.5), l2: F('lowpass', 700, .5), brass: G(.8), f: [F('bandpass', 600, 5), F('bandpass', 1100, 7), F('bandpass', 2500, 8)], g: [G(.9), G(.5), G(.16)], v: G(0) }, sp = [-.35, .35, -.15, .15].map(v => pan(v));
      P.n.forEach((m, i) => { for (const d of [-6, 6]) { const o = d < 0 ? osc('sawtooth', this.hz(m), d) : i % 2 ? pw(this.hz(m), d) : osc('sawtooth', this.hz(m), d); o.connect(P.mix); P.o.push([o, i]); this.loose.push([o.detune, d]); } }); chain(P.mix, P.l1, P.l2, P.brass, P.v); P.f.forEach((f, i) => { P.mix.connect(f); f.connect(P.g[i]); P.g[i].connect(P.v); }); P.tail = warm(); chain(P.v, P.tail, this.bus.pad.in); }
    // lead: two alternating players, each a saw and a pulse slightly apart, filter with a slow brassy opening, vibrato that arrives late
    this.lead = { u: [0, 1].map(() => { const U = { o: [osc('sawtooth', 440, -5), pw(440, 5)], f1: F('lowpass', 300, 3.5), f2: F('lowpass', 600, .5), v: G(0), vib: G(0), lfo: osc('sine', 5.1), bend: G(0), m: 0 }, a = G(.30); U.lfo.connect(U.vib); U.o.forEach((o, i) => { U.vib.connect(o.detune); o.connect(a); this.loose.push([o.detune, i ? 5 : -5]); }); U.tail = warm(); chain(a, U.f1, U.f2, U.v, U.tail, this.bus.lead.in); return U; }), now: 0, t: -9, n: 0, on: false };
    // bed: tonic and fifth far below everything, and wind
    { const B = this.bed = { o: [osc('triangle', this.hz(38), -4), osc('triangle', this.hz(50), 5), osc('sine', this.hz(45))], v: G(0), wind: G(0), f: F('lowpass', 420, .6) }, l = osc('sine', .07), ld = G(140); l.connect(ld); ld.connect(B.f.frequency); B.o.forEach((o, i) => { const g = G([.34, .20, .26][i]); o.connect(g); g.connect(B.f); }); B.f.connect(B.v); const w = c.createBufferSource(), wf = F('bandpass', 1900, .5), l2 = osc('sine', .043), l2d = G(600); w.buffer = wrap(T.wind); w.loop = true; w.start(); this.forever.push(w); l2.connect(l2d); l2d.connect(wf.frequency); w.connect(wf); wf.connect(B.wind); B.wind.connect(B.v); B.v.connect(this.bus.bed.in); }
    this.gates = new Map([...Object.values(this.bus).filter(b => b.sp).map(b => [b.g, b.sp]), [this.bass.out, this.pre], [this.bed.v, this.bus.bed.in], ...[this.pad, ...this.lead.u].map(v => [v.v, v.tail])].map(([n, to]) => [n, { to, on: true, t: 0 }]));
    this.pos = 0; this.cb = 0; this.ghost = false; this.pad.n = this.chord.pad; this.next = 0; this.arpN = 0; this.last = {}; this.phrase = []; this.glitchFree = 0; this.placed = -1; this.answer = null; this.param = new Map(); this.time = 0;
    return this.addGlitch();
  }
  async addGlitch() {
    const c = this.ctx, H = this.hall, plain = () => { const v = c.createConvolver(); v.normalize = false; v.buffer = this.wrap(this.raw.room.mid, c.sampleRate); for (const g of this.small) g.connect(v); v.connect(this.pre); H.from.connect(v); }; if (!c.audioWorklet) return plain(); let url; try { url = URL.createObjectURL(new Blob([Sound.WORKLET], { type: 'text/javascript' })); await c.audioWorklet.addModule(url); if (this.ctx !== c) return; const h = new AudioWorkletNode(c, 'hall', { outputChannelCount: [2], processorOptions: { seconds: this.S.rooms.far.seconds * this.S.hall } }), n = this.glitch = new AudioWorkletNode(c, 'glitch', { numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [2, 2] }), sh = c.createGain(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700; sh.gain.value = this.S.reverb.shimmer; H.from.connect(h); h.connect(H.to); const m = new AudioWorkletNode(c, 'hall', { outputChannelCount: [2], processorOptions: { seconds: this.S.rooms.mid.seconds, scale: .42 } }); for (const g of this.small) g.connect(m); m.connect(this.pre); this.mix.disconnect(this.wet); this.mix.connect(n); n.connect(this.wet, 0); n.connect(hp, 1); hp.connect(sh); sh.connect(this.room.far); } catch (e) { this.glitch = null; plain(); console.info('sound: simple room, no glitch layer:', e.message); } finally { if (url) URL.revokeObjectURL(url); }
  }
  /** Samples -> audio buffer, made once; needs no audio context, so it is done while the page is quiet. */
  wrap(a, rate) { this.made = this.made || new Map(); let b = this.made.get(a); if (b) return b; const list = Array.isArray(a) ? a : [a]; b = new AudioBuffer({ numberOfChannels: list.length, length: list[0].length, sampleRate: rate }); list.forEach((x, i) => b.copyToChannel(x, i)); this.made.set(a, b); return b; }
  hz(m) { return 440 * 2 ** ((m - 69) / 12); }
  /** Smooth change of a parameter; small changes are skipped. */
  to(p, v, t, tau) { const l = this.param.get(p); if (l !== undefined && Math.abs(l - v) < 1e-6 + Math.abs(l) * .008) return; this.param.set(p, v); p.setTargetAtTime(v, t, tau); }

  // ------------------------------------------------ harmony
  /** Reads the songs of the settings: names of notes become numbers. */
  static compose(S) {
    const pc = n => (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? 11 : 0)) % 12, midi = n => { const o = +n.slice(-1), k = n.slice(0, -1), flat = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 })[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? -1 : 0); return 12 * (o + 1) + flat; };
    return S.songs.map(g => { const scale = g.scale.split(' ').map(pc), read = c => { const pad = c.pad.split(' ').map(midi), b = pc(c.bass), tones = [...new Set([...pad.map(m => m % 12), b])]; let at = 0; const lead = c.lead.split(' ').map(x => { const [n, l] = x.split('/'), e = { at, len: +l, m: n === '-' ? null : midi(n) }; at += e.len; return e; }); return { n: c.n, bars: c.bars, tense: !!c.tense, b, pad, c: tones, safe: [...new Set([...tones, ...scale.filter(p => !tones.some(q => (p - q + 12) % 12 === 1 || (q - p + 12) % 12 === 1))])], lead }; }; return { name: g.name, tint: g.tint, chords: g.chords.map(c => { const x = read(c); if (c.or) x.or = read(c.or); return x; }) }; });
  }
  get M() { return this.songs[this.si]; }
  get chord() { const c = this.M.chords[this.ci]; return c.or && (this.pass + this.si) % 2 ? c.or : c; }
  get beatNow() { return this.cb * 4 + this.pos / 4; }
  /** Note of the current chord (strong) or one that does not rub against it, next to a wished height, without repeating itself. */
  note(want, strong, voice, lo, hi) {
    const ch = this.chord, pool = strong || this.rnd() < .45 ? ch.c : ch.safe; let best = null, bd = 1e9;
    for (let m = Math.ceil(lo); m <= hi; m++) { if (!pool.includes(m % 12)) continue; const d = Math.abs(m - want) + (m === this.last[voice] ? 2.6 : 0) + this.rnd() * 1.2; if (d < bd) { bd = d; best = m; } } this.last[voice] = best; return best;
  }
  /** The composed note in the register of the hand: as written in the middle, a harmony note below or above at the ends. */
  reach(m) { const h = this.coda ? .5 : ((this.p.armR.k.register ?? 0) + 1) / 2, [lo, hi] = this.S.range.lead, zone = h < .22 ? -1 : h > .86 ? 1 : 0; this.zone = zone; if (zone) for (let k = 3; k < 10; k++) { const x = m + k * zone; if (x >= lo && x <= hi && this.chord.c.includes(x % 12)) return x; } return m; }
  get shade() { return 2 ** ((.5 - this.S.dark) * 2); }
  /** New chord: every voice of the pad glides to its next note, held notes simply stay; the filter leans into tension and opens warmly on the resolution. */
  change(t) {
    const c = this.chord, a = this.pad, k = this.shade, [g0, g1] = this.S.glide, was = this.wasTense; this.wasTense = c.tense; this.cb = 0; this.pos = 0; this.ghost = this.rnd() < this.S.stage.distant * 1.3; if (!was || c.tense) this.coda = false; a.n = c.pad;
    for (const [o, i] of a.o) o.frequency.setTargetAtTime(this.hz(a.n[i]), t, (g0 + (g1 - g0) * i / 3) / 2.6); const top = c.tense ? 1050 : was ? 1500 : 1000;
    for (const [f, x] of [[a.l1, 1], [a.l2, 1.7]]) { f.frequency.setTargetAtTime(top * x * k, t + .1, c.tense ? 1.6 : .7); if (!c.tense) f.frequency.setTargetAtTime(760 * x * k, t + 3, 2); } for (const m of a.n) this.note_(t, m, 'pad');
    const fifth = c.c.includes((c.b + 7) % 12) ? 7 : 0; [[38, 0], [50, 0], [45, fifth]].forEach(([near, up], i) => { let m = near - 6; while (m % 12 !== (c.b + up) % 12) m++; this.bed.o[i].frequency.setTargetAtTime(this.hz(m), t, .8); });
    if (this.freed) this.melted = t; if (this.final && this.freed) { this.hit(t, 1, this.final.k); this.final = null; }
    if (this.log) this.log.push({ t, change: c.n, song: this.M.name, tense: c.tense, freed: !!this.freed }); this.freed = false;
  }
  /** Which chord comes next. */
  advance(free) {
    const l = this.M.chords; if (free) { do this.ci++; while (this.ci < l.length && l[this.ci].tense); this.freed = true; } else this.ci++; if (this.ci >= l.length) this.nextSong();
  }
  nextSong() { this.ci = 0; if (++this.si >= this.songs.length) { this.si = 0; this.pass++; } }
  note_(t, m, voice, v = 0) { if (this.log) this.log.push({ t: +t.toFixed(4), m, voice, chord: this.chord.n, mode: this.M.name, ok: voice === 'lead' || voice === 'echo' || this.chord.safe.includes(m % 12), tone: this.chord.c.includes(m % 12) || this.chord.b === m % 12, strong: this.pos % 4 === 0 }); if (v) { this.flash.push([t, v, voice]); if (this.flash.length > 40) this.flash.shift(); } }

  // ------------------------------------------------ playing one tone
  shot(kind, m, t, v, bus, o = {}) {
    const c = this.ctx, high = this.bus[bus].high; t = Math.max(t, c.currentTime);
    if (high) { const Q = this.S.softness, slot = Math.round(t / this.step), hair = bus === 'hair'; if (slot !== this.slot) { this.slot = slot; this.stacked = 0; } if (!o.first && this.stacked >= Q.stack - (hair ? 1 : 0)) return; this.stacked++; if (v > .5) v = .5 + (v - .5) * Q.top; if (m > 90) v *= 10 ** (-(m - 90) / 12 * Q.slope / 20); }
    while (this.live.length >= this.S.voices) { const x = this.live.shift(); x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, .008); try { x.s.stop(t + .06); } catch {} }
    const set = this.tone[kind], e = m == null ? set[0] : set.reduce((a, b) => Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a), s = c.createBufferSource(), g = c.createGain(); s.buffer = e.b; const rate = m == null ? o.rate || 1 : 2 ** ((m - e.m + (this.rnd() - .5) * this.S.drift / 60) / 12); if (o.slide) { s.playbackRate.setValueAtTime(rate * 2 ** (-o.slide / 12), t); s.playbackRate.setTargetAtTime(rate, t + .25, .38); } else s.playbackRate.value = rate; if (o.pan !== undefined) v *= 1.41; const far = this.where[bus]?.d || 0, soft = ['boom', 'breath', 'tom', 'skin'].includes(kind) ? 0 : kind === 'drop' ? .0015 : (high ? this.S.softness.attack : .001) + .055 * far * far; if (soft > .001) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + soft); } else g.gain.value = v; s.connect(g); let end = g; if (o.pan !== undefined) { end = c.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(end); } end.connect(this.bus[bus].in);
    this.bus[bus].until = Math.max(this.bus[bus].until || 0, t + 4); this.gate(this.bus[bus].g, true, t); const x = { s, g }; this.live.push(x); s.onended = () => { const i = this.live.indexOf(x); if (i >= 0) this.live.splice(i, 1); s.disconnect(); g.disconnect(); if (end !== g) end.disconnect(); }; if (o.len) { g.gain.setValueAtTime(v, t + o.len); g.gain.setTargetAtTime(0, t + o.len, .09); s.start(t); s.stop(t + o.len + .6); } else s.start(t); if (m != null) this.note_(t, m, o.tune ? 'echo' : bus, o.quiet ? 0 : v);
  }
  /** One drum: body in tune with the chord, skin and mallet by strength; pads and the low sine of the bass step back for a moment. */
  hit(t, v, k = 'legL', o = {}) {
    const S = this.S.drums, c = this.p[k].k, ch = this.chord, five = (ch.b + 7) % 12, ok = ch.c.includes(five) ? [ch.b, five] : [ch.b], want = (c.size || 33) + S.tune + (o.up || 0); let m = 33, bd = 99; for (let x = 28; x < 56; x++) if (ok.includes(x % 12) && Math.abs(x - want) < bd) { bd = Math.abs(x - want); m = x; }
    const bus = k === 'legL' ? 'pulse' : 'tom', q = v * S.level * (.94 + .12 * this.rnd()), len = S.decay < 1 ? 2.4 * S.decay : 0; this.shot('tom', m, t, q, bus, len ? { len } : {}); this.shot('skin', null, t, q * (.35 + .65 * v) * (c.bright || .7) * (.85 + .3 * this.rnd()), bus, { rate: 2 ** ((m - 36) / 40) * (.95 + .1 * this.rnd()) });
    if (v > .3) { this.struck = t; this.force = v; } if (v > .45) { const d = this.duck.gain, y = this.bass.yield.gain; d.setTargetAtTime(1 - .32 * v, t, .012); d.setTargetAtTime(1, t + .16, .45); y.setTargetAtTime(1 - .65 * v, t, .006); y.setTargetAtTime(1, t + .14, .10); }
  }
  /** What a leg drums. The heavy stroke falls on the bar (left) or on its middle (right), the pickup comes before it, then there is silence. */
  drums(k, t, i) {
    const p = this.p[k], a = p.act, D = this.S.drums.density, r = () => this.rnd(), step = this.step, left = k === 'legL', other = this.p[left ? 'legR' : 'legL'], wild = p.speed > 2.2, hum = () => .004 * r(); if (a <= .05) return;
    if (p.due && t >= p.due && i % 2 === 0) { p.due = 0; if (p.held) this.hit(t, Math.min(1, .5 + .28 * p.speed), k); return; }   // the first pull decides the second stroke
    if (!p.held) { if (i % 4 === 0 && a > .09) this.hit(t, Math.min(.7, a * 1.3), k); return; }
    const c = p.k, f = Math.max(0, Math.min(3, Math.floor(c.figure))), home = left ? 14 : 6; if (f === 3) { if (i % 16 === (home + 2) % 16) this.hit(t, c.strike, k); else if (this.cb + this.pos && t - (p.from || 0) > .6) { const u = ((i - home - 2 + 32) % 16) / 16; this.hit(t + hum(), c.strike * (.10 + .55 * u * u), k); } return; }
    if (i % 8 !== 6) return; const main = i === home; if (!main && !wild && r() > (other.act > .05 ? 0 : .55)) return; if (r() > D && !wild) return;
    const v = c.strike * (main || wild ? 1 : .62), at = t + 2 * step, up = left ? 0 : 5;
    if (f === 1) this.hit(at - (r() < .65 ? 2 : 1) * step + hum(), v * .45, k, { up }); else if (f === 2) { this.hit(t + hum(), v * .38, k, { up: up ? 12 : 7 }); this.hit(t + step + hum(), v * .55, k, { up: up ? 7 : 0 }); } this.hit(at, v, k);
  }
  /** A note of the lead: it slides in from below, opens slowly like brass, and only then begins to vibrate. */
  sing(t, m, soft, first) {
    const L = this.lead, S = this.S, p = this.p.armR, old = L.u[L.now], tied = L.on && !first && Math.abs(m - old.m) <= 7; if (!tied) { if (L.on) this.hush(t, false); L.now ^= 1; } const U = L.u[L.now]; this.gate(U.v, true, t); const h = this.hz(m), k = this.shade, sw = S.swell[1] - (S.swell[1] - S.swell[0]) * Math.min(1, p.speed / 2), peak = Math.min(4200, (h * 3.4 + 500) * k), v = Math.min(1, .55 + .45 * Math.max(p.act, this.coda ? .5 : 0)) * soft;
    for (const o of U.o) { const f = o.frequency; f.cancelScheduledValues(t); if (tied) f.setTargetAtTime(h, t, .09 + .06 * this.rnd()); else { f.setValueAtTime(h * 2 ** (-(p.k.slide || S.lead.slide) * (.7 + .4 * this.rnd()) / 12), t); f.setTargetAtTime(h, t + .02, .075); } }
    U.bend.gain.cancelScheduledValues(t); this.loose.filter(x => U.o.some(o => o.detune === x[0])).forEach(x => { x[0].cancelScheduledValues(t); x[0].setTargetAtTime(x[1], t, .05); });
    for (const [f, x] of [[U.f1, 1], [U.f2, 1.5]]) { const q = f.frequency; q.cancelScheduledValues(t); if (!tied) q.setTargetAtTime(Math.max(180, h * 1.1) * x * k, t, .012); q.setTargetAtTime(peak * x, t + .03, sw * .55); q.setTargetAtTime(peak * x * .52, t + .03 + sw * 1.9, .75); }
    const g = U.v.gain; g.cancelScheduledValues(t); if (!tied) g.setTargetAtTime(v * .34, t, .010); g.setTargetAtTime(v, t + .03, sw * .5); g.setTargetAtTime(v * .78, t + sw * 2, .9);
    const w = U.vib.gain; w.cancelScheduledValues(t); w.setTargetAtTime(0, t, .06); this.param.delete(w); U.lfo.frequency.setTargetAtTime(4.7 + .8 * this.rnd(), t, .3);
    if (!tied) this.shot('breath', null, t, .10 * soft, 'lead', { first: true }); U.m = m; L.t = t; L.on = true; L.n++; this.last.lead = m; this.bus.lead.until = t + 12; this.gate(this.bus.lead.g, true, t); this.note_(t, m, 'lead', .5 * v); this.phrase.push([0, m]); if (this.phrase.length > 12) this.phrase.shift();
  }
  /** End of a phrase: the note fades into the hall and sinks a little. */
  hush(t, fall = true) { const L = this.lead, U = L.u[L.now]; if (!L.on) return; L.on = false; U.v.gain.cancelScheduledValues(t); U.v.gain.setTargetAtTime(0, t, fall ? .75 : .42); U.f1.frequency.cancelScheduledValues(t); U.f1.frequency.setTargetAtTime(380 * this.shade, t, .9); if (fall) { const c = this.S.fall * (.55 + .9 * this.rnd() * .7); for (const x of this.loose) if (U.o.some(o => o.detune === x[0])) x[0].setTargetAtTime(x[1] - c, t + .1, .8); if (this.log) this.log.push({ t, fall: c }); } L.n = 0; L.t = t; }

  // ------------------------------------------------ events from the hands
  grab(bone, pan = 0) {
    const k = Sound.part(bone), p = this.p[k]; p.held = true; p.pan = pan; p.act = Math.max(p.act, .35); this.idle = 0; if (!this.wake()) return; const t = this.ctx.currentTime + .004, S = this.S;
    if (this.next < t - .3 || !this.started) this.start(t);   // the very first touch is the first beat
    this.shot('breath', null, t, k === 'core' || k === 'legL' ? .10 : .16, { head: 'pad', armR: 'lead', armL: 'ep', core: 'pad', legL: 'pulse', legR: 'tom', shoeL: 'bits', shoeR: 'bits' }[k], { first: true });
    { const w = this.where[Sound.VOICE[k]]; if (w) { p.sx = Math.tanh(pan * S.body.spread); w.x = p.sx * S.stage.width; w.d = Math.min(w.d, .5); w.w = 1; w.fly = 0; this.stage(t, .01); } }   // it is close and under the finger at once
    const go = (kind, at, r, v, bus, o) => this.shot(kind, this.note(at, true, bus, ...r), t, v, bus, { ...o, first: true }); this.sweep(k, p, t);
    if (k === 'armR') { this.coda = false; const b = this.beatNow, l = this.chord.lead, e = [...l].reverse().find(e => e.at <= b + .3 && e.m !== null && b < e.at + e.len) || l.find(e => e.at > b && e.m !== null) || [...l].reverse().find(e => e.m !== null); this.tune = e.m; this.sing(t, this.reach(e.m), 1, true); } else if (k === 'armL') go('ep', 60 + 16 * p.height, S.range.ep, .55, 'ep'); else if (k === 'legR' || k === 'legL') { this.hit(t, .62, k); p.due = t + 1.6 * this.step; p.from = t; } else if (k === 'core') this.bassNote(t, 0, .12); else if (k === 'head') { const a = this.pad; a.l1.frequency.setTargetAtTime(1500 * this.shade, t + .05, .5); a.l2.frequency.setTargetAtTime(2500 * this.shade, t + .05, .5); a.l1.frequency.setTargetAtTime(760 * this.shade, t + 2, 1.8); a.l2.frequency.setTargetAtTime(1300 * this.shade, t + 2, 1.8); } else { this.shot('drop', this.note(86, true, 'bits', 79, 93), t, .4, 'bits', { first: true }); go('back', 67, [60, 76], .35, 'bits'); }
  }
  release(bone) { const k = Sound.part(bone), p = this.p[k], w = this.where?.[Sound.VOICE[k]]; p.held = false; if (this.state === 'on' && this.started) { if (k[0] === 'l') this.final = { k, v: Math.min(1, .6 + .4 * p.pull) }; const free = !Object.values(this.p).some(p => p.held); if (free && this.chord.tense) { this.let = true; this.coda = true; } else if (k === 'armR' && this.lead.on) this.hush(this.ctx.currentTime + .02, true); } if (w) { w.fly = 1; w.side = Math.abs(p.vx || 0) > .15 ? Math.sign(p.vx) : Math.sign(w.x) || 1; } }   // it flies off the way the hand was moving
  shake() { this.idle = 0; if (!this.wake()) return; const t = this.ctx.currentTime + .004; if (this.next < t - .3 || !this.started) this.start(t); this.skip = true; this.hit(t, .7, 'legR'); this.hit(t + this.step, 1); for (let i = 0; i < 4; i++) this.shot('grain', this.note(82 + i * 4, true, 'hair', ...this.S.range.hair), t + i * .11, .3, 'hair', { pan: this.rnd() * 1.6 - .8 }); }
  start(t) { if (this.started) this.nextSong(); this.ci = 0; this.started = true; this.next = t; this.let = this.skip = this.coda = this.wasTense = false; this.change(t); }

  // ------------------------------------------------ what the body does, once per drawn frame
  /** rig, physics and camera of the viewer -> state of every part. */
  sense(rig, ph, camera, hair, now) {
    if (!this.on || this.state !== 'on') return; const dt = Math.min(.1, Math.max(.004, (now - this.fedAt) / 1000)), fresh = now - this.fedAt < 200, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)); this.fedAt = now; this.v3 = this.v3 || new THREE.Vector3(); this.was = this.was || {}; const pulls = {}; for (const g of ph.grabs.values()) { const k = Sound.part(g.name), d = g.target.distanceTo(g.from); if (!(pulls[k]?.d > d)) pulls[k] = { d, up: g.target.y - g.from.y }; }
    for (const [k, b] of Object.entries(Sound.TIP)) { const p = this.p[k], i = rig.id[b], a = rig.pos[i], w = this.was[k] || (this.was[k] = a.clone()), v = fresh ? a.distanceTo(w) / dt : 0, old = p.speed; w.copy(a); p.speed += (Math.min(6, v) - p.speed) * clamp(dt * 14); p.jerk = Math.max(p.jerk * Math.exp(-dt * 5), clamp((p.speed - old) / dt / 30)); const l = pulls[k]; p.held = !!l; const reach = { armR: .7, armL: .7, core: .5, head: .4, legL: .6, legR: .6, shoeL: .6, shoeR: .6 }[k], off = a.distanceTo(rig.rest[i]); p.pull += (clamp(Math.max(l ? l.d / reach : 0, off / reach * .9)) - p.pull) * clamp(dt * 22); p.up += ((l ? clamp(l.up / .5, -1, 1) : 0) - p.up) * clamp(dt * 10);
      p.height = clamp((a.y - .55) / 1.35); { const x = clamp(this.v3.copy(a).project(camera).x, -1, 1); p.vx = (p.vx || 0) * .85 + (fresh ? (x - p.pan) / dt : 0) * .15; p.pan = x; } }
    for (const k of ['L', 'R']) { let s = 0; if (rig.loose) for (const b of rig.loose[k].bend) s += b / 15; this.curl[k] = clamp(s); }
    this.pose(rig, clamp(1 - Math.exp(-dt / .035)));
    const eye = camera.position, chest = rig.pos[rig.id.chest], D0 = eye.distanceTo(chest); this.v3.set(0, 0, 1).applyQuaternion(rig.rot[rig.id.chest]); const face = ((eye.x - chest.x) * this.v3.x + (eye.y - chest.y) * this.v3.y + (eye.z - chest.z) * this.v3.z) / D0; this.behind = clamp(.5 - face * .7);
    for (const [k, b] of Object.entries(Sound.TIP)) { const p = this.p[k], a = rig.pos[rig.id[b]], D = eye.distanceTo(a); p.sx = Math.tanh(p.pan * this.S.body.spread); p.z = clamp(Math.log(Math.max(.4, D) / .45) / Math.log(14)); p.rel = clamp(D - D0, -.9, .9); }
    this.hair += (clamp(hair / .02) - this.hair) * clamp(dt * 8); this.fed = this.ctx.currentTime;
  }
  /** Axes of a part -> values of the table. */
  read(k, p) {
    const T = this.S.controls[k[0] === 's' ? 'shoes' : k], A = p.a; A.pull = Math.min(1, p.pull || 0); A.speed = Math.min(1, (p.speed || 0) / 2.5); let first = true;
    for (const n in T) { const [axis, lo, hi, c, log] = T[n], two = 'side up fwd tilt nod turn'.includes(axis), v = Math.max(-1, Math.min(1, axis === 'out' ? Math.abs(A.side || 0) : A[axis] || 0)), q = Math.sign(v) * Math.abs(v) ** c, x = two ? (1 + q) / 2 : Math.max(0, q); p.k[n] = log ? lo * (hi / lo) ** x : lo + (hi - lo) * x; if (first) { p.main = k === 'armR' ? A.pull : x; first = false; } }
  }
  /** Displacement of every part against its place at rest, seen from the pelvis. */
  pose(rig, mix) {
    const V = THREE.Vector3, v = this.pv || (this.pv = new V()), q = this.pq || (this.pq = new THREE.Quaternion()), id = rig.id, hip = id.pelvis, set = (a, n, x) => { a[n] = (a[n] || 0) + (Math.max(-1, Math.min(1, x)) - (a[n] || 0)) * mix; }, local = (i, out) => out.copy(rig.pos[i]).sub(rig.pos[hip]).applyQuaternion(q.copy(rig.rot[hip]).invert());
    for (const [k, side, up, fwd] of [['armR', .55, 0, .45], ['armL', .55, 0, .45], ['legR', .40, .45, .45], ['legL', .40, .45, .45], ['shoeR', .40, .45, .45], ['shoeL', .40, .45, .45]]) { const i = id[Sound.TIP[k]], a = this.p[k].a, R = rig.rest[i], H = rig.rest[hip], s = Math.sign(R.x - H.x) || 1; local(i, v); set(a, 'side', (v.x - (R.x - H.x)) * s / side); set(a, 'fwd', (v.z - (R.z - H.z)) / fwd); set(a, 'up', up ? (rig.pos[i].y - R.y) / up : this.p[k].height * 2 - 1); if (k[0] === 's') { const f = rig.rot[i], g = rig.rot[id[k === 'shoeR' ? 'shinR' : 'shinL']]; set(a, 'flex', 2 * Math.acos(Math.min(1, Math.abs(f.dot(g)))) / .55); } }
    { const c = id.chest, a = this.p.core.a, d = v.copy(rig.pos[c]).sub(rig.rest[c]); set(a, 'side', d.x / .34); set(a, 'up', d.y / .30); const n = v.set(0, 1, 0).applyQuaternion(rig.rot[c]), z = n.z; set(a, 'fold', (z - .20) / .65); }
    { const h = id.head, a = this.p.head.a, n = v.set(0, 0, 1).applyQuaternion(q.copy(rig.rot[id.chest]).invert().multiply(rig.rot[h])); set(a, 'turn', n.x / .55); set(a, 'nod', n.y / .40); v.set(0, 1, 0).applyQuaternion(q); set(a, 'tilt', v.x / .40); }
    { const R = rig.pos[id.handR], L = rig.pos[id.handL]; set(this.arms.a, 'apart', (R.distanceTo(L) - .25) / 1.2); }
  }
  /** A voice that has been silent for a while leaves the graph and costs nothing. */
  gate(node, live, t) { const g = this.gates.get(node); if (!g) return; if (live) { g.t = t; if (!g.on) { node.connect(g.to); g.on = true; } } else if (g.on && t - g.t > 12) { node.disconnect(); g.on = false; } }
  /** Continuous controls of one part. */
  sweep(k, p, t) {
    const S = this.S, a = p.act, X = (lo, hi, x) => lo * (hi / lo) ** x;
    const c = p.k; this.read(k, p);
    if (k === 'core') { const B = this.bass, Q = S.bass, x = Math.min(1, p.pull), on = a > .05, f = c.cutoff * (1 + .5 * x) * this.shade ** .5, open = Math.min(1, Math.max(0, Math.log2(f / 200) / 3.6)), w = Q.growl * c.drive * (.35 + .65 * open), tau = .035;
      this.to(B.f1.frequency, f, t, tau); this.to(B.f2.frequency, Math.min(5000, f * 1.45), t, tau); this.to(B.f1.Q, 2 + 7 * w, t, tau); this.to(B.drive.gain, .28 + .55 * w, t, tau); this.to(B.push.gain, .6 + .9 * w, t, tau); this.to(B.fm.gain, 700 * w, t, .08); this.to(B.beat.gain, 60 + 170 * w, t, .1); this.to(B.vib.gain, x > .82 ? Q.vibrato * (x - .82) / .18 : 0, t, .2);
      const g = on ? c.level * (p.held ? 1 : .75 * Math.min(1, a * 2)) : 0; this.gate(B.out, on, t); this.to(B.v.gain, g, t, on ? .05 : 1.3); this.to(B.sub.gain, g * .30 * c.sub, t, on ? .05 : .9); this.to(this.under.gain, 1 - .28 * g, t, .3); for (const w of [this.water, this.deep]) this.to(w.frequency, a > .02 ? c.water : 17000, t, .06);
      if (on !== B.on) { B.on = on; B.bend.offset.setTargetAtTime(on ? 0 : -S.fall * .6, t, on ? .05 : .9); }
      const high = c.octave > .35 ? 12 : c.octave < .2 ? 0 : B.high || 0; if (high !== (B.high || 0)) { B.high = high; if (on && this.started) this.bassNote(t, 0, .25); } }
    else if (k === 'head') { const P = this.pad, v = [[700, 1150, 2600], [460, 1750, 2500], [320, 2100, 2900], [430, 820, 2500], [330, 700, 2300]], x = (c.vowel + 1) * 2, i = Math.min(3, Math.floor(x)), f = x - i, near = .035; P.f.forEach((n, j) => this.to(n.frequency, v[i][j] * (1 - f) + v[i + 1][j] * f, t, near)); { const g = Math.max(a > .04 ? .40 + .60 * a : 0, this.layer(0, .35) * .30); this.gate(P.v, g > .003, t); this.to(P.v.gain, g, t, a > .05 ? .25 : 1.6); } this.to(P.brass.gain, 1 - .45 * Math.abs(c.vowel), t, near); P.g.forEach((g, i) => this.to(g.gain, [.9, .5, .16][i] * (1 + 1.6 * Math.abs(c.vowel)), t, near)); const b = Math.min(1, a * 2.5); for (const f of [P.l1, P.l2]) this.to(f.detune, (c.cutoff + 500 * Math.min(1, p.pull)) * b, t, near);
      this.to(this.turned.pan, c.turn * b, t, .05); const both = this.p.armL.held && this.p.armR.held, w = both ? (this.read('arms', this.arms), this.arms.k.space) : 1; this.to(this.hall.to.gain, S.rooms.far.level * (1 + (c.hall - 1) * b) * w, t, .12); this.to(this.open.gain, both ? .6 + .4 * w : 1, t, .12); }
    else if (k === 'armR') { for (const U of this.lead.u) { for (const f of [U.f1, U.f2]) this.to(f.detune, this.coda && !p.held ? 0 : c.bright, t, .035); } const U = this.lead.u[this.lead.now]; if (this.lead.on) this.to(U.vib.gain, t - this.lead.t > S.lead.late || p.a.side > .2 || p.a.side < -.2 ? c.vibrato * (1 + S.controls.fingers.vibrato * this.curl.R) : 0, t, .06); this.to(this.bus.lead.g.gain, S.level.lead * S.highs * (p.held ? c.level : .70), t, .04); if (a > .04) this.bus.lead.until = t + 6; for (const U of this.lead.u) this.gate(U.v, this.lead.on && U === this.lead.u[this.lead.now], t); }
    else if (k === 'armL') { this.to(this.bus.ep.f.frequency, c.filter * this.shade ** .5, t, .035); this.to(this.bus.ep.g.gain, S.level.ep * S.highs * c.level, t, .04); }
    else if (k === 'legR' && this.started) { const i = Math.floor(a > .05 ? c.delay : 1.5); if (i !== this.tap && t > this.tapped + .5) this.retime(i, t); }
  }
  /** Another delay time: the silent pair of taps is set to it and faded in, so nothing changes its pitch. */
  retime(i, t) { this.tap = i; this.tapped = t; const T = this.S.delay.times[i], n = this.taps.now ^= 1; [0, 1].forEach(s => { const L = this.taps[s]; L[n].d.delayTime.setValueAtTime(T[s] * this.step, t); L[n].g.gain.setTargetAtTime(1, t + .02, .07); L[n ^ 1].g.gain.setTargetAtTime(0, t + .02, .07); }); }
  /** The stage: who is near, where everybody stands, and what that does to the sound. */
  stage(t, dt) {
    const S = this.S.stage, W = this.where, P = this.p, live = { pad: P.head, lead: P.armR, ep: P.armL, tom: P.legR, pulse: P.legL, bits: P.shoeL.act > P.shoeR.act ? P.shoeL : P.shoeR }, ease = (a, b, tau) => a + (b - a) * Math.min(1, dt / tau), sin = Math.sin, tt = t * S.speed; let first = null, second = null;
    for (const [k, w] of Object.entries(W)) { const p = live[k], a = p ? p.act : k === 'hair' ? this.hair * .8 : 0; w.score = a > .04 ? a + (p?.held ? .7 : 0) + .55 * sin(tt * 6.283 / 17 + w.seed * 2.4) : 0; if (w.score > (first?.score || 0)) { second = first; first = w; } else if (w.score > (second?.score || 0)) second = w; }   // the near place is passed on every few seconds
    for (const [k, w] of Object.entries(W)) {
      const p = live[k], held = p?.held, b = this.bus[k], role = w === first ? 1 : w === second ? .5 : 0, T = w.T; w.w = ease(w.w, role, role > w.w ? (held ? .5 : 1.6) : 2.8); w.fly = Math.max(0, w.fly - dt / 5);
      let x = .62 * sin(tt * 6.283 / T[0] + w.seed) + .42 * sin(tt * 6.283 / T[1] + 2 * w.seed), d = S.home[k] + .20 * sin(tt * 6.283 / T[2] + 3 * w.seed) + .12 * sin(tt * 6.283 / T[3]), h = .7 * sin(tt * 6.283 / T[1] * 1.37 + w.seed) + (p ? p.height - .5 : 0);
      const from = p || (k === 'hair' ? P.head : null), Y = this.S.body;
      if (from) {   // born at the body: its place on the screen, its distance to the camera; the wandering path is left to the echoes
        let out = x; if (w.fly > 0) { const f = w.fly * (2 - w.fly); out += (w.side - out) * f; } else out = out * .8 - (from.sx || 0) * .5; w.out = ease(w.out || 0, Math.max(-1, Math.min(1, out)), .5);
        x = from.sx ?? from.pan; d = .06 + (.50 * (from.z ?? .7) - .10) * Y.zoom + (S.home[k] - .3) * .30 * (1 - w.w) + .10 * sin(tt * 6.283 / T[2] + 3 * w.seed) * (1 - w.w) - (held ? .12 * p.pull : 0) + .10 * w.fly; } if (k === 'far') x = first ? -first.x * .8 + .3 * x : x; if (k === 'pad' && held) x = Math.max(-1, Math.min(1, x + (p.k.turn || 0))); if (k === 'bed') x *= .35; if (k === 'tom') x *= .30; if (k === 'pulse') x *= .10; d = S.middle + (Math.max(.04, Math.min(1, d)) - S.middle) * S.depth;
      w.d = ease(w.d, d, held ? .30 : .9); w.h = ease(w.h, h, .8); const nx = ease(w.x, Math.max(-1, Math.min(1, x)) * S.width * (from ? 1 : 1 - .40 * w.d), from ? .10 : .7), lim = (from ? 6 : 1.6) * dt; w.x += Math.max(-lim, Math.min(lim, nx - w.x));
      if (k !== 'pad' && k !== 'bed' && t > (b.until || 0) && !(p?.held)) { this.gate(b.g, false, t); continue; } this.gate(b.g, true, t); const a = (w.x + 1) * Math.PI / 4, D = w.d, send = this.S.reverbSend[k] || 0, tau = .05, near = Math.max(0, 1 - D / .5), far = Math.max(0, Math.min(1, (D - .42) / .5)), mid = 1 - near * .8 - far * .85, back = from ? this.behind * this.S.body.behind : 0, amount = send * (.45 + .85 * D) * (1 + .3 * back) * this.S.body.space / Math.hypot(near, mid, far), way = .0036 + (from ? .0029 * (from.rel || 0) * this.S.body.doppler : 0);
      this.to(b.gl.gain, Math.cos(a) * 1.41, t, tau); this.to(b.gr.gain, Math.sin(a) * 1.41, t, tau); this.to(b.tl.delayTime, way + .00026 * w.x, t, .09); this.to(b.tr.delayTime, way - .00026 * w.x, t, .09); this.to(b.air.frequency, 15000 * (1700 / 15000) ** (D ** 1.15) * (1 - back), t, tau); if (from) this.to(b.away.pan, w.out * .9, t, .15); this.to(b.top.gain, 3.5 * w.h, t, .1); this.to(b.dry.gain, 1.12 / (1 + 1.5 * D + 3.2 * D * D * D) * (1 - .35 * back), t, tau); this.to(b.room.near.gain, near * amount, t, tau); this.to(b.room.mid.gain, mid * amount, t, tau); this.to(b.room.far.gain, far * amount, t, tau);
    }
    this.front = first; this.to(this.bass.pan.pan, .08 * sin(tt * 6.283 / 19.7) + .30 * (P.core.sx ?? 0), t, .1);
    if (this.trace && t - (this.traced ?? -1) > .1) { this.traced = t; this.trace.push([t, ...Object.values(W).flatMap(w => [w.x, w.d, w.out || 0])]); }
  }
  layer(a, b) { const k = Math.max(0, Math.min(1, (this.energy - a) / (b - a))); return this.idle < this.S.idle ? k : k * Math.max(0, 1 - (this.idle - this.S.idle) / 8); }
  bassNote(t, jump, glide) {
    const S = this.S.bass, r = this.chord.b; let m = S.low; while (m % 12 !== r) m++; const fifth = this.chord.c.includes((r + 7) % 12) ? 7 : 12, up = this.bass.high || 0; m += jump === 1 ? 12 : jump === 2 ? fifth : jump === 3 ? 12 + fifth : 0; while (m > 51) m -= 12; m += up; const B = this.bass; B.m = m;
    B.o.forEach((o, i) => o.frequency.setTargetAtTime(this.hz(m), t, glide / 3 * (.8 + .14 * i))); for (const o of [B.s, B.half]) o.frequency.setTargetAtTime(this.hz(m - 12), t, glide / 3); this.note_(t, m, 'bass', .25);
    const sw = S.swell[1] - (S.swell[1] - S.swell[0]) * Math.min(1, this.p.core.speed / 2); for (const f of [B.f1, B.f2]) { const d = f.detune; d.cancelScheduledValues(t); d.setTargetAtTime(-1100, t, .02); d.setTargetAtTime(320, t + .06, sw * .5); d.setTargetAtTime(0, t + .06 + sw * 1.7, .5); }
  }

  // ------------------------------------------------ clock
  tick(now = this.ctx.currentTime) {
    const S = this.S, dt = Math.max(0, Math.min(.2, now - this.time)); this.time = now; if (now > this.loosened) { this.loosened = now + 1.1; for (const x of this.loose) if (!this.lead.u.some(U => U.o.some(o => o.detune === x[0]) && (U !== this.lead.u[this.lead.now] || !this.lead.on))) x[0].setTargetAtTime(x[1] + (this.rnd() * 2 - 1) * S.drift, now, 1.3); } let any = 0, held = false; const stale = now - this.fed > .25;
    for (const [k, p] of Object.entries(this.p)) { if (stale) { p.speed *= Math.exp(-dt * 6); p.jerk *= Math.exp(-dt * 6); if (!p.held) p.pull *= Math.exp(-dt * 4); } const w = p.held ? Math.min(1, .38 + .4 * p.pull + .22 * p.speed) : Math.max(0, Math.min(.55, (p.speed - .05) * .42)); p.act += (w - p.act) * Math.min(1, dt * (w > p.act ? 16 : 2.2)); if (p.act < .004) p.act = 0; any = Math.max(any, p.act); held = held || p.held; this.sweep(k, p, now); }
    if (stale) this.hair *= Math.exp(-dt * 4); if (any > .06 || this.hair > .05) { this.idle = 0; this.energy = Math.min(1, this.energy + dt / S.build * (.5 + .8 * any)); this.played += dt; } else { this.idle += dt; if (this.idle > S.idle) this.energy = Math.max(0, this.energy - dt / S.fade * 1.4); }
    if (now - this.placed > .06) { this.stage(now, Math.min(.1, this.placed < 0 ? .1 : now - this.placed)); this.placed = now; }
    const bed = this.idle < S.idle ? Math.min(1, this.played / 10) * (.5 + .5 * this.energy) : 0; this.gate(this.bed.v, bed > 0, now); if (bed) { this.to(this.bed.v.gain, bed, now, 3); this.to(this.bed.wind.gain, .10 + .22 * this.energy, now, 3); } else { this.played = 0; this.to(this.bed.v.gain, 0, now, 4.5); }
    if (this.next < now - .3) { const n = Math.ceil((now - this.next) / this.step); this.next += n * this.step; }   // a late timer skips steps instead of piling notes up
    while (this.next < now + .11) {
      if ((this.let || this.skip) && this.pos % 2 === 0 && this.beatNow > 0) { if (this.skip) { this.nextSong(); this.coda = false; } else this.advance(true); this.let = this.skip = false; this.change(this.next); }
      this.beat(this.next, any); this.next += this.step; if (++this.pos < 16) continue; this.pos = 0; this.cb++; const c = this.chord, last = c.tense && !this.M.chords[this.ci + 1]?.tense;
      if (this.cb >= c.bars && !(last && held && this.cb < c.bars * S.hold)) { this.advance(); this.change(this.next); }
    }
    return this.idle > S.idle + S.fade + S.rooms.far.seconds * S.hall;   // true: everything has faded away
  }
  beat(t0, any) {
    const S = this.S, i = this.pos, r = () => this.rnd(), P = this.p, D = S.density, accent = i % 8 === 0 ? 1 : i % 4 === 0 ? .85 : .7, late = () => t0 + r() * S.loose * 2;
    // the composed melody: the pulled arm plays it; without the arm it sometimes comes back from far away
    { const p = P.armR, L = this.lead, on = p.act > .045 || this.coda, b = this.beatNow, e = i % 4 === 0 ? this.chord.lead.find(e => e.at === b) : null; if (!on && L.on) this.hush(t0);
      if (e && e.m === null) { if (L.on) this.hush(t0); this.coda = false; } else if (e) { this.tune = e.m; const m = this.reach(e.m); if (on) { if (!(L.on && L.u[L.now].m === m)) this.sing(late(), m, p.held ? 1 : .7, false); } else if (this.ghost && this.idle < S.idle && this.energy > .01) { this.shot('choir', e.m, late(), .62, 'far', { quiet: true, len: e.len * 4 * this.step, tune: true }); } }
      else if (L.on && p.held && i % 2 === 0 && t0 - L.t > .9) { const z = this.zone, m = this.reach(this.tune); if (this.zone !== z && m !== L.u[L.now].m) this.sing(t0, m, 1, false); } }
    this.drums('legL', t0, i); this.drums('legR', t0, i); if (this.final && !this.let && i % 2 === 0) { this.hit(t0, .8 * this.final.v, this.final.k); this.final = null; }
    { const p = P.shoeL.act > P.shoeR.act ? P.shoeL : P.shoeR, a = p.held ? p.act : p.act * .35; if (a > .05) { if (r() < .55 * a) this.shot('drop', this.note(80 + 14 * r(), true, 'bits', 79, 94), t0 + r() * this.step, .30 * a * (.4 + .6 * r()), 'bits', { pan: r() * 1.6 - .8, quiet: true }); if (i % 8 === 4 && r() < .5 * a) this.shot('back', this.note(62 + 12 * r(), true, 'back', 57, 77), t0, .5 * a, 'bits', { rate: 1 }); if (i % 8 === 4 && r() < .6) this.shot('skin', null, t0, .35 * a, 'bits', { rate: 1.9 + .3 * r() }); if (p.held && i % (p.k.grain < .3 ? 1 : p.k.grain < .6 ? 2 : 4) === 0) this.shot('grain', this.note(74 + 12 * r(), true, 'bits', 72, 91), t0, (.16 + .30 * a), 'bits', { len: p.k.grain, pan: r() * 1.6 - .8, quiet: true }); } }
    { const p = P.core, d = p.act > .05 ? p.k.tremolo || 0 : 0, g = this.bass.trem.gain; if (d > .06 || this.shook) { g.setTargetAtTime(1, t0, .02); if (d > .06 && i % 2 === 0) g.setTargetAtTime(1 - d, t0 + this.step * .9, .05); this.shook = d > .06; } }
    { const p = P.core, a = p.act; if (a > .05) { const g = S.bass.glide[1] - (S.bass.glide[1] - S.bass.glide[0]) * Math.min(1, p.speed / 2); if (i === 0) this.bassNote(t0, r() < .15 && this.cb && !this.chord.tense ? 2 : 0, g); else if (i === 8 && this.cb && r() < (.05 + .25 * Math.min(1, p.speed / 1.6)) * D) this.bassNote(t0, r() < .5 ? 1 : 2, g); } }
    if (this.hair > .06) { if (r() < this.hair * .8 * D) this.shot('drop', this.note(82 + 14 * r(), true, 'hair', ...S.range.hair), t0 + r() * this.step, .10 + .22 * this.hair * r(), 'hair', { pan: r() * 1.8 - .9, quiet: true }); if (i % 2 === 0 && r() < this.hair * .5 * D) this.shot('grain', this.note(S.range.hair[0] + 14 * r(), true, 'hair', ...S.range.hair), t0 + r() * this.step, .10 + .20 * this.hair * r(), 'hair', { pan: r() * 1.8 - .9, quiet: true }); }
    // around him: rain and answers from the dark, only while the piece is alive
    if (this.idle < S.idle) { const L = this.layer(0, .45), calm = this.idle > 2 ? Math.max(.25, 1 - this.idle / S.idle) : 1;
      if (r() < .30 * L * calm) this.shot('drop', this.note(84 + 14 * r(), true, 'rain', 81, 98), t0 + r() * this.step, .05 + .10 * r(), 'far', { pan: r() * 1.8 - .9, quiet: true });
      if (i === 0) { const x = r(); this.answer = r() < (this.ghost || this.chord.tense ? .4 : 1) * S.stage.distant * (.5 + .5 * L) * calm && this.energy > .015 ? { at: 4 + 2 * Math.floor(r() * 4), kind: x < .34 ? 'bell' : x < .52 ? 'back' : x < .74 ? 'choir' : x < .88 ? 'strings' : 'thunder', n: 0 } : null; }
      const A = this.answer; if (A && i >= A.at && (i - A.at) % 3 === 0 && A.n < (A.kind === 'bell' ? 2 : 1)) { const e = this.phrase.length ? this.phrase[(this.phrase.length - 2 + A.n + 12) % this.phrase.length] : [0, 69], up = A.kind === 'bell' ? 12 : A.kind === 'strings' ? 14 : 0; A.n++; if (A.kind === 'thunder') { this.shot('boom', null, t0, .55, 'far', { rate: 1.5 }); this.shot('boom', null, t0 + .5, .25, 'far', { rate: 2 }); } else this.shot(A.kind === 'strings' ? 'choir' : A.kind, this.note(e[1] + up, true, 'answer', up ? 74 : 60, up ? 89 : 76), late(), { bell: .45, back: .7, choir: .7, strings: .40 }[A.kind] * (1 - .2 * A.n), 'far', { quiet: true, slide: A.kind === 'strings' ? 3 + 4 * r() : 0 }); } }
    this.season(t0, i, any); if (i % 2 === 0) this.arp(t0, i);
  }
  /** Electric piano: on every half beat the height of the hand chooses how many notes come, so a new rate always starts in phase; the accents go round in 2, 3 or 5 and meet again on the bar line. */
  arp(t, i) {
    const S = this.S, p = this.p.armL, a = p.act, c = p.k; if (a <= .05) { this.arpN = 0; this.arpTo = 0; return; } if (i === 0) this.arpN = 0; if (t < (this.arpTo || 0) - .01) return;
    let R = S.arpRates[Math.floor(c.rate)]; if (!p.held) R = Math.min(R, 2); const beat = 4 * this.step, whole = i % 4 === 0; if (R === 1 && !whole) return; if (R === 3 && !whole) R = 2; const n = R === 1 ? 1 : R === 3 ? 3 : R / 2; this.arpTo = t + (R === 1 || R === 3 ? beat : beat / 2); if (this.log) this.log.push({ t, rate: R });
    const group = c.cross > .65 ? 5 : c.cross > .30 ? 3 : 4, [lo, hi] = S.range.ep, ch = this.chord.c, sung = this.lead.on ? this.lead.u[this.lead.now].m - 2 : 99, L = []; for (let m = lo + 3; m <= hi && m < lo + 3 + 12 * c.octaves + 1; m++) if (ch.includes(m % 12) && Math.abs(m - sung - 2) > 2) L.push(m);
    for (let k = 0; k < n; k++) { const q = this.arpN++, g = q % group, len = Math.max(1, 2 * L.length - 2), j = (g + Math.floor(q / group) * (group === 4 ? 2 : 1)) % len, m = L[j < L.length ? j : len - j], at = t + k * beat / R; if (this.rnd() > S.density * (R < 4 ? .92 : 1)) continue; if (this.log) this.log.push({ at, grid: 1 }); this.shot('ep', m, at, (.36 + .30 * a) * (g === 0 ? 1 : .62) * R ** -.28 * (p.held ? 1 : .55), 'ep', { len: Math.max(.09, c.gate * (1 - S.controls.fingers.gate * this.curl.L)), first: true, pan: .45 * Math.sin(q * .39) }); if (q % 8 === 0) { this.phrase.push([0, m]); if (this.phrase.length > 12) this.phrase.shift(); } }
  }
  season(t, i, any) {   // rare: a moment freezes, or blooms backwards into the hall; only material of the same chord
    if (!this.glitch || t < this.glitchFree || i < 6 || any < .15) return; let f = 0; for (const p of Object.values(this.p)) f = Math.max(f, (p.held ? .25 + .35 * p.pull : .12) * (p.act > .1 ? 1 : 0) * (1 + 3 * (p.a.flex || 0) * (p.k.freeze || 0)) + .6 * p.jerk); if (this.rnd() > this.S.glitch * f * .13) return;
    const sr = this.ctx.sampleRate, st = this.step * sr, kind = this.rnd() < .55 ? 'freeze' : 'bloom', dur = Math.min(16 - i, 5); this.glitch.port.postMessage({ kind, at: Math.round(t * sr), slice: Math.round(st * 2), dur: Math.round(dur * st) }); this.glitches = (this.glitches || 0) + 1; this.glitchFree = t + 16; if (this.log) this.log.push({ t, glitch: kind, dur });
  }

  // ------------------------------------------------ life of the audio context
  /** Makes the audio context and the whole graph; it stays asleep until the first touch. */
  open_() {
    if (this.ctx && this.ctx.state !== 'closed') return true; const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} let c; try { c = new C({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { try { c = new C(); } catch { return false; } }
    this.started = false; this.live = []; this.build(c); c.onstatechange = () => { if (c.state === 'running' && this.state === 'on') this.run(); else if (c.state !== 'running') this.halt(); }; if (c.state === 'running' && this.state !== 'on') c.suspend().catch(() => {}); return true;
  }
  /** Starts or wakes the sound; false while the browser still forbids it. */
  wake() {
    if (!this.on || document.hidden || !this.open_()) return false;
    clearTimeout(this.sleep); if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); if (this.state !== 'on') { this.state = 'on'; this.fade(1, .03); } this.run(); return true;
  }
  fade(v, tau) { const g = this.out.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v * this.S.master, t, tau); }
  run() { if (!this.timer && this.ctx.state === 'running') this.timer = setInterval(() => { if (this.tick()) this.rest(0); }, 25); }
  halt() { clearInterval(this.timer); this.timer = 0; }
  /** Fades out and stops all audio work. */
  rest(tau = .05) { if (!this.ctx || this.state !== 'on') return; this.state = 'rest'; this.halt(); for (const p of Object.values(this.p)) { p.held = false; p.act = p.speed = p.pull = p.jerk = 0; } this.hair = 0; this.fade(0, tau || .02); clearTimeout(this.sleep); const c = this.ctx; this.sleep = setTimeout(() => { for (const x of this.live) try { x.s.stop(); } catch {} this.sweep('core', this.p.core, c.currentTime); this.sweep('head', this.p.head, c.currentTime); c.suspend().catch(() => {}); }, tau * 6000 + 60); }
  toggle(on = !this.on) { this.on = on; if (on) this.wake(); else this.rest(.06); return on; }
  /** 0..1 for every part: how strongly it sounds now. */
  shine() { const o = {}; if (this.state !== 'on' || !this.ctx) return o; const t = this.ctx.currentTime, by = { pad: 'head', lead: 'armR', ep: 'armL', tom: 'legR', pulse: 'legL', bass: 'core', bits: this.p.shoeL.act > this.p.shoeR.act ? 'shoeL' : 'shoeR' }; for (const k in this.p) o[k] = this.p[k].act > .06 ? this.p[k].act * (k === 'head' ? .7 : k === 'core' ? .6 : .3) * (.35 + .9 * (this.p[k].main || 0)) : 0; o.head = Math.max(o.head, this.hair * .5); for (const [a, g, v] of this.flash) if (a <= t && by[v] && this.p[by[v]].act > .05) o[by[v]] = Math.max(o[by[v]], g * 1.2 * Math.exp((a - t) * 3)); return o; }
  /** 0..1: how bright the last notes still are, for the lamp. */
  glow() { if (this.state !== 'on' || !this.ctx) return 0; const t = this.ctx.currentTime; let v = 0; for (const [a, g] of this.flash) if (a <= t) v = Math.max(v, g * Math.exp((a - t) * 5)); return Math.min(1, v * 1.3); }
}
