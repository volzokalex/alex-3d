// How far the camera of the full view stands: every device of the arrangement has to fit in the width of the screen.
const Framing = {
  edge: .965, el: 4, aim: [0, .90, 0], fov: 30,   // share of half the width that may be used; angle, target and lens of the full view in viewer.js
  far(aspect) {
    const q = new URLSearchParams(location.search); if (q.has('shot') || q.has('cam')) return 0; const e = this.el * Math.PI / 180, dir = [0, Math.sin(e), Math.cos(e)], tan = Math.tan(this.fov * Math.PI / 360), spots = Layout.ARRANGEMENTS[q.get('layout') || 'B'];
    this.pts = this.pts || Object.entries(spots).flatMap(([id, s]) => Layout.corners(Layout.DEVICES[id], Layout.place(s.at, s.face, s.tilt))); return Math.max(...this.pts.map(p => Math.abs(p[0]) / (tan * aspect * this.edge) + dir.reduce((v, x, i) => v + x * (p[i] - this.aim[i]), 0)));
  }
};
