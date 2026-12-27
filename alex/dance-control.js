// Keys 1 to 4: he dances while one is held. Only away from the gear. The buttons for mouse and finger (ui.js) send the same keys.
// Loaded after walk-control.js. The dances themselves (BOOT.files.dance) are fetched when he leaves the gear, not before.
(async () => {
  while (!window.WALKER) await new Promise(r => setTimeout(r, 120));
  const W = WALKER, ids = [1, 2, 3, 4], held = []; let D = null, load = null, want = null;
  const get = () => load || (load = BOOT.scripts(BOOT.files.dance).then(async () => { const d = new Dance(W, STUDIO.player); for (const id of ids) if (window.DANCES[id]) { await d.add(id, DANCES[id]); DANCES[id] = null; } W.dance = D = d; }).catch(e => { load = null; console.error('dances: not loaded', e); }));
  /** What should be danced now: the key pressed last. */
  const wish = () => held[held.length - 1] || null;
  const near = () => W.state === 'gear' || W.homing || W.resume;
  const apply = () => { want = near() ? null : wish(); if (!D) return; if (!want) D.stop(); else if (D.on !== want && D.clips[want]) D.start(want); W.view.run(); };
  const code = e => { const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); return m && +m[1]; };
  addEventListener('keydown', e => { const id = code(e); if (!id || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || held.includes(id)) return; if (near()) return; held.push(id); get(); apply(); });
  addEventListener('keyup', e => { const id = code(e), i = held.indexOf(id); if (i < 0) return; held.splice(i, 1); apply(); });
  addEventListener('blur', () => { if (held.length) { held.length = 0; apply(); } });
  W.undance = () => { held.length = 0; want = null; if (D && D.on) D.stop(); };   // something else was asked for: a key that is still held counts again after the next press
  // ------------------------------------------------ every moment: a held key waits until he is out from between the gear
  const each = W.each; W.each = dt => { each(dt); if (W.state !== 'gear' && !load && BOOT.ready) get(); if (D) { if (near()) want = null; else if (!D.on && wish()) { if (D.start(wish())) want = null; } } };
})();
