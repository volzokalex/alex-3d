// While a part of the body is held, two coloured lights fixed to the view take over from the lamp; the sound drives them.
class Neon {
  static SHADE = .22;   // part of the skin's brightness that comes from its shape; the rest is the scan as it is
  static SET = {
    strength: 1.25,                    // of both coloured lights
    fadeIn: .6, fadeOut: 4,         // seconds to full colour after a grab, back to the usual light after the release
    dim: .30, dimFill: .27,         // what remains of the lamp and of the soft fill while the neon is on
    cool: 0xc3d2ff,                 // colour of the dimmed lamp
    bloom: .45,                     // how much a drum lifts the light; pulses closer than gap seconds are left out
    gap: .36,
    aside: 1.65, behind: .55, height: 1.60,   // place of the lights around him, metres
    face: { fill: .78,                // soft frontal light on the head, comes with the neon and always from the viewer's side
            warm: 0xfff1e6, from: [.30, .34, .89],   // its colour and direction seen from the camera: right, up, towards the viewer
            rim: .55, pale: .42,    // coloured light on the edges of the face; how much paler it is than on the clothes
            aside: 1.45, behind: 1.75, smooth: .1,   // the coloured lights stand further back for the face; how much of the pores is smoothed
            instead: 0xa98cff },    // replaces green on the skin
    shadow: { strength: .90, length: 1, softness: 1,   // two shadows on the floor, one from each side
              lag: 1.1, drift: 4,   // seconds behind the camera, degrees of slow swaying
              reach: .017 },        // faint neutral light on the outer floor that lets them be seen
    // [left of the view, right of the view], one pair per variant; "Shake" goes to the next variant
    palettes: {
      core: [[0xff2230, 0x7a35ff], [0x2a4dff, 0xff2438], [0x22e07a, 0x8a35ff]],
      armR: [[0xff2aa0, 0x2a55ff], [0x3a50ff, 0xff2a78], [0x8a35ff, 0x25d890]],
      armL: [[0x7a35ff, 0x18c8ff], [0x18b8ff, 0xff2aa0], [0x20d8a0, 0x7a35ff]],
      head: [[0x7038ff, 0xff6aa8], [0xff5a98, 0x3a5aff], [0x8a45ff, 0x40d8a8]],
      legL: [[0xf01428, 0x2448ff], [0x2448ff, 0xf01428], [0x7a30ff, 0xf02040]],
      legR: [[0x20e078, 0x8035ff], [0x8035ff, 0x20e078], [0xff2450, 0x2a60ff]],
      shoes: [[0xff2ac0, 0x20b0ff], [0x20b0ff, 0xff2a60], [0x30e080, 0x9035ff]] }
  };

