// Which hand reaches which point of the studio, and how. Joint centres and limits are the ones of the rig (data/rig.js, physics.js).
// Plain arrays, no three.js, so the same file runs in the page and in node.
const Reach = (() => {
  const D = Math.PI / 180, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(nrm(a), nrm(b))))) / D;
  const ARM = { L: { s: 1, shoulder: [.199, 1.502, -.04], upper: .316, fore: .248 }, R: { s: -1, shoulder: [-.181, 1.497, -.035], upper: .311, fore: .252 } };
  const HAND = { long: .155, raise: .40, keys: [12, 24, 38], knobs: [24, 42, 62] };   // wrist to fingertip of a playing (curved) hand, the straight one is .17-.19; angle between hand and surface, degrees: flat on keys and pads, steeper on knobs
  const WAIST = [0, 1.045, -.035], BODY = { a: .225, b: .175, z: -.02 };   // turning point of the trunk; outline of trunk and clothes seen from above
  // hard: joint limits of the rig. easy: what a standing player does without strain.
  const HARD = { spin: [-100, 80], cone: 92, elbow: [2, 138], wrist: 48 }, EASY = { spin: [-80, 50], raise: 58, back: .42, elbow: [18, 125], wrist: 38 };
  /** Trunk turned by yaw (degrees, plus = to his left) and leaned towards its front by lean. */
  const trunk = (p, yaw, lean) => { let [x, y, z] = sub(p, WAIST); const l = lean * D, q = yaw * D; [y, z] = [y * Math.cos(l) - z * Math.sin(l), y * Math.sin(l) + z * Math.cos(l)]; return add([x * Math.cos(q) + z * Math.sin(q), y, -x * Math.sin(q) + z * Math.cos(q)], WAIST); };
  /** The forearm has its own thickness and may not pass through the trunk. */
  const inBody = (e, w, yaw) => { const c = Math.cos(yaw * D), s = Math.sin(yaw * D); for (let i = 0; i <= 6; i++) { const p = add(e, sub(w, e), i / 6), x = p[0], z = p[2] - BODY.z, u = x * c - z * s, v = x * s + z * c; if ((u / (BODY.a + .035)) ** 2 + (v / (BODY.b + .035)) ** 2 < 1) return true; } return false; };
  /** Turn of the upper arm about itself: 0 with the forearm bent forwards, minus towards the belly, plus outwards. Without it a hand could fold behind the back. */
  const spin = (ua, fa, yaw, s) => { const f = [Math.sin(yaw * D), 0, Math.cos(yaw * D)], u = nrm(ua), v = [-u[2], 0, u[0]], c = -u[1], k = 1 / (1 + Math.max(-.95, c)), vf = cross(v, f), g = add(add(f, vf), cross(v, vf), k), r = add(fa, u, -dot(fa, u)), o = cross(u, g); return Math.atan2(dot(r, o), dot(r, g)) / D * -s; };
  /** Arm for one fingertip place p with surface normal n. Returns null or { shoulder, elbow, wrist, easy, load }. blocked(elbow, wrist) may refuse a pose. */
  function arm(k, p, n, yaw = 0, lean = 0, grip = 'keys', blocked) {
    const A = ARM[k], S = trunk(A.shoulder, yaw, lean); let to = sub(p, S); to = nrm(add(to, n, -dot(to, n))); let best = null;
    for (const pitch of HAND[grip]) for (const turn of [0, -30, 30]) {   // the hand may come from the side
      const c = Math.cos(turn * D), s = Math.sin(turn * D), h = add([to[0] * c, to[1] * c, to[2] * c], cross(n, to), s), point = add([0, 0, 0], h, Math.cos(pitch * D)), way = add(point, n, -Math.sin(pitch * D)), W = add(p, way, -HAND.long), hand = nrm(add(way, n, HAND.raise)), d = sub(W, S), L = len(d);
      if (L > (A.upper + A.fore) * .999 || L < Math.abs(A.upper - A.fore) + .02) continue;
      const u = nrm(d), a = (A.upper ** 2 - A.fore ** 2 + L * L) / (2 * L), r = Math.sqrt(Math.max(0, A.upper ** 2 - a * a)), side = nrm(cross(u, [0, 1, 0])), down = cross(side, u), flex = 180 - Math.acos(Math.max(-1, Math.min(1, (A.upper ** 2 + A.fore ** 2 - L * L) / (2 * A.upper * A.fore)))) / D;
      if (flex < HARD.elbow[0] || flex > HARD.elbow[1]) continue; const centre = trunk(add(WAIST, [A.s * .76, -.16, .60]), yaw, 0);
      for (let w = -90; w <= 90; w += 15) { const e = add(add(add(S, u, a), down, -r * Math.cos(w * D)), side, r * Math.sin(w * D)), ua = sub(e, S), fa = sub(W, e);
        if (ang(ua, sub(centre, WAIST)) > HARD.cone) continue; const wrist = ang(fa, hand); if (wrist > HARD.wrist) continue; const sp = flex < 20 ? 0 : spin(ua, fa, yaw, A.s); if (sp < HARD.spin[0] || sp > HARD.spin[1]) continue;
        if (inBody(e, W, yaw)) continue; if (blocked && blocked(e, W)) continue;
        const raise = ang(ua, [0, -1, 0]), back = -dot(nrm(ua), [Math.sin(yaw * D), 0, Math.cos(yaw * D)]), easy = raise <= EASY.raise && sp >= EASY.spin[0] && sp <= EASY.spin[1] && back <= EASY.back && flex >= EASY.elbow[0] && flex <= EASY.elbow[1] && wrist <= EASY.wrist, load = (raise / 90) ** 2 + (Math.max(0, 40 - flex) / 40) ** 2 + (Math.max(0, flex - 110) / 40) ** 2 + (wrist / 50) ** 2 + (easy ? 0 : 5);
        if (!best || load < best.load) best = { hand: k, shoulder: S, elbow: e, wrist: W, palm: hand, easy, load, yaw, lean, flex, raise, bend: wrist, spin: sp }; } }
    return best;
  }
  // how far the trunk goes for a point, easiest first: [yaw, lean]. Rig limits: spine 24 degrees of turn and 24 of lean, hips 22 more of turn.
  const MOVES = [[[0, 0]], [[12, 0], [-12, 0], [0, 6], [24, 0], [-24, 0], [12, 6], [-12, 6], [0, 10], [24, 10], [-24, 10]], [[42, 0], [-42, 0], [42, 8], [-42, 8]]];
  /** Best way to a point. level 1: only the arm moves; 2: with a turn of the trunk up to 24 degrees or a lean up to 10; 3: the hips turn too, feet stay; 4: only with a strained arm; 0: out of reach. */
  function solve(p, n, grip, blocked) {
    let hard = null; for (let i = 0; i < 3; i++) for (const [yaw, lean] of MOVES[i]) { let b = null;
      for (const k of ['L', 'R']) { const r = arm(k, p, n, yaw, lean, grip, blocked); if (r && r.easy) { if (!b || r.load < b.load) b = r; } else if (r && (!hard || r.load < hard.load)) hard = r; }
      if (b) { b.level = i + 1; return b; } }
    if (hard) { hard.level = 4; return hard; } return { level: 0 };
  }
  return { spin, ang, inBody, HARD, EASY, ARM, HAND, BODY, arm, solve, trunk, add, sub, dot, len, nrm, cross };
})();
if (typeof module !== 'undefined') module.exports = Reach;
