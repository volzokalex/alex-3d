// Solids that Kit does not have, shared by the monitors and the board. Units of the caller (mm), like Kit.Solid.
const Shapes = (() => {
  const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
  /** The light set of a phone: fewer sides, small parts left out. */
  const few = () => typeof BOOT !== 'undefined' && !!BOOT.lite;
  /** Convex body from corner points and faces (lists of corners, any direction round); every edge gets a rounding of about e. looks: one look or a function of the face. */
  function solid(S, V, faces, e, looks) {
    const mid = V.reduce((s, v) => add(s, v, 1 / V.length), [0, 0, 0]), at = {}, N = faces.map(f => { let n = unit(cross(sub(V[f[1]], V[f[0]]), sub(V[f[2]], V[f[0]]))); return dot(n, sub(V[f[0]], mid)) < 0 ? n.map(v => -v) : n; }), look = i => typeof looks === 'function' ? looks(i) : looks;
    faces.forEach((f, i) => { const n = f.length, ring = f.map((v, j) => { const p = V[v], a = unit(sub(V[f[(j + n - 1) % n]], p)), b = unit(sub(V[f[(j + 1) % n]], p)), s = Math.max(.2, Math.sqrt(1 - dot(a, b) ** 2)), q = add(add(p, a, e / s), b, e / s); at[i + ':' + v] = q; return S.vert(q, N[i], look(i)); }); for (let j = 1; j + 1 < n; j++) S.tri(ring[0], ring[j], ring[j + 1]); });
    const plain = l => { const q = l.map(look); return q.find(x => !x.uv) || q[0]; };   // a rounding takes one look for all its corners: two places of the atlas must not run into each other
    const seen = {}; faces.forEach((f, i) => f.forEach((a, j) => { const b = f[(j + 1) % f.length], k = a < b ? a + '-' + b : b + '-' + a; if (seen[k] === undefined) { seen[k] = i; return; } const o = seen[k], q = [[o, a], [o, b], [i, a], [i, b]].map(([c, v]) => S.vert(at[c + ':' + v], N[c], plain([o, i]), null, .5)); S.tri(q[0], q[1], q[2]); S.tri(q[2], q[1], q[3]); }));
    V.forEach((_, v) => { const own = faces.map((f, i) => i).filter(i => faces[i].includes(v)); if (own.length < 3) return; const q = own.map(i => S.vert(at[i + ':' + v], N[i], plain(own), null, .5)); for (let j = 1; j + 1 < q.length; j++) S.tri(q[0], q[j], q[j + 1]); });
  }
  /** Flat plate with holes on a face frame F: contour and holes as [X, Y] in the face, h above it. */
  function plate(S, F, contour, holes, h, look) { const v = p => new THREE.Vector2(...p), all = [contour, ...holes].flat(), id = all.map(p => S.vert(Gear.at(F, p[0], h, p[1]), F.y, look)); THREE.ShapeUtils.triangulateShape(contour.map(v), holes.map(l => l.map(v))).forEach(t => S.tri(...t.map(i => id[i]))); }
  const circle = (x, y, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * Math.PI * 2), y + r * Math.sin(i / n * Math.PI * 2)]);
  /** Smooth closed skin through rows of points; normals from the neighbours. look(row, column) chooses the look of a cell. */
  function skin(S, rows, look) {
    const n = rows[0].length, nr = rows.map((r, i) => r.map((p, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(rows.length - 1, i + 1)][j]; return unit(cross(sub(r[(j + 1) % n], r[(j + n - 1) % n]), sub(b, a))); })), mid = rows.flat().reduce((s, p) => add(s, p, 1 / rows.length / n), [0, 0, 0]);
    let s = 0; rows.forEach((r, i) => r.forEach((p, j) => { s += dot(nr[i][j], sub(p, mid)); })); if (s < 0) nr.forEach(r => r.forEach((v, j) => { r[j] = v.map(x => -x); }));
    const made = {}, put = (i, j, L, k) => made[k + i + ',' + j] ?? (made[k + i + ',' + j] = S.vert(rows[i][j], nr[i][j], L)); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) { const [L, k] = look(i, j), m = (j + 1) % n, q = [[i, j], [i, m], [i + 1, j], [i + 1, m]].map(p => put(...p, L, k + ':')); S.tri(q[0], q[1], q[2]); S.tri(q[2], q[1], q[3]); } return nr;
  }
  /** Round bar between two points, mm. */
  function rod(S, a, b, r, look, n = 5, e = Math.min(1.5, r * .3)) { const y = unit(sub(b, a)), x = unit(cross(y, Math.abs(y[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), z = cross(x, y), l = len(sub(b, a)); S.loft(Kit.outline(2 * r, 2 * r, r, n), Kit.profile([[r, 0], [0, 0, e], [0, l, e], [r, l]], 1), look, { o: a, x, y, z }, false); }
  return { few, solid, plate, circle, skin, rod, sub, add, dot, cross, len, unit };
})();
