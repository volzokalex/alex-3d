// Scene, light, camera, UI and the main loop
(async function () {
  const { smooth, clamp, mix, noise, rnd } = SDF, { sin, cos, PI, min, max, abs } = Math;
  const Q = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));   // debug: #mode=walk&t=1.2&az=30&el=5&d=3&y=1&freeze=1
  const PHONE = Q.phone ? Q.phone === '1' : matchMedia('(pointer: coarse)').matches;   // lighter mesh on touch devices
  const $ = id => document.getElementById(id);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!Q.freeze });
  let ratio = min(devicePixelRatio, 2); renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.05, 400);
  const HAZE = new THREE.Color('#b89f92'); scene.fog = new THREE.Fog(HAZE, 14, 62);

  // ---------------------------------------------------------------- sky: gradient sampled from the photo + distant hill
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d;
      vec3 k(float r,float g,float b){ return vec3(r,g,b)/255.; }
      void main(){ vec3 v=normalize(d); float e=asin(clamp(v.y,-1.,1.)), a=atan(v.x,-v.z);
        vec3 c=mix(k(176.,152.,146.),k(196.,164.,146.),smoothstep(.0,.07,e));
        c=mix(c,k(218.,194.,158.),smoothstep(.06,.17,e)); c=mix(c,k(206.,198.,182.),smoothstep(.16,.36,e));
        c=mix(c,k(178.,182.,181.),smoothstep(.34,.75,e)); c=mix(c,k(140.,150.,160.),smoothstep(.75,1.5,e));
        float r=.085*exp(-pow((a-.50)/.36,2.))+.050*exp(-pow((a-1.55)/.5,2.))+.030*exp(-pow((a+2.2)/.6,2.))+.0035*sin(a*19.)+.0016*sin(a*53.+1.);
        float m=1.-smoothstep(-.0012,.0012,e-r); c=mix(c,mix(k(150.,140.,140.),k(110.,113.,121.),smoothstep(.0,.05,e)),m*.95);
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;
        gl_FragColor=vec4(c,1.); }` }));
  scene.add(sky);
  {
    const s = new THREE.Scene(); s.add(sky.clone()); const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0, 0.1, 300).texture; scene.environmentIntensity = 0.6;
  }

  // ---------------------------------------------------------------- the single light
  const sun = new THREE.DirectionalLight('#ffe2c4', 3.0); sun.position.set(2.6, 3.7, 4.2);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(PHONE ? 2048 : 4096); sun.shadow.radius = PHONE ? 2.5 : 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006;
  Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.8, bottom: -1.8, near: 0.5, far: 12 });
  sun.target.position.set(0, 0.8, 0); scene.add(sun, sun.target);

  // ---------------------------------------------------------------- ground
  function groundTexture() {
    const c = document.createElement('canvas'), n = c.width = c.height = 1024, g = c.getContext('2d');
    const im = g.createImageData(n, n), per = (x, y, f) => {   // tileable noise on a torus
      const a = x / n * PI * 2, b = y / n * PI * 2; return noise(cos(a) * f + 9, sin(a) * f + cos(b) * f, sin(b) * f + 4); };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = per(x, y, 1.3) * 0.5 + per(x, y, 5) * 0.35 + per(x, y, 24) * 0.25, r = rnd() * 0.22, k = 0.86 + v * 0.3 + r - 0.1, o = (y * n + x) * 4;
      im.data[o] = 118 * k; im.data[o + 1] = 101 * k; im.data[o + 2] = 84 * k; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 5200; i++) {   // pebbles and dry litter
      const x = rnd() * n, y = rnd() * n, l = rnd();
      if (i % 3) { g.strokeStyle = `rgba(${90 + l * 90},${74 + l * 74},${50 + l * 55},.55)`; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 26, y + (rnd() - 0.5) * 26); g.stroke(); }
      else { const s = 0.8 + rnd() * rnd() * 5; g.fillStyle = 'rgba(40,30,22,.45)'; g.beginPath(); g.ellipse(x - 1, y + 1, s, s * 0.8, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${130 + l * 60},${115 + l * 58},${98 + l * 55})`; g.beginPath(); g.ellipse(x, y, s, s * 0.75, 0, 0, 7); g.fill(); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
  }
  const TILE = 3.2, gt = groundTexture(); gt.repeat.set(200 / TILE, 200 / TILE);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: gt, bumpMap: gt, bumpScale: 1.2, roughness: 1 }));
  ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);

  // scrub and rocks scroll past in a loop of length LOOP
  const LOOP = 42, props = new THREE.Group(); scene.add(props);
  function blades(n, spread, h, w, lean) {
    const P = [], N = [], C = [];
    for (let i = 0; i < n; i++) {
      const a = rnd() * PI * 2, r = Math.sqrt(rnd()) * spread, x = cos(a) * r, z = sin(a) * r, hh = h * (0.5 + rnd() * 0.7) * (1 - 0.45 * (r / spread) ** 2), y0 = rnd() * rnd() * hh * 0.8;
      const b = rnd() * PI, lx = (rnd() - 0.5) * lean + x * 0.5, lz = (rnd() - 0.5) * lean + z * 0.5;
      P.push(x - cos(b) * w, y0, z - sin(b) * w, x + cos(b) * w, y0, z + sin(b) * w, x + lx, y0 + (hh - y0 * 0.6), z + lz);
      for (let k = 0; k < 3; k++) N.push(x * 1.5, 0.8, z * 1.5); const d = 0.35 + rnd() * 0.3; C.push(d, d, d, d, d, d, 1.1, 1.1, 1.0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
  }
  function rock() {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.35 * noise(x * 1.6 + 3, y * 1.6, z * 1.6) + 0.10 * noise(x * 5, y * 5, z * 5);
      p.setXYZ(i, x * k, max(-0.3, y * k * 0.62), z * k);
    }
    g.computeVertexNormals(); return g;
  }
  function scatter(geo, mat, n, place, cast) {
    const m = [0, 1].map(k => { const i = new THREE.InstancedMesh(geo, mat, n); i.position.z = (k - 0.5) * LOOP; i.receiveShadow = true; i.frustumCulled = false; props.add(i); return i; });
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const q = place(i); o.position.set(q.x, q.y || 0, (rnd() - 0.5) * LOOP); o.rotation.y = rnd() * 6.3; o.scale.set(q.s, q.s * (q.h || 1), q.s); o.updateMatrix();
      m.forEach(k => { k.setMatrixAt(i, o.matrix); k.setColorAt(i, c.set(q.c)); });
    }
  }
  const pick = a => a[floorR(a.length)]; function floorR(n) { return Math.floor(rnd() * n) % n; }
  const sideX = (a, b, p = 1) => (rnd() < 0.5 ? -1 : 1) * (a + (b - a) * Math.pow(rnd(), p));
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  scatter(blades(16, 0.06, 0.10, 0.0028, 0.09), leaf, 1500, () => ({ x: sideX(0.75, 9, 1.4), s: 0.7 + rnd() * 1.1, c: pick(['#80745a', '#6e6a50', '#8f836a', '#5e604a']) }));
  scatter(blades(900, 0.55, 0.50, 0.011, 0.34), leaf, 230, () => { const x = sideX(2.6, 26, 1.2); return { x, s: 0.6 + rnd() * 0.8 + abs(x) * 0.035, c: pick(['#4a4d38', '#565742', '#3e4231', '#5f5344', '#6a5d4e']) }; });
  scatter(rock(), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 }), 120, () => { const x = sideX(1.7, 24, 1.5); return { x, y: -0.02, s: 0.05 + rnd() * rnd() * (0.18 + abs(x) * 0.05), c: pick(['#b5aca0', '#a59c92', '#c2b4a0', '#a88f74']) }; });

  // ---------------------------------------------------------------- character
  const t0 = performance.now();
  const ch = await Character.build(p => { $('bar').style.width = p * 100 + '%'; }, PHONE ? 1.4 : 1);
  scene.add(ch.root); const rig = new Motion.Rig(ch);
  console.info(`character: ${Math.round(ch.tris / 1000)}k triangles, built in ${Math.round(performance.now() - t0)} ms`);

  // ---------------------------------------------------------------- modes
  const W = { idle: 0, walk: 0, dance: 0 }, clock = { idle: 0, walk: 0, dance: 0 };
  let mode = W[Q.mode] === 0 ? Q.mode : 'walk', from = null, fade = 1, travel = 0; W[mode] = 1;
  const FADE = 0.7;
  function setMode(m) {
    if (m === mode) return;
    from = lastPose; fromWalk = walkAmount; mode = m; fade = 0; clock[m] = 0;
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
  }
  let lastPose = null, walkAmount = mode === 'walk' ? 1 : 0, fromWalk = 0;
  function step(dt) {
    clock[mode] += dt; fade = min(1, fade + dt / FADE);
    const cur = Motion.clips[mode](clock[mode]);
    const p = fade < 1 && from ? Motion.blend(from, cur, smooth(0, 1, fade)) : cur;
    walkAmount = mix(fromWalk, mode === 'walk' ? 1 : 0, fade < 1 ? smooth(0, 1, fade) : 1);
    travel += Motion.WALK.speed * walkAmount * dt;
    if (fade >= 1) from = null;
    lastPose = p; rig.apply(p);
    gt.offset.y = -(travel / TILE) % 1; props.position.z = -(travel % LOOP) + LOOP / 2;
  }

  // ---------------------------------------------------------------- orbit camera
  const cam = { az: (+Q.az || 24) * PI / 180, el: (+Q.el || 5) * PI / 180, d: +Q.d || 4.6, y: +Q.y || 0.95, x: 0 }, goal = { ...cam };
  let auto = false, touched = 0; const ptr = new Map(), el = renderer.domElement;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); el.classList.add('drag'); });
  const up = e => { ptr.delete(e.pointerId); if (!ptr.size) el.classList.remove('drag'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  const zoom = k => { goal.d = clamp(goal.d * k, 0.75, 9); };
  el.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const gap = () => { const [a, b] = [...ptr.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, before = ptr.size === 2 ? gap() : 0;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; touched = performance.now();
    if (ptr.size === 2) zoom(max(before, 1) / max(gap(), 1)); else { goal.az -= dx * 0.006; goal.el = clamp(goal.el + dy * 0.005, -0.35, 1.35); }
  });
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  function placeCamera(dt) {
    if (auto && !ptr.size) goal.az += dt * 0.45;
    // zooming in moves the focus from the body to the face
    if (!Q.y) goal.y = mix(1.66, 0.95, smooth(0.9, 3.6, goal.d));
    const k = 1 - Math.exp(-dt * 10); for (const n of ['az', 'el', 'd', 'y']) cam[n] += (goal[n] - cam[n]) * k;
    cam.x += ((lastPose ? lastPose.hip[0] : 0) * smooth(3.5, 1, cam.d) - cam.x) * k;
    const narrow = max(1, 0.62 / camera.aspect), d = cam.d * narrow;
    camera.position.set(cam.x + sin(cam.az) * cos(cam.el) * d, max(0.10, cam.y + sin(cam.el) * d), cos(cam.az) * cos(cam.el) * d);   // never below ground
    camera.lookAt(cam.x, cam.y, 0);
  }

  // ---------------------------------------------------------------- UI
  document.querySelectorAll('[data-mode]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.mode === mode); b.onclick = () => setMode(b.dataset.mode); });
  const setAuto = v => { auto = v; $('auto').setAttribute('aria-pressed', v); };
  $('auto').onclick = () => setAuto(!auto);
  addEventListener('keydown', e => { const m = { Digit1: 'idle', Digit2: 'walk', Digit3: 'dance' }[e.code]; if (m) setMode(m); if (e.code === 'KeyR') setAuto(!auto); });
  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  window.app = { setMode, setAuto, step, rig, ch, camera, renderer, scene, cam, goal, clock, pose: () => lastPose };
  if (Q.freeze) {   // render one exact moment, used for visual checks
    document.body.classList.add('ready', 'shot'); clock[mode] = +Q.t || 0; travel = Motion.WALK.speed * clock[mode]; step(0); placeCamera(0);
    renderer.render(scene, camera); document.title = 'frozen'; return;
  }
  step(0); renderer.compile(scene, camera); document.body.classList.add('ready');
  // drop the resolution step by step while the device cannot hold about 40 fps
  let slowT = 0, slowN = 0;
  function adapt(ms) {
    if (ms > 250) { slowT = slowN = 0; return; }   // tab was in the background
    slowT += ms; if (++slowN < 45) return;
    if (slowT / slowN > 25 && ratio > 1) { ratio = max(1, ratio * 0.8); renderer.setPixelRatio(ratio); }
    slowT = slowN = 0;
  }
  let last = performance.now();
  renderer.setAnimationLoop(now => { adapt(now - last); const dt = clamp((now - last) / 1000, 0, 0.05); last = now; step(dt); placeCamera(dt); renderer.render(scene, camera); });
})().catch(e => { console.error(e); document.getElementById('msg').textContent = 'Не получилось запустить сцену: ' + e.message; });
