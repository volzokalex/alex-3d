// A deep dark hall around him: four long arms, so every camera angle looks into the distance. Tall slabs stand along both sides;
// a touch sends light from slab to slab away from him, and the longer it is held the further the light gets.
class Hall {
  static SET = {
    on: true,
    slabs: 16, pitch: 3.0, width: 2.45, height: 8,   // slabs per side of an arm, distance between them, size of one, metres
    half: 4.5, room: 7.5,           // half width of an arm; distance from him to where the arms begin (the camera stays inside). Both fit the floor grid: he stands in the middle of a tile
    rest: .0035,                    // brightness of the dark slabs when nothing sounds
    bright: .60,                    // brightness while playing
    pale: .12,                      // how much greyer the hall is than the light on him
    quiet: .45,                     // how much darker the hall is right behind him
    haze: .021,                     // how fast the distance swallows light, per metre
    halo: .16,                      // faint glow around a slab
    step: 1,                        // slabs per 1/16; the run slows down on its way by slow per slab
    slow: .045,
    tap: 3.6,                       // a short touch reaches this many slabs
    rise: .11, trail: [1.7, .13],   // seconds a slab needs to light up; seconds to fade: near end, more per slab
    echo: .55, echoes: 3,           // echo link: strength of every next delay repeat against the one before, how many are shown
    flow: .55,                      // how fast the colours wander along the hall
    tense: 0xff1c2c,                // the tense chord pulls all colours here
    end: .62,                       // brightness of the end wall when it is reached
    first: .68,                     // brightness of the slabs nearest to him against the rest, so that they do not compete with him
    tiles: { on: true, size: 2.92,  // one floor of square tiles, as long as the step of the slabs; the rest is the dark gap
             near: .036, tint: 0,   // near him: brightness of a lit tile, amount of colour in it (0 = neutral light)
             start: 5.2, full: 15,  // metres from him where colour begins and where it is complete
             strength: .34,         // brightness of the far tiles against the slabs
             gap: .34 },            // how dark the gaps are at rest in the light of the lamp
    ceiling: { on: false, strength: .22 }   // the same tiles overhead
  };

