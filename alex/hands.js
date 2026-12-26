// Hands with fingers and the cuff linings. The mesh is newface/hands4 (base: MakeHuman, CC0), the bones come from build/8i_hands.py. Nails are plates of their own; colour, folds and nail tones are in the skin sheet.
async function makeHands(rig, bytes, neon) {
  const T = THREE, pic = new Image(); pic.src = DATA.handskin; await pic.decode(); DATA.handskin = ''; const own = { value: new T.Texture(pic) }; own.value.flipY = false; own.value.colorSpace = T.SRGBColorSpace; own.value.generateMipmaps = true; own.value.anisotropy = 8; own.value.needsUpdate = true;
  const D = DATA.hands, f32 = s => new Float32Array(bytes(s)), hp = f32(D.hp), fl = f32(D.fl), mk = new Uint8Array(bytes(D.mk)), k = new Int16Array(bytes(D.k)), w = new Uint8Array(bytes(D.w)), out = [];
  const lining = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }); lining.onBeforeCompile = s => rig.patch(s); lining.customProgramCacheKey = () => 'lining';
  const skin = new T.MeshStandardMaterial({ color: new T.Color(1, 1, 1), roughness: .56 }); skin.customProgramCacheKey = () => 'hand4';
  skin.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hp, fl; attribute vec4 mk; attribute vec2 uvh; varying vec2 vU; varying float vSide; varying vec3 vH, vF, vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = hp; vF = fl; vM = mk.xyz; vU = uvh; vSide = mk.w;'); s.uniforms.ownSkin = own; neon.skin(s, 'hand'); rig.patch(s); const lit = 'vec3 raw = diffuseColor.rgb * shade'; if (!s.fragmentShader.includes(lit)) console.error('hand shade'); s.fragmentShader = s.fragmentShader.replace(lit, lit + ' * mix(.56, 1.06, smoothstep(.10, .95, w))');
    // vF: along the finger (1 and 2 are the joints, 3 the tip), height and side in radii; vM: finger 0..1, open sky 0..1, nail 0 or 1
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vH, vF, vM; varying vec2 vU; varying float vSide; uniform sampler2D ownSkin;
      float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float relief() { return (dot(texture(ownSkin, vU).rgb, vec3(.3, .6, .1)) * .0009 + n3(vH * 1500.) * .000016) * (1. - vM.z); }   // metres, read from the fine folds of the sheet
    `).replace('#include <map_fragment>', `
      { vec3 c = texture(ownSkin, vU).rgb, o = vH + vSide * vec3(.31, .17, .23); c *= 1. + (n3(o * 30.) - .5) * vec3(.05, .09, .08) * (1. - vM.z);   // the right hand is the left one mirrored, with its own slow variation
        c *= mix(vec3(.80, .70, .67), vec3(1.), smoothstep(.15, .85, vM.y)); diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + .08 * (n3(vH * 700.) - .5), .40, vM.z);')
      .replace('#include <normal_fragment_maps>', `{ float h = relief(); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), hx = dFdx(h), hy = dFdy(h); float tight = min(1., (length(px) + length(py)) / (length(dFdx(vH)) + length(dFdy(vH)) + 1e-7)), fade = smoothstep(.0012, .0003, length(px)) * tight * tight * tight;   // pressed skin in a fold does not get rougher
        vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * fade); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= mix(.6, .8, vM.z);');
  };
  const depth = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => rig.patch(s); return m; };
  const add = (g, m, name) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = depth(); out.push(o); };
  for (const side of ['L', 'R']) {
    const d = D.side[side], g = new T.BufferGeometry(), fore = rig.id['fore' + side], hand = rig.id['hand' + side], base = rig.id['Thumb1' + side]; g.setAttribute('position', new T.BufferAttribute(f32(d.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.n)), 3, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.i)), 1));
    g.setAttribute('hp', new T.BufferAttribute(hp, 3)); g.setAttribute('fl', new T.BufferAttribute(fl, 3)); g.setAttribute('uvh', new T.BufferAttribute(new Uint16Array(bytes(D.uv)), 2, true)); { const m = mk.slice(); if (side === 'R') for (let i = 3; i < m.length; i += 4) m[i] = 255; g.setAttribute('mk', new T.BufferAttribute(m, 4, true)); } g.setAttribute('bi', new T.BufferAttribute(Uint8Array.from(k, v => v === -2 ? fore : v === -1 ? hand : base + v), 4)); g.setAttribute('bw', new T.BufferAttribute(w, 4, true)); add(g, skin, 'hand' + side);
    const l = new T.BufferGeometry(), p = f32(d.lp), n = p.length / 3, b = new Uint8Array(n * 4), bw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { b[i * 4] = fore; bw[i * 4] = 255; } l.setAttribute('position', new T.BufferAttribute(p, 3)); l.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.ln)), 3, true)); l.setAttribute('color', new T.BufferAttribute(f32(d.lc), 3)); l.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.li)), 1)); l.setAttribute('bi', new T.BufferAttribute(b, 4)); l.setAttribute('bw', new T.BufferAttribute(bw, 4, true)); add(l, lining, 'cuff' + side);
  }
  return out;
}
