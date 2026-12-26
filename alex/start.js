// Where he is when the page opens: a few steps from the gear, standing, breathing. The walk (walk.js) poses him from the very first picture; walk-studio.js takes the same Walk over as soon as player and gear are there, so nothing jumps.
// ?home=1 begins at the gear as before (for checks), and so do the check pages that need the playing pose.
const Start = {
  VIEW: 'front',   // which of the views below opens the page; ?start=side shows another one
  // at: metres, he plays at 0, 0. turn: degrees he looks, 0 to the front, 180 to the back. tall: windows higher than wide
  VIEWS: {
    // he stands on the playing side, before the gear, the camera looks down on both. az, el, d: angles in degrees and distance in metres of the camera from him; half: metres at either side of him that have to fit in the width; right, deep: metres he stands right of the middle and nearer than the point the camera looks at; foot: degrees the left one is turned out
    front: { wide: { at: [.66, -1.93], turn: 151, foot: 9, az: 152, el: 22, d: 5.05, half: 1.15, right: .05, deep: .22 }, tall: { at: [.66, -1.93], turn: 151, foot: 9, az: 152, el: 22, d: 5.05, half: 1.10, right: -.10, deep: .22 } },
    // the gear in the middle, he on the right of it; full view from the front, moved aside and as far back as needed. free: more room at both sides
    side: { wide: { at: [1.40, .04], turn: -18 }, tall: { at: [1.26, .10], turn: -10, free: .09 } }
  },
  SET: { gear: [-.78, .70], half: .31, panel: 282, edge: .02 },   // side: metres the gear reaches to either side, half his width with room; pixels at the left for the panel of keys; free share of the width at the sides
  on: false, walk: null, wide: 1,
  begin(rig) {
    const q = new URLSearchParams(location.search), s = Stance.saved; if (['home', 'shot', 'cam', 'pose', 'flat', 'still', 'grey', 'gaze'].some(k => q.has(k)) || q.get('hands') === 'rest' || !s || s.key !== Stance.key(rig, DATA.rig.hull)) return false;
    if (this.VIEWS[q.get('start')]) this.VIEW = q.get('start'); const { at, turn, foot = 0 } = this.place(innerWidth / innerHeight); this.rig = rig; this.walk = new Walk(rig, s.start.map(([p, r]) => [new THREE.Vector3(...p), new THREE.Quaternion(...r)]), null); this.walk.place(at[0], at[1], turn * Math.PI / 180); this.walk.foot[0][2] += foot * Math.PI / 180; this.walk.restart(); this.walk.fingers(true); this.show(); return this.on = true;
  },
  place(aspect) { const v = this.VIEWS[this.VIEW]; return aspect < 1 ? v.tall : v.wide; },
  show() { this.walk.write(this.rig); this.rig.upload(); },
  /** First camera, so that he and the gear are seen whole and the panel covers neither. e: { p, t } of the full view, is changed. Returns how much farther it stands. */
  frame(e, aspect, fov = 30) {
    if (!this.on) return 1; const o = this.place(aspect); if (o.az !== undefined) {
      const a = o.az * Math.PI / 180, h = o.el * Math.PI / 180, d = this.far(aspect), P = this.walk.phi; e.t.set(P[0] - Math.cos(a) * o.right - Math.sin(a) * o.deep, .90, P[1] + Math.sin(a) * o.right - Math.cos(a) * o.deep); e.p.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).multiplyScalar(d).add(e.t); return this.wide = 1;
    }
    const S = this.SET, m = this.place(aspect).free || 0, x = this.walk.phi[0], lo = S.gear[0] - m, hi = Math.max(S.gear[1], x + S.half + m), off = e.p.clone().sub(e.t), d0 = off.length(), t = 2 * Math.tan(fov * Math.PI / 360) * aspect, left = (matchMedia('(hover: none) and (pointer: coarse)').matches ? 0 : Math.min(.25, S.panel / innerWidth)) + S.edge, free = 1 - left - S.edge;
    const d = Math.max(d0, (hi - lo) / free / t), w = t * d; this.wide = d / d0; e.t.x = (lo + hi) / 2 - (left - S.edge) / 2 * w; e.p.copy(e.t).add(off.multiplyScalar(this.wide)); return this.wide;
  },
  far(aspect) { const S = this.SET, o = this.place(aspect); if (o.az !== undefined) return Math.max(o.d, o.half / Math.tan(Math.PI / 12) / aspect); const p = o.at[0] + S.half - S.gear[0] + 2 * (o.free || 0); return p / (1 - 2 * S.edge - (aspect < 1 ? 0 : .25)) / (2 * Math.tan(Math.PI / 12) * aspect); },
  /** Until the player is there, physics exists but does not touch him. */
  hold(ph, rig) {
    if (!this.on) return; ph.awake = false; ph.error = () => 0; ph.pick = () => null; rig.loosen = (dt, grabs) => { this.walk.update(dt); this.walk.write(rig); this.walk.fingers(); Rig.prototype.loosen.call(rig, dt, grabs); };
    Object.defineProperty(rig, 'restless', { get: () => true, set() {}, configurable: true }); Object.defineProperty(rig, 'settled', { get: () => false, configurable: true }); this.show();
  },
  release(ph, rig) { if (!this.on) return; delete ph.error; delete ph.pick; for (const k of ['loosen', 'restless', 'settled']) delete rig[k]; }
};
