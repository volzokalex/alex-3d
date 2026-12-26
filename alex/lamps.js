// Lamps and screens of the gear in time with the track, and what the glasses mirror of them. No new lights and no new draw calls: every lamp is a number in the glow attribute its device already has,
// the brightness of a whole device is its uniform light.power. What blinks and why: SPEC.md, "Lamps". Hits of the drums and the bass come from the loops (lamps-steps.js).
const Lamps = (() => {
  const SET = {
    loud: 1.25, still: .80, breath: .06, breathe: 7,   // brightness of a device that sounds and of a silent one; how much and how slowly (seconds) a silent one breathes
    pad: .10, lamp: .07,                               // seconds in which a pad and a small lamp fade after a hit
    mirror: { width: 128, height: 48, every: 50, gain: 18, screen: .10, keys: .010 }   // picture of the lamps for the glasses: size per device, ms between two updates, brightness of lamps, of screens and of white keys
  };
  const DEVICES = ['rytm', 'digitone', 'apc40', 'prophet6', 'sub37', 'norda1', 'mother32', 'steampipe', 'ucx2', 'echolocator', 'h90'], LAYER = { rytm: 'core', apc40: 'head', prophet6: 'arms', sub37: 'legs', echolocator: 'arms' }, W = SET.mirror.width, H = SET.mirror.height, N = DEVICES.length;
  const red = [2.2, .16, .10], dim = (c, k) => c.map(v => v * k), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view, studio, rec = {}, dirty = new Set(), hits = new Map(), data = null, tex = null, drawn = -1e9, tiles = [], state = {}, last = 0;

  /** One lamp: where its colour is stored, its colour at rest. */
  const lamp = (dev, name) => rec[dev][name] || (() => { throw new Error(`${dev}: no lamp ${name}`); })();
  const write = (r, c) => { const n = r.now; if (Math.abs(n[0] - c[0]) + Math.abs(n[1] - c[1]) + Math.abs(n[2] - c[2]) < .006) return; n[0] = c[0]; n[1] = c[1]; n[2] = c[2]; r.a.setXYZ(r.i, c[0], c[1], c[2]); dirty.add(r.a); };
  /** Colour of a lamp this frame: k between its resting colour and c. */
  const put = (dev, name, c, k = 1) => { const r = lamp(dev, name), b = r.base; r.want[0] = b[0] + (c[0] - b[0]) * k; r.want[1] = b[1] + (c[1] - b[1]) * k; r.want[2] = b[2] + (c[2] - b[2]) * k; r.live = true; if (!hits.has(r)) write(r, r.want); };
  const off = [0, 0, 0], wave = (t, hz) => .5 - .5 * Math.cos(6.2832 * t * hz);

  /** What every device shows. c: { t seconds, beat, bar, step 0..255, part of the step, on: layers that sound, m: loudness of the layers, any } */
  const SHOW = {
    // running light over the 16 steps, trigs of the bar, page lamp flashes, pads flash white when their track is hit
    rytm(c) {
      const on = c.on.core, S = LAMP_STEPS, at = c.step % 16, page = (c.step >> 4) % 4, first = c.step - at;
      for (let i = 0; i < 16; i++) { const n = 'trig:' + (i + 1); if (!on) { put('rytm', n, off, 0); continue; } const hit = +S.kick[first + i] > 2 || +S.snare[first + i] > 7; put('rytm', n, i === at ? [2.6, .9, .55] : hit ? [1.5, .10, .07] : off); }
      for (let i = 0; i < 4; i++) put('rytm', 'led:page' + (i + 1), i === page ? [2.4, .9, .3] : [.9, .05, .03], on ? i === page ? .25 + .75 * (1 - c.beat % 1) : 1 : 0);
      if (on && c.fresh) { if (+S.kick[c.step] > 2) hit('rytm', 'pad:1', [1.5, 1.5, 1.6], +S.kick[c.step] / 9); if (+S.snare[c.step] > 5) hit('rytm', 'pad:2', [1.5, 1.55, 1.65], +S.snare[c.step] / 9); if (+S.hat[c.step] > 5) hit('rytm', c.step % 4 === 2 ? 'pad:10' : 'pad:9', [1.3, 1.35, 1.45], +S.hat[c.step] / 11); }
      put('rytm', 'key:play', on ? [.10, 1.5, .25] : dim(lamp('rytm', 'key:play').base, .25));
    },
    // stopped, its page lamp marks the page
    digitone(c) { put('digitone', 'led:page1', [.42, 1.5, .08], 1); },
    // clips of the four playing tracks pulse on the beat, the others keep the colour of their clip
    apc40(c) {
      ['core', 'legs', 'arms', 'head'].forEach((l, i) => { const n = `clip:${i + 1}:${CLIP[i]}`, b = lamp('apc40', n).base; put('apc40', n, b.map(v => Math.min(2.2, v * 1.7 + .45)), c.on[l] ? .25 + .75 * Math.exp(-3.2 * (c.beat % 1)) : 0); });
      put('apc40', 'led:play', c.any ? [.15, 1.6, .1] : off);
    },
    // tap tempo flashes in the tempo of the track
    prophet6(c) { put('prophet6', 'key:tap', off, 1 - Math.exp(-5 * (c.beat % 1)) * 1); },
    // lamps of the two modulation oscillators, the rate lamp of the arpeggiator
    sub37(c) { const hot = [2.4, 1.1, .11]; put('sub37', 'led:lfo1', hot, wave(c.beat, .5)); put('sub37', 'led:lfo2', hot, wave(c.t, .37)); put('sub37', 'led:arpRate', hot, c.any ? Math.exp(-6 * (c.beat % 1)) : 0); },
    // several slots are active, so the one in focus blinks
    norda1(c) { put('norda1', 'led:slotA', off, c.t * 1.6 % 1 < .5 ? 0 : 1); },
    // oscillator lamp, tempo lamp over SHIFT
    mother32(c) { put('mother32', 'led:lfo', off, 1 - wave(c.t, .55)); put('mother32', 'led:shift', off, 1 - Math.exp(-5 * (c.beat % 1))); },
    // the five lamps blink with the speed of their oscillators; no signal: only the lowest lamp of the meters
    steampipe(c) { [.21, .83, .47, 1.31, .12].forEach((hz, i) => put('steampipe', 'led:lfo' + (i + 1), [1.6, .06, .07], (i === 2 ? .35 : 0) + (i === 2 ? .65 : .8) * wave(c.t + i * .7, hz))); for (let i = 1; i < 8; i++) { if (i !== 7) put('steampipe', 'led:in' + i, off); if (i !== 1) put('steampipe', 'led:out' + i, off); } },
    // level meter in the middle: the chords of the Prophet-6 go through it; TAP TEMPO flashes in the tempo
    echolocator(c) { const l = state.echo = (state.echo || 0) + ((c.on.arms ? 2.5 + 4.2 * (c.m.arms || 0) : 0) - (state.echo || 0)) * .15; for (let i = 1; i <= 8; i++) { const s = c.on.arms ? Math.sin(c.t * 5 + i) * .4 : 0; put('echolocator', 'led:l' + i, off, 1 - Math.max(0, Math.min(1, l + s - i + 1))); put('echolocator', 'led:r' + i, off, 1 - Math.max(0, Math.min(1, l - s - i + 1))); } put('echolocator', 'pad:tap', [1.3, 1.25, 1.2], Math.exp(-6 * (c.beat % 1))); },
    // the Nord is silent: no signal lamps; preset B is synced to the tempo, so its lamp flashes in time
    h90(c) { for (let i = 1; i <= 4; i++) { put('h90', 'led:in' + i, off); put('h90', 'led:clip' + i, off); } put('h90', 'led:b', off, .75 * (1 - Math.exp(-4 * (c.beat % 1)))); },
    // level meters of the display: fast up, slow down, dark without a signal
    ucx2(c) { const v = studio.models.ucx2.light.live; if (!v) return; ['x', 'y', 'z', 'w'].forEach((k, i) => { const l = LEVEL[i], want = c.on[l] ? .35 + .65 * Math.min(1, c.m[l] || 0) : 0; v.value[k] += (want - v.value[k]) * (want > v.value[k] ? .6 : .12); }); }
  };
  const CLIP = [3, 4, 2, 5], LEVEL = ['core', 'legs', 'arms', 'head'];
  function hit(dev, name, color, v = 1) { const r = lamp(dev, name); hits.set(r, { v: Math.max(v, (hits.get(r) || { v: 0 }).v), c: color, t: name.startsWith('pad') ? SET.pad : SET.lamp }); }

  /** Time of the track that is heard now; without music the same tempo runs on by itself. */
  function clock(now) {
    const s = view.sound, o = { on: {}, any: false, m: Pulse.last || {} }, M = s.meta || { downbeat: 0 }, beat = s.beat || .4615, run = s.latched && s.latched.size && s.zero !== null && s.ctx && s.ctx.state === 'running' && s.state === 'on'; let t = now / 1000;
    if (run && s.heard() > s.zero) { t = s.heard() - s.zero - M.downbeat; for (const g of s.latched) o.on[g] = true; o.any = true; } o.t = now / 1000; o.beat = Math.max(0, t / beat); o.step = Math.floor(o.beat * 4 + .02) % 256; o.fresh = o.step !== state.step; state.step = o.step; return o;
  }
  /** Called before every drawn picture. */
  function frame(now = performance.now()) {
    if (!studio) return; const dt = Math.min(.1, (now - last) / 1000); last = now; const c = clock(now);
    for (const id of DEVICES) { const m = studio.models[id], on = !!c.on[LAYER[id]], g = state[id] = (state[id] ?? SET.still) + ((on ? SET.loud : SET.still) - (state[id] ?? SET.still)) * (1 - Math.exp(-dt * 4)); m.light.power.value = g + (on || calm ? 0 : SET.breath * Math.sin(now / 1000 * 6.2832 / SET.breathe + DEVICES.indexOf(id) * 1.9)); if (!calm) SHOW[id](c); }
    for (const [r, h] of hits) { h.v *= Math.exp(-dt / h.t); const b = r.live ? r.want : r.base, k = Math.min(1, h.v); if (h.v < .02) { hits.delete(r); write(r, b); } else write(r, b.map((v, i) => v + (h.c[i] - v) * k)); }
    for (const a of dirty) a.needsUpdate = true; if (dirty.size) state.changed = true; dirty.clear(); const G = view.glasses; if (G && (G.on || G.busy)) mirror(now, G);
  }

  // ------------------------------------------------ the glasses: every device is a lit rectangle in space, its lamps are drawn into a small picture
  const vec = n => Array.from({ length: n }, () => new THREE.Vector3()), U = { gMap: { value: null }, gO: { value: vec(N) }, gX: { value: vec(N) }, gZ: { value: vec(N) }, gL: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 9, 0, .1)) }, gC: { value: vec(5) }, gH: { value: new THREE.Vector3(0, 1.7, 0) } };
  function start(v, st) {
    view = v; studio = st; const T = THREE; data = new Uint8Array(W * H * N * 4); tex = new T.DataTexture(data, W, H * N); tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.flipY = false; U.gMap.value = tex;
    DEVICES.forEach((id, n) => { const m = studio.models[id], s = studio.spots[id], P = Layout.place(s.at, s.face, s.tilt), R = rec[id] = {}, pts = []; m.updateMatrixWorld(true);
      for (const [name, c] of Object.entries(m.controls)) { const a = c.mesh && c.mesh.geometry.attributes.glow; if (!a) continue; a.setUsage(T.DynamicDrawUsage); const q = m.touch(name), b = [a.getX(c.i), a.getY(c.i), a.getZ(c.i)]; R[name] = { name, a, i: c.i, base: b, now: [...b], want: [...b], p: q.p, n: q.n, size: c.t ? [c.t.w, c.t.d] : c.kind === 'pad' ? [25, 25] : c.kind === 'led' ? [2.5, 2.5] : [9, 9] }; pts.push(q); }
      // the plane most lamps lie in, axes along the width and down the face
      const nrm = new T.Vector3(...(id === 'ucx2' ? [0, 0, 1] : pts[pts.length >> 1].n)), x = new T.Vector3(1, 0, 0), z = new T.Vector3().crossVectors(x, nrm).normalize(), use = pts.filter(q => new T.Vector3(...q.n).dot(nrm) > .95), box = [9, -9, 9, -9], keys = Object.entries(m.controls).filter(([k, c]) => c.note !== undefined).map(([k, c]) => [m.touch(k).p, c.black]); let h = 0; for (const q of use) h += nrm.dot(new T.Vector3(...q.p)) / use.length;
      const flat = p => { const v = new T.Vector3(...p); return [v.dot(x), v.dot(z)]; }, grow = p => { const [a, b] = flat(p); box[0] = Math.min(box[0], a); box[1] = Math.max(box[1], a); box[2] = Math.min(box[2], b); box[3] = Math.max(box[3], b); }; use.forEach(q => grow(q.p)); keys.forEach(k => grow(k[0])); if (id === 'ucx2') { grow([.085, .008, 0]); grow([-.085, .04, 0]); } const rx = (box[1] - box[0]) / 2 + .012, rz = (box[3] - box[2]) / 2 + .012, mid = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2];
      const o = x.clone().multiplyScalar(mid[0]).addScaledVector(z, mid[1]).addScaledVector(nrm, h); U.gO.value[n].set(...P.point(o.toArray())); U.gX.value[n].set(...P.dir([1, 0, 0])).multiplyScalar(1 / rx); U.gZ.value[n].set(...P.dir(z.toArray())).multiplyScalar(1 / rz);
      const pad = 3, spot = (a, b, w, d) => { const X = pad + ((a - mid[0]) / rx * .5 + .5) * (W - 2 * pad), Y = pad + ((b - mid[1]) / rz * .5 + .5) * (H - 2 * pad), sx = Math.max(.62, w / rx / 4 * (W - 2 * pad)), sy = Math.max(.62, d / rz / 4 * (H - 2 * pad)), out = []; for (let j = Math.floor(Y - sy - 1); j <= Y + sy + 1; j++) for (let i = Math.floor(X - sx - 1); i <= X + sx + 1; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = Math.max(0, Math.min(1, sx + .5 - Math.abs(i + .5 - X))) * Math.max(0, Math.min(1, sy + .5 - Math.abs(j + .5 - Y))); if (k > .02) out.push(((n * H + j) * W + i) * 3, k); } return out; };
      for (const r of Object.values(R)) { const [a, b] = flat(r.p); r.dots = new T.Vector3(...r.n).dot(nrm) > .95 ? spot(a, b, r.size[0] / 1000, r.size[1] / 1000) : []; }
      const still = []; for (const [p, black] of keys) if (!black) { const [a, b] = flat(p); still.push([spot(a, b, .021, .12), Array(3).fill(SET.mirror.keys)]); } for (const [p, black] of keys) if (black) { const [a, b] = flat(p); still.push([spot(a, b, .011, .085), null]); }
      const F = m.def && m.def.lit || []; for (const [face, X, Y, w, d, c] of F) { const f = m.def.faces[face]; if (!f) continue; const q = Gear.at(f.F, X + w / 2, 0, Y + d / 2).map(v => v / 1000), [a, b] = flat(q), col = Array.isArray(c) ? c : [c, c, c]; still.push([spot(a, b, w / 1000, d / 1000), (id === 'prophet6' || id === 'norda1' ? [1.6, .1, .06] : [.7, .8, 1]).map((v, i) => v * col[i] * SET.mirror.screen), true]); }
      tiles.push({ id, R: Object.values(R).filter(r => r.dots.length), still }); });
    const own = Environment.shadows; Environment.shadows = function (...a) { frame(); return own.apply(this, a); }; return api;
  }
  /** Picture of all lamps and the places of the big lights. */
  function mirror(now, G) {
    const S = Environment.SET, V = U.gL.value, C = U.gC.value, X = view.neon, g = X.u.fGain.value, set = (i, p, r, c, k) => { V[i].set(...p, r); C[i].set(...c).multiplyScalar(k); }; set(0, S.lamp.at, S.glasses.size, [g.x ?? g.r, (g.y ?? g.g) * .95, (g.z ?? g.b) * .88], S.glasses.lamp); S.shadows.lights.forEach((p, i) => set(1 + i, p, S.glasses.size, [1, .97, .93], S.glasses.side));
    X.lights.forEach((l, i) => set(3 + i, l.position.toArray(), S.glasses.size, l.color.toArray(), S.glasses.neon * Math.min(1.6, l.intensity / 40))); U.gH.value.set(0, 1.70, .005).applyMatrix4(view.rig.matrix('head', mirror.m || (mirror.m = new THREE.Matrix4())));
    if (now - drawn < SET.mirror.every) return; drawn = now; const f = mirror.f || (mirror.f = new Float32Array(W * H * N * 3)); f.fill(0);
    for (const t of tiles) { const p = studio.models[t.id].light.power.value; for (const [dots, c, lit] of t.still) for (let i = 0; i < dots.length; i += 2) { const o = dots[i], k = dots[i + 1]; for (let j = 0; j < 3; j++) f[o + j] = c ? Math.max(f[o + j], c[j] * k * (lit ? p : 1)) : f[o + j] * (1 - k); } for (const r of t.R) { const n = r.now; if (n[0] + n[1] + n[2] < .02) continue; for (let i = 0; i < r.dots.length; i += 2) { const o = r.dots[i], k = r.dots[i + 1] * p; f[o] += n[0] * k; f[o + 1] += n[1] * k; f[o + 2] += n[2] * k; } } }
    for (let i = 0, j = 0; i < f.length; i += 3, j += 4) for (let k = 0; k < 3; k++) data[j + k] = 255 * Math.sqrt(Math.min(1, f[i + k] / 3)); tex.needsUpdate = true;
  }
  /** Light that comes back along r from the point p: big lights as discs, the gear as rectangles with their lamps; his own head hides what lies behind it. */
  const shader = () => { const S = Environment.SET.glasses, f = v => v.toFixed(4); return `uniform mat4 gCam; uniform sampler2D gMap; uniform vec3 gO[${N}], gX[${N}], gZ[${N}], gC[5], gH; uniform vec4 gL[5];
      vec3 hallIn(vec3 p, vec3 r) {
        vec3 c = vec3(1., .96, .90) * ${f(S.sky)} * smoothstep(-.1, .8, r.y), h = p - gH; float b = dot(h, r), e = dot(h, h) - b * b, open = b < 0. ? smoothstep(.0055, .0075, e) : 1.;
        for (int i = 0; i < 5; i++) { vec3 d = gL[i].xyz - p; float l = length(d), a = length(cross(r, d)) / l, w = gL[i].w / l; if (dot(r, d) > 0.) c += gC[i] * smoothstep(w * 1.25, w * .75, a) * open; }
        float best = 9.; int n = -1; vec2 q = vec2(0.);
        for (int i = 0; i < ${N}; i++) { vec3 m = cross(gZ[i], gX[i]); float k = dot(r, m); if (k > -1e-4) continue; float t = dot(gO[i] - p, m) / k; if (t < 0. || t > best) continue; vec3 v = p + r * t - gO[i]; vec2 u = vec2(dot(v, gX[i]), dot(v, gZ[i])); if (max(abs(u.x), abs(u.y)) < 1.) { best = t; n = i; q = u; } }
        vec2 s = fwidth(q) * vec2(${f(W / 2)}, ${f(H / 2)}); if (n < 0) return c; vec2 u = vec2(3. + (q.x * .5 + .5) * ${f(W - 6)}, 3. + (q.y * .5 + .5) * ${f(H - 6)}); vec3 g = textureLod(gMap, vec2(u.x / ${f(W)}, (u.y + float(n) * ${f(H)}) / ${f(H * N)}), clamp(log2(max(s.x, s.y) + 1e-5), 0., 2.)).rgb;
        return c + g * g * 3. * ${f(SET.mirror.gain)} * open; }`; };
  const api = { SET, start, frame, hit, uniforms: U, shader, get tiles() { return tiles; }, lamp, DEVICES }; return api;
})();
Environment.mirror = { n: 1, uniforms: Lamps.uniforms };
Glasses.room = () => Lamps.shader();
