// A loop that starts from silence begins at bar 1 at full level. The bass and chord files do not begin at zero there, which gave a small click: those loops now rise within a few milliseconds.
// Loaded between sound.js and viewer.js. Only the envelope of that first moment: start times, files, levels and loops that begin at zero (the groove with its first drum) stay as they are. ?onset=0 turns it off.
class Onset {
  static SET = { rise: .006, zero: .005 };   // seconds; a first sample below this needs no rise
  static soften(s) {
    for (const n in s.runs) { const r = s.runs[n], b = s.buf[n]; if (!r.open || !b) continue; let first = 0; for (let c = 0; c < b.numberOfChannels; c++) first = Math.max(first, Math.abs(b.getChannelData(c)[0])); if (first < Onset.SET.zero) continue;
      const g = r.g.gain; g.cancelScheduledValues(0); g.value = 0; g.setValueAtTime(0, s.zero); g.linearRampToValueAtTime(1, s.zero + Onset.SET.rise); }
  }
}
if (new URLSearchParams(location.search).get('onset') !== '0') { const settle = Ember.prototype.settle; Ember.prototype.settle = function () { const still = this.zero === null; settle.call(this); if (still && this.zero !== null) Onset.soften(this); }; }
