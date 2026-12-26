// The interface: play markers over the synths that sound, the panel of keys (computer) or the row of icons (phone), short hints. Markup and style: interface.html.
// Nothing here keeps the picture running: the markers move when a picture is drawn, their icons change when the sound does.
(async () => {
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches, body = document.body, $ = i => document.getElementById(i), store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window: it is forgotten, nothing else */ } } };
  body.classList.toggle('touch', touch); const views = Object.fromEntries([...document.querySelectorAll('[data-v]')].map(b => [b.dataset.v, b]));
  while (!window.STUDIO || !STUDIO.player || !window.WALKER) await new Promise(r => setTimeout(r, 80));
  const T = THREE, V = VIEW, P = STUDIO.player, W = WALKER, S = P.sound, bar = $('bar'), pill = $('keys'), row = bar.querySelector('.dance'), dance = $('dock').querySelector('.dance'), menu = dance.querySelector('.menu');
  // ------------------------------------------------ hints
  const say = $('say'); let gone = 0; const tell = (text, ms = 2600) => { say.textContent = text; say.classList.add('on'); clearTimeout(gone); if (ms) gone = setTimeout(() => say.classList.remove('on'), ms); }, hush = () => { clearTimeout(gone); say.classList.remove('on'); };
  const near = () => W.state === 'gear' || W.homing || W.resume;
  // ------------------------------------------------ keys: a cap lights up while its key is down. A held cap gives the same key, so there is one way for both
  const caps = {}; for (const e of document.querySelectorAll('[data-code]')) (caps[e.dataset.code] ||= []).push(e.matches('kbd') ? e : e.querySelector('kbd')); const light = (c, on) => { for (const k of caps[c] || caps[c.replace('Numpad', 'Digit').replace('ShiftRight', 'ShiftLeft')] || []) k.classList.toggle('on', on); };
  // glasses and views have one hidden button each, kept by viewer.js; every visible one (data-do) shows its state
  const kept = { KeyQ: $('glasses'), KeyX: views.shoes, KeyF: views.face, medium: views.medium, far: views.far }, show = () => { for (const b of document.querySelectorAll('[data-do]')) if (b.dataset.do !== 'KeyF') b.setAttribute('aria-pressed', kept[b.dataset.do].getAttribute('aria-pressed') || 'false'); for (const i of document.querySelectorAll('[data-cam]')) i.classList.toggle('on', on(i.dataset.cam)); }, on = v => views[v].getAttribute('aria-pressed') === 'true';
  // F goes round three cameras; a camera the viewer has moved himself counts as none of them, so the next press is the face again. X: the shoes and back to the camera from before
  const ROUND = ['face', 'medium', 'far']; let own = true, before = null; V.ctl.addEventListener('start', () => { own = true; }); views.full.addEventListener('click', () => { own = true; before = null; });
  const camera = () => { const i = own ? -1 : ROUND.findIndex(on); own = false; before = null; V.go(ROUND[(i + 1) % 3]); }, shoes = () => { if (on('shoes')) { const b = before; before = null; V.recall = b; own = b ? b.own : true; V.go(b ? b.k : 'full'); } else { before = { ...V.remember(), own }; V.go('shoes'); } };
  { const o = new MutationObserver(show); for (const k in kept) o.observe(kept[k], { attributes: true, attributeFilter: ['aria-pressed'] }); show(); }
  // ------------------------------------------------ the pill "Controls": open by itself on the first visit, folds a few seconds after the visitor has got going; opened by hand it stays
  let auto = 0, timer = 0; const isOpen = () => bar.classList.contains('open'), fold = open => { clearTimeout(timer); auto = 0; bar.classList.toggle('open', open); pill.setAttribute('aria-expanded', String(open)); };
  pill.onclick = () => fold(!isOpen()); bar.addEventListener('animationend', () => bar.classList.remove('pulse'));
  const leave = () => { if (auto !== 2) return; if (bar.matches(':hover') && !touch || bar.contains(document.activeElement)) { timer = setTimeout(leave, 1500); return; } fold(false); bar.classList.add('pulse'); }, going = () => { if (auto === 1) { auto = 2; timer = setTimeout(leave, 5000); } };
  if (!store.get('volzok.controls')) { fold(true); auto = 1; store.set('volzok.controls', 'seen'); V.ctl.addEventListener('start', going); }
  addEventListener('pointerdown', e => { if (touch && isOpen() && !bar.contains(e.target)) fold(false); }, true);
  const press = { KeyQ: () => { $('glasses').click(); going(); }, KeyF: () => { camera(); going(); }, KeyX: () => { shoes(); going(); }, KeyH: () => pill.click(), Escape: () => { if (isOpen()) fold(false); } }, typing = e => e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName);
  addEventListener('keydown', e => { if (typing(e)) return; light(e.code, true); if (e.repeat) return; if (/^(Digit|Numpad)[1-4]$/.test(e.code) && near()) tell('Step away from the synths to dance'); if (press[e.code]) press[e.code](); }); addEventListener('keyup', e => light(e.code, false)); addEventListener('blur', () => { for (const c in caps) light(c, false); });
  for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => press[b.dataset.do]();
  const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code })), hold = b => {
    const c = b.dataset.code; let down = false; const on = () => { if (!down) { down = true; key('keydown', c); } }, off = () => { if (down) { down = false; key('keyup', c); } };
    b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* already up */ } on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) on(); } }); b.addEventListener('keyup', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); off(); } }); };
  for (const b of document.querySelectorAll('.walk kbd, .dance button[data-code]')) hold(b);
  const open = on => { dance.classList.toggle('open', on); menu.setAttribute('aria-expanded', String(on)); if (on && near()) tell('Step away from the synths to dance'); }; menu.onclick = () => open(!dance.classList.contains('open'));
  addEventListener('click', e => { const b = e.detail && e.target.closest && e.target.closest('#bar button,#dock button,#tools button,#marks button'); if (b) b.blur(); });   // pressed by mouse or finger: no ring of the keyboard focus afterwards
  addEventListener('contextmenu', e => { if (touch && e.target.closest && e.target.closest('#bar,#dock,#marks,#tools')) e.preventDefault(); });
  // ------------------------------------------------ markers: one for each device that has a layer (Player.SET.sound)
  const icon = '<path class="tri" d="M10.200 7.500l11.200 6.500-11.200 6.500z"/><path class="pause" d="M10.800 8v12M17.200 8v12"/>', box = $('marks');
  const SPOT = { rytm: [.12, .13, 0], prophet6: [.09, .09, 0], sub37: [.06, .085, 0], apc40: [-.11, .03, .10] }, BACK = { rytm: [.02, .05, 0], apc40: [.16, .21, 0] }, SIZE = 44, cam = V.camera, el = V.renderer.domElement, p = new T.Vector3(), q = new T.Vector3();   // SPOT: metres from the middle of the top (his left, up, towards the front), beside the hands that play there; BACK: seen from his side of the gear
  const marks = Object.keys(P.constructor.SET.sound).filter(id => STUDIO.spots[id] && P.layer(id)).map(id => {
    const d = Layout.DEVICES[id], s = STUDIO.spots[id], m = Layout.place(s.at, s.face, s.tilt), b = document.createElement('button'), at = new T.Vector3(...m.point([0, d.h, -d.d / 2])); at.add(q.set(...(SPOT[id] || [0, .10, 0]))); b.innerHTML = `<svg viewBox="0 0 28 28" aria-hidden="true"><g class="d">${icon}</g><g class="l">${icon}<g class="load"><circle class="rail" cx="14" cy="14" r="13"/><circle class="turn" cx="14" cy="14" r="13"/></g><path class="keyed" d="M3 8V3h5M20 3h5v5M25 20v5h-5M8 25H3v-5"/></g></svg>`; b.dataset.id = id; box.append(b); const front = at.clone(), back = BACK[id] && front.clone().sub(q.set(...SPOT[id])).add(q.set(...BACK[id]));
    b.onclick = () => { if (P.sounding(id) && W.state !== 'gear') P.flip(id); else P.go(id, new T.Vector3(...m.point([0, d.h, -d.d / 2]))); going(); V.run(); state(); };   // away from the gear a pause is only a pause: he does not walk back for it
    b.addEventListener('wheel', e => { e.preventDefault(); el.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false }); return { id, b, at, front, back, name: d.name, x: 0, y: 0, z: 0, dx: 0, dy: 0, look: 0, gone: 0, o: -1, size: SIZE, tx: '', on: null, wait: null };
  }), FAR = Math.max(7.5, Start.on ? Start.far(innerWidth / innerHeight) + .8 : 0);
  /** Icons follow the layers themselves, whoever switched them. A turning ring: he is still on his way to it. */
  function state() { for (const m of marks) { const on = P.sounding(m.id), wait = !on && (W.asked === m.id || ['L', 'R'].some(k => P.arms[k].land && P.arms[k].place && P.arms[k].place.id === m.id)); if (on !== m.on) { m.on = on; m.b.dataset.on = on ? '1' : '0'; m.b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + m.name); if (on) going(); } if (wait !== m.wait) { m.wait = wait; m.b.classList.toggle('wait', !!wait); } } }
  { const settle = S.settle.bind(S); S.settle = (...a) => { const r = settle(...a); state(); return r; }; }
  // what of him can stand before a marker: joints, and the limbs between two of them, with their half width in metres
  const id = V.rig.id, him = [['head', .15, .09], ['neck', .10, 0], ['chest', .20, 0], ['spine1', .18, 0], ['pelvis', .18, 0], ...['L', 'R'].flatMap(k => [['upper' + k, .08, 0], ['fore' + k, .075, 0], ['hand' + k, .11, 0], ['thigh' + k, .11, 0], ['shin' + k, .08, 0]])].map(([n, r, up]) => ({ i: id[n], r, up, x: 0, y: 0, z: 0, hand: /head|hand/.test(n) }));
  const limbs = [['head', 'neck', .10], ['neck', 'chest', .16], ['chest', 'spine1', .20], ['spine1', 'pelvis', .20], ...['L', 'R'].flatMap(k => [['chest', 'upper' + k, .11], ['upper' + k, 'fore' + k, .085], ['fore' + k, 'hand' + k, .07], ['pelvis', 'thigh' + k, .14], ['thigh' + k, 'shin' + k, .10]])].map(([a, b, r]) => ({ a: him.find(o => o.i === id[a]), b: him.find(o => o.i === id[b]), r }));
  /** Free pixels between a point of the picture and him; only what is nearer than z counts. */
  const room = (x, y, z, f) => {
    let best = 1e9; for (const o of him) if (o.z < z && o.z > .05) best = Math.min(best, Math.hypot(o.x - x, o.y - y) - o.r * f / o.z);
    for (const l of limbs) { const { a, b } = l; if (a.z < .05 || b.z < .05) continue; const X = b.x - a.x, Y = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * X + (y - a.y) * Y) / (X * X + Y * Y || 1))), d = a.z + (b.z - a.z) * t; if (d < z) best = Math.min(best, Math.hypot(a.x + X * t - x, a.y + Y * t - y) - l.r * f / d); }
    return best; };
  // a device that plays keeps its icon: when he covers it, the icon stands beside his outline, to the left, the right or above
  const WAYS = [[0, -1], [-1, 0], [1, 0], [-.8, -.6], [.8, -.6]], card = document.querySelector('#bar .card'), inside = (x, y) => { if (x < 24 || x > w - 24 || y < 24 || y > h - 70) return false; const r = card.getBoundingClientRect(); return x > r.right + 22 || y > r.bottom + 22; };
  function beside(m, f) {
    const now = performance.now(), ok = (x, y, gap) => inside(x, y) && room(x, y, 1e9, f) > gap && marks.every(n => n === m || !n.want || Math.hypot(n.x - x, n.y - y) > 40), X = m.x, Y = m.y, home = room(X, Y, m.z - .02, f) > (m.dx || m.dy ? 16 : 6);
    if (home) return shift(0, 0); const good = (m.dx || m.dy) && ok(X + m.dx, Y + m.dy, 3); if (good && now - m.look < 600) return shift(m.dx, m.dy); m.look = now;
    let far = good ? Math.hypot(m.dx, m.dy) - 36 : h * .6, to = null; for (const [a, b] of WAYS) for (let s = 12; s < far; s += 8) if (ok(X + a * s, Y + b * s, 18)) { far = s; to = [a * s, b * s]; break; } if (to) return shift(...to); return good ? shift(m.dx, m.dy) : false;
    /** A long way is not flown across him: the icon fades out and comes back at the new place. */
    function shift(x, y) { if (m.o > 0 && Math.hypot(x - m.dx, y - m.dy) > 20) { if (!m.gone) m.gone = now; if (now - m.gone < 160) { m.x += m.dx; m.y += m.dy; return null; } } m.gone = 0; m.dx = x; m.dy = y; m.x += x; m.y += y; return true; }
  }
  let w = 0, h = 0, off = null, side = 0; const measure = () => { w = innerWidth; h = innerHeight; }; addEventListener('resize', measure); measure();
  function place() {
    const f = h / 2 / Math.tan(cam.fov * Math.PI / 360), M = cam.matrixWorldInverse, put = (v, o) => { q.copy(v).applyMatrix4(M); o.z = -q.z; const k = f / Math.max(.05, o.z); o.x = w / 2 + q.x * k; o.y = h / 2 - q.y * k; };
    for (const o of him) { p.copy(V.rig.pos[o.i]); if (W.state === 'pull') W.outP(p); p.y += o.up; put(p, o); }
    { const x = cam.position.x, z = cam.position.z - .3, c = (-z / Math.hypot(x, z) + .1) / .5, t = c < 0 ? 0 : c > 1 ? 1 : c * c * (3 - 2 * c); if (t !== side) { side = t; for (const m of marks) if (m.back) m.at.lerpVectors(m.front, m.back, t); } }
    for (const m of marks) { put(m.at, m); let o = m.z < .3 || m.x < 14 || m.x > w - 14 || m.y < 14 || m.y > h - 14 ? 0 : 1; m.lit = o && (m.on || m.wait); if (o) { if (!m.lit) { m.dx = m.dy = 0; if (room(m.x, m.y, m.z - .02, f) < 4 || him.some(b => b.hand && Math.hypot(b.x - m.x, b.y - m.y) < b.r * f / Math.max(.05, b.z))) o = 0; } if (o) o = m.z > FAR ? Math.max(.3, .86 - (m.z - FAR) * .28) : .86; } m.want = m.lit ? 0 : o; m.see = o; }
    for (const m of marks) if (m.lit) m.want = beside(m, f) ? m.see : 0;
    for (const m of marks) { let s = SIZE; if (m.want) for (const n of marks) if (n !== m && n.want) s = Math.min(s, Math.hypot(m.x - n.x, m.y - n.y)); s = Math.max(20, Math.floor(s)); if (s !== m.size) { m.size = s; m.b.style.clipPath = s < SIZE ? `circle(${s / 2}px)` : ''; }
      if (m.want !== m.o && (m.o < 0 || !m.want !== !m.o || Math.abs(m.want - m.o) > .02)) { m.o = m.want; m.b.style.opacity = m.o; m.b.classList.toggle('no', !m.o); m.b.tabIndex = m.o ? 0 : -1; } if (!m.o) continue; const t = `translate3d(${m.x.toFixed(2)}px,${m.y.toFixed(2)}px,0)`; if (t !== m.tx) { m.tx = t; m.b.style.transform = t; } }
    const n = near(); if (n !== off) { off = n; row.classList.toggle('dim', !!n); } if (auto === 1 && (W.walk.moving || W.dance && W.dance.on)) going(); if (P.arms.L.land || P.arms.R.land || W.asked || marks.some(m => m.wait)) state();
  }
  const scene = V.scene, prior = scene.onBeforeRender; scene.onBeforeRender = function (r, s, c, t) { prior.call(this, r, s, c, t); if (c === cam && !t) place(); };
  state(); body.classList.add('up'); V.run(); cam.updateMatrixWorld(); place();
})();