  constructor(T, scene) {
    this.T = T; this.k = 0; this.pulse = 0; this.bump = 0; this.melt = 0; this.last = -9; this.seen = 0; this.variant = 0; this.weight = {}; this.pull = 0; this.lamp = new T.Color(Neon.SET.cool); this.mix = [new T.Color(), new T.Color()]; this.now = [new T.Color(1, 1, 1), new T.Color(1, 1, 1)]; this.c = new T.Color(); this.r = new T.Vector3(); this.f = new T.Vector3();
    // the lights are in the scene from the start with no power, so the first grab compiles nothing
    this.lights = [0, 1].map(() => { const l = new T.PointLight(0xffffff, 0, 0, 2); scene.add(l); return l; });
    const v = () => new T.Vector3(), m = () => new T.Matrix4();
    this.u = { nOn: { value: 0 }, nPos: { value: [v(), v()] }, nCol: { value: [v(), v()] }, nDir: { value: v() }, nWarm: { value: v() }, nBeauty: { value: v() },
      fGain: { value: new T.Vector3(1, 1, 1) }, fEase: { value: 1 }, fEnv: { value: 1 }, fAdd: { value: 0 }, fMap: { value: null }, fMap2: { value: null }, fM: { value: [m(), m()] }, fS: { value: new T.Vector2() }, fSoft: { value: 1 }, fMid: { value: v() } };
    this.eyes = [0, 1].map(() => new T.PerspectiveCamera(46, 1, .3, 12)); this.eyes.forEach(c => c.layers.set(5)); this.turn = 0; this.az = null; this.time = 0; this.skins = [];
  }
  next() { this.variant++; }
  pair(part) { const l = Neon.SET.palettes[part[0] === 's' ? 'shoes' : part]; return l[this.variant % l.length]; }
  /** One drawn frame; true while anything differs from the light at rest. */
  step(dt, camera, middle, ph, sound) {
    const S = Neon.SET, ease = (a, b, tau) => a + (b - a) * (1 - Math.exp(-dt / tau)), on = {}; let pull = 0, any = false;
    if (ph) for (const g of ph.grabs.values()) { const k = Sound.part(g.name); on[k] = 1; any = true; pull = Math.max(pull, Math.min(1, g.target.distanceTo(g.from) / .55)); }
    if (sound.lit) { if (any) pull = Math.max(pull, .7); for (const k of sound.lit()) { on[k] = 1; any = true; pull = Math.max(pull, .35); } }   // parts that are on; stronger while one is held
    if (!any && !this.k) return false;
    const fresh = any && this.k < .02; this.k = ease(this.k, any ? 1 : 0, any ? S.fadeIn / 3 : S.fadeOut / 3.4); if (!any && this.k < .004) { this.k = 0; this.lights.forEach(l => { l.intensity = 0; }); this.u.nOn.value = this.u.fAdd.value = 0; this.u.fS.value.set(0, 0); this.az = null; this.weight = {}; this.melt = this.bump = this.pulse = 0; return true; }
    this.pull = ease(this.pull, pull, .15);
    if (any) { for (const k in Neon.SET.palettes) { const w = k === 'shoes' ? on.shoeL || on.shoeR || 0 : on[k] || 0; this.weight[k] = fresh ? w : ease(this.weight[k] || 0, w, .25); } this.melt = ease(this.melt, 0, .3); } else if (sound.melted && sound.melted !== this.seen) this.melting = true;
    if (sound.melted) { if (any) this.melting = false; this.seen = any ? sound.melted : this.seen; } if (this.melting) this.melt = ease(this.melt, 1, .7);
    // a drum lifts the light softly; hits that come too fast are left out, so it never flashes
    const t = sound.state === 'on' && sound.ctx ? sound.ctx.currentTime : 0, hit = sound.struck; if (t && hit > this.last + S.gap && hit <= t && t - hit < .3) { this.last = hit; this.bump = Math.min(1, sound.force || .6); } this.bump *= Math.exp(-dt / .55); this.pulse = ease(this.pulse, this.bump, .06);
    const M = this.mix; M.forEach(c => c.setRGB(0, 0, 0)); let sum = 0; for (const k in this.weight) { const w = this.weight[k]; if (w < .002) continue; sum += w; this.pair(k).forEach((h, i) => { this.c.set(h); M[i].r += this.c.r * w; M[i].g += this.c.g * w; M[i].b += this.c.b * w; }); } M.forEach(c => c.multiplyScalar(1 / (sum || 1)));
    this.c.copy(M[0]).lerp(M[1], .5); const P = sound.p, open = this.open = P && P.core.held ? P.core.main || 0 : .45, m = this.melt * .85, pale = .16 * (1 - this.pull);
    M.forEach((c, i) => { c.lerp(this.c, m); const y = .2126 * c.r + .7152 * c.g + .0722 * c.b; c.r += (y - c.r) * pale; c.g += (y - c.g) * pale; c.b += (y - c.b) * pale; if (fresh) this.now[i].copy(c); else this.now[i].lerp(c, 1 - Math.exp(-dt / .12)); });
    this.r.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize(); this.f.set(this.r.z, 0, -this.r.x);   // to the right of the view and away from the viewer
    this.lights.forEach((l, i) => { const s = i ? 1 : -1, c = this.now[i], y = .2126 * c.r + .7152 * c.g + .0722 * c.b, even = 1 / (.55 + 1.6 * y), red = c.r > c.b && c.r > c.g ? .75 + .55 * open : 1; l.color.copy(c); l.intensity = 46 * S.strength * this.k * even * red * (.62 + .38 * this.pull) * (1 + S.bloom * this.pulse); l.position.copy(middle).addScaledVector(this.r, s * S.aside).addScaledVector(this.f, S.behind).setY(S.height);  });
    this.dress(camera, middle, dt); return true;
  }
  /** Colours and places for the skin and the floor. */
  dress(camera, middle, dt) {
    const S = Neon.SET, F = S.face, H = S.shadow, U = this.u, view = camera.matrixWorldInverse, k = this.k; U.nOn.value = k; U.nDir.value.set(...F.from).normalize(); this.c.set(F.warm); U.nWarm.value.set(this.c.r, this.c.g, this.c.b).multiplyScalar(k * F.fill * 1.75);
    this.lights.forEach((l, i) => { const s = i ? 1 : -1, c = this.c.copy(this.now[i]); if (c.g > c.r * 1.05 && c.g > c.b * .8) { const g = Math.min(1, (c.g - Math.max(c.r, c.b * .8)) / c.g * 2.5); c.lerp(this.green || (this.green = new this.T.Color(F.instead)), g); } const y = .2126 * c.r + .7152 * c.g + .0722 * c.b; c.r += (y - c.r) * F.pale; c.g += (y - c.g) * F.pale; c.b += (y - c.b) * F.pale; U.nCol.value[i].set(c.r, c.g, c.b).multiplyScalar(l.intensity * F.rim * 1.5); U.nPos.value[i].copy(middle).addScaledVector(this.r, s * F.aside).addScaledVector(this.f, F.behind).setY(S.height + .15).applyMatrix4(view); });
    // the shadow lights follow the camera with a delay and sway a little
    this.time += dt; const az = Math.atan2(this.r.z, this.r.x); if (this.az === null) this.az = az; else this.az += Math.atan2(Math.sin(az - this.az), Math.cos(az - this.az)) * (1 - Math.exp(-dt / H.lag));
    this.eyes.forEach((c, i) => { const a = this.az + H.drift * Math.PI / 180 * Math.sin(this.time * (i ? .37 : .29) + i * 2), rx = Math.cos(a), rz = Math.sin(a), s = i ? 1 : -1; c.position.set(middle.x + rx * s * 2.15 + rz * 1.9, 3.55 - .55 * this.pull * H.length - .5 * (H.length - 1), middle.z + rz * s * 2.15 - rx * 1.9); c.lookAt(middle.x, .92, middle.z); c.updateMatrixWorld(); U.fM.value[i].copy(c.projectionMatrix).multiply(c.matrixWorldInverse); });
    U.fMid.value.copy(middle); U.fSoft.value = H.softness; const d = H.strength * k * (.72 + .28 * this.pull); U.fS.value.set(d * (.88 + .12 * this.open), d * (.88 + .12 * this.pulse)); U.fAdd.value = H.reach * k;
  }
  /** Skin of the head (face: true, false for the back of the head) and of the hands ('hand'): no direct side lights, but pale rims at the edges and a soft light from the viewer; the middle of the face stays clean. */
  skin(s, face) {
    Object.assign(s.uniforms, { nOn: this.u.nOn, nPos: this.u.nPos, nCol: this.u.nCol, nDir: this.u.nDir, nWarm: this.u.nWarm });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCloth, vNeck;' + (face ? '' : ' attribute float cloth;')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvNeck = ' + (face === false ? '1. - smoothstep(1.665, 1.70, position.y);' : '0.;') + ' vCloth = ' + (face ? '0.;' : 'cloth;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCloth, vNeck; uniform float nOn; uniform vec3 nPos[2], nCol[2], nDir, nWarm;').replace('#include <lights_fragment_begin>', `float skin = ${face ? '1.' : '1. - step(.5, vCloth)'};
      ${face ? '#if 0' : 'if (skin < 1.) {'}
` + Neon.bare(this.T)).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (nOn > 0.) {
        #if NUM_POINT_LIGHTS > 1
        for (int i = 0; i < 2; i++) { vec3 d = pointLights[i].position + vViewPosition; float q = dot(d, d); IncidentLight nL; nL.color = pointLights[i].color / q; nL.direction = d / sqrt(q); nL.visible = true; RE_Direct(nL, geometryPosition, normal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }
        #endif
      }
      ${face ? '#endif' : '}'}
      vec3 nN = normalize(mix(normal, nonPerturbedNormal, .8)), nRim = vec3(0.);
      if (nOn > 0.) {
        float nE = pow(1. - clamp(dot(nN, normalize(vViewPosition)), 0., 1.), 2.2)${face === true ? ' * (1. - eyeIn) * smoothstep(36., 60., abs(vEye.x))' : ''} * (1. - .7 * vNeck) * mix(1., smoothstep(-.30, .12, dot(nN, normalize(vViewPosition))), vNeck);   // coloured only where the skin turns away from the viewer
        for (int i = 0; i < 2; i++) { vec3 d = ${face === 'hand' ? 'pointLights[i].position' : 'nPos[i]'} + vViewPosition; float q = dot(d, d), c = clamp((dot(nN, d / sqrt(q)) + .22) / 1.22, 0., 1.); nRim += nCol[i] * (c * c * nE * 1.5 / q) * BRDF_Lambert(diffuseColor.rgb); }
      }`)
      // Skin is shown almost as it was scanned: the picture already holds its own light. Only a soft shade from the shape is added, without lamp shadow, and the tone curve of the screen is undone
      .replace('#include <opaque_fragment>', `if (skin > 0.) {
        float w = dot(nN, normalize((viewMatrix * vec4(.10, .70, .70, 0.)).xyz)) * .5 + .5, shade = ${(1 - Neon.SHADE).toFixed(3)} + ${Neon.SHADE.toFixed(3)} * min(w / .78, 1.06); ${face === true ? 'shade = mix(shade, 1., eyeIn);' : ''}
        vec3 raw = diffuseColor.rgb * shade * (1. - .10 * nOn) + nRim; float m = min(raw.r, min(raw.g, raw.b)); raw += (m < .04 ? sqrt(max(m, 0.) / 6.25) : m + .04) - m; outgoingLight = mix(outgoingLight, raw, skin); }
      #include <opaque_fragment>`);
  }
  /** Light loop of the renderer without the coloured point lights. */
  static bare(T) { return T.ShaderChunk.lights_fragment_begin.replace(/#if \( NUM_POINT_LIGHTS > 0 \) && defined\( RE_Direct \)/, '#if 0'); }
  /** The floor keeps its own colour: it does not see the coloured lights nor the dimming, it only receives the two shadows. */
  floor(mat) {
    const U = this.u; mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, { fGain: U.fGain, fEase: U.fEase, fEnv: U.fEnv, fAdd: U.fAdd, fMap: U.fMap, fMap2: U.fMap2, fM: U.fM, fS: U.fS, fSoft: U.fSoft, fMid: U.fMid });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vFloor; uniform vec3 fGain, fMid; uniform float fEase, fEnv, fAdd, fSoft; uniform sampler2D fMap, fMap2; uniform mat4 fM[2]; uniform vec2 fS; float fShade = 1.;
        // silhouette seen from the light, softer with the distance from his feet
        float veil(sampler2D m, mat4 M, float far) { vec4 p = M * vec4(vFloor, 1.); if (p.w <= 0.) return 0.; vec2 u = p.xy / p.w * .5 + .5; float R = (.0012 + .0060 * far) * fSoft, l = max(0., log2(R * 512. * .75)), s = 0., a0 = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); for (int i = 0; i < 9; i++) { float a = a0 + float(i) * 2.39996, r = sqrt((float(i) + .5) / 9.) * R; vec2 w = u + r * vec2(cos(a), sin(a)); s += textureLod(m, w, l).r; } return s / 9.; }`)
        .replace('#include <lights_fragment_begin>', Neon.bare(this.T).replace(/lampShadow\( spotShadowMap\[ i \], vSpotLightCoord\[ i \] \)/, 'mix(1., $&, fEase)'))
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= fGain; reflectedLight.directSpecular *= fGain; reflectedLight.indirectDiffuse *= fEnv; reflectedLight.indirectSpecular *= fEnv;')
        .replace('#include <opaque_fragment>', `if (fAdd > 0.) { float far = length(vFloor.xz - fMid.xz), hold = exp(-.20 * far); outgoingLight += vec3(fAdd) * smoothstep(.5, 2.4, far) * diffuseColor.rgb * 40.; fShade = (1. - fS.x * hold * veil(fMap, fM[0], far)) * (1. - fS.y * hold * veil(fMap2, fM[1], far)); outgoingLight *= fShade; }
        #include <opaque_fragment>`); };
    mat.customProgramCacheKey = () => 'floor';
  }
  /** Redraws one silhouette per frame (both when they start). */
  silhouettes(renderer, scene, both) {
    const T = this.T, U = this.u; if (!this.maps) { const n = Neon.small ? 384 : 512; this.maps = [0, 1].map(() => new T.WebGLRenderTarget(n, n, { format: T.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })); U.fMap.value = this.maps[0].texture; U.fMap2.value = this.maps[1].texture; this.black = new T.Color(0); }
    const bg = scene.background, env = scene.environment, L = this.cast; L.forEach(o => { o.userData.own = o.material; o.material = this.white; }); scene.background = this.black; scene.environment = null;
    for (const i of both ? [0, 1] : [this.turn ^= 1]) { renderer.setRenderTarget(this.maps[i]); renderer.render(scene, this.eyes[i]); } renderer.setRenderTarget(null); L.forEach(o => { o.material = o.userData.own; }); scene.background = bg; scene.environment = env;
  }
  /** Which meshes cast, and their plain white material. */
  casters(list, patch) { this.cast = list; list.forEach(o => o.layers.enable(5)); this.white = new this.T.MeshBasicMaterial({ color: 0xffffff, side: this.T.DoubleSide, toneMapped: false }); this.white.onBeforeCompile = patch; this.white.customProgramCacheKey = () => 'cast'; }
  /** Colour of the glow at one part. */
  tint(part, out) { const p = this.pair(part); return out.set(p[0]).lerp(this.c.set(p[1]), .35); }
}
