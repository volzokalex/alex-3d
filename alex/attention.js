// Where he looks and why: a device under the pointer, a device that was pressed, then on his own from one working hand to the other, now and then ahead. Eyes first, then the head, then a little of the trunk.
class Attention {
  static SET = {
    dwell: [.15, .30],                 // seconds the pointer has to stay on one device before he notices it
    lag: { head: .11, body: .30 },     // seconds head and trunk are behind the eyes
    keep: 1.1,                         // seconds he goes on looking after the pointer has left
    press: [2.4, 4.6],                 // seconds with the pressed device after the hand has arrived
    look: [1.3, 5.2], ahead: [.7, 1.4], often: .13,   // seconds at one hand; seconds and share of looks ahead
    adjust: .6,                        // how often a look at a hand makes it do something there
    share: { head: .72, body: .24, twist: 8, yaw: 33, more: 16, pitch: 23 }    // part of the angle the head takes, and the trunk; most the trunk turns for a look; limits of the head in the world, degrees: sideways, more of it during a long reach, down
  };
  constructor(player) { this.p = player; this.t = 0; this.at = new THREE.Vector3(0, 1.05, .4); this.head = this.at.clone(); this.body = this.at.clone(); this.why = 'hand'; this.hand = 'R'; this.since = 0; this.until = 1.5; this.hover = null; this.log = []; this.need = 0; this.moved = false; this.rand = ([a, b]) => a + (b - a) * Math.random(); }
  /** Looks at p from now on. */
  to(p, why, seconds, hand) { this.at.copy(p); this.why = why; this.hand = hand; this.since = this.t; this.until = this.t + seconds; this.free = why === 'ahead'; this.log.push({ t: +this.t.toFixed(2), why, hand, x: +p.x.toFixed(2), z: +p.z.toFixed(2) }); if (this.log.length > 200) this.log.shift(); }
  press(id, p, k) { this.hover = null; this.wait = { id, k, t: this.t }; this.to(p, 'press', 9, k); }
  /** The pointer moved; the ray is cast later, at most every third frame. */
  pointer(e) { if (e.pointerType !== 'mouse' || e.buttons) { this.xy = null; return; } this.xy = [e.clientX, e.clientY]; this.moved = true; }
  left() { this.xy = null; this.hover = null; }
  update(dt, ray) {
    const S = Attention.SET, P = this.p; this.t += dt; this.n = (this.n || 0) + 1;
    if (this.moved && this.n % 3 === 0) { this.moved = false; const h = this.xy && ray(this.xy); if (!h) this.hover = null; else if (!this.hover || this.hover.id !== h.id) this.hover = { id: h.id, p: h.point.clone(), t: this.t, need: this.rand(S.dwell), seen: false }; else this.hover.p.copy(h.point); }
    const H = this.hover, busy = this.why === 'press' || this.why === 'wear';
    if (H && !busy && this.t - H.t > H.need) { if (!H.seen) { H.seen = true; this.to(H.p, 'hover', 99); this.id = H.id; } else if (this.why === 'hover') this.at.lerp(H.p, 1 - Math.exp(-dt * 5)); } if (this.why === 'hover' && (!H || H.id !== this.id)) this.until = Math.min(this.until, this.t + S.keep);
    if (this.wait) { const A = P.arms[this.wait.k]; if (!A.path || this.t - this.wait.t > 3) { this.until = this.t + this.rand(S.press); this.wait = null; } }
    if (this.why === 'press' || this.why === 'hand') { const A = P.arms[this.hand]; if (A && A.place && !A.loose && !A.path && this.t - this.since > .6) this.at.lerp(A.place.p, 1 - Math.exp(-dt * 4)); }
    if (this.t > this.until && P.alive === 1) this.next();   // nearly at rest: no new looks, so that nothing has to be drawn
    const age = this.t - this.since; if (age > S.lag.head) this.head.lerp(this.at, 1 - Math.exp(-dt * 14)); if (age > S.lag.body) this.body.lerp(this.at, 1 - Math.exp(-dt * 6));
  }
  /** Nobody asks for anything: to the other hand more often than to the same one, for uneven times. */
  next() {
    const S = Attention.SET, P = this.p, was = this.hand; if (this.why !== 'ahead' && this.why !== 'press' && Math.random() < S.often) { const c = P.view.camera.position, h = P.rig.pos[P.rig.id.head], seen = c.z - h.z > .4 && Math.abs(c.x - h.x) < (c.z - h.z) * .6; this.to(seen ? c : this.v0 || (this.v0 = new THREE.Vector3(0, 1.45, 2.2)), 'ahead', this.rand(S.ahead), was); return; }
    const other = was === 'L' ? 'R' : 'L', k = this.why === 'press' || Math.random() < .72 ? other : was || other, A = P.arms[k], B = A.place && !A.loose ? A : P.arms[k === 'L' ? 'R' : 'L']; if (!B.place) { this.until = this.t + 1; return; }
    const r = Math.random(); this.to(B.place.p, 'hand', S.look[0] + (S.look[1] - S.look[0]) * r * r, B.k); if (Math.random() < S.adjust && !B.path) B.next = 0;
  }
}
