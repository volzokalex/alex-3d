// White magnetic board, 1.8 x 1.0 m, on a frame with wheels or for a wall, with tray, eraser and markers; and the writing on it. Before this file: kit.js, gear.js, shapes.js, writing.js.
// Space of the group: metres, floor y = 0, the writing surface is the plane z = 0 and looks along +z, x = 0 is its middle. Strokes count from the middle of the surface, CENTRE metres above the floor.
const Board = (() => {
  const W = 1.8, H = 1.0, CENTRE = 1.35, LINE = .0080;   // LINE: width of a stroke at full pressure
  const TRAY = { x: .42, y: CENTRE - H / 2 - .034, z: .046, w: 1.16 };
  /** Marker in its own space: the tip is the origin, the axis runs along +y to the rear end. Metres. */
  const MARKER = { tip: [0, 0, 0], grip: [0, .034, 0], hand: [0, .095, 0], end: [0, .137, 0], axis: [0, 1, 0], r: .0085, cap: { open: [0, .022, 0], top: [0, -.021, 0] } };
  const alu = { color: [.50, .51, .52], rough: .34, metal: .85 }, corner = { color: [.060, .062, .065], rough: .55 }, tube = { color: [.36, .37, .38], rough: .42, metal: .7 }, black = { color: [.012, .012, .013], rough: .5 }, tyre = { color: [.022, .022, .024], rough: .85 }, barrel = { color: [.55, .55, .54], rough: .38 };
  const pf = Kit.profile, ol = Kit.outline;
  /** Body and cap of a marker as solids along y, millimetres. frame places them. */
  function markerBody(S, ink, f, n) { S.loft(ol(17, 17, 8.5, n), pf([[4.4, 13], [3.4, 17], [2.2, 23], [2.2, 25], [0, 26.5, 1], [0, 128, 1], [1, 130]], 1), barrel, f, false); S.loft(ol(15.4, 15.4, 7.7, n), pf([[0, 128], [0, 136, .8], [1, 137]], 1), ink, f, true); S.loft(ol(17.3, 17.3, 8.65, n), pf([[.2, 40], [0, 40.2], [0, 104], [.2, 104.2]], 1), ink, f, false); S.loft(ol(17.5, 17.5, 8.75, n), pf([[.2, 52], [0, 52.1], [0, 78], [.2, 78.1]], 1), barrel, f, false); S.loft(ol(5.4, 5.4, 2.7, Math.max(2, n - 2)), pf([[1.9, 0], [.6, 1, .8], [0, 3.4], [0, 14]], 1), { color: ink.color.map(v => v * .6), rough: .9 }, f, false); S.loft(ol(8.4, 8.4, 4.2, n), pf([[4, 13.2], [0, 13]], 1), barrel, f, false); }
  function markerCap(S, ink, f, n) { S.loft(ol(17.6, 17.6, 8.8, n), pf([[8.7, -20.9], [1.4, -21, .8], [.6, -18, .6], [0, 22], [1.4, 22], [1.5, 0]], 1), ink, f, false); }
  function solid(S, o) {
    const lite = Shapes.few(), k = v => v * 1000, w = k(W) / 2, h = k(H) / 2, c = k(CENTRE), n = lite ? 2 : 4, b = lite ? 0 : 1, box = (a, d, r, L, q = b) => S.box(a, d, r, L, q);
    box([-w + 4, c - h + 4, -18], [w - 4, c + h - 4, -10], 0, { color: [.22, .225, .23], rough: .6 }, 0);
    // frame profile, 22 mm wide, 5 mm in front of the surface; corners of plastic
    for (const s of [-1, 1]) { box([Math.min(s * w, s * (w + 22)), c - h + 12, -20], [Math.max(s * w, s * (w + 22)), c + h - 12, 5], 2, alu); box([-w + 12, Math.min(c + s * h, c + s * (h + 22)), -20], [w - 12, Math.max(c + s * h, c + s * (h + 22)), 5], 2, alu); for (const t of [-1, 1]) S.loft(ol(44, 44, 9, n), pf([[0, -21], [0, 6.4, 1.4], [1.6, 6.6]], 1), corner, { o: [s * (w + 5), c + t * (h + 5), 0], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }); }
    // tray under the lower edge: floor, lip
    { const x0 = -k(TRAY.w) / 2, x1 = -x0, y = k(TRAY.y); S.prism([[2, y + 13, .5], [2, y - 3, 1], [78, y - 3, 4], [81, y + 10, 1], [78.6, y + 10.4, .5], [76, y, 1.5], [5, y, 1], [5, y + 13, .5]], x0, x1, 0, [alu], alu); for (const x of [x0, x1]) box([x - 2, y - 4, 1], [x + 2, y + 13, 82], 1.5, corner, 0); }
    // eraser: felt with a grip; two other markers with their caps on
    { const y = k(TRAY.y); box([-430, y, 14], [-290, y + 12, 68], 2, { color: [.10, .105, .115], rough: .95 }); box([-428, y + 11.5, 16], [-292, y + 32, 66], 7, { color: [.028, .055, .16], rough: .5 }, lite ? 1 : 2); for (const [x, z, turn, col] of [[-70, 34, .05, [.34, .012, .012]], [128, 52, -.07, [.012, .035, .28]]]) { const f = lay(x, y + 8.8, z, turn), ink = { color: col, rough: .4 }; markerBody(S, ink, f, n); markerCap(S, ink, f, n); } }
    if (o.stand === false) return;
    // stand: two posts behind the frame, feet across, two rails, four wheels
    for (const s of [-1, 1]) { const x = s * 760, r = lite ? 1 : 2; S.loft(ol(50, 25, 4, r), pf([[0, 112], [0, 1720], [2, 1722]], 1), tube, { o: [x, 0, -34], z: [0, 0, 1] }); box([x - 20, c - h + 60, -22], [x + 20, c - h + 110, -17], 1, corner, 0); box([x - 20, c + h - 160, -22], [x + 20, c + h - 110, -17], 1, corner, 0);
      S.loft(ol(50, 30, 5, r), pf([[2, -304], [0, -302], [0, 302], [2, 304]], 1), tube, { o: [x, 112, -34], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }); S.loft(ol(50, 30, 5, r), pf([[2, -304], [2, -304.1]], 1), tube, { o: [x, 112, -34], x: [1, 0, 0], y: [0, 0, 1], z: [0, -1, 0] }, true);
      for (const t of [-1, 1]) { const z = -34 + t * 268, dx = s * 4; S.loft(ol(26, 26, 13, n), pf([[0, 78], [0, 98]], 1), corner, { o: [x, 0, z] }, false); for (const u of [-1, 1]) { S.loft(ol(74, 74, 37, lite ? 3 : 6), pf([[22, 0], [3, 0], [0, 3], [0, 13], [3, 16], [22, 16]], 1), tyre, { o: [x + dx + u * 12 - 8, 37, z + 14], x: [0, 1, 0], y: [1, 0, 0], z: [0, 0, 1] }, true); S.loft(ol(74, 74, 37, 3), pf([[22, 0], [22, .1]], 1), corner, { o: [x + dx + u * 12 - 8, 37, z + 14], x: [0, 1, 0], y: [-1, 0, 0], z: [0, 0, 1] }, true); } S.loft(Kit.poly([[-20, 10, 8], [-20, -26, 6], [22, -26, 8], [22, 8, 12]], 2), pf([[0, -21], [1, -23]], 1), corner, { o: [x + dx, 56, z + 8], x: [0, 0, 1], y: [1, 0, 0], z: [0, 1, 0] }, true); S.loft(Kit.poly([[-20, -16, 6], [20, -16, 8], [16, 24, 10], [-14, 24, 10]], 2), pf([[0, -4], [0, 4], [.5, 4.2]], 1), corner, { o: [x + dx, 60, z + 9], x: [0, 0, 1], y: [1, 0, 0], z: [0, -1, 0] }, true); if (t > 0) box([x + dx - 10, 74, z + 30], [x + dx + 10, 80, z + 58], 2, { color: [.25, .02, .02], rough: .5 }, lite ? 0 : 1); } }
    for (const y of [112, 560]) S.loft(ol(38, 22, 4, lite ? 1 : 2), pf([[0, -735], [0, 735]], 1), tube, { o: [0, y, -34], x: [0, 1, 0], y: [1, 0, 0], z: [0, 0, 1] }, false);
  }
  /** The sheet: white enamelled steel. It mirrors the lamp and the two shadow lights of the studio (their places from Environment.SET, nothing else is drawn twice) and, on a computer, the lit floor;
   *  the soft surroundings come from the environment map. A slight unevenness bends all of it. */
  const GLOSS = { color: 0xe3e5e4, rough: .10, wave: .0065, size: .17, high: 2.4, lamp: 26, side: 16, halo: .05, floor: .55 };   // wave: slope of the unevenness; size: radius of a mirrored light in metres; high: the lights are mirrored as if they hung at this height, so that they cross the board above the text for a camera at eye level and not only from close up; brightness of the lamp and of the shadow lights before the mirror strength of 5 to 100 %
  function sheetMaterial(T) {
    const E = Environment.SET, G = GLOSS, lite = Shapes.few(), f = v => (+v).toFixed(4), L = [[E.lamp.at[0], G.high, E.lamp.at[2], G.lamp], ...((E.shadows || {}).lights || []).map(p => [p[0], G.high, p[2], G.side])], m = new T.MeshStandardMaterial({ color: G.color, roughness: G.rough }); m.customProgramCacheKey = () => ['board-sheet', lite, L.length, !!Kit.steady].join('-');
    m.onBeforeCompile = s => { s.uniforms.gLamp = { value: L.map(p => new T.Vector4(...p)) }; s.uniforms.gGain = Kit.steady && Kit.steady.fGain || { value: new T.Vector3(1, 1, 1) }; if (Kit.steady) Environment.steady(T, s, Kit.steady);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gAt, gX, gY; varying vec2 gP;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngP = position.xy; gAt = (modelMatrix * vec4(position, 1.)).xyz; gX = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)); gY = normalize(mat3(modelMatrix) * vec3(0., 1., 0.));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 gAt, gX, gY; varying vec2 gP; uniform vec4 gLamp[${L.length}];\n${/uniform vec3 fGain/.test(s.fragmentShader) ? '#define gGain fGain' : 'uniform vec3 gGain;'}
        vec2 gSlope() { vec2 p = gP * 6.2832; return ${f(G.wave)} * (vec2(sin(p.x * 1.7 + 1.3 * sin(p.y * 1.1) + .6), sin(p.y * 2.1 + 1.1 * sin(p.x * .9 + 2.) + 1.9))${lite ? '' : ' + .35 * vec2(sin(p.x * 5.3 + p.y * 2.7), sin(p.y * 6.1 - p.x * 3.1 + 1.))'}); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 gS = gSlope(); vec3 gN = normalize(cross(gX, gY) + gX * gS.x + gY * gS.y); normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);')
        .replace('#include <opaque_fragment>', `{ vec3 v = normalize(gAt - cameraPosition), r = reflect(v, gN), sum = vec3(0.); float F = .05 + .95 * pow(1. - clamp(-dot(v, gN), 0., 1.), 5.);
          for (int i = 0; i < ${L.length}; i++) { vec3 to = gLamp[i].xyz - gAt; float a = dot(to, r); if (a <= 0.) continue; float q = dot(to, to) - a * a, z = ${f(G.size ** 2)} * (1. + .02 * a * a); sum += gLamp[i].w * (exp(-q / z)${lite ? '' : ` + ${f(G.halo)} * exp(-q / (z * 22.))`}) * (i == 0 ? gGain * vec3(1., .95, .88) : vec3(1., .97, .93)); }
          ${lite ? '' : `if (r.y < -.02) { vec3 h = gAt - r * (gAt.y / r.y); sum += vec3(${f(G.floor)}) * exp(-dot(h.xz, h.xz) / 5.5) * gGain; }`}
          outgoingLight += sum * F; }\n#include <opaque_fragment>`); }; return m;
  }
  /** Marker lying in the tray: its axis along x, tip to the left. mm */
  const lay = (x, y, z, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); return { o: [x, y, z], y: [c, 0, s], x: [0, 1, 0], z: [-s, 0, c] }; };

  /** The writing: one ribbon with the time in its points. Showing more of it changes one number, nothing is drawn again. */
  function ribbon(T, strokes, step) {
    const p = [], a = [], id = [], h = LINE / 2; strokes.forEach((s, k) => {
      const q = s.points, n = q.length, len = []; let l = 0; q.forEach((v, i) => len.push(l += i ? Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0)); const put = (x, y, side, along, t) => { p.push(x, y + CENTRE, .0005 + k * 2e-6); a.push(side, along, l, t); return p.length / 3 - 1; }; let last = null, dir = null;
      const row = (i, off) => { const u = q[Math.max(0, i - 1)], v = q[Math.min(n - 1, i + 1)], m = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; let d = [(v[0] - u[0]) / m, (v[1] - u[1]) / m]; const w = h * q[i][2], x = q[i][0] + d[0] * off * w, y = q[i][1] + d[1] * off * w; return [put(x - d[1] * w, y + d[0] * w, -1, len[i] + off * w, s.times[i]), put(x + d[1] * w, y - d[0] * w, 1, len[i] + off * w, s.times[i])]; };
      for (let i = -1; i <= n; i++) { const r = row(Math.max(0, Math.min(n - 1, i)), i < 0 ? -1 : i === n ? 1 : 0); if (last) id.push(last[0], last[1], r[0], r[0], last[1], r[1]); last = r; } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); g.setAttribute('ink', new T.Float32BufferAttribute(a, 4)); g.setIndex(id); return g;
  }
  function inkMaterial(T, now) {
    const m = new T.MeshStandardMaterial({ color: 0x0b0b0d, roughness: .62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: T.DoubleSide }); m.customProgramCacheKey = () => 'board-ink' + (Kit.steady ? '-s' : '');
    m.onBeforeCompile = s => { s.uniforms.now = now; if (Kit.steady) Environment.steady(T, s, Kit.steady); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ink; varying vec4 vInk; varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = ink; vAt = position.xy * 1000.;');
      // round ends, a soft edge one pixel wide, dry streaks along the stroke, a little darker rim where the ink collects
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vInk; varying vec2 vAt; uniform float now; float hh(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nif (vInk.w > now) discard; { float R = ${(LINE / 2).toFixed(5)}, e = max(0., max(-vInk.y, vInk.y - vInk.z)) / R, d = length(vec2(vInk.x, e)), px = max(fwidth(vInk.x), 1e-4), near = 1. - smoothstep(.12, .5, px); if (d - px > 1.) discard; float edge = 1. - smoothstep(1. - 1.2 * px - .10 * near, 1. + .3 * px, d + near * .16 * (nn(vAt * 1.3) - .5));
          float streak = nn(vec2(vInk.x * 5. + 9., vInk.y * 90.)), dry = near * smoothstep(.55, .95, streak) * smoothstep(.015, .09, vInk.y) * .34, body = .93 + .06 * smoothstep(.45, .9, abs(vInk.x)); diffuseColor.a = edge * clamp(body - dry, 0., 1.); diffuseColor.rgb *= 1. + .8 * dry; }`); }; return m;
  }

  /** options: stand (false: for a wall, the back is 21 mm behind the surface), text, handle, seconds and everything else Writing.write takes. */
  function build(T, options = {}) {
    const S = new Kit.Solid(), mat = Kit.material(T, null, 'plain'), g = new T.Group(), now = { value: -1 }, shade = o => { o.castShadow = o.receiveShadow = true; return o; }, n = Shapes.few() ? 3 : 5; solid(S, options); g.name = 'board'; const frame = shade(new T.Mesh(S.geometry(T), mat)); frame.name = 'board:frame'; const sheet = new T.Mesh(new T.PlaneGeometry(W, H).translate(0, CENTRE, 0), sheetMaterial(T)); sheet.name = 'board:sheet'; sheet.receiveShadow = true; g.add(frame, sheet);
    const M = new Kit.Solid(), C = new Kit.Solid(), I = { o: [0, 0, 0] }; markerBody(M, { color: [.012, .012, .013], rough: .4 }, I, n); markerCap(C, { color: [.014, .014, .015], rough: .4 }, I, n); const marker = new T.Group(), body = shade(new T.Mesh(M.geometry(T), mat)), cap = shade(new T.Mesh(C.geometry(T), mat)); marker.name = 'marker'; body.name = 'marker:body'; cap.name = 'marker:cap'; marker.add(body, cap); const f = lay(TRAY.x * 1000 - 70, TRAY.y * 1000 + 8.8, 40, .03), V = a => new T.Vector3(...a); marker.matrix.makeBasis(V(f.x), V(f.y), V(f.z)).setPosition(...f.o.map(v => v / 1000)); marker.matrix.decompose(marker.position, marker.quaternion, marker.scale); g.add(marker);
    const rest = { position: marker.position.clone(), quaternion: marker.quaternion.clone() }, ink = new T.Mesh(new T.BufferGeometry(), inkMaterial(T, now)); ink.name = 'board:ink'; ink.receiveShadow = true; ink.visible = false; ink.renderOrder = 1; g.add(ink);
    const own = { group: g, frame, sheet, marker: { group: marker, body, cap, points: MARKER, rest }, ink, strokes: [], length: 0,
      /** New text; the board is empty until show(). Returns the strokes. */
      write(text, o) { const q = typeof text === 'object' ? text : { ...o, text }; own.strokes = Writing.write({ step: Shapes.few() ? .009 : .007, ...options, ...q, text: q.text || options.text || Writing.TEXT }); own.length = own.strokes.length ? own.strokes[own.strokes.length - 1].t1 : 0; ink.geometry.dispose(); ink.geometry = ribbon(T, own.strokes); own.show(-1); return own.strokes; },
      /** Everything written up to that second; below zero the board is empty. */
      show(time) { now.value = time; ink.visible = time > 0 && own.strokes.length > 0; },
      /** Tip of the marker at a second, in the space of the group (metres): { p, down, stroke }. */
      pen(time) { const q = Writing.pen(own.strokes, time); return q && { p: [q.x, q.y + CENTRE, q.lift], down: q.down, stroke: q.stroke }; } };
    own.write(options.text); return own;
  }
  return { SIZE: { w: W, h: H, centre: CENTRE }, TRAY, MARKER, LINE, write: (text, o) => Writing.write(text, o), build };
})();
