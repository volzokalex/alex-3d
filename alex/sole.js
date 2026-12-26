// The shoe answers to the ground. How far it bends at the ball follows from how high the ball is and how steep the foot stands, never from a pose or a timer: the tip touches first, and the more the ball comes down with the heel up, the more the shoe has to bend. Without ground it straightens like a spring and swings a little with the shin.
// Used while he is pulled and on the way back (player.js); a walk can use it the same way: Sole.step(...) once per picture and foot.
const Sole = {
  SET: {
    tip: [[.070, -.018], [.083, -.005]],   // metres from the joint of the ball, along the foot and up: where the tip of the shoe touches; measured on the scanned shoe
    most: 54, over: 7,                     // degrees the shoe bends at most, and how far the free toe may swing below straight
    beat: 19, damp: .62,                   // spring of the free shoe: radians per second, share of critical damping: straight after about .2 s with one small swing
    swing: .30,                            // share of a turn of the foot the free toe is left behind by
    hang: 15,                              // degrees the foot hangs down at the ankle without ground
    near: .020, soft: [.05, .16]           // metres over the floor where the load begins; seconds to take it on and to lose it
  },
  /** Degrees the shoe must bend so that its tip stays above the floor. pitch: heel over ball, degrees, up is positive; high: joint of the ball over the place it has when it stands, metres. Negative: it does not touch. */
  need(pitch, high) {
    const D = Math.PI / 180; let most = -90; for (const [z, y] of this.SET.tip) { const r = Math.hypot(z, y), low = (y - high) / r; if (low <= -1) continue; most = Math.max(most, pitch + (Math.asin(Math.min(1, low)) - Math.atan2(y, z)) / D); } return most;
  },
  /** For planning a step (walk.js): pitch of the toes against the floor, radians, + up, when the foot has the pitch p over a planted ball. Flat until the shoe is bent by roll degrees, then the tip rolls. The ankle goes where this puts it; the bend that is shown comes from step() here as well. */
  toes(p, free, roll, soft) { if (p >= 0) return p; const D = Math.PI / 180, s = soft * D, x = -p - roll * D, t = x < -s ? 0 : x < s ? -((x + s) ** 2) / (4 * s) : -x; return t + (p - t) * free; },
  /** Height of the lowest point of the sole over the floor, metres: tip, ball or heel. */
  gap(pitch, high, bend) { const D = Math.PI / 180, a = (bend - pitch) * D, h = -pitch * D; let g = high; for (const [z, y] of this.SET.tip) g = Math.min(g, high + z * Math.sin(a) + y * Math.cos(a) - y); return Math.min(g, high - .19 * Math.sin(h) - .018 * Math.cos(h) + .018); },
  state() { return { bend: 0, v: 0, load: 1, pitch: 0, turn: 0 }; },
  /** One foot, one picture. s: its state; returns the bend in degrees and leaves the load 0..1 in s.load. */
  step(s, pitch, high, dt) {
    const S = this.SET, need = Math.min(S.most, this.need(pitch, high)), w = S.beat; dt = Math.min(dt, .05); const turn = (pitch - s.pitch) / dt; s.v += S.swing * Math.max(-300, Math.min(300, turn - s.turn)) * (1 - s.load); s.pitch = pitch; s.turn = turn;
    for (let i = 0, n = Math.ceil(dt * 240), h = dt / n; i < n; i++) { s.v += (-w * w * s.bend - 2 * S.damp * w * s.v) * h; s.bend += s.v * h; }
    if (s.bend < need) { s.v = Math.max(s.v, 0); s.bend = need; } s.bend = Math.max(-S.over, Math.min(S.most, s.bend)); const l = 1 - Math.max(0, Math.min(1, this.gap(pitch, high, s.bend) / S.near)); s.load += (l - s.load) * (1 - Math.exp(-dt / S.soft[l > s.load ? 0 : 1])); return s.bend;
  },
  /** Takes the state from a pose that is given: standing and tapping. */
  hold(s, pitch, bend) { s.bend = bend; s.v = 0; s.load = 1; s.pitch = pitch; s.turn = 0; }
};
