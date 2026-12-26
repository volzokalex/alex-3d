// Everything around the man and the gear: background, floor, lamp, soft fill. The only place to change for a new light or a new room.
// viewer.js of the character build is adapted to it by tools/patches.cjs, so the hall of slab lamps is neither loaded nor built.
const Environment = {
  SET: {
    background: 0x000000,
    lamp: { at: [.62, 3.7, .95], color: 0xfff5ea, power: 19, angle: .5, soft: .95, hanging: false },   // metres; hanging: the visible lamp shade under the ceiling
    fill: 1,                      // soft neutral light from all sides against the first version
    floor: { color: 0x575b5f, rough: .92, radius: 4.8, lamp: .35, fade: [[0, '#fff'], [.30, '#e4e4e4'], [.55, '#8c8c8c'], [.80, '#2a2a2a'], [1, '#000']] },   // brightness from the middle to the rim, where it is black; lamp: share of the third, soft shadow straight from the lamp
    // two soft shadows of the man and the whole gear, one to each side. The lights only throw shadows, they colour nothing
    shadows: { lights: [[-2.75, 3.3, -1.25], [2.75, 3.3, -1.25]], rest: [.60, .60], play: [.84, .84], beat: .14, soft: 1, fade: .13, size: 768, small: 384, every: 1, everySmall: 2 },   // places in metres; strength at rest and while layers sound, what a hit or a wave of the music adds; softness; loss per metre from his feet; pixels of a map; drawn frames between two updates
    glasses: { lamp: 5, side: 5, neon: 5, size: .16, sky: .20 }   // what the glasses mirror: brightness of the lamp, of the two lights behind him that throw the shadows, of the two coloured lights; radius of these lights in metres; faint light over the horizon. The gear is in lamps.js
  },
  /** Dark neutral floor that melts into the background. Coloured light on the man never reaches it. */
  floor(T, neon, small) {
    const S = Environment.SET.floor, H = Environment.SET.shadows, c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(256, 256, 0, 256, 256, 256); for (const [at, k] of S.fade) g.addColorStop(at, k); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const m = new T.MeshStandardMaterial({ color: S.color, roughness: S.rough, envMapIntensity: .05, transparent: true, alphaMap: new T.CanvasTexture(c) }), o = new T.Mesh(new T.CircleGeometry(S.radius, 96), m); m.dithering = true; o.rotation.x = -Math.PI / 2; o.receiveShadow = S.lamp > 0; o.name = 'floor';
    const n = this.pixels = small ? H.small : H.size, target = depthBuffer => new T.WebGLRenderTarget(n, n, { format: T.RedFormat, depthBuffer, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.T = T; this.neon = neon; this.every = small ? H.everySmall : H.every; this.frames = 0;
    this.eyes = H.lights.map(p => { const e = new T.PerspectiveCamera(60, 1, .3, 12); e.layers.set(5); e.position.set(...p); e.lookAt(0, .92, 0); e.updateMatrixWorld(); return e; }); this.maps = H.lights.map(() => target(false)); this.still = H.lights.map(() => target(false)); this.u = { sMap0: { value: this.maps[0].texture }, sMap1: { value: this.maps[1].texture }, sGear: { value: (this.baked = new T.WebGLRenderTarget(small ? 512 : 1024, small ? 512 : 1024, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })).texture }, sMan: { value: new T.Vector2() }, sM: { value: this.eyes.map(e => new T.Matrix4().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse)) }, sK: { value: new T.Vector2(...H.rest) } };
    // outline seen from the light, softer with the distance from his feet. quick: one coarse read first tells that nothing is near
    const veil = this.veil = (taps, quick) => `float veil(sampler2D m, mat4 M, float far) { vec4 p = M * vec4(vFloor, 1.); if (p.w <= 0.) return 0.; vec2 u = p.xy / p.w * .5 + .5; vec2 q = min(u, 1. - u); float edge = smoothstep(.01, .09, min(q.x, q.y)); if (edge <= 0.) return 0.; float R = (.0022 + .0062 * far) * ${H.soft.toFixed(2)}, l = max(0., log2(R * ${n.toFixed(1)} * .8)); ${quick ? `if (textureLod(m, u, log2(R * ${n.toFixed(1)}) + 2.5).r <= 0.) return 0.; ` : ''}float s = 0., a0 = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); mat2 spin = R * mat2(cos(a0), sin(a0), -sin(a0), cos(a0)); ${Array.from({ length: taps }, (_, i) => { const r = Math.sqrt((i + .5) / taps), a = i * 2.39996; return `s += textureLod(m, u + spin * vec2(${(r * Math.cos(a)).toFixed(6)}, ${(r * Math.sin(a)).toFixed(6)}), l).r;`; }).join(' ')} return edge * s / ${taps}.; }`;
    m.onBeforeCompile = s => { Environment.steady(T, s, neon.u); Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vFloor; uniform sampler2D sMap0, sMap1, sGear; uniform mat4 sM[2]; uniform vec2 sK, sMan;
        ${veil(small ? 6 : 9, true)}`)
        .replace(/lampShadow\( spotShadowMap\[ i \], vSpotLightCoord\[ i \] \)/, `mix(1., $&, ${S.lamp.toFixed(2)})`)
        .replace('#include <opaque_fragment>', `{ float far = length(vFloor.xz), near = length(vFloor.xz - sMan); vec2 hold = exp(-${H.fade.toFixed(3)} * vec2(far, near));   // the gear stays, the man's own lights go with him
          vec2 g = hold.x * texture2D(sGear, vFloor.xz / ${(2 * S.radius).toFixed(3)} + .5).rg, h = hold.y * vec2(veil(sMap0, sM[0], near), veil(sMap1, sM[1], near)), d = 1. - sK * max(g, h); outgoingLight *= d.x * d.y; }
        #include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'floor'; return o;
  },
  /** The gear hardly moves: its outline is drawn once. */
  gear(renderer, scene, group) {
    const T = this.T, room = new T.Scene(), was = renderer.getRenderTarget(); room.overrideMaterial = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, toneMapped: false }); room.background = new T.Color(0); scene.remove(group); room.add(group); this.eyes.forEach((e, i) => { const c = e.clone(); c.layers.set(0); renderer.setRenderTarget(this.still[i]); renderer.render(room, c); }); 
    // both outlines, blurred as the floor would do it, side by side in one picture of the floor from above
    const R = this.SET.floor.radius.toFixed(3), quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, uniforms: { m0: { value: this.still[0].texture }, m1: { value: this.still[1].texture }, sG: { value: this.eyes.map(e => new T.Matrix4().multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse)) } }, vertexShader: 'varying vec3 vFloor; void main() { vFloor = vec3(position.x, 0., position.y) * ' + R + '; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec3 vFloor; uniform sampler2D m0, m1; uniform mat4 sG[2]; ' + this.veil(32, false) + ' void main() { float far = length(vFloor.xz); gl_FragColor = vec4(veil(m0, sG[0], far), veil(m1, sG[1], far), 0., 1.); }' })), flat = new T.Scene(); quad.frustumCulled = false; quad.layers.enableAll(); flat.add(quad); renderer.setRenderTarget(this.baked); renderer.render(flat, this.eyes[0]); quad.material.dispose(); quad.geometry.dispose(); this.still.forEach(t => t.dispose()); this.still = [];
    renderer.setRenderTarget(was); room.remove(group); scene.add(group); this.built = true; this.both = true;
  },
  /** The part of the lamp's shadow map that never changes is kept; a new map starts as a copy of it instead of empty. */
  keep(renderer, scene, group) {
    const T = this.T, gl = renderer.getContext(); let light; scene.traverse(o => { if (o.isSpotLight && o.castShadow) light = o; }); if (!light) return;
    const cast = [], gear = []; scene.traverse(o => { if (o.castShadow && o.isMesh) cast.push(o); }); group.traverse(o => { if (o.castShadow && o.isMesh) gear.push(o); }); const man = cast.filter(o => !gear.includes(o)), s = light.shadow, tiny = new T.WebGLRenderTarget(1, 1), was = renderer.getRenderTarget(), eye = new T.PerspectiveCamera(); eye.layers.set(0); eye.position.set(0, 50, 0); eye.updateMatrixWorld();
    man.forEach(o => { o.castShadow = false; }); s.needsUpdate = true; renderer.setRenderTarget(tiny); renderer.render(scene, eye); man.forEach(o => { o.castShadow = true; }); if (!s.map) { renderer.setRenderTarget(was); return; }
    const store = new T.WebGLRenderTarget(s.mapSize.x, s.mapSize.y); renderer.initRenderTarget(store); const fb = t => renderer.properties.get(t).__webglFramebuffer, copy = (a, b) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(a)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(b)); gl.blitFramebuffer(0, 0, s.mapSize.x, s.mapSize.y, 0, 0, s.mapSize.x, s.mapSize.y, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); };
    renderer.setRenderTarget(store); copy(s.map, store); gl.bindFramebuffer(gl.FRAMEBUFFER, fb(store)); renderer.setRenderTarget(was); tiny.dispose(); gear.forEach(o => { o.castShadow = false; }); s.needsUpdate = true;
    const clear = renderer.clear.bind(renderer); renderer.clear = (...a) => { if (!s.map || renderer.getRenderTarget() !== s.map) return clear(...a); copy(store, s.map); gl.bindFramebuffer(gl.FRAMEBUFFER, fb(s.map)); };   // three.js empties the map right before it draws the casters
  },
  /** Moves the two shadow lights along with the man, so that his shadow is never cut at the edge of its map. Small sway at the gear does not move them. */
  follow(rig) {
    const T = this.T, v = this.at || (this.at = new T.Vector3()); if (!this.root) this.root = Object.keys(rig.id).find(n => rig.id[n] === 0); v.copy(rig.rest[0]).applyMatrix4(rig.matrix(this.root, this.M || (this.M = new T.Matrix4()))); if (!this.home) this.home = [rig.rest[0].x, rig.rest[0].z];
    const x = v.x - this.home[0], z = v.z - this.home[1], t = Math.min(1, Math.max(0, (Math.hypot(x, z) - .12) / .4)), k = t * t * (3 - 2 * t); this.u.sMan.value.set(x * k, z * k);
  },
  /** One of the two lights takes its place beside him, right before its map is drawn. */
  stand(i) { const e = this.eyes[i], p = this.SET.shadows.lights[i], q = this.u.sMan.value; e.position.set(p[0] + q.x, p[1], p[2] + q.y); e.updateMatrixWorld(); this.u.sM.value[i].multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse); },
  /** Before a frame is drawn: strength of the shadows, and the outline of the man from one of the two sides, in turn. */
  shadows(renderer, scene, both) {
    const S = this.SET.shadows, N = this.neon, k = N.k, list = N.cast; this.u.sK.value.set(...[0, 1].map(i => { const m = k && N.beatOf; return Math.min(.97, S.rest[i] + (S.play[i] - S.rest[i]) * k + (m ? S.beat * k * (i ? m.legs * .7 + m.head * .5 : m.core + m.arms * .4) : 0)); })); if (!list || !both && !this.both && ++this.frames % this.every) return;
    if (!this.cast || this.cast.children !== list) { const c = this.cast = new this.T.Scene(); c.children = list; c.overrideMaterial = N.white; c.background = new this.T.Color(0); c.matrixWorldAutoUpdate = false; }   // the same meshes, seen without lights and the room; they stay children of the real scene
    const own = list.map(o => { const l = o.userData.levels, r = o.geometry.drawRange, was = [r.start, r.count]; if (l) o.geometry.setDrawRange(...l.cast); return was; });
    for (const i of both || this.both ? [0, 1] : [this.turn = 1 - (this.turn || 0)]) { this.stand(i); renderer.setRenderTarget(this.maps[i]); renderer.render(this.cast, this.eyes[i]); }
    renderer.setRenderTarget(null); list.forEach((o, i) => o.geometry.setDrawRange(...own[i])); this.both = false;
  },
  /** Material of a thing that keeps its own light while the man is lit in colour: no coloured point lights, the dimming of lamp and fill undone. */
  steady(T, s, u) {
    Object.assign(s.uniforms, { fGain: u.fGain, fEnv: u.fEnv }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 fGain; uniform float fEnv;').replace('#include <lights_fragment_begin>', Neon.bare(T))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= fGain; reflectedLight.directSpecular *= fGain; reflectedLight.indirectDiffuse *= fEnv; reflectedLight.indirectSpecular *= fEnv;');
  }
};
