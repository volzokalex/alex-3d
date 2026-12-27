// Joins beams.js to the studio: music from sound.js and pulse.js, his place, obstacles from room.js, drawing on demand through VIEW.aim. Loaded with the list "room".
// ?beams=0 without them, ?tune=1 sliders for the look.
const BeamsStudio = {
  /** Plain description of the music that is heard now. */
  music(s = VIEW.sound) {
    const on = !!(s.latched && s.latched.size && s.zero !== null && s.ctx && s.ctx.state === 'running' && s.state === 'on' && s.heard() >= s.zero); if (!on) return { on, loops: 0, beat: 0 };
    const v = Pulse.now(s), g = k => s.latched.has(k) ? v[k] : undefined; return { on, loops: s.latched.size, beat: Math.max(0, (s.heard() - s.zero - s.meta.downbeat) / s.beat), drums: g('core'), bass: g('legs'), pad: g('arms'), voice: g('head') };
  },
  /** Where the beams should meet for this camera: 5.5 m behind him, in the upper part of the picture. */
  view(C, man, eye) {
    const p = C.position, e = C.matrixWorld.elements, dx = -e[8], dy = -e[9], dz = -e[10], h = Math.hypot(dx, dz) || 1e-3, pitch = Math.atan2(dy, h), up = Math.atan(.78 * Math.tan(C.fov * Math.PI / 360)), far = Math.min(Math.hypot(man.x - p.x, man.z - p.z), 10) + 5.5; eye.x = p.x; eye.y = p.y; eye.z = p.z;
    eye.look.x = p.x + dx / h * far; eye.look.z = p.z + dz / h * far; eye.look.y = Math.max(.9, Math.min(4.6, p.y + far * Math.tan(pitch + up))); eye.down = Math.max(0, Math.min(1, (-pitch * 57.3 - 7) / 9));
  },
  /** Four sliders to try the look, only for test pages. */
  panel() {
    const box = document.createElement('div'); box.id = 'beamlook'; box.style.cssText = 'position:fixed;right:16px;top:50%;transform:translateY(-50%);z-index:8;padding:12px 14px;border-radius:8px;background:#0d0d0fd9;color:#bbb;font:11px/1.5 system-ui,sans-serif;width:132px';
    const sliders = (from, name) => { for (const k of Object.keys(from)) { const l = document.createElement('label'), i = document.createElement('input'); l.style.cssText = 'display:block;margin:4px 0'; l.textContent = name + k; Object.assign(i, { type: 'range', min: 0, max: 1, step: .01, value: from[k] }); i.style.cssText = 'display:block;width:100%;accent-color:#8a5cff'; i.oninput = () => { from[k] = +i.value; VIEW.run(); }; l.append(i); box.append(l); } };
    sliders(Beams.look, ''); if (typeof Shine !== 'undefined') sliders(Shine.look, 'shadow: ');
    if (typeof Shine !== 'undefined') for (const k of Object.keys(Shine.on)) { const l = document.createElement('label'), i = document.createElement('input'); l.style.cssText = 'display:block;margin:6px 0 0'; i.type = 'checkbox'; i.checked = Shine.on[k]; i.style.cssText = 'accent-color:#8a5cff;margin:0 6px 0 0;vertical-align:-2px'; i.onchange = () => { Shine.on[k] = i.checked; VIEW.run(); }; l.append(i, k); box.append(l); }
    for (const e of ['pointerdown', 'wheel', 'touchstart']) box.addEventListener(e, x => x.stopPropagation()); document.body.append(box);
  },
  async start() {
    const q = new URLSearchParams(location.search); if (q.get('beams') === '0') return; while (!window.VIEW || !VIEW.aim || !window.STUDIO) await new Promise(r => setTimeout(r, 100));
    const V = VIEW, T = THREE, head = new T.Vector3(), M = new T.Matrix4(), man = { x: 0, y: 1.7, z: 0 }, eye = { look: {} }; let last = 0;
    const group = this.group = Beams.build(T, { phone: BOOT.lite, blocks: [...Room.PLACES, { x: 0, z: .22, turn: 0, w: 1.35, d: .95, h: 1.32 }] }); if (V.renderer.compileAsync) await V.renderer.compileAsync(group, V.camera, V.scene).catch(() => {}); V.scene.add(group); if (window.BEAMS_PANEL || q.has('tune')) this.panel();
    const sink = this.sink = typeof MusicCamera !== 'undefined' ? MusicCamera.make(V, () => this.music().on) : () => false;   // only until walk-control.js calls it itself
    const aim = V.aim; V.aim = (...a) => { const r = aim.apply(V, a); if (this.hold) return r; const c = sink(); return this.step(performance.now()) || c || r; };
    this.step = (now, music = this.music()) => { const dt = last ? (now - last) / 1000 : .016; last = now; head.set(0, 1.70, .02).applyMatrix4(V.rig.matrix('head', M)); man.x = head.x; man.y = head.y; man.z = head.z; this.view(V.camera, man, eye); const r = Beams.step(dt, music, man, eye); if (typeof Shine !== 'undefined') return Shine.step(Math.min(.1, dt), Beams, V.camera, man, BOOT.lite, music) || r; return r; }; V.run();
  }
};
BeamsStudio.start().catch(e => console.error('beams: not loaded', e));
