// What the moving heads do to him and the gear, without a light of three.js: glints of the three strongest lamps in the materials, and two small soft shadows of him from two lamps on different sides, which sway a little.
// Merge: one file, loaded after neon.js and environment.js and BEFORE viewer.js (list CODE of tools/page.cjs); no other file changes. beams-studio.js calls Shine.step once per picture.
// Skin and floor take no glints; the floor only gets darker in the shadow, it never takes a colour. Shine.on = { glints, shadow } switches both; Shine.look = { strength, sway } of the shadows, 0..1.
const Shine = (() => {
  const SET = { glint: 1,
    // the two shadows. dark: at strength 1; high: degrees of the light over the floor (50: a man throws 1.5 m); end: metres from his feet where they are gone; soft: against the shadows of environment.js; sway: degrees to either side at sway 1; beats: of one swing to and fro; life: beats a lamp keeps its shadow; aside: degrees from straight behind him, seen from the camera; calm: what remains of his two studio shadows away from the shoes
    dark: [.74, .54], high: [50, 54], end: [.9, 2.0], soft: 1.7, sway: 15, beats: [12, 14], life: 32, aside: 52, calm: .30, fov: 24, from: 7.5 };
  const T = THREE, on = { glints: true, shadow: true }, look = { strength: .6, sway: .6 }, still = matchMedia('(prefers-reduced-motion: reduce)').matches, P = [0, 1, 2].map(() => new T.Vector4()), C = [0, 1, 2].map(() => new T.Vector4()), u = { lMap0: { value: null }, lMap1: { value: null }, lM: { value: [new T.Matrix4(), new T.Matrix4()] }, lK: { value: new T.Vector2() }, lCalm: { value: 1 } }, v = new T.Vector3();
  const slot = [0, 1].map(i => ({ i, lamp: null, turn: null, k: 0, az: 0, swing: 0, map: null, eye: null })); let beat = 0, flip = 0, few = false;
  // ---- glints: a term in every standard material, the uniforms are the same vectors for all of them
  T.ShaderLib.physical.uniforms.glP = { value: P }; T.ShaderLib.physical.uniforms.glC = { value: C };   // in the space of the camera; colour and strength
  T.ShaderChunk.lights_pars_begin += '\nuniform vec4 glP[3], glC[3];\n#ifndef GLINT\n#define GLINT 1.\n#endif\n';
  T.ShaderChunk.opaque_fragment = `#ifdef STANDARD
    if (GLINT > 0. && glC[0].w + glC[1].w + glC[2].w > .002) { vec3 gn = normalize(mix(normal, nonPerturbedNormal, .5)), gv = normalize(vViewPosition), sum = vec3(0.); float turned = 1. - clamp(dot(gn, gv), 0., 1.), bend = length(fwidth(gn)), edge = pow(turned, 4.) * smoothstep(.015, .12, bend) * (1. - smoothstep(.7, 1.5, bend)), gloss = 1. - clamp(roughnessFactor, 0., 1.), sharp = exp2(5. + 4.5 * gloss);
      for (int i = 0; i < 3; i++) { vec3 l = normalize(glP[i].xyz + vViewPosition); float nl = dot(gn, l), hit = smoothstep(-.10, .55, nl), s = pow(clamp(dot(gn, normalize(l + gv)), 0., 1.), sharp) * step(0., nl); sum += glC[i].rgb * glC[i].w * (edge * hit * .60 + s * .85 * gloss * gloss); }
      outgoingLight += sum * GLINT; }
    #endif
` + T.ShaderChunk.opaque_fragment;
  { const skin = Neon.prototype.skin; Neon.prototype.skin = function (s, face) { skin.call(this, s, face); s.fragmentShader = '#define GLINT 0.\n' + s.fragmentShader; }; }
  // ---- the shadows: his silhouette from the side of the lamp, read as softly as the two of environment.js, which step back meanwhile, so that he never stands in a star
  { const floor = Environment.floor; Environment.floor = function (...a) { const o = floor.apply(this, a), m = o.material, own = m.onBeforeCompile; for (const s of slot) { s.map = new T.WebGLRenderTarget(this.pixels, this.pixels, { format: T.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); u['lMap' + s.i].value = s.map.texture; s.eye = new T.PerspectiveCamera(SET.fov, 1, 1, 20); s.eye.layers.set(5); }
      const one = i => `if (lK[${i}] > .004) dark *= 1. - lK[${i}] * end * veil(lMap${i}, lM[${i}], far * ${SET.soft.toFixed(2)});`;
      m.onBeforeCompile = (s, r) => { own.call(m, s, r); Object.assign(s.uniforms, u); const at = s.fragmentShader.lastIndexOf('#include <opaque_fragment>'); s.fragmentShader = '#define GLINT 0.\n' + (s.fragmentShader.slice(0, at) + `if (lK.x + lK.y > .004) { float far = length(vFloor.xz - sMan), end = 1. - smoothstep(${SET.end[0].toFixed(2)}, ${SET.end[1].toFixed(2)}, far), dark = 1.; if (end > 0.) { ${one(0)} ${one(1)} outgoingLight *= dark; } }\n` + s.fragmentShader.slice(at)).replace('uniform vec2 sK, sMan;', 'uniform vec2 sK, sMan, lK; uniform sampler2D lMap0, lMap1; uniform mat4 lM[2]; uniform float lCalm;').replace('max(g, h)', 'max(g, h * mix(1., lCalm, smoothstep(.15, .60, near)))'); }; return o; };
    const all = Environment.shadows; Environment.shadows = function (renderer, scene, both) { all.call(this, renderer, scene, both); const live = slot.filter(s => s.k > .004); if (!live.length || !this.cast || few && ++flip % 2) return;   // one of the two in turn
      const list = this.cast.children, own = list.map(o => { const l = o.userData.levels, r = o.geometry.drawRange, was = [r.start, r.count]; if (l) o.geometry.setDrawRange(...l.cast); return was; }), p = this.at || v.set(0, 0, 0);
      for (const s of both ? live : [live[(few ? 0 : ++flip) % live.length]]) { const h = SET.high[s.i] / 57.3, a = s.az + s.swing, e = s.eye; e.position.set(p.x + Math.sin(a) * Math.cos(h) * SET.from, .95 + Math.sin(h) * SET.from, p.z + Math.cos(a) * Math.cos(h) * SET.from); e.lookAt(p.x, .95, p.z); e.updateMatrixWorld(); u.lM.value[s.i].multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse); renderer.setRenderTarget(s.map); renderer.render(this.cast, e); }
      renderer.setRenderTarget(null); list.forEach((o, i) => o.geometry.setDrawRange(...own[i])); }; }
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), side = (l, man) => Math.atan2(l.x - man.x, l.z - man.z);
  /** The hanging lamp nearest to the place of this shadow, seen from the camera, and well away from the other one. */
  function pick(s, B, camera, man) { const back = Math.atan2(man.x - camera.position.x, man.z - camera.position.z) + (s.i ? -1 : 1) * SET.aside / 57.3, q = slot[1 - s.i]; let best = 99, l = null; for (const c of B.lamps) { if (c.up > 0 || c === s.lamp || c === q.lamp) continue; const a = side(c, man), w = apart(a, back) + (q.lamp && apart(a, q.az) < 1.2 ? 9 : 0); if (w < best) { best = w; l = c; } } s.lamp = l; if (l) s.az = side(l, man); }
  /** Once per picture. B: Beams (strong, lamps), camera, man { x, z }, small: phone, one glint and one shadow at half the rate; m: music { on, beat }. True while a shadow is still fading. */
  function step(dt, B, camera, man, small, m) {
    camera.updateMatrixWorld(); few = !!small; B.strong.forEach((s, i) => { C[i].w = 0; if (!on.glints || !s.lamp || small && i) return; const l = s.lamp; v.set(l.x, l.y, l.z).applyMatrix4(camera.matrixWorldInverse); P[i].set(v.x, v.y, v.z, 0); C[i].set(l.c[0], l.c[1], l.c[2], s.k * SET.glint); });
    const plays = !!(m && m.on); if (plays) beat = m.beat; let most = 0, live = false;
    for (const s of slot) {
      const turn = still ? 0 : Math.floor((beat + s.i * SET.life / 2) / SET.life), old = !s.lamp || s.turn !== turn, wanted = plays && on.shadow && !(small && s.i); if (wanted && old && s.k < .004) { pick(s, B, camera, man); s.turn = turn; s.swing = 0; }   // another lamp only when nothing of the old shadow is left
      const l = s.lamp, up = wanted && l && s.turn === turn ? Math.min(1, l.level / .25) : 0; s.k += (up - s.k) * (1 - Math.exp(-dt * (up > s.k ? 1.3 : 2.2))); if (s.k < .004 && !up) s.k = 0;
      const swing = still ? 0 : SET.sway * look.sway / 57.3 * Math.sin((beat / SET.beats[s.i] + s.i * .3) * 2 * Math.PI); s.swing += (swing - s.swing) * (1 - Math.exp(-dt * 2.5)); u.lK.value.setComponent(s.i, s.k * SET.dark[s.i] * look.strength); most = Math.max(most, s.k); live = live || s.k > 0; }
    u.lCalm.value = 1 - (1 - SET.calm) * most * Math.min(1, look.strength / .3); return live && !plays;
  }
  return { SET, on, look, step, u, slot };
})();
