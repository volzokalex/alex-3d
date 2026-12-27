// While music plays the camera sinks to a flatter view, so that the dark with its lights fills the upper third behind him; afterwards it goes back.
// Only the height over the horizon changes, turned round the point the camera looks at; the distance follows a little so that he keeps his height in the picture.
// Any turn or zoom of the viewer ends it at once and for as long as he keeps that camera; a view button gives it back. A camera that already looks flatter stays.
// Merge: load after walk-control.js, then once: const sink = MusicCamera.make(VIEW, () => music sounds); and in V.aim of walk-control.js, after steady(): `const sunk = sink();`, returned with the others ( || sunk).
const MusicCamera = {
  SET: { to: 12.5, w: 1.5, most: .0025 },   // degrees over the horizon; 1/s: nine tenths of the way in 2.6 s, still after 4; radians a frame may differ from what was left before it counts as the viewer's hand
  make(V, on) {
    const T = THREE, S = this.SET, R = Math.PI / 180, ball = new T.Spherical(), o = new T.Vector3(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fixed = /[?&](cam|shot)=/.test(location.search);
    let k = 0, v = 0, sunk = 0, way = 0, scale = 1, own = false, left = null, quiet = 0, last = 0;
    /** Height of a standing man in the picture for this angle (radians) and distance. */
    const tall = (e, d) => .88 * Math.cos(e) / (d - .88 * Math.sin(e)) + .90 * Math.cos(e) / (d + .90 * Math.sin(e)), forget = () => { k = v = sunk = way = 0; scale = 1; left = null; };
    const toward = V.toward; V.toward = e => { toward.call(V, e); own = false; forget(); quiet = performance.now() + 1000; };
    const step = () => {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), C = V.ctl, P = V.camera.position; last = now; if (calm || fixed || V.free || !V.remember) return false; if (now < quiet) { left = null; return on(); }
      if (window.STUDIO && typeof Things !== 'undefined' && Things.scene && Things.scene()) { forget(); return false; }   // a scene has its own camera
      ball.setFromVector3(o.subVectors(P, C.target)); const music = on(), look = V.remember();
      if (left && (Math.abs(ball.phi - left[0]) > S.most || Math.abs(Math.sin(ball.theta - left[1])) > S.most) || look.own && (k > 0 || music)) { own = true; forget(); }
      if (own || look.k === 'shoes' || look.k === 'face') { if (!own) forget(); left = own ? null : [ball.phi, ball.theta]; return false; }
      const want = music ? 1 : 0, e = Math.PI / 2 - ball.phi; if (want && k === 0) way = Math.max(0, e - S.to * R); if (!way) { left = [ball.phi, ball.theta]; return false; }
      const x = k - want, r = v + S.w * x, E = Math.exp(-S.w * dt); let a = want + (x + r * dt) * E; v = (v - S.w * r * dt) * E; if (Math.abs(a - want) < 1e-4) { a = want; v = 0; } k = a;
      const next = way * k, d0 = ball.radius / scale, e0 = e + sunk, high = tall(e0, d0); let d = d0; for (let i = 0; i < 4; i++) d *= tall(e0 - next, d) / high;   // the distance at which he is as tall as before
      ball.phi += next - sunk; ball.radius = d; sunk = next; scale = d / d0; P.setFromSpherical(ball).add(C.target); V.camera.lookAt(C.target); left = [ball.phi, ball.theta]; if (!want && k === 0) { way = 0; scale = 1; } return k !== want;
    };
    step.state = () => ({ k, own, degrees: sunk / R }); return step;
  }
};
