// Procedural motion. Every clip returns a pose made of hip/spine angles plus hand and foot targets;
// poses are blended first and only then solved with two-bone IK, so crossfades stay clean.
(function () {
  const { smooth, clamp, mix } = SDF;
  const { sin, cos, PI, abs, max, min, sqrt, floor } = Math;
  const TAU = PI * 2, D = PI / 180;

  // arm: hand target relative to the shoulder [out, up, forward] in chest space; pole: where the elbow points
  // hand: [pronation, wrist flex, finger curl]; sh: [raise, forward]; foot: [x, z, lift, yaw out, pitch (+ heel up)]
  const side = (s, o = {}) => ({ arm: [0.10, -0.50, 0.06], pole: [0.35, -0.1, -1], hand: [0.25, 0.05, 0.45], sh: [0, 0], foot: [s * 0.105, 0, 0, 8 * D, 0], ...o });
  const pose = (o = {}) => ({ hip: [0, -0.012, 0], hipR: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], L: side(1), R: side(-1), ...o });

  // Arm target from joint angles: swing forward, spread sideways, elbow bend
  function armFK(swing, spread, bend, inward = 0) {
    const L1 = 0.285, L2 = 0.255, u = [sin(spread), -cos(spread) * cos(swing), cos(spread) * sin(swing)];
    const a = swing + bend, f = [sin(spread) * 0.6 - inward, -cos(a), sin(a)], n = Math.hypot(...f);
    return { arm: [0, 1, 2].map(i => u[i] * L1 + f[i] / n * L2), pole: [0.35, -sin(swing), -cos(swing)] };
  }

  // ---------------------------------------------------------------- clips
  const WALK = { speed: 1.12, cycle: 1.06 };
  WALK.stance = 0.61;
  function walkFoot(p) {
    p -= floor(p);
    const S = WALK.stance, v = WALK.speed * WALK.cycle, z0 = 0.285, z1 = z0 - v * S;   // z travelled per unit phase = v
    if (p < S) {
      const pitch = p < 0.10 ? -17 * D * (1 - smooth(0, 0.10, p)) : 48 * D * Math.pow(max(0, (p - 0.36) / (S - 0.36)), 1.8);
      return [z0 - v * p, 0, pitch];
    }
    const t = (p - S) / (1 - S), t2 = t * t, t3 = t2 * t, m = -v * (1 - S);
    const z = (2 * t3 - 3 * t2 + 1) * z1 + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * z0 + (t3 - t2) * m;
    const pitch = mix(48 * D * (1 - smooth(0, 0.62, t)) + 10 * D * sin(PI * t) * (1 - t), -17 * D, smooth(0.45, 1, t));
    return [z, 0.045 * sin(PI * t) * sin(PI * t) + 0.012 * sin(PI * t), pitch];
  }
  function walk(t) {
    const p = t / WALK.cycle, a = p * TAU, c = cos(a);
    const fl = walkFoot(p), fr = walkFoot(p + 0.5);
    const lat = sin(a + 0.25);                       // left foot carries weight in the first half
    const arm = (s, sw) => {
      const f = armFK((-1 + 23 * sw) * D, 11 * D, (20 + 13 * max(0, sw)) * D, 0.10);
      return side(s, { ...f, hand: [0.35, 0.06, 0.55 + 0.08 * sw], sh: [0, 0.10 * sw] });
    };
    const L = arm(1, -cos(a - 0.15)), R = arm(-1, cos(a - 0.15));
    L.foot = [0.075, fl[0], fl[1], 6 * D, fl[2]]; R.foot = [-0.075, fr[0], fr[1], 6 * D, fr[2]];
    return pose({
      hip: [0.022 * lat, -0.030 - 0.017 * cos(2 * a - 0.35), 0.006 * sin(2 * a)],
      hipR: [2.5 * D, -6 * D * c, 3.2 * D * lat], spine: [2 * D, 12 * D * c, -4 * D * lat], head: [-2 * D + 1.2 * D * cos(2 * a), -5 * D * c, 0.5 * D * lat], L, R,
    });
  }

  function idle(t) {
    const br = sin(t * TAU / 4.2), w = sin(t * TAU / 9), look = sin(t * 0.37) * 0.6 + sin(t * 0.83 + 1) * 0.4;
    // every 16 s he brings his hands together in front, as in the photo
    const k = t % 16, g = smooth(5, 6.4, k) * (1 - smooth(12.6, 14, k)), rub = sin(t * 3.1) * g;
    const relaxed = s => armFK((-3 + 1.5 * br) * D, (11 + br) * D, (15 + 2 * s * w) * D, 0.08);
    const mk = (s, front) => {
      const r = relaxed(s);
      return side(s, {
        arm: r.arm.map((v, i) => mix(v, front[i], g)), pole: r.pole.map((v, i) => mix(v, [1, -0.35, -0.45][i], g)),
        hand: [mix(0.25, 0.55, g), mix(0.05, 0.25, g), mix(0.42, 0.50, g) + 0.05 * rub], sh: [0.02 * br, 0.10 * g],
        foot: [s * 0.115, s * 0.018, 0, 10 * D, 0],
      });
    };
    return pose({
      hip: [0.020 * w, -0.014 + 0.002 * br, 0], hipR: [0, 2 * D * w, 1.6 * D * w], spine: [(1.0 - 1.2 * br) * D + 3 * D * g, -2 * D * w, -2.4 * D * w],
      head: [(2 + 0.8 * br) * D + 5 * D * g, 14 * D * look, 2 * D * w],
      L: mk(1, [-0.150, -0.300 + 0.006 * rub, 0.300]), R: mk(-1, [-0.130, -0.370 - 0.006 * rub, 0.265]),
    });
  }

  // Footsteps from landing keys [beat, x, z, yaw, heel]; the foot travels during the half beat before landing
  function steps(b, period, keys, dur = 0.55, h = 0.07) {
    b = ((b % period) + period) % period;
    let i = keys.length - 1; while (i >= 0 && keys[i][0] > b) i--;
    const cur = keys[(i + keys.length) % keys.length], nx = keys[(i + 1) % keys.length];
    const tn = nx[0] + (i + 1 >= keys.length ? period : 0), u = clamp((b - (tn - dur)) / dur, 0, 1), e = smooth(0, 1, u);
    return [mix(cur[1], nx[1], e), mix(cur[2], nx[2], e), h * sin(PI * u), mix(cur[3], nx[3], e), mix(cur[4] || 0, nx[4] || 0, e)];
  }
  const DANCE = { bpm: 112 };
  const beatDip = (b, k = 1) => k * (0.5 + 0.5 * cos(TAU * b));   // lowest exactly on the beat

  const moves = [
    // step-touch with loose arm swings
    b => {
      const L = steps(b, 4, [[0, 0.36, 0, 0.2], [3, -0.09, 0.05, 0.1, 0.45]]), R = steps(b, 4, [[1, 0.09, 0.05, 0.1, 0.45], [2, -0.36, 0, 0.2]]);
      const s = cos((b - 0.5) * PI / 2), q = sin(b * PI);
      const arm = (sd, k) => side(sd, { ...armFK((22 + 34 * k) * D, 20 * D, (62 + 22 * k) * D, 0.25), hand: [0.5, 0, 1.0], sh: [0.08 * k, 0.12 * k] });
      const l = arm(1, q * s), r = arm(-1, -q * s); l.foot = L; r.foot = R;
      return pose({ hip: [0.17 * s, -0.035 - beatDip(b, 0.040), 0], hipR: [4 * D, 10 * D * s, -4 * D * s], spine: [5 * D, -18 * D * s, 8 * D * s], head: [beatDip(b, 8 * D), 10 * D * s, -4 * D * s], L: l, R: r });
    },
    // hands up, bounce
    b => {
      const s = cos(b * PI), pump = beatDip(b);
      const arm = (sd, k) => side(sd, { arm: [0.17, 0.27 + 0.10 * k - 0.05 * pump, 0.17], pole: [1, -0.5, 0.25], hand: [0.2, -0.2, 0.25 + 0.25 * pump], sh: [0.38 + 0.08 * k, 0] });
      const l = arm(1, s), r = arm(-1, -s);
      l.foot = [0.20, 0.02, 0, 0.30, 0.35 * max(0, -s)]; r.foot = [-0.20, 0.02, 0, 0.30, 0.35 * max(0, s)];
      return pose({ hip: [0.05 * s, -0.055 - 0.045 * pump, 0], hipR: [3 * D, 0, -3 * D * s], spine: [-2 * D + 7 * D * pump, 7 * D * s, 7 * D * s], head: [-6 * D + 14 * D * pump, 0, 5 * D * s], L: l, R: r });
    },
    // heel twist, arms counter-swing across the body
    b => {
      const s = sin((b + 0.5) * PI), tw = 24 * D * s;
      const arm = (sd, k) => side(sd, { arm: [0.12 - 0.13 * k, -0.20 + 0.05 * k, 0.33 + 0.07 * k], pole: [1, -0.6, -0.5], hand: [0.6, 0, 1.15], sh: [0.04, 0.14 * k] });
      const l = arm(1, s), r = arm(-1, -s);
      const up = 0.16 * (1 - s * s);
      l.foot = [0.14, 0, 0, 0.10 + tw, 0.10 + up]; r.foot = [-0.14, 0, 0, 0.10 - tw, 0.10 + up];
      return pose({ hip: [0, -0.095 - beatDip(b, 0.030), 0], hipR: [7 * D, 20 * D * s, 0], spine: [9 * D, -36 * D * s, 0], head: [2 * D, 14 * D * s, 0], L: l, R: r });
    },
    // alternating front kicks with a hop
    b => {
      const kick = q => { const u = q - floor(q); return u < 0.5 ? sin(PI * u / 0.5) ** 2 : 0; };
      const kl = kick(b / 2 + 0.25), kr = kick(b / 2 + 0.75), s = kl - kr;
      const arm = (sd, k) => side(sd, { ...armFK((12 + 42 * k) * D, 16 * D, (70 + 10 * k) * D, 0.15), hand: [0.4, 0, 1.2], sh: [0.05, 0.10 * k] });
      const l = arm(1, -s), r = arm(-1, s);
      l.foot = [0.10, 0.36 * kl, 0.17 * kl, 0.12, 0.35 * kl]; r.foot = [-0.10, 0.36 * kr, 0.17 * kr, 0.12, 0.35 * kr];
      return pose({ hip: [-0.055 * s, -0.045 - beatDip(b, 0.022), -0.03 * abs(s)], hipR: [-3 * D * abs(s), -7 * D * s, 2 * D * s], spine: [7 * D, 14 * D * s, -3 * D * s], head: [2 * D + beatDip(b, 6 * D), -6 * D * s, 0], L: l, R: r });
    },
    // hip sway with an arm wave
    b => {
      const s = sin(b * PI / 2), c = cos(b * PI / 2);
      const wave = k => [0.40, -0.02 + 0.17 * k, 0.16];
      const l = side(1, { arm: wave(sin(b * PI / 2 + 0.7)), pole: [0.25, -1, -0.5], hand: [1.1, 0.45 * c, 0.18], sh: [0.12 + 0.12 * s, 0] });
      const r = side(-1, { arm: wave(sin(b * PI / 2 + 0.7 + PI)), pole: [0.25, -1, -0.5], hand: [1.1, -0.45 * c, 0.18], sh: [0.12 - 0.12 * s, 0] });
      l.foot = [0.19, 0, 0, 0.28, 0.40 * max(0, -s)]; r.foot = [-0.19, 0, 0, 0.28, 0.40 * max(0, s)];
      return pose({ hip: [0.085 * s, -0.060 - beatDip(b, 0.020), 0.02 * c], hipR: [3 * D, 9 * D * c, -6 * D * s], spine: [4 * D, -10 * D * c, 13 * D * s], head: [3 * D, 6 * D * c, -7 * D * s], L: l, R: r });
    },
  ];
  const ORDER = [0, 1, 2, 3, 0, 4, 1, 3];
  function dance(t) {
    const b = t * DANCE.bpm / 60, i = floor(b / 8), k = b - i * 8;
    const cur = moves[ORDER[i % ORDER.length]](b);
    return k > 7 ? blend(cur, moves[ORDER[(i + 1) % ORDER.length]](b), smooth(7, 8, k)) : cur;
  }

  // ---------------------------------------------------------------- blending
  const lerpA = (a, b, w) => a.map((v, i) => mix(v, b[i], w));
  function blendSide(a, b, w, wf) {
    const o = {}; for (const k of ['arm', 'pole', 'hand', 'sh']) o[k] = lerpA(a[k], b[k], w);
    o.foot = lerpA(a.foot, b.foot, wf);
    // lift the foot when it has to travel, so a crossfade reads as a step rather than a slide
    const d = Math.hypot(a.foot[0] - b.foot[0], a.foot[1] - b.foot[1]);
    o.foot[2] += sin(PI * wf) * min(0.06, d * 0.45);
    return o;
  }
  function blend(a, b, w) {
    if (w <= 0) return a; if (w >= 1) return b;
    const o = {}; for (const k of ['hip', 'hipR', 'spine', 'head']) o[k] = lerpA(a[k], b[k], w);
    o.L = blendSide(a.L, b.L, w, smooth(0, 0.58, w)); o.R = blendSide(a.R, b.R, w, smooth(0.42, 1, w));
    return o;
  }

  // ---------------------------------------------------------------- solver
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const eul = (p, y, r) => Q().setFromEuler(new THREE.Euler(p, y, r, 'YXZ'));
  const axis = (a, t) => Q().setFromAxisAngle(a, t);
  function frame(dir, flex) {   // orthonormal frame: limb direction + hinge axis
    const h = V().crossVectors(dir, flex).normalize(), c = V().crossVectors(dir, h);
    return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, h, c));
  }
  function ik(a, target, pole, l1, l2) {   // returns bone directions and the flex direction
    const d = V().subVectors(target, a), len = clamp(d.length(), 0.08, (l1 + l2) * 0.9985); d.normalize();
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    const c = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), s = sqrt(1 - c * c);
    const u = d.clone().multiplyScalar(c).addScaledVector(p, s), e = a.clone().addScaledVector(u, l1);
    const f = a.clone().addScaledVector(d, len).sub(e).normalize();
    return { u, f, e, flex: p.negate() };
  }

  class Rig {
    constructor(ch) {
      this.b = ch.bones; this.ch = ch;
      this.rest = n => V(ch.joints[n][1], ch.joints[n][2], ch.joints[n][3]);
      this.off = {}; for (const n in ch.joints) { const p = ch.joints[n][0]; this.off[n] = p ? this.rest(n).sub(this.rest(p)) : this.rest(n); }
      this.legBind = frame(V(0, -1, 0), V(0, 0, -1)).invert();
      this.l1 = this.off.LeftLeg.length(); this.l2 = this.off.LeftFoot.length();
      this.ankles = {};
    }
    apply(p) {
      const { b, off } = this, wq = {}, wp = {};
      const set = (n, parent, q) => {   // q is a world rotation
        wq[n] = q; if (parent) wp[n] = off[n].clone().applyQuaternion(wq[parent]).add(wp[parent]);
        b[n].quaternion.copy(parent ? wq[parent].clone().invert().multiply(q) : q);
      };
      // feet first, so the hips can be lowered when a leg would not reach
      const feet = {}, hq = eul(...p.hipR), hp = off.Hips.clone().add(V(...p.hip));
      for (const [S, s] of [['Left', 1], ['Right', -1]]) {
        const [x, z, lift, yaw, pitch] = p[S[0]].foot, ry = axis(Y, s * yaw), q = ry.clone().multiply(axis(X, pitch));
        const pv = pitch > 0 ? V(0, -0.063, 0.125) : V(0, -0.085, -0.07);   // toe joint or heel
        const an = V(x, 0.085 + lift, z).add(pv.clone().applyQuaternion(ry)).sub(pv.clone().applyQuaternion(q));
        feet[S] = { an, q, pitch, lift, yaw: s * yaw };
        const h = off[S + 'UpLeg'].clone().applyQuaternion(hq), r = (this.l1 + this.l2) * 0.997;
        const flat = Math.hypot(hp.x + h.x - an.x, hp.z + h.z - an.z);
        hp.y = min(hp.y, an.y + sqrt(max(0, r * r - flat * flat)) - h.y);
      }
      wp.Hips = hp; b.Hips.position.copy(hp); set('Hips', null, hq);
      const third = eul(p.spine[0] / 3, p.spine[1] / 3, p.spine[2] / 3);
      set('Spine', 'Hips', hq.clone().multiply(third)); set('Spine1', 'Spine', wq.Spine.clone().multiply(third)); set('Spine2', 'Spine1', wq.Spine1.clone().multiply(third));
      const hh = eul(p.head[0] / 2, p.head[1] / 2, p.head[2] / 2);
      set('Neck', 'Spine2', wq.Spine2.clone().multiply(hh)); set('Head', 'Neck', wq.Neck.clone().multiply(hh));

      for (const [S, s] of [['Left', 1], ['Right', -1]]) {
        const a = p[S[0]], chest = wq.Spine2, dir = V(s * this.ch.armDir[0], this.ch.armDir[1], 0);
        const bind = frame(dir, Z).invert(), out = v => V(s * v[0], v[1], v[2]).applyQuaternion(chest);
        set(S + 'Shoulder', 'Spine2', chest.clone().multiply(axis(Z, s * a.sh[0])).multiply(axis(Y, -s * a.sh[1])));
        const restArm = off[S + 'Shoulder'].clone().add(off[S + 'Arm']).applyQuaternion(chest).add(wp.Spine2);
        const sh = off[S + 'Arm'].clone().applyQuaternion(wq[S + 'Shoulder']).add(wp[S + 'Shoulder']);
        const r = ik(sh, restArm.add(out(a.arm)), out(a.pole), this.ch.L1, this.ch.L2);
        set(S + 'Arm', S + 'Shoulder', frame(r.u, r.flex).multiply(bind));
        const half = axis(dir, s * a.hand[0] * 0.5), fore = frame(r.f, r.flex).multiply(bind).multiply(half);
        set(S + 'ForeArm', S + 'Arm', fore);
        set(S + 'Hand', S + 'ForeArm', fore.clone().multiply(half).multiply(axis(Z, -s * a.hand[1])));
        const c = a.hand[2];
        ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => {
          const k = c * (0.85 + 0.12 * i);
          [0.75, 1.0, 0.6].forEach((m, j) => b[`${S}Hand${f}${j + 1}`].quaternion.setFromAxisAngle(Z, -s * k * m));
        });
        b[S + 'HandThumb1'].quaternion.setFromAxisAngle(dir, -s * (0.25 + 0.35 * c)); b[S + 'HandThumb2'].quaternion.setFromAxisAngle(Y, s * 0.30 * c); b[S + 'HandThumb3'].quaternion.setFromAxisAngle(Y, s * 0.45 * c);

        const f = feet[S], hip = off[S + 'UpLeg'].clone().applyQuaternion(hq).add(hp);
        const ky = p.hipR[1] * 0.5 + f.yaw * 0.6, l = ik(hip, f.an, V(sin(ky) + s * 0.04, 0, cos(ky)), this.l1, this.l2);
        set(S + 'UpLeg', 'Hips', frame(l.u, l.flex).multiply(this.legBind));
        set(S + 'Leg', S + 'UpLeg', frame(l.f, l.flex).multiply(this.legBind));
        set(S + 'Foot', S + 'Leg', f.q);
        b[S + 'ToeBase'].quaternion.setFromAxisAngle(X, -max(0, f.pitch) * (1 - clamp(f.lift / 0.08, 0, 1) * 0.8));
        this.ankles[S] = f.an;
      }
    }
  }
  window.Motion = { clips: { idle, walk, dance }, blend, Rig, WALK, DANCE };
})();
