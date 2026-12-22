// Sculpts the character (distance functions -> skinned meshes) and builds the skeleton.
// Units are metres, he faces +Z, his left side is +X. Bind pose is an A-pose.
(function () {
  const { clamp, mix, smooth, smin, smax, ellipsoid, ellipse, capsule, profile, noise, mesh, rnd } = SDF;
  const { abs, sqrt, min, max, sin, cos, PI, pow, exp } = Math;

  // ---------------------------------------------------------------- skeleton
  const CH = 1.553;                       // chin height; head shapes use y relative to it
  const ARM = [0.178, 1.425, -0.01], L1 = 0.285, L2 = 0.255;
  const AX = cos(50 * PI / 180), AY = -sin(50 * PI / 180);   // bind direction of the left arm
  const onArm = t => [ARM[0] + AX * t, ARM[1] + AY * t, ARM[2]];
  const WRIST = onArm(L1 + L2);
  // hand space: +X to fingertips, -Y palm, +Z thumb
  const handToWorld = (x, y, z) => [WRIST[0] + AX * x - AY * y, WRIST[1] + AY * x + AX * y, WRIST[2] + z];

  const FINGERS = {
    Thumb: { p: [[0.018, -0.006, 0.024], [0.046, -0.012, 0.047], [0.072, -0.014, 0.061], [0.094, -0.015, 0.069]], r: [0.013, 0.0085] },
    Index: { p: chain(0.090, 0.0295, 0.074, 0.06), r: [0.0092, 0.0068] },
    Middle: { p: chain(0.094, 0.0095, 0.082, 0.01), r: [0.0094, 0.0070] },
    Ring: { p: chain(0.090, -0.0105, 0.076, -0.05), r: [0.0089, 0.0066] },
    Pinky: { p: chain(0.082, -0.0295, 0.060, -0.12), r: [0.0080, 0.0058] },
  };
  function chain(x, z, len, spread) {
    return [0, 0.44, 0.74, 1].map(s => [x + len * s * cos(spread), -0.001 - 0.006 * s * s, z + len * s * sin(spread)]);
  }

  const J = {
    Hips: [null, 0, 0.94, 0], Spine: ['Hips', 0, 1.04, -0.01], Spine1: ['Spine', 0, 1.15, -0.015],
    Spine2: ['Spine1', 0, 1.27, -0.02], Neck: ['Spine2', 0, 1.47, -0.025], Head: ['Neck', 0, 1.568, -0.012],
    LeftShoulder: ['Spine2', 0.035, 1.42, -0.01], LeftArm: ['LeftShoulder', ...ARM],
    LeftForeArm: ['LeftArm', ...onArm(L1)], LeftHand: ['LeftForeArm', ...WRIST],
    LeftUpLeg: ['Hips', 0.092, 0.91, 0], LeftLeg: ['LeftUpLeg', 0.092, 0.49, 0],
    LeftFoot: ['LeftLeg', 0.092, 0.085, 0], LeftToeBase: ['LeftFoot', 0.092, 0.022, 0.125],
  };
  for (const f in FINGERS) for (let i = 0; i < 3; i++)
    J[`LeftHand${f}${i + 1}`] = [i ? `LeftHand${f}${i}` : 'LeftHand', ...handToWorld(...FINGERS[f].p[i])];
  for (const n of Object.keys(J)) if (n.startsWith('Left')) {
    const [p, x, y, z] = J[n]; J[n.replace('Left', 'Right')] = [p.replace('Left', 'Right'), -x, y, z];
  }
  const NAMES = Object.keys(J), IDX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  const MIRROR = NAMES.map(n => IDX[n.startsWith('Left') ? n.replace('Left', 'Right') : n.startsWith('Right') ? n.replace('Right', 'Left') : n]);

  function buildSkeleton() {
    const bones = NAMES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    NAMES.forEach((n, i) => {
      const [p, x, y, z] = J[n];
      if (p) { const q = J[p]; bones[IDX[p]].add(bones[i]); bones[i].position.set(x - q[1], y - q[2], z - q[3]); }
      else bones[i].position.set(x, y, z);
    });
    return bones;
  }

  // ---------------------------------------------------------------- shapes
  let fine = true;       // false = skip wrinkles, used for ambient occlusion
  const T = [0, 0, 0];

  function headF(x, y, z) {
    const a = abs(x), h = y - CH;
    let d = ellipsoid(a, h, z, 0, 0.146, -0.012, 0.0690, 0.082, 0.096);
    d = smin(d, ellipsoid(a, h, z, 0, 0.104, 0.022, 0.0575, 0.094, 0.067), 0.03);
    d = smin(d, capsule(a, h, z, 0.0345, 0.051, 0.004, 0.009, 0.013, 0.068, 0.0115, 0.0135), 0.032);
    d = smin(d, ellipsoid(a, h, z, 0, 0.013, 0.074, 0.015, 0.013, 0.012), 0.016);
    d = smin(d, ellipsoid(a, h, z, 0.0405, 0.102, 0.055, 0.018, 0.013, 0.020), 0.028);
    d = smin(d, ellipsoid(a, h, z, 0, 0.056, 0.072, 0.028, 0.026, 0.020), 0.025);
    d = smax(d, -(sqrt((a - 0.030) ** 2 + (h - 0.121) ** 2 + (z - 0.104) ** 2) - 0.0165), 0.02);
    d = smin(d, capsule(a, h, z, 0.010, 0.135, 0.0850, 0.043, 0.136, 0.066, 0.0058, 0.0052), 0.018);
    // eyelids with a narrow slit
    let lid = sqrt((a - 0.030) ** 2 + (h - 0.121) ** 2 + (z - 0.0755) ** 2) - 0.0135;
    lid = smax(lid, -ellipsoid(a, h, z, 0.030, 0.1200, 0.090, 0.0115, 0.0015, 0.012), 0.002);
    d = smin(d, lid, 0.005);
    // nose
    d = smin(d, capsule(a, h, z, 0, 0.128, 0.074, 0, 0.0935, 0.0880, 0.0076, 0.0105), 0.012);
    d = smin(d, capsule(a, h, z, 0, 0.130, 0.0855, 0, 0.094, 0.1100, 0.0050, 0.0066), 0.013);
    d = smin(d, ellipsoid(a, h, z, 0, 0.0905, 0.1125, 0.0067, 0.0070, 0.0082), 0.009);
    d = smin(d, ellipsoid(a, h, z, 0.0088, 0.0885, 0.0990, 0.0050, 0.0058, 0.0085), 0.009);
    d = smax(d, -ellipsoid(a, h, z, 0.0060, 0.0826, 0.1040, 0.0030, 0.0042, 0.0050), 0.004);
    // lips, slightly parted
    d = smin(d, capsule(a, h, z, 0.0045, 0.0605, 0.0905, 0.0235, 0.0550, 0.0800, 0.0050, 0.0022), 0.006);
    d = smin(d, capsule(a, h, z, 0, 0.0440, 0.0895, 0.0210, 0.0520, 0.0805, 0.0064, 0.0025), 0.006);
    d = smax(d, -ellipsoid(a, h, z, 0, 0.0535, 0.0960, 0.0215, 0.0019, 0.0120), 0.003);
    // neck
    d = smin(d, capsule(a, h, z, 0, -0.16, -0.028, 0, 0.05, -0.018, 0.060, 0.052), 0.022);
    d = smin(d, ellipsoid(a, h, z, 0, -0.045, 0.030, 0.010, 0.014, 0.010), 0.02);
    return d;
  }

  const HOOD = [[-0.15, 0.158, 0.118, -0.018], [-0.09, 0.138, 0.114, -0.014], [-0.03, 0.116, 0.114, -0.010], [0.03, 0.106, 0.118, -0.010], [0.10, 0.105, 0.125, -0.012]];
  const hoodOpen = (x, h) => ellipse(x, h - 0.088, 0.0735 + 0.012 * smooth(0.09, 0, h) - 0.03 * smooth(0.0, -0.05, h), 0.145);
  const BODY = [[0.92, 0.158, 0.120, 0], [1.0, 0.156, 0.118, 0], [1.15, 0.152, 0.119, 0], [1.3, 0.143, 0.124, -0.003],
    [1.39, 0.134, 0.112, -0.010], [1.46, 0.114, 0.094, -0.015], [1.53, 0.090, 0.084, -0.012]];
  function hoodF(x, y, z) {
    const h = y - CH;
    const o = hoodOpen(x, h);
    let d = ellipsoid(x, h, z, 0, 0.130, -0.014, 0.107, 0.118, 0.128);
    d = smin(d, capsule(x, h, z, 0, 0.200, -0.05, 0, 0.222, 0.048, 0.034, 0.020), 0.05);
    profile(HOOD, h, T);
    let low = ellipse(x, z - T[2], T[0], T[1]);
    low = smax(smax(low, h - 0.10, 0.03), -0.15 - h, 0.02);
    d = smin(d, low, 0.05);
    if (z > 0) d -= 0.0035 * smooth(0.030, 0.022, o) * smooth(0, 0.03, z);
    if (fine) {
      d += 0.0045 * noise(x * 16, y * 11, z * 16) + 0.002 * noise(x * 45, y * 22, z * 45);
      // fabric bunching around the neck
      const b = smooth(0.06, -0.02, h) * smooth(-0.15, -0.10, h);
      d += 0.0060 * b * sin(h * 95 + abs(x) * 38 + z * 14 + 2.6 * noise(x * 12, y * 12, z * 12));
    }
    let cav = ellipsoid(x, h, z, 0, 0.122, -0.010, 0.094, 0.106, 0.116);
    cav = smin(cav, capsule(x, h, z, 0, -0.10, 0.004, 0, 0.10, 0.0, 0.066, 0.088), 0.03);
    d = smax(d, -cav, 0.008);
    const zp = 0.030 + 0.46 * max(0, h - 0.12);
    return smax(d, -smax(o, zp - z, 0.01), 0.010);
  }
  function hoodieF(x, y, z) {
    let d = 1;
    if (y < 1.62) {
      profile(BODY, y, T);
      d = ellipse(x, z - T[2], T[0], T[1]);
      d = smax(smax(d, y - 1.53, 0.03), 0.915 - y, 0.014);
      if (fine) d += 0.005 * noise(x * 11, y * 9 + 5, z * 11) + 0.0025 * noise(x * 30, y * 18, z * 30);
      d = smax(d, -capsule(x, y, z, 0, 1.445, 0.0, 0, 1.70, 0.0, 0.056, 0.072), 0.012);
    }
    return y > 1.38 ? smin(d, hoodF(x, y, z), 0.022) : d;
  }

  const JACKET = [[0.95, 0.178, 0.138, 0], [1.0, 0.200, 0.160, 0], [1.1, 0.207, 0.166, 0], [1.25, 0.208, 0.164, -0.004],
    [1.35, 0.198, 0.152, -0.010], [1.42, 0.172, 0.128, -0.015], [1.49, 0.140, 0.112, -0.018]];
  const openHalf = y => 0.038 + (y - 0.95) * 0.125;
  function sleeve(x, y, z) {
    const a = abs(x), E = J.LeftForeArm;
    const u = capsule(a, y, z, ARM[0] - 0.012, ARM[1] - 0.004, ARM[2], E[1], E[2], E[3], 0.077, 0.077);
    const l = capsule(a, y, z, E[1], E[2], E[3], WRIST[0] - AX * 0.07, WRIST[1] - AY * 0.07, WRIST[2], 0.077, 0.058);
    return smin(u, l, 0.02);
  }
  const armT = (x, y) => (abs(x) - ARM[0]) * AX + (y - ARM[1]) * AY;
  function torsoJ(x, y, z) {
    profile(JACKET, y, T);
    return ellipse(x, z - T[2], T[0], T[1]);
  }
  function jacketF(x, y, z) {
    let d = torsoJ(x, y, z);
    d = smax(smax(d, y - 1.505, 0.04), 0.975 - y, 0.03);
    let s = sleeve(x, y, z);
    if (fine) {
      const t = armT(x, y);
      d -= 0.0045 * sqrt(abs(sin(PI * (y + 0.02 * noise(x * 6, 1, z * 6)) / 0.105))) - 0.003;
      s -= 0.0065 * sqrt(abs(sin(PI * (t + 0.030 * noise(x * 7, y * 7, z * 9)) / 0.085))) - 0.004;
    }
    d = smin(d, s, 0.045);
    // hood of the jacket resting on the upper back
    d = smin(d, ellipsoid(x, y, z, 0, 1.415, -0.125, 0.165, 0.075, 0.075), 0.03);
    if (fine) d += 0.0085 * noise(x * 13, y * 15, z * 13) + 0.0045 * noise(x * 30, y * 42, z * 30);
    const o = abs(x) - openHalf(y);
    if (z > 0) {
      d -= 0.007 * smooth(0.05, 0.02, o) * smooth(0, 0.05, z);
      d = smax(d, -smax(o, 0.02 - z, 0.02), 0.018);
    }
    return d;
  }
  // ribbed hem and cuffs
  function ribF(x, y, z) {
    let d = ellipse(x, z, 0.176, 0.136);
    d = smax(smax(d, y - 0.995, 0.012), 0.945 - y, 0.012);
    if (z > 0) d = smax(d, -smax(abs(x) - openHalf(0.96), 0.02 - z, 0.02), 0.01);
    const t = armT(x, y), a = onArm(0.40), b = onArm(0.60);
    let c = capsule(abs(x), y, z, ...a, ...b, 0.0425, 0.0395);
    c = smax(c, abs(t - 0.485) - 0.035, 0.010);
    return min(d, c);
  }
  function cuffF(x, y, z) {
    const a = onArm(0.40), b = onArm(0.60);
    return smax(capsule(x, y, z, ...a, ...b, 0.036, 0.0345), abs(armT(x, y) - 0.505) - 0.029, 0.008);
  }

  const LEG = [[0.05, 0.0555, 0.060, -0.008], [0.20, 0.0535, 0.060, -0.010], [0.34, 0.0570, 0.066, -0.014], [0.49, 0.0600, 0.065, 0.004],
    [0.62, 0.0690, 0.077, 0.006], [0.76, 0.0815, 0.090, 0.002], [0.86, 0.0900, 0.096, 0], [1.0, 0.0900, 0.09, 0]];
  function jeansF(x, y, z) {
    const a = abs(x);
    profile(LEG, y, T);
    let d = ellipse(a - 0.092 + 0.010 * smooth(0.6, 0.85, y), z - T[2], T[0], T[1]);
    d = smax(d, y - 0.92, 0.05);
    let p = ellipse(x, z + 0.004, 0.156, 0.112);
    p = smax(smax(p, y - 0.985, 0.01), 0.835 - y, 0.05);
    d = smin(d, p, 0.045);
    d = smin(d, ellipsoid(a, y, z, 0.066, 0.870, -0.058, 0.068, 0.075, 0.058), 0.04);
    if (fine) {
      const s = x > 0 ? 3.1 : 0;
      // folds: ankle stacks, knee creases, whiskers at the hip
      const wob = noise(x * 13 + s, y * 9, z * 13);
      const stack = exp(-pow((y - 0.18) / 0.07, 2)), knee = exp(-pow((y - 0.50) / 0.085, 2)), hip = exp(-pow((y - 0.83) / 0.06, 2));
      d += 0.0042 * stack * sin(y * 165 + wob * 3.2 + z * 18);
      d += 0.0045 * knee * sin(y * 105 + wob * 3.5 + abs(a - 0.092) * 38) * (z > 0 ? 0.8 : 1.1);
      d += 0.0040 * hip * sin(y * 95 + a * 70 + wob * 2.5) * smooth(-0.02, 0.05, z);
      d += 0.0035 * noise(x * 15 + s, y * 8, z * 15) + 0.0015 * noise(x * 38, y * 24, z * 38);
    }
    // turned-up cuff
    d -= 0.0032 * smooth(0.140, 0.137, y);
    d = smax(d, 0.112 - y, 0.006);
    return smax(d, y - 0.985, 0.01);
  }

  // shoes, left foot
  function foot2(x, z) {
    const c = (ax, az, bx, bz, ra, rb) => capsule(x - 0.092, 0, z, ax, 0, az, bx, 0, bz, ra, rb);
    let d = smin(c(0, -0.058, 0.002, 0.03, 0.0345, 0.0345), c(0.002, 0.03, 0.005, 0.115, 0.0345, 0.0465), 0.03);
    return smin(d, c(0.005, 0.115, -0.002, 0.152, 0.0465, 0.040), 0.02);
  }
  const TOP = [[-0.10, 0.100], [-0.05, 0.104], [0.0, 0.106], [0.035, 0.100], [0.07, 0.083], [0.11, 0.066], [0.15, 0.057], [0.20, 0.046]];
  const shoeTop = z => profile(TOP, z, T)[0];
  const soleF = (x, y, z) => smax(foot2(x, z) - 0.001, abs(y - 0.0155) - 0.0155, 0.007);
  function upperF(x, y, z) {
    const d = foot2(x, z) + 0.003 + max(0, y - 0.028) * 0.07;
    let u = smax(d, y - shoeTop(z), 0.034);
    u = smax(u, 0.02 - y, 0.004);
    return smax(u, -capsule(x, y, z, 0.092, 0.098, -0.018, 0.092, 0.17, -0.020, 0.0245, 0.034), 0.006);
  }
  const STRIPE = [[-0.072, 0.052], [-0.030, 0.050], [-0.004, 0.067], [0.020, 0.066], [0.040, 0.050], [0.082, 0.036]];
  function stripeF(x, y, z) {
    let d = 1;
    for (let i = 0; i < STRIPE.length - 1; i++) {
      const p = STRIPE[i], q = STRIPE[i + 1];
      d = min(d, capsule(0, y, z, 0, p[1], p[0], 0, q[1], q[0], 0.0048, 0.0048));
    }
    return smax(d, abs(upperF(x, y, z)) - 0.0018, 0.001);
  }
  // lace path follows the real surface of the shoe: a zigzag of short segments
  let lacePath = null;
  function lacesF(x, y, z) {
    if (!lacePath) {
      const on = (px, pz) => { let py = 0.13; while (py > 0.02 && upperF(px, py, pz) > 0.0008) py -= 0.0004; return [px, py, pz]; };
      lacePath = [];
      for (let i = 0; i < 6; i++) {
        const z0 = 0.034 + i * 0.0125, w = 0.021 - i * 0.0011;
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const q = j => on(0.092 + s * w * (j / 2 - 1), z0 + 0.0085 * (j / 4));
          lacePath.push([...q(k), ...q(k + 1)]);
        }
      }
    }
    let d = 1; for (const s of lacePath) d = min(d, capsule(x, y, z, ...s, 0.0027, 0.0027));
    return d;
  }
  const sockF = (x, y, z) => smax(capsule(x, y, z, 0.092, 0.07, -0.018, 0.092, 0.2, -0.012, 0.0225, 0.043) + (fine ? 0.0012 * sin(y * 260) : 0), y - 0.19, 0.01);

  function handF(x, y, z) {   // hand space
    let d = smax(smax(ellipse(y + 0.002 + 0.0, z - 0.001, 0.0145, 0.041 - 0.010 * smooth(0.05, 0.0, x)), x - 0.092, 0.018), 0.004 - x, 0.02);
    d = smin(d, capsule(x, y, z, -0.06, 0, 0, 0.012, 0, 0, 0.0265, 0.0245), 0.022);
    d = smin(d, ellipsoid(x, y, z, 0.036, -0.010, 0.026, 0.030, 0.013, 0.015), 0.015);
    let f = 1, th = 1;
    for (const n in FINGERS) {
      const { p, r } = FINGERS[n]; let c = 1;
      for (let i = 0; i < 3; i++) {
        const ra = mix(r[0], r[1], i / 3), rb = mix(r[0], r[1], (i + 1) / 3);
        c = smin(c, capsule(x, y, z, ...p[i], ...p[i + 1], ra, rb), 0.003);
      }
      if (n === 'Thumb') th = c; else f = min(f, c);
    }
    d = smin(d, f, 0.010);
    return smin(d, th, 0.014);
  }

  function sceneF(x, y, z) {
    let d = 1;
    if (y > 1.36) d = min(d, headF(x, y, z));
    if (y > 0.86) d = min(d, hoodieF(x, y, z));
    if (y > 0.86 && y < 1.62) d = min(d, jacketF(x, y, z), ribF(x, y, z));
    if (y < 1.05) d = min(d, jeansF(x, y, z));
    if (y < 0.16) d = min(d, upperF(abs(x), y, z), soleF(abs(x), y, z), sockF(abs(x), y, z));
    return d;
  }
  function occlusion(p, n) {
    let o = 0;
    for (const [h, w] of [[0.008, 0.30], [0.022, 0.30], [0.05, 0.28], [0.10, 0.22]])
      o += w * clamp(1 - sceneF(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h) / h, 0, 1.3);
    return clamp(1 - o, 0.06, 1);
  }

  // ---------------------------------------------------------------- skin weights
  const SPINE = [['Hips'], ['Spine', 1.02, 0.05], ['Spine1', 1.14, 0.05], ['Spine2', 1.26, 0.05], ['Neck', 1.478, 0.045], ['Head', 1.565, 0.04]];
  function spineW(y, k, out) {
    for (let i = 0; i < SPINE.length; i++) {
      const up = i ? smooth(SPINE[i][1] - SPINE[i][2], SPINE[i][1] + SPINE[i][2], y) : 1;
      const nx = SPINE[i + 1], dn = nx ? smooth(nx[1] - nx[2], nx[1] + nx[2], y) : 0;
      out.push(SPINE[i][0], up * (1 - dn) * k);
    }
  }
  // the hoodie never follows the arms, otherwise raised arms would tear the hood
  const hoodieW = (x, y, z) => bodyW(x, y, z, true);
  function bodyW(x, y, z, isHoodie) {
    const out = [], S = x >= 0 ? 'Left' : 'Right', a = abs(x);
    let k = 1;
    if (y > 0.9 && a > 0.08) {
      profile(JACKET, y, T);
      const dT = ellipse(x, z - T[2], T[0] - 0.02, T[1] - 0.02), dA = sleeve(x, y, z), t = armT(x, y);
      const w = isHoodie ? 0 : smooth(-0.035, 0.035, dT - dA) * smooth(-0.07, 0.075, t);
      const e = smooth(L1 - 0.065, L1 + 0.065, t);
      out.push(S + 'Arm', w * (1 - e), S + 'ForeArm', w * e);
      const sh = smooth(0.06, 0.15, a) * smooth(1.28, 1.41, y) * (1 - w) * 0.85 * (isHoodie ? 1 - smooth(1.41, 1.47, y) : 1);
      out.push(S + 'Shoulder', sh);
      k = 1 - w - sh;
    }
    if (y < 1.0) {
      const w = (1 - smooth(0.80, 0.985, y)) * k, l = smooth(-0.022, 0.022, x), kn = 1 - smooth(0.425, 0.555, y);
      out.push('LeftUpLeg', w * l * (1 - kn), 'LeftLeg', w * l * kn, 'RightUpLeg', w * (1 - l) * (1 - kn), 'RightLeg', w * (1 - l) * kn);
      k -= w;
    }
    spineW(y, k, out);
    return out;
  }
  const headW = (x, y) => { const o = []; spineW(y, 1, o); return o; };
  const furW = x => { const s = smooth(0.08, 0.2, abs(x)) * 0.55; return ['Spine2', 1 - s, x > 0 ? 'LeftShoulder' : 'RightShoulder', s]; };
  const footW = (x, y, z) => { const t = smooth(0.095, 0.150, z); return ['LeftFoot', 1 - t, 'LeftToeBase', t]; };
  const sockW = (x, y) => { const t = smooth(0.075, 0.135, y); return ['LeftFoot', 1 - t, 'LeftLeg', t]; };
  function handW(x, y, z) {   // hand space
    const w = smooth(-0.028, 0.010, x), out = ['LeftForeArm', 1 - w];
    let best = 1, bf = null;
    for (const n in FINGERS) {
      const { p, r } = FINGERS[n]; let c = 1;
      for (let i = 0; i < 3; i++) c = min(c, capsule(x, y, z, ...p[i], ...p[i + 1], r[0], r[1]));
      if (c < best) { best = c; bf = n; }
    }
    const { p } = FINGERS[bf], a = p[0], b = p[3];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const s = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / L;
    const at = i => Math.hypot(p[i][0] - a[0], p[i][1] - a[1], p[i][2] - a[2]);
    const near = bf === 'Thumb' ? smooth(0.010, 0.0, best) : 1;
    const j1 = smooth(-0.010, 0.010, s) * near, j2 = smooth(at(1) - 0.006, at(1) + 0.006, s) * near, j3 = smooth(at(2) - 0.005, at(2) + 0.005, s) * near;
    out.push('LeftHand', w * (1 - j1), `LeftHand${bf}1`, w * j1 * (1 - j2), `LeftHand${bf}2`, w * j2 * (1 - j3), `LeftHand${bf}3`, w * j3);
    return out;
  }

  // ---------------------------------------------------------------- colours
  const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const SKIN = C('#cfa38d'), SKIN_RED = C('#bd7d6c'), LIP = C('#a26a63'), BROWN = C('#2f1e17'), SHADOW = C('#8d6c5c'), MOUTH = C('#3a1a18');
  // facial hair density: jaw edge, chin, light moustache; the cheeks stay clean
  function beard(x, h, z) {
    const a = abs(x);
    if (z < -0.005) return 0;
    const line = mix(0.021, 0.074, smooth(0.018, 0.062, a));
    let m = smooth(line + 0.010, line - 0.010, h) * smooth(-0.022, -0.004, h) * (1 - 0.60 * smooth(0.03, 0.055, a));
    m = max(m, smooth(0.022, 0.012, h) * smooth(-0.022, -0.006, h) * smooth(0.02, 0.05, z));
    m = max(m, 0.75 * smooth(0.0685, 0.064, h) * smooth(0.056, 0.0605, h + 0.10 * max(0, a - 0.012)) * smooth(0.031, 0.024, a) * smooth(0.0, 0.006, a + 0.004));
    m = max(m, 0.55 * smooth(0.007, 0.003, a) * smooth(0.036, 0.032, h) * smooth(0.012, 0.02, h));
    m = max(m, 0.45 * smooth(0.024, 0.028, a) * smooth(0.040, 0.034, a) * smooth(0.064, 0.055, h) * smooth(0.012, 0.03, h));
    return m;
  }
  const hairline = a => 0.187 - 0.012 * smooth(0.012, 0.045, a) - 1.1 * max(0, a - 0.050);
  function scalp(x, h, z) { return smooth(-0.003, 0.004, h - max(hairline(abs(x)), 0.10 + 1.4 * max(0, z - 0.022))); }
  function lips(x, h, z) {
    const a = abs(x);
    if (z < 0.07 || a > 0.026) return 0;
    const top = 0.0650 - 0.0010 * smooth(0.004, 0, a) - 0.0095 * pow(a / 0.0255, 1.8), bot = 0.0365 + 0.0165 * pow(a / 0.0255, 2);
    return smooth(top + 0.0008, top - 0.0008, h) * smooth(bot - 0.0008, bot + 0.0008, h);
  }
  function headC(x, y, z) {
    const h = y - CH, a = abs(x);
    let c = lerp3(SKIN, SKIN_RED, 0.30 * exp(-((a - 0.040) ** 2 + (h - 0.092) ** 2) / 0.0004) + 0.40 * exp(-(a * a + (h - 0.09) ** 2) / 0.00012) + 0.10 * noise(x * 60, y * 60, z * 60));
    c = lerp3(c, SHADOW, 0.35 * exp(-((a - 0.030) ** 2 + (h - 0.112) ** 2) / 0.00012));
    c = lerp3(c, BROWN, 0.68 * beard(x, h, z));
    c = lerp3(c, LIP, 0.75 * lips(x, h, z));
    if (a < 0.022 && abs(h - 0.0535) < 0.0016 && z < 0.0915) c = MOUTH;
    c = lerp3(c, BROWN, 0.6 * brow(x, h, z));
    return lerp3(c, BROWN, scalp(x, h, z));
  }
  function brow(x, h, z) {
    const a = abs(x); if (z < 0.04) return 0;
    const mid = 0.1370 + 0.0030 * smooth(0.010, 0.036, a) - 0.006 * smooth(0.036, 0.050, a);
    return smooth(0.0036, 0.0015, abs(h - mid)) * smooth(0.008, 0.013, a) * smooth(0.054, 0.046, a);
  }

  const DENIM_L = C('#9fb0b8'), DENIM_M = C('#748c9c'), DENIM_D = C('#4c657b');
  function jeansC(x, y, z, n) {
    const front = smooth(-0.3, 0.75, n[2]);
    let l = 0.42 + 0.58 * front;
    l *= smooth(0.40, 0.56, y) * 0.85 + 0.10;              // pale thighs, darker shins
    l += 0.30 * exp(-pow((y - 0.50) / 0.035, 2)) * front;  // worn knees
    l *= 1 - 0.55 * smooth(0.03, 0.0, abs(x)) * smooth(0.95, 0.80, y);
    l += 0.12 * noise(x * 25, y * 14, z * 25);
    let c = l < 0.5 ? lerp3(DENIM_D, DENIM_M, clamp(l * 2, 0, 1)) : lerp3(DENIM_M, DENIM_L, clamp(l * 2 - 1, 0, 1));
    if (y < 0.139) c = lerp3(DENIM_M, DENIM_L, 0.35);
    return c;
  }
  const solid = hex => { const c = C(hex); return () => c; };

  // ---------------------------------------------------------------- materials
  const GLSL_NOISE = `
  varying vec3 vBP; varying float vAO;
  float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 bumpN(vec3 N, vec3 P, float h){ vec3 dx=dFdx(P), dy=dFdy(P); vec3 a=cross(dy,N), b=cross(N,dx);
    float det=dot(dx,a); return normalize(abs(det)*N - sign(det)*(dFdx(h)*a+dFdy(h)*b)); }
  float fadeD(float period){ return 1.-smoothstep(.25,.6,length(fwidth(vBP))/period); }
  `;
  // opt.color / opt.height are GLSL snippets working on bind-pose position p
  function material(params, opt = {}) {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, ...params });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, opt.uniforms || {});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vBP; varying float vAO;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP=position; vAO=ao;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_NOISE + (opt.head || ''))
        .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 p=vBP; vec3 c=diffuseColor.rgb; ${opt.color || ''} diffuseColor.rgb=c*mix(vec3(${opt.aoTint || '0.12'}),vec3(1.),vAO); }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ vec3 p=vBP; ${opt.rough || ''} }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 p=vBP; float h=0.; ${opt.height || ''} normal=bumpN(normal,-vViewPosition,h); }`)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular*=vAO;\n#ifdef USE_SHEEN\nsheenSpecularIndirect*=vAO;\n#endif');
    };
    m.customProgramCacheKey = () => JSON.stringify([opt.color, opt.height, opt.rough, opt.head, opt.aoTint]);
    return m;
  }

  function printTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d'); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(150,146,146,.62)'; g.fillRect(24, 40, 464, 120);
    g.fillStyle = 'rgba(150,146,146,.42)'; g.fillRect(40, 160, 420, 48);
    // abstract smeared strokes, deliberately not legible lettering
    g.strokeStyle = 'rgba(226,222,220,.95)'; g.lineWidth = 13; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const x = 62 + i * 68; g.beginPath(); g.moveTo(x, 84 + r() * 30);
      g.bezierCurveTo(x + 42, 62 + r() * 24, x - 16, 112 + r() * 18, x + 32, 142 - r() * 20); g.stroke();
    }
    g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(230 + i * 24, 186); g.lineTo(242 + i * 24, 180 + r() * 12); g.stroke(); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 2600; i++) { g.globalAlpha = r() * 0.6; g.fillRect(r() * 512, r() * 256, 1 + r() * 10, 1 + r() * 2.5); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }

  const M = {};
  function makeMaterials() {
    M.skin = material({ roughness: 0.56, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9a78') }, {
      aoTint: '0.20,0.13,0.11',
      color: 'c*=.93+.14*n3(p*420.); c=mix(c,c*vec3(1.08,.93,.90),n3(p*95.)*.6);',
      height: 'h=(n3(p*1500.)*.00010+n3(p*620.)*.00012)*fadeD(.0012);', rough: 'roughnessFactor+=.12*n3(p*300.)-.06;' });
    M.hoodie = material({ roughness: 0.94, sheen: 0.45, sheenRoughness: 0.65, sheenColor: new THREE.Color('#6b4a58') }, {
      uniforms: { tPrint: { value: printTexture() } }, head: 'uniform sampler2D tPrint;',
      color: `c*=.86+.28*n3(p*vec3(900.,500.,900.)); c*=.92+.16*n3(p*40.);
        if(p.z>.03){ vec2 q=(p.xy-vec2(0.,1.352)); q=mat2(.995,.10,-.10,.995)*q; vec2 uv=q/vec2(.140,.070)+.5;
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ vec4 t=texture2D(tPrint,uv); c=mix(c,t.rgb*.42,t.a*.8); } }`,
      height: 'h=n3(p*vec3(1100.,420.,1100.))*.0003*fadeD(.002);' });
    M.nylon = material({ roughness: 0.64, sheen: 0.10, sheenRoughness: 0.4, sheenColor: new THREE.Color('#5a6480') }, {
      color: `float o=abs(p.x)-(.038+(p.y-.95)*.125); if(p.z>.03&&p.y>.97&&p.y<1.45){ float k=1.-smoothstep(.0022,.0034,abs(o-.004)); c=mix(c,vec3(.16,.15,.14)*(.5+.5*step(.5,fract(p.y*260.))),k); }`,
      height: 'h=n3(p*vec3(85.,60.,85.))*.0012;', rough: 'roughnessFactor+=.16*n3(p*50.)-.08;' });
    M.rib = material({ roughness: 0.9 }, {
      height: 'float a=p.y<1.02&&abs(p.x)<.19?atan(p.x,p.z)*170.:atan(p.z+.01,dot(vec2(abs(p.x)-.52,p.y-1.02),vec2(.766,.643)))*46.; h=sin(a)*.0009;' });
    M.denim = material({ roughness: 0.88, sheen: 0.15, sheenColor: new THREE.Color('#a9bccb') }, {
      color: `c*=.93+.14*n3(p*1300.); c*=.95+.10*n3(p*vec3(700.,120.,700.));
        float a=abs(p.x); if(p.y>.15){ float side=abs(p.z+.004); if(a>.12||p.y<.8&&a>.115) c*=1.-.28*(1.-smoothstep(.0010,.0026,side)); }
        if(p.z>.05&&p.y>.82){ c*=1.-.4*(1.-smoothstep(.0008,.0022,abs(p.x-.001))); float pk=length(vec2(a-.165,p.y-1.0))-.088; c*=1.-.35*(1.-smoothstep(.0008,.0022,abs(pk))); }
        if(p.z<-.05&&p.y>.80){ vec2 q=abs(vec2(a-.072,p.y-.885))-vec2(.036,.04); c*=1.-.30*(1.-smoothstep(.0010,.0026,abs(max(q.x,q.y)))); c*=1.-.35*(1.-smoothstep(.0008,.0022,abs(p.x))); }
        c*=1.-.35*(1.-smoothstep(.0010,.0030,abs(p.y-.139)));`,
      height: 'h=n3(p*vec3(260.,70.,260.))*.0008;' });
    M.suede = material({ roughness: 0.92, sheen: 0.2, sheenColor: new THREE.Color('#555') }, { color: 'c*=.8+.4*n3(p*700.);', height: 'h=n3(p*900.)*.0002*fadeD(.002);' });
    M.rubber = material({ roughness: 0.62 }, { color: 'c*=1.-.45*(1.-smoothstep(.0006,.0014,abs(p.y-.0235))); c=mix(c,c*vec3(.62,.55,.46),smoothstep(.45,.9,n3(p*70.))*.5*(1.-smoothstep(.0,.026,p.y)));' });
    M.cloth = material({ roughness: 0.92 }, { color: 'c*=.9+.2*n3(p*800.);' });
    M.strand = material({ roughness: 0.75, side: THREE.DoubleSide });
  }

  // ---------------------------------------------------------------- mesh assembly
  function finish(pos, nor, col, ao, si, sw, idx, mat, skel, cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.SkinnedMesh(g, mat);
    m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false;
    skel.root.add(m); m.bind(skel.skeleton, new THREE.Matrix4());
    return m;
  }
  function putWeights(list, v, si, sw) {
    const w = []; for (let i = 0; i < list.length; i += 2) if (list[i + 1] > 0.002) w.push([IDX[list[i]], list[i + 1]]);
    w.sort((a, b) => b[1] - a[1]); w.length = min(w.length, 4);
    const s = w.reduce((a, b) => a + b[1], 0);
    w.forEach((e, i) => { si[v * 4 + i] = e[0]; sw[v * 4 + i] = e[1] / s; });
  }
  // o: { f, lo, hi, cell, color(x,y,z,n), weights, mat, mirror, hand }
  function part(o, skel) {
    fine = true;
    const { pos, nor, idx } = mesh(o.f, o.lo, o.hi, o.cell * detail);
    const V = pos.length / 3, N = o.mirror ? V * 2 : V;
    const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), col = new Float32Array(N * 3), ao = new Float32Array(N);
    const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
    fine = false;
    for (let v = 0; v < V; v++) {
      const i = v * 3;
      let p = [pos[i], pos[i + 1], pos[i + 2]], n = [nor[i], nor[i + 1], nor[i + 2]];
      putWeights(o.weights(...p), v, si, sw);
      const c = o.color(...p, n);
      if (o.hand) { p = handToWorld(...p); n = [AX * n[0] - AY * n[1], AY * n[0] + AX * n[1], n[2]]; ao[v] = 1; }
      else ao[v] = occlusion(p, n);
      P.set(p, i); Q.set(n, i); col.set(c, i);
    }
    const I = new Uint32Array(idx.length * (o.mirror ? 2 : 1)); I.set(idx);
    if (o.mirror) {
      for (let v = 0; v < V; v++) {
        const a = v * 3, b = (v + V) * 3;
        P[b] = -P[a]; P[b + 1] = P[a + 1]; P[b + 2] = P[a + 2]; Q[b] = -Q[a]; Q[b + 1] = Q[a + 1]; Q[b + 2] = Q[a + 2];
        for (let k = 0; k < 3; k++) col[b + k] = col[a + k];
        ao[v + V] = ao[v];
        for (let k = 0; k < 4; k++) { si[(v + V) * 4 + k] = MIRROR[si[v * 4 + k]]; sw[(v + V) * 4 + k] = sw[v * 4 + k]; }
      }
      for (let t = 0; t < idx.length; t += 3) { I[idx.length + t] = idx[t] + V; I[idx.length + t + 1] = idx[t + 2] + V; I[idx.length + t + 2] = idx[t + 1] + V; }
    }
    return finish(P, Q, col, ao, si, sw, I, o.mat, skel);
  }

  // Tapered blades for hair, beard and fur. s: { p, n, d, len, w, bend, c, ao, weights }
  function strands(list, skel, segs = 3) {
    const vs = segs * 2 + 1, N = list.length * vs;
    const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), col = new Float32Array(N * 3), ao = new Float32Array(N);
    const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), I = [];
    const v3 = a => new THREE.Vector3(...a), side = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), nn = new THREE.Vector3();
    list.forEach((s, k) => {
      const o = k * vs, n = v3(s.n); at.copy(v3(s.p)); dir.copy(v3(s.d)).normalize();
      side.crossVectors(dir, n).normalize().applyAxisAngle(dir, (rnd() - 0.5) * 1.4);
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, w = s.w * (1 - t * 0.75) * 0.5, c = 0.65 + 0.5 * t;
        for (const q of j < segs ? [-1, 1] : [0]) {
          const v = j < segs ? o + j * 2 + (q > 0 ? 1 : 0) : o + segs * 2;
          P.set([at.x + side.x * w * q, at.y + side.y * w * q, at.z + side.z * w * q], v * 3);
          nn.copy(n).addScaledVector(side, q * 0.5).normalize(); Q.set([nn.x, nn.y, nn.z], v * 3);
          col.set([s.c[0] * c, s.c[1] * c, s.c[2] * c], v * 3); ao[v] = s.ao ?? 1;
          putWeights(s.weights, v, si, sw);
        }
        at.addScaledVector(dir, s.len / segs); if (s.bend) dir.add(v3(s.bend).multiplyScalar(1 / segs)).normalize();
      }
      for (let j = 0; j < segs - 1; j++) { const a = o + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      I.push(o + segs * 2 - 2, o + segs * 2 - 1, o + segs * 2);
    });
    return finish(P, Q, col, ao, si, sw, new Uint32Array(I), M.strand, skel, false);
  }

  function facialHair(headMesh, skel) {
    const P = headMesh.geometry.attributes.position.array, N = headMesh.geometry.attributes.normal.array, A = headMesh.geometry.attributes.ao.array;
    const out = [], V = P.length / 3, HAIR = C('#3b261b'), BEARD = C('#6b4935');
    const W = ['Head', 1];
    const jit = (p, k) => p.map(v => v + (rnd() - 0.5) * k);
    const vary = c => { const k = 0.7 + rnd() * 0.7; return [c[0] * k, c[1] * k, c[2] * k]; };
    for (let v = 0; v < V; v++) {
      const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], h = p[1] - CH, sx = Math.sign(p[0]) || 1;
      if (h < -0.03) continue;
      const lp = lips(p[0], h, p[2]);
      const b = beard(p[0], h, p[2]) * (1 - lp);
      for (let k = 0; k < 4; k++) if (rnd() < b * b * 0.80)
        out.push({ p: jit(p, 0.002), n, d: jit([n[0] * 0.55 + sx * 0.12, n[1] * 0.4 - 0.8, n[2] * 0.55], 0.5), len: 0.0025 + rnd() * 0.0035, w: 0.00026, c: vary(BEARD), ao: A[v], weights: W });
      const br = brow(p[0], h, p[2]);
      for (let k = 0; k < 5; k++) if (rnd() < br * 0.8)
        out.push({ p: jit(p, 0.002), n, d: jit([sx * 0.9 + n[0] * 0.3, 0.28 + n[1] * 0.3, n[2] * 0.3], 0.35), len: 0.005 + rnd() * 0.004, w: 0.0005, c: vary(HAIR), ao: A[v], weights: W });
      const s = scalp(p[0], h, p[2]);
      if (p[2] > -0.01) for (let k = 0; k < 4; k++) if (rnd() < s * 0.8) {
        const top = smooth(0.15, 0.185, h);
        out.push({ p: jit(p, 0.0024), n, d: jit([n[0] * 0.5 - 0.35 * top, n[1] * 0.5 + 0.25 * top - 0.4 * (1 - top), n[2] * 0.55 - 0.25], 0.3), bend: [-0.25 * top, -0.35, -0.55 * top], len: mix(0.008, 0.020, top) * (0.7 + rnd() * 0.5), w: 0.0011, c: vary(HAIR), ao: max(A[v], 0.35), weights: W });
      }
    }
    strands(out, skel, 2);
    return out.length;
  }

  // Fur trim of the jacket hood
  const RIM = [[0.112, 1.400, 0.140], [0.165, 1.460, 0.115], [0.236, 1.482, 0.050], [0.262, 1.462, -0.040], [0.212, 1.415, -0.130], [0.110, 1.365, -0.200], [0, 1.345, -0.220]];
  function furTrim(skel) {
    const pts = [...RIM, ...RIM.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])].map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts), list = [], n = 9500, S = new THREE.Vector3(0, 1.44, -0.03);
    const p = new THREE.Vector3(), t = new THREE.Vector3(), out = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    const dark = C('#17120f'), tip = C('#7d6a57');
    for (let i = 0; i < n; i++) {
      const u = rnd(); curve.getPointAt(u, p); curve.getTangentAt(u, t);
      out.copy(p).sub(S).addScaledVector(t, -out.dot(t)).normalize(); b.crossVectors(t, out);
      const a = (rnd() * 2 - 1) * 2.4, r = 0.010 + rnd() * 0.008;
      d.copy(out).multiplyScalar(cos(a)).addScaledVector(b, sin(a));
      const long = 0.6 + 0.5 * max(0, cos(a)), c = lerp3(dark, tip, pow(rnd(), 2.2));
      const q = p.clone().addScaledVector(d, r);
      list.push({ p: q.toArray(), n: d.toArray(), d: [d.x + (rnd() - 0.5) * 0.8 + out.x * 0.3, d.y + (rnd() - 0.5) * 0.8, d.z + (rnd() - 0.5) * 0.8 + out.z * 0.3], bend: [0, -0.55, 0],
        len: (0.024 + rnd() * 0.030) * long, w: 0.0017, c, ao: 0.55 + 0.45 * max(0, cos(a)), weights: furW(p.x) });
    }
    const m = strands(list, skel, 3); m.castShadow = true;
    tube(curve, 0.017, M.cloth, C('#15110f'), skel, x => furW(x), 90);
  }
  function tube(curve, r, mat, c, skel, weights, segs = 40) {
    const g = new THREE.TubeGeometry(curve, segs, r, 8), P = g.attributes.position.array, V = P.length / 3;
    const col = new Float32Array(V * 3), ao = new Float32Array(V).fill(0.85), si = new Uint16Array(V * 4), sw = new Float32Array(V * 4);
    for (let v = 0; v < V; v++) { col.set(c, v * 3); putWeights(weights(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), v, si, sw); }
    return finish(new Float32Array(P), new Float32Array(g.attributes.normal.array), col, ao, si, sw, new Uint32Array(g.index.array), mat, skel);
  }
  function drawstrings(skel) {
    fine = true;
    for (const [s, len] of [[1, 0.13], [-1, 0.175]]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, x = s * (0.044 + 0.012 * t + 0.004 * sin(t * 5)), y = 1.478 - len * t;
        let z = 0.2; for (let k = 0; k < 90 && hoodieF(x, y, z) > 0.0035; k++) z -= max(0.0008, (hoodieF(x, y, z) - 0.003) * 0.6);
        pts.push(new THREE.Vector3(x, y, z));
      }
      const end = pts[10], w = (x, y, z) => bodyW(x, y, z);
      tube(new THREE.CatmullRomCurve3(pts), 0.0026, M.cloth, C('#8f6a74'), skel, w);
      tube(new THREE.CatmullRomCurve3([end, end.clone().add(new THREE.Vector3(0, -0.018, 0.001))]), 0.0034, M.cloth, C('#c9bdb8'), skel, w, 4);
    }
  }

  // Sunglasses and eyes are rigid children of the head bone
  function headProps(head) {
    const g = new THREE.Group(); g.position.set(0, CH - J.Head[2], -J.Head[3]); head.add(g);
    const lensM = new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.10, clearcoat: 1, clearcoatRoughness: 0.05 });
    const metal = new THREE.MeshStandardMaterial({ color: '#17150f', roughness: 0.35, metalness: 0.7 });
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const wire = pts => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, 0.0012, 6), metal);
    const ball = new THREE.MeshPhysicalMaterial({ color: '#8a7b72', roughness: 0.2, clearcoat: 1 }), iris = new THREE.MeshStandardMaterial({ color: '#4b3524', roughness: 0.3 });
    for (const s of [1, -1]) {
      add(new THREE.SphereGeometry(0.0125, 20, 16), ball, s * 0.030, 0.121, 0.0755);
      add(new THREE.SphereGeometry(0.0055, 16, 12), iris, s * 0.030, 0.1205, 0.0832).scale.z = 0.95;
      const lens = add(new THREE.SphereGeometry(1, 40, 20), lensM, s * 0.0315, 0.1262, 0.1040);
      lens.scale.set(0.0245, 0.0162, 0.0030); lens.rotation.y = s * 0.20;
      const rim = add(new THREE.TorusGeometry(1, 0.045, 8, 48), metal, s * 0.0315, 0.1262, 0.1040);
      rim.scale.set(0.0250, 0.0167, 0.028); rim.rotation.y = s * 0.20;
      wire([[s * 0.0555, 0.1280, 0.0990], [s * 0.0615, 0.1290, 0.0920], [s * 0.0675, 0.1290, 0.060], [s * 0.0710, 0.1250, 0.0]]);
    }
    wire([[-0.0085, 0.1285, 0.1080], [0, 0.1310, 0.1105], [0.0085, 0.1285, 0.1080]]);
  }

  // Parts are generated one by one so the loading bar can move
  let detail = 1;   // cell size multiplier: above 1 gives a lighter mesh for phones
  async function build(onProgress, cellScale = 1) {
    detail = cellScale;
    makeMaterials();
    const bones = buildSkeleton(), root = new THREE.Group(); root.add(bones[0]); root.updateMatrixWorld(true);
    const skel = { root, skeleton: new THREE.Skeleton(bones) };
    const black = solid('#1c1d25');
    const nail = C('#e0b7a6');
    let head;
    const steps = [
      () => { head = part({ f: headF, lo: [-0.09, 1.44, -0.12], hi: [0.09, 1.83, 0.13], cell: 0.0021, color: headC, weights: headW, mat: M.skin }, skel); },
      () => part({ f: hoodieF, lo: [-0.19, 0.90, -0.16], hi: [0.19, 1.86, 0.17], cell: 0.0044, color: solid('#3b222c'), weights: hoodieW, mat: M.hoodie }, skel),
      () => part({ f: jacketF, lo: [-0.62, 0.90, -0.25], hi: [0.62, 1.54, 0.20], cell: 0.0056, color: black, weights: bodyW, mat: M.nylon }, skel),
      () => {
        part({ f: ribF, lo: [-0.58, 0.92, -0.16], hi: [0.58, 1.12, 0.16], cell: 0.0045, color: solid('#101013'), weights: bodyW, mat: M.rib }, skel);
        part({ f: cuffF, lo: [0.42, 0.95, -0.06], hi: [0.58, 1.10, 0.04], cell: 0.004, color: solid('#3b222c'), weights: () => ['LeftForeArm', 1], mat: M.hoodie, mirror: true }, skel);
      },
      () => part({ f: jeansF, lo: [-0.19, 0.09, -0.15], hi: [0.19, 1.01, 0.15], cell: 0.0048, color: jeansC, weights: bodyW, mat: M.denim }, skel),
      () => {
        const lo = [0.03, -0.006, -0.11], hi = [0.155, 0.125, 0.21];
        part({ f: soleF, lo, hi, cell: 0.003, color: solid('#d8d3c8'), weights: footW, mat: M.rubber, mirror: true }, skel);
        part({ f: upperF, lo, hi, cell: 0.003, color: solid('#17171a'), weights: footW, mat: M.suede, mirror: true }, skel);
        part({ f: stripeF, lo, hi, cell: 0.0017, color: solid('#e6e2da'), weights: footW, mat: M.cloth, mirror: true }, skel);
        part({ f: lacesF, lo, hi, cell: 0.0017, color: solid('#ece9e3'), weights: footW, mat: M.cloth, mirror: true }, skel);
        part({ f: sockF, lo: [0.03, 0.05, -0.08], hi: [0.155, 0.2, 0.06], cell: 0.004, color: solid('#b9b7b8'), weights: sockW, mat: M.cloth, mirror: true }, skel);
      },
      () => part({ f: handF, lo: [-0.075, -0.045, -0.06], hi: [0.195, 0.04, 0.09], cell: 0.0021, hand: true, mirror: true, weights: handW, mat: M.skin,
        color: (x, y, z) => {
          let c = lerp3(SKIN, SKIN_RED, clamp(0.15 + 0.4 * exp(-pow((x - 0.094) / 0.012, 2)) + 0.35 * smooth(0.12, 0.17, x), 0, 0.6));
          for (const n in FINGERS) { const e = FINGERS[n].p[3]; if (y > e[1] + 0.0035 && Math.hypot(x - e[0] + 0.001, z - e[2]) < 0.0062) c = nail; }
          return c;
        } }, skel),
      () => facialHair(head, skel),
      () => { furTrim(skel); drawstrings(skel); headProps(bones[IDX.Head]); },
    ];
    for (let i = 0; i < steps.length; i++) { onProgress(i / steps.length); await new Promise(r => setTimeout(r, 0)); steps[i](); }
    let tris = 0; root.traverse(o => { if (o.geometry) tris += (o.geometry.index ? o.geometry.index.count : 0) / 3; });
    return { root, bones: Object.fromEntries(NAMES.map((n, i) => [n, bones[i]])), joints: J, armDir: [AX, AY, 0], L1, L2, tris };
  }
  window.Character = { build };
})();
