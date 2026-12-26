// Touch: the page never scrolls, refreshes or bounces under a finger, and a short swipe is enough. Loaded before viewer.js.
// What a page cannot stop: the swipe back from the edge in Safari and in browsers inside apps, and closing the window of Instagram or Telegram by its header. Sources are in SPEC.md, "Browsers inside apps".
const Gestures = {
  SET: { turn: 1.5, pull: 1.6, edge: 24 },   // a finger turns the view and pulls the body this much further than it moves; pixels at the sides where the swipe back starts
  touch: matchMedia('(pointer: coarse)').matches, app: /Instagram|FBAN|FBAV/.test(navigator.userAgent) ? 'instagram' : window.TelegramWebviewProxy || /Telegram/.test(navigator.userAgent) ? 'telegram' : '',
  get turn() { return this.touch ? .8 * this.SET.turn : .8; },
  /** Place of the pulling finger as if it had moved further. g: the grab of viewer.js with its last place. */
  longer(e, g) { if (g.x0 === undefined) { g.x0 = g.x; g.y0 = g.y; } if (e.pointerType !== 'touch') return e; const k = this.SET.pull; return { clientX: g.x0 + (e.clientX - g.x0) * k, clientY: g.y0 + (e.clientY - g.y0) * k }; },
  start() {
    const stop = e => { if (e.cancelable) e.preventDefault(); }, on = (n, f) => document.addEventListener(n, f, { passive: false }); on('touchmove', stop); on('gesturestart', stop); on('contextmenu', e => { if (this.touch) e.preventDefault(); });
    on('touchstart', e => { const x = e.touches[0].clientX; if (e.target.tagName === 'CANVAS' && (x < this.SET.edge || x > innerWidth - this.SET.edge)) stop(e); });
    try { const p = window.TelegramWebviewProxy; if (p) { p.postEvent('web_app_expand', '{}'); p.postEvent('web_app_setup_swipe_behavior', '{"allow_vertical_swipe":false}'); } } catch {}   // works only when the page is opened as a Mini App of a bot
    if (this.app || new URLSearchParams(location.search).get('app')) this.offer();
  },
  /** Quiet button for browsers inside apps. */
  offer() {
    const b = document.createElement('button'), android = /Android/.test(navigator.userAgent); b.id = 'out'; b.textContent = 'Open in browser'; document.body.append(b);
    b.onclick = async () => { const url = location.href; if (android) { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=' + location.protocol.slice(0, -1) + ';action=android.intent.action.VIEW;end'; return; } let copied = false; try { await navigator.clipboard.writeText(url); copied = true; } catch {} b.textContent = 'Browser menu → Open in Safari' + (copied ? '. Link copied' : ''); b.classList.add('said'); setTimeout(() => { b.textContent = 'Open in browser'; b.classList.remove('said'); }, 7000); };
  },
  css: `html,body{position:fixed;inset:0;width:100%;height:100%;height:100dvh;overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}#bar button{touch-action:manipulation}#out{all:unset;box-sizing:border-box;position:fixed;right:calc(10px + env(safe-area-inset-right));top:calc(52px + env(safe-area-inset-top));z-index:2;padding:8px 10px;max-width:70vw;font-size:12px;line-height:1.3;color:#8a8a8a;cursor:pointer;touch-action:manipulation}#out.said{color:#d8d8d8;background:#141414e6;border:1px solid #2a2a2a;border-radius:8px}`
};
{ const s = document.createElement('style'); s.textContent = Gestures.css; document.head.append(s); Gestures.start(); }
