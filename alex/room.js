// The room around the gear: how far he may walk, where the floor is lit, and where things stand. The only place to move a thing.
// Metres; he plays at 0, 0 and looks to +Z, his left is +X. turn: degrees the front of a thing looks, 0 to +Z, 90 to +X, 180 to -Z.
const Room = {
  bound: 6.4,   // radius of the round floor he walks on, without things
  // h: height, the camera goes over it. w, d: width and depth on the floor, turned with the thing. built: its model is there; until then it is not in his way. behind: metres behind it that are closed too, too narrow for a way. pool: soft light on the floor round it, radius and strength
  PLACES: [
    { id: 'monitorL', name: 'Large monitor, left',   x: 3.08,  z: 2.30, turn: 233.2, w: .50, d: .50, h: 1.95 },
    { id: 'monitorR', name: 'Large monitor, right',  x: -3.08, z: 2.30, turn: 126.8, w: .50, d: .50, h: 1.95 },
    { id: 'nearL',    name: 'Small monitor, left',   x: 1.55,  z: 2.45, turn: 212.3, w: .36, d: .36, h: 1.85 },
    { id: 'nearR',    name: 'Small monitor, right',  x: -1.55, z: 2.45, turn: 147.7, w: .36, d: .36, h: 1.85 },
    { id: 'board',    name: 'Whiteboard on wheels',  x: -5.55, z: -.80, turn: 94, w: 1.85, d: .63, behind: .80, h: 2.00 },
    { id: 'deck',     name: 'Cabinet with turntable, records on the floor round it', x: 4.30, z: .10, turn: 270, w: 1.76, d: 1.15, h: 0.78 },   // the whole field with the records; where the cabinet stands in it: Things.DECK.at
    { id: 'pouf',     name: 'Pouf, looks at gear and monitors', x: 3.70, z: -2.65, turn: 308, w: 1.10, d: 1.15, h: 0.58 }
  ],
  POOLS: [[2.3, 2.6, 1.5, .34], [-2.3, 2.6, 1.5, .34], [-2.0, -1.2, 1.5, .36], [2.7, -1.0, 1.4, .30], [0, -4.6, 1.7, .22], [0, 4.7, 1.7, .26], [4.7, .9, 1.5, .20], [-4.8, .7, 1.5, .20], [-3.6, -4.0, 1.5, .18], [3.7, -3.8, 1.5, .16]],   // x, z, radius, brightness against the middle of the floor
  at(id) { return this.PLACES.find(p => p.id === id); },
  built: new Set(['monitorL', 'monitorR', 'nearL', 'nearR', 'board', 'deck', 'pouf']),   // their models come a moment after he can walk, but the places are taken from the start (room/things.js)
  /** These things did not come: their places are free again. */
  free(ids) { for (const i of ids) this.built.delete(i); const W = window.WALKER; if (W) Object.assign(W.map, new WalkMap(W.map.shapes.filter(s => !ids.includes(s.id)), W.map.S)); },
  /** Corners on the floor, for the map he walks by. */
  shapes(all = /[?&]room=1/.test(location.search)) {
    return this.PLACES.filter(p => all || this.built.has(p.id)).map(p => { const a = p.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { id: p.id, poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const x = i * p.w / 2, z = j * p.d / 2 - (j < 0 ? p.behind || 0 : 0); return [p.x + x * c + z * s, p.z - x * s + z * c]; }) }; });
  },
  /** Brightness of the floor, 1 in the middle under the lamp. The inner part is the light of the approved studio, outside it soft pools and a low even light that ends calmly behind the edge. */
  light(x, z) {
    const r = Math.hypot(x, z), S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, N = this.NEAR; let i = 1; while (i < N.length - 1 && r > N[i][0]) i++; const a = N[i - 1], b = N[i], n = r >= b[0] ? b[1] : a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]);
    let q = n * n; const end = 1 - S(this.bound, this.radius - .2, r); let w = this.even; for (const [X, Z, R, k] of this.POOLS) w += 1.5 * k * Math.exp(-((x - X) ** 2 + (z - Z) ** 2) / (R * R)); w *= end * S(1.2, 3.4, r); return Math.sqrt(q + w * w);
  },
  NEAR: [[0, 1], [1.44, .894], [2.64, .549], [3.84, .165], [4.8, 0]], even: .36, radius: 9.6
};
