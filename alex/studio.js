// The studio around the scanned man: devices, stands, cables, then the player (player.js). For checks: ?grey=1, ?reach=1 marks every tested point, ?hands=rest without the player, ?still=1 hands on the gear at once, ?light=1 even light.
(async () => {
  while (!window.VIEW || !VIEW.ph) await new Promise(r => setTimeout(r, 50));
  const T = THREE, q = new URLSearchParams(location.search), { scene, rig } = VIEW, name = 'B', spots = Layout.ARRANGEMENTS[name], studio = new T.Group(); studio.name = 'studio'; const breathe = () => new Promise(r => setTimeout(r));
  const mat = (c, r = .6) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }), dark = mat(0x3a3b3e, .7), V = a => new T.Vector3(...a);
  const mesh = (g, m, p) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const models = {}, print = async src => { if (BOOT.prints && BOOT.prints[src]) { const t = new T.Texture(await BOOT.prints[src]); t.flipY = false; t.anisotropy = 4; t.onUpdate = () => { t.source.data.close?.(); t.onUpdate = null; }; t.needsUpdate = true; return t; } const i = new Image(); i.src = src; await i.decode(); const t = new T.Texture(i); t.anisotropy = Math.min(8, VIEW.renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
  Kit.steady = VIEW.neon.u;   // the gear keeps its own light while he is lit in colour
  for (const [id, s] of Object.entries(spots)) {
    await breathe();   // the man keeps moving while the gear is built
    const d = Layout.DEVICES[id], m = Layout.place(s.at, s.face, s.tilt), g = new T.Group(); g.name = id; g.matrixAutoUpdate = false; g.matrix.makeBasis(V(m.dir([1, 0, 0])), V(m.dir([0, 1, 0])), V(m.dir([0, 0, 1]))).setPosition(...s.at);
    if (id === 'rytm' && !q.has('grey')) { const r = models.rytm = Rytm.build(T, await print(BOOT.lite ? 'rytm' : RYTM_PRINT)); g.add(r); studio.add(g); continue; }
    if (typeof Gear !== 'undefined' && Gear.defs[id] && (BOOT.lite || Gear.print[id]) && !q.has('grey')) { const r = models[id] = Gear.build(id, T, await print(BOOT.lite ? id : Gear.print[id])); g.add(r); studio.add(g); continue; }
    const body = new T.ExtrudeGeometry(new T.Shape(d.profile.map(p => new T.Vector2(...p))), { depth: d.w, bevelEnabled: false }); body.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0)).setPosition(-d.w / 2, 0, 0)); mesh(body, mat(new T.Color(d.color).lerp(new T.Color(0x8a8a8c), .35)), g);
    for (const [zone, x0, x1, z0, z1, y0, y1] of d.zones) if (zone !== 'front') { const len = Math.hypot(z1 - z0, y1 - y0), o = mesh(new T.BoxGeometry(x1 - x0, .004, len), mat(zone === 'keys' ? 0xd8d6d0 : zone === 'pads' ? 0xa9b4bd : 0x55585e), g); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, -(z0 + z1) / 2); o.rotation.x = Math.atan2(y1 - y0, z1 - z0); }
    studio.add(g);
  }
  const D = Layout.DEVICES;
  studio.add(Furniture.build(T, spots, Kit.material(T, null, 'plain'))), models.rytm && studio.add(Furniture.wire(T, spots, models.rytm.sockets, Kit.material(T, null, 'plain'), models));

  // shadows start at the first surface: with back faces only, a case floor just over the table let the light through
  studio.traverse(o => { if (o.isMesh && o.castShadow) o.material.shadowSide = T.DoubleSide; if (BOOT.lite && o.isInstancedMesh) o.castShadow = false; });   // phones: knobs and keys keep the shade that is printed on the panel
  if (VIEW.renderer.compileAsync) await Promise.race([VIEW.renderer.compileAsync(studio, VIEW.camera, scene).catch(() => {}), new Promise(r => setTimeout(r, 4000))]); scene.add(studio);   // shaders are ready before the gear appears
  Environment.gear(VIEW.renderer, scene, studio); Environment.keep(VIEW.renderer, scene, studio);   // the soft shadows on the floor belong to the gear too
  // ------------------------------------------------ reach marks
  if (q.has('reach')) { const col = [0xff2d2d, 0x2fd66a, 0x3f9dff, 0xffc02e, 0xff2d2d], g = new T.SphereGeometry(.0075, 12, 8), stop = Layout.obstacles(spots), by = [[], [], [], [], []];
    for (const id in spots) for (const t of Layout.targets(id, spots[id], .05)) by[Reach.solve(t.p, t.n, Layout.grip(t.zone), stop).level].push(Reach.add(t.p, t.n, .012));
    by.forEach((l, i) => { if (!l.length) return; const o = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: col[i], toneMapped: false }), l.length); l.forEach((p, j) => o.setMatrixAt(j, new T.Matrix4().makeTranslation(...p))); studio.add(o); }); }
  if (q.has('light')) { scene.add(new T.HemisphereLight(0xffffff, 0x8a8a90, 2.2)); }
  // coloured light as if a part of him were held: neon=<bone>
  if (q.has('neon')) { const P = { test: true, grabs: new Map([[1, { name: q.get('neon') || 'pelvis', target: new T.Vector3(.2, 1, 0), from: new T.Vector3(0, 1, 0) }]]), rig }, n = VIEW.neon.step.bind(VIEW.neon); VIEW.neon.step = (dt, c, m, ph, s) => n(dt, c, m, P, s); }
  scene.traverse(o => { if (o.isSpotLight) o.shadow.needsUpdate = true; });
  if (q.has('cam')) { const [x, y, z, tx, ty, tz, f] = q.get('cam').split(',').map(Number); VIEW.ctl.maxDistance = 20; VIEW.ctl.minPolarAngle = 0; VIEW.camera.position.set(x, y, z); VIEW.ctl.target.set(tx, ty, tz); if (f) { VIEW.camera.fov = f; VIEW.camera.updateProjectionMatrix(); } VIEW.ctl.update(); }
  if (q.has('names')) { VIEW.camera.updateMatrixWorld(); for (const id in spots) { const d = D[id], c = V(Layout.place(spots[id].at, spots[id].face, spots[id].tilt).point([0, d.h, -d.d / 2])).project(VIEW.camera), e = document.createElement('div'); e.textContent = `${d.name}, ${Math.round(d.w * 1000)}×${Math.round(d.d * 1000)}×${Math.round(d.h * 1000)}`; e.style.cssText = `position:fixed;transform:translate(-50%,-50%);left:${(c.x + 1) / 2 * innerWidth}px;top:${(1 - c.y) / 2 * innerHeight}px;font-size:12px;color:#fff;background:#000c;padding:2px 6px;border-radius:4px;white-space:nowrap`; document.body.append(e); } }
  if (q.has('reach')) { const e = document.createElement('div'); e.innerHTML = [['#2fd66a', 'arm only'], ['#3f9dff', 'slight turn or lean of the trunk'], ['#ffc02e', 'hips turn too'], ['#ff2d2d', 'strained or out of reach']].map(([c, t]) => `<span style="color:${c}">●</span> ${t}`).join('<br>'); e.style.cssText = 'position:fixed;left:16px;bottom:16px;background:#000c;padding:8px 12px;border-radius:6px;line-height:1.6;color:#ddd'; document.body.append(e); }
  if (q.has('clean')) for (const i of ['bar', 'dock', 'tools', 'marks', 'say', 'name']) document.getElementById(i).style.display = 'none';
  VIEW.renderer.shadowMap.needsUpdate = true; VIEW.run(); VIEW.renderer.render(scene, VIEW.camera); 
  /** Every control as a named place in the world: { p, n } in metres, where a fingertip touches it and the direction out of the surface. */
  const at = (id, control) => { const s = spots[id], m = Layout.place(s.at, s.face, s.tilt), t = models[id].touch(control); return { p: V(m.point(t.p)), n: V(m.dir(t.n)) }; };
  window.STUDIO = { studio, spots, name, models, at }; if (typeof Gear !== 'undefined' && !q.has('grey')) STUDIO.lamps = Lamps.start(VIEW, STUDIO); if (!q.has('grey') && q.get('hands') !== 'rest') { Start.release(VIEW.ph, rig); STUDIO.player = new Player(VIEW, STUDIO); STUDIO.walker = new WalkStudio(VIEW, STUDIO); if (Start.on) STUDIO.walker.appear(); if (q.has('still')) STUDIO.player.settle(); VIEW.run(); } else VIEW.ph.pick = () => null;
  BOOT.done();
  // the shaders of the glasses are ready before somebody puts them on: otherwise that press waits a tenth of a second
  if (VIEW.renderer.compileAsync) BOOT.whenReady.then(() => setTimeout(async () => { const G = VIEW.glasses, make = async () => { for (const o of G.meshes) { await VIEW.renderer.compileAsync(o, VIEW.camera, scene).catch(() => {}); await new Promise(r => setTimeout(r, 250)); if (!G.on && !G.busy) touch(o); } };
    // the graphics card finishes a program only when something is drawn with it: one part at a time, into one pixel of the corner
    const touch = o => { const R = VIEW.renderer, l = []; scene.traverseVisible(x => { if (x.isMesh || x.isSprite || x.isPoints || x.isLine) l.push(x); }); for (const x of l) x.visible = false; o.visible = true; const u = R.shadowMap.needsUpdate; R.shadowMap.needsUpdate = false; R.setScissor(0, 0, 1, 1); R.setScissorTest(true); R.render(scene, VIEW.camera); R.setScissorTest(false); R.shadowMap.needsUpdate = u; o.visible = false; for (const x of l) x.visible = true; VIEW.run(); }; if (G.on || G.busy) return; const own = G.fade.map(([m]) => m.transparent); G.fade.forEach(([m]) => { m.transparent = true; m.needsUpdate = true; }); await make(); if (G.busy) return; G.fade.forEach(([m], i) => { m.transparent = own[i]; m.needsUpdate = true; }); await make(); }, 2500));   // both ways: fading in and worn
})().catch(e => {   // the man stays, only the gear is missing
  console.error(e); BOOT.done(); const o = document.createElement('div'); o.textContent = 'The synths did not load. Check the connection and reload the page.'; o.style.cssText = 'position:fixed;left:50%;top:20px;transform:translateX(-50%);max-width:88vw;padding:10px 16px;border-radius:8px;background:#141414e6;color:#ddd;font-size:14px;text-align:center;z-index:9'; document.body.append(o);
});