  constructor(T, scene) {
    const S = Hall.SET, n = this.n = S.slabs + 4, pos = [], u = [], v = [], size = [], info = []; this.T = T; this.lit = new Float32Array(n * 6); this.feed = new Float32Array(n * 6); this.runs = []; this.on = false; this.time = 0; this.note = -9; this.sent = -9; this.held = null; this.seen = 0; this.a = new T.Color(); this.b = new T.Color(); this.red = new T.Color(S.tense);
    const put = (p, U, V, w, h, i, side, kind) => { pos.push(...p); u.push(...U); v.push(...V); size.push(w, h); info.push(i, side, kind); }, up = [0, 1, 0], far = S.room + S.slabs * S.pitch;
    // light index: 0 the tile under him, 1 and 2 the rings around it (2 also the corner slabs), then slab by slab, last the end wall
    const flat = (x, z, i, side) => { const w = S.tiles.size; if (S.tiles.on) put([x, .004, z], [1, 0, 0], [0, 0, 1], w, w, i, side, 1); if (S.ceiling.on) put([x, S.height + .4, z], [1, 0, 0], [0, 0, 1], w, w, i, side, 3); };
    for (let x = -2; x < 3; x++) for (let z = -2; z < 3; z++) flat(x * S.pitch, z * S.pitch, Math.max(Math.abs(x), Math.abs(z)), .5);
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const rx = -dz, rz = dx, at = (d, r, y) => [dx * d + rx * r, y, dz * d + rz * r];
      for (const s of [-1, 1]) { const k = (s + 1) / 2; put(at(S.room, s * (S.half + S.room) / 2, S.height / 2), [rx, 0, rz], up, S.width, S.height, 2, k, 0);
        for (let i = 0; i < S.slabs; i++) put(at(S.room + (i + .5) * S.pitch, s * S.half, S.height / 2), [dx, 0, dz], up, S.width, S.height, i + 3, k, 0); }
      for (let i = 0; i < S.slabs; i++) for (const r of [-1, 0, 1]) { const p = at(S.room + (i + .5) * S.pitch, r * S.pitch, 0); flat(p[0], p[2], i + 3, (r + 1) / 2); }
      put(at(far + .6, 0, S.height / 2), [rx, 0, rz], up, S.half * 2 - .5, S.height, n - 1, 0, 2); }
    const g = new T.InstancedBufferGeometry(), q = (name, a, k) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(a), k)); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); q('aPos', pos, 3); q('aU', u, 3); q('aV', v, 3); q('aSize', size, 2); q('aInfo', info, 3); g.instanceCount = info.length / 3;
    this.uniforms = { lit: { value: this.lit }, rest: { value: S.rest }, haze: { value: S.haze }, halo: { value: S.halo }, soft: { value: .1 }, quiet: { value: S.quiet }, spot: { value: new T.Vector3() } };
    const m = new T.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false,
      vertexShader: `attribute vec3 aPos, aU, aV, aInfo; attribute vec2 aSize; uniform vec3 lit[${n * 2}]; uniform float haze, rest; ${Hall.glsl()} varying vec2 vAt, vHalf; varying vec3 vLight; varying float vKind; varying vec2 vScr;
        void main() { vHalf = aSize * .5; vAt = position.xy * (vHalf + (aInfo.z == 1. || aInfo.z == 3. ? .04 : .5)); vec3 w = aPos + aU * vAt.x + aV * vAt.y; vKind = aInfo.z; vec4 p = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * p; vScr = p.xy / max(.01, -p.z);
          float d = length(aPos - cameraPosition), out0 = length(aPos.xz); int j = int(aInfo.x) * 2; vec3 c = mix(lit[j], lit[j + 1], aInfo.y);
          if (vKind == 1.) { vLight = tileLight(c, out0) * exp(-haze * out0); return; }
          c = 1. - exp(-c * 1.5); if (vKind == 3.) { vLight = c * ${S.ceiling.strength.toFixed(3)} * exp(-haze * d); return; }
          if (vKind == 0.) c *= mix(${S.first.toFixed(3)}, 1., smoothstep(4., 6., aInfo.x));
          vLight = (c + vec3(.8, .9, 1.) * rest * (vKind == 2. ? 2. : 1.)) * exp(-haze * d); }`,
      fragmentShader: `${Hall.glsl()} uniform float halo, soft, quiet; uniform vec3 spot; varying vec2 vScr; varying vec2 vAt, vHalf; varying vec3 vLight; varying float vKind;
        void main() { bool flat_ = vKind == 1. || vKind == 3.; vec2 q = abs(vAt) - vHalf; float o = length(max(q, 0.)), in0 = min(max(q.x, q.y), 0.); float body = smoothstep(0., -soft, max(q.x, q.y)); float y = vAt.y / vHalf.y;
          float k = body * (.80 + .20 * smoothstep(0., -.8, in0)) * (vKind == 0. ? 1. - .22 * y * y : 1.); if (flat_) k = tileBody(vAt, fwidth(vAt)); else k += halo * (1. - body) * step(-vHalf.y, vAt.y) * exp(-o * 6.) * smoothstep(.5, .2, max(q.x, q.y));
          vec2 e = (vScr - spot.xy) / spot.z; vec3 c = vLight * k * (flat_ ? 1. : 1. - quiet * exp(-dot(e, e))); gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255. * step(.0001, c.r + c.g + c.b); }` });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -2; this.mesh.raycast = () => {}; this.mesh.visible = S.on; this.mesh.name = 'hall'; scene.add(this.mesh);
  }
  /** Shape and light of a floor tile, the same text for the hall and for the floor under him. */
  static glsl() { const t = Hall.SET.tiles, f = x => x.toFixed(4); return `
    float tileBody(vec2 at, vec2 w) { vec2 q = abs(at) - ${f(t.size / 2)}, s = max(w, vec2(.012)); vec2 b = 1. - smoothstep(-s, s, q); return b.x * b.y * (.84 + .16 * smoothstep(0., -1.1, max(q.x, q.y))); }
    vec3 tileLight(vec3 c, float far) { c = 1. - exp(-c * 1.5); float t = smoothstep(${f(t.start)}, ${f(t.full)}, far); vec3 grey = vec3(1., .985, .96) * max(c.r, max(c.g, c.b)); return mix(grey, c, mix(${f(t.tint)}, 1., t)) * mix(${f(t.near)}, ${f(t.strength)}, t); }`; }
  /** The floor under him is the same grid: gaps in the light of the lamp, neutral light of the tiles, his shadows on it. */
  floor(mat, radius) {
    const S = Hall.SET; if (!S.on || !S.tiles.on) return; const before = mat.onBeforeCompile, u = { tLit: { value: this.lit.subarray(0, 12) }, tHaze: this.uniforms.haze };
    mat.onBeforeCompile = (s, r) => { before(s, r); Object.assign(s.uniforms, u); const p = S.pitch.toFixed(3);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 tLit[4]; uniform float tHaze; ${Hall.glsl()}`).replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { vec2 cell = floor(vFloor.xz / ${p} + .5), at = vFloor.xz - cell * ${p}; float body = tileBody(at, fwidth(vFloor.xz)), away = length(cell) * ${p}, r = length(vFloor.xz), e = clamp((${radius.toFixed(2)} - r) / .8, .002, 1.); int j = int(min(1., max(abs(cell.x), abs(cell.y)))) * 2;
          vec3 light = tileLight(mix(tLit[j], tLit[j + 1], .5), away) * exp(-tHaze * away) * body * fShade; light = mix(light * 12.92, 1.055 * pow(light, vec3(1. / 2.4)) - .055, step(.0031308, light));
          vec3 lampOn = gl_FragColor.rgb * gl_FragColor.a * (1. - ${S.tiles.gap.toFixed(3)} * (1. - smoothstep(0., .8, body)));
          gl_FragColor = vec4(lampOn / e + light + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255. * step(.001, light.r), e); }`); };
    mat.customProgramCacheKey = () => 'floor-tiles';
  }
  send(power, limit, held) { if (this.runs.length > 11) this.runs.splice(this.runs.findIndex(r => r !== this.held), 1); const r = { at: 0, next: 0, power, limit, held, hue: this.hue = ((this.hue || 0) + 1.9) % 6.283 }; this.runs.push(r); return r; }
  /** One drawn frame; true while the hall is not dark. */
  step(dt, camera, neon, ph, sound) {
    const S = Hall.SET, n = this.n, lit = this.lit, feed = this.feed; if (!S.on) return false; const pulling = !!(ph && ph.grabs.size), live = sound.state === 'on' && sound.ctx, slot = sound.step || .23; this.uniforms.soft.value = .10 + .9 * Math.max(0, 1 - camera.position.length() / 2.8);
    if (!pulling && !this.on) return false;
    this.on = true; this.time += dt; if (ph) { const h = this.at || (this.at = new this.T.Vector3()); h.copy(neon.head || ph.rig.pos[ph.rig.id.head]).applyMatrix4(camera.matrixWorldInverse); const z = Math.max(.3, -h.z); this.uniforms.spot.value.set(h.x / z, h.y / z, .55 / z); } const power = .55 + .45 * neon.pull;
    // on a narrow screen the first slabs are outside the picture: the light hurries to the first one that can be seen, then walks
    if (pulling && !this.held) { const half = Math.tan(camera.fov * Math.PI / 360) * camera.aspect, z = S.half / half - Math.hypot(camera.position.x, camera.position.z); this.first = Math.min(10, Math.max(2, Math.round((z - S.room) / S.pitch + 2))); }
    const F = this.first || 2, reach = S.tap + F, quick = Math.max(1, F * .25), walk = (n - 3) / (n - 1 - F);
    if (pulling && !this.held) { this.held = this.send(.9, 1e9, true); for (let i = 1; i <= S.echoes; i++) { const r = this.send(.9 * S.echo ** i, reach - .5 * i, false); r.at = -i * 3 * slot; } }
    if (!pulling && this.held) { this.held.held = false; this.held.limit = Math.max(reach, this.held.next + 1); this.held = null; }
    const front = this.held ? this.held.next : 0;
    // a drum or a new melody note sends another run, as far as the held one has already come
    if (live) { const t = sound.ctx.currentTime, hit = Math.max(sound.struck <= t ? sound.struck : -9, sound.lead && sound.lead.t <= t ? sound.lead.t : -9); if (hit > this.note) { this.note = hit; if (this.time - this.sent > .42 && t - hit < .4 && (this.held ? this.held.at > .5 : hit === sound.struck)) { this.sent = this.time; this.send(hit === sound.struck ? .75 : .5, Math.max(reach, front), false); } } }
    const pair = neon.now, tense = live && sound.chord && sound.chord.tense && pulling ? .72 : 0; this.calm = (this.calm || 0) + (tense - (this.calm || 0)) * (1 - Math.exp(-dt / .8));
    const drop = (i, p, hue = 0) => { for (let s = 0; s < 2; s++) { const w = .5 + .5 * Math.sin(i * .55 - this.time * S.flow * 2 + s * 2.6 + hue); this.a.copy(pair[s]).lerp(pair[1 - s], w * .75).lerp(this.red, this.calm); const y = .2126 * this.a.r + .7152 * this.a.g + .0722 * this.a.b; this.a.r += (y - this.a.r) * S.pale; this.a.g += (y - this.a.g) * S.pale; this.a.b += (y - this.a.b) * S.pale; for (let c = 0; c < 3; c++) feed[i * 6 + s * 3 + c] += p * (c === 0 ? this.a.r : c === 1 ? this.a.g : this.a.b); } };
    for (let k = this.runs.length - 1; k >= 0; k--) { const r = this.runs[k]; r.at += dt; let over = false; while (!over) { const i = r.next, due = slot / S.step * (i <= F ? i / F * quick : quick + (i - F) * walk + S.slow * walk * walk * (i - F) * (i - F - 1) / 2); if (r.at < due) break; if (i > r.limit || i >= n - 1) { over = !(r.held && i >= n - 1) || !!r.done; if (r.held && i >= n - 1 && !r.done) { if (r.at < due + 1.2) break; r.done = true; this.end = this.end || { t: 0 }; } if (r.held) break; over = true; break; } drop(i, S.bright * r.power * power * (r.held ? 1 : Math.min(1, (r.limit - i + 1) / 2.5)), r.hue); r.next++; } if (over && !r.held) this.runs.splice(k, 1); }
    // reached: the end wall opens slowly and wide; the resolution of the chord lights it once more together with the whole hall
    if (this.end) { this.end.t += dt; if (this.end.t < 2.6) drop(n - 1, S.end * dt / 1.5); else if (!pulling) this.end = null; }
    if (sound.melted && sound.melted !== this.seen) { this.seen = sound.melted; if (live && sound.ctx.currentTime - sound.melted < 1) { const far = this.end ? n - 1 : Math.min(n - 2, Math.max(6, this.runs.reduce((m, r) => Math.max(m, r.next), 0))); for (let i = 0; i <= far; i++) drop(i, .30 * S.bright); if (this.end) drop(n - 1, .5 * S.end); } }
    let most = 0; const rise = 1 - Math.exp(-dt / S.rise); for (let i = 0; i < n; i++) { const slow = i === n - 1 ? 9 : 1, off = Math.exp(-dt / ((S.trail[0] + S.trail[1] * i) * (this.held ? 1.7 : 1))); for (let c = i * 6; c < i * 6 + 6; c++) { const m = feed[c] * rise / slow; feed[c] -= m; lit[c] = lit[c] * off + m; most = Math.max(most, lit[c] + feed[c]); } }
    if (!pulling && !this.runs.length && most < .004) { lit.fill(0); feed.fill(0); this.on = false; this.end = null; }
    return true;
  }
}
