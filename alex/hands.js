// Fingered hands and cuff linings. Nails, creases and skin tone are painted in the shader from hand-space coordinates.
function makeHands(rig, bytes) {
  const T = THREE, D = DATA.hands, f32 = s => new Float32Array(bytes(s)), hp = f32(D.hp), fl = f32(D.fl), k = new Int16Array(bytes(D.k)), w = new Uint8Array(bytes(D.w)), out = [];
  const lining = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }); lining.onBeforeCompile = s => rig.patch(s); lining.customProgramCacheKey = () => 'lining';
  const skin = new T.MeshStandardMaterial({ color: new T.Color(...D.tone), roughness: .56 }); skin.customProgramCacheKey = () => 'hand';
  skin.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hp, fl; varying vec3 vH, vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = hp; vF = fl;'); rig.patch(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vH, vF; float hNail, hEdge;
      float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float line(float d, float w) { return exp(-d * d / (w * w)); }
      float nailD() { vec2 q = vec2((vF.x - 2.66) / .36, vF.z / .80); return pow(pow(abs(q.x), 2.8) + pow(abs(q.y), 2.8), 1. / 2.8) + 3. * smoothstep(.35, -.2, vF.y); }
      float relief() {   // height in metres
        float ring = smoothstep(1.75, 1.35, length(vF.yz)), web = 1. - smoothstep(.030, .038, vH.z) * smoothstep(1.55, 1.25, vF.x), top = smoothstep(-.1, .5, vF.y) * ring * web, palm = smoothstep(.0, -.5, vF.y) * ring * web, fing = smoothstep(.12, .3, vF.x), h = 0.;
        float a = 0.; for (int i = -2; i <= 2; i++) a += line(vF.x - 1. - float(i) * .075, .016) * (1. - .22 * abs(float(i))); h -= a * top * .00013 * (.6 + .8 * n3(vH * 420.)); h -= (line(vF.x - 2., .018) + .6 * line(vF.x - 1.93, .016)) * top * .00008;
        h -= (line(vF.x - 1., .03) + line(vF.x - 2., .03) + line(vF.x - .16, .04) * .8) * palm * fing * .00024;
        if (vH.y < -.004 && vH.x < .100) { float l1 = vH.z - (.033 - 6.5 * (vH.x - .030) * (vH.x - .030) * step(.030, vH.x) - .010 * smoothstep(.03, .0, vH.x)); float l2 = vH.x - (.079 - .42 * (vH.z + .03) * .5); float l3 = vH.x - (.062 - .35 * (vH.z - .02)); h -= (line(vH.z - .012 - .30 * sqrt(max(.0, .0052 - (vH.x - .004) * .055)) , .0011) + line(l2, .0011) * smoothstep(.030, .018, vH.z) + line(l3, .0010) * smoothstep(-.036, -.02, vH.z)) * .00034; }
        h += (n3(vH * 900.) - .5) * .00007 + (n3(vH * 2100.) - .5) * .00004;
        float vein = line(vH.z - .006 - .006 * sin(vH.x * 70.), .0016) + line(vH.z + .014 + .005 * sin(vH.x * 55. + 1.), .0015); h += vein * smoothstep(.004, .010, vH.y) * smoothstep(.0, .02, vH.x) * smoothstep(.088, .06, vH.x) * .00035;
        float n = nailD(); h += smoothstep(1.0, .93, n) * .00018 - line(n - 1.03, .05) * .00030; return h; }
    `).replace('#include <map_fragment>', `
      { float n = nailD(); hNail = smoothstep(1., .94, n); hEdge = line(n - 1.04, .07);
        float top = smoothstep(-.1, .5, vF.y) * smoothstep(1.9, 1.3, length(vF.yz)), red = .55 * exp(-pow((vF.x - 1.) / .17, 2.)) * top + .35 * exp(-pow((vF.x - 2.) / .13, 2.)) * top + .45 * smoothstep(2.35, 3., vF.x) + .50 * exp(-pow((vH.x - .094) / .011, 2.)) * smoothstep(.0, .008, vH.y) + .22 * smoothstep(-.003, -.011, vH.y);
        float mot = n3(vH * 95.) * .6 + n3(vH * 260.) * .4; vec3 c = diffuseColor.rgb; c *= mix(vec3(1.), vec3(1.03, .84, .80), clamp(red, 0., 1.)); c *= 1. + (mot - .5) * vec3(.10, .17, .17);
        float vein = (line(vH.z - .006 - .006 * sin(vH.x * 70.), .0022) + line(vH.z + .014 + .005 * sin(vH.x * 55. + 1.), .0020)) * smoothstep(.004, .010, vH.y) * smoothstep(.0, .02, vH.x) * smoothstep(.088, .06, vH.x); c *= mix(vec3(1.), vec3(.90, .97, 1.), vein * .7);
        float dents = clamp(-relief() / .0004, 0., 1.); c *= 1. - .16 * dents * (1. - hNail);
        vec3 nl = diffuseColor.rgb * vec3(1.06, .97, 1.0) + vec3(.02); nl = mix(nl, vec3(.80, .70, .60), smoothstep(2.945, 2.97, vF.x) * .8); nl = mix(nl, vec3(.78, .62, .54), smoothstep(.55, .35, length(vec2((vF.x - 2.34) / .16, vF.z / .55))) * .35); c = mix(c, nl, hNail); c *= 1. - .28 * hEdge; diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + .06 * (n3(vH * 700.) - .5), .30, hNail);')
      .replace('#include <normal_fragment_maps>', `{ float h = relief(); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), hx = dFdx(h), hy = dFdy(h); float fade = smoothstep(.0016, .0004, length(px)); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * fade); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .6;');
  };
  const depth = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => rig.patch(s); return m; };
  const add = (g, m, name) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = depth(); out.push(o); };
  for (const side of ['L', 'R']) {
    const d = D.side[side], g = new T.BufferGeometry(), fore = rig.id['fore' + side], hand = rig.id['hand' + side], base = rig.id['Thumb1' + side]; g.setAttribute('position', new T.BufferAttribute(f32(d.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.n)), 3, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.i)), 1));
    g.setAttribute('hp', new T.BufferAttribute(hp, 3)); g.setAttribute('fl', new T.BufferAttribute(fl, 3)); g.setAttribute('bi', new T.BufferAttribute(Uint8Array.from(k, v => v === -2 ? fore : v === -1 ? hand : base + v), 4)); g.setAttribute('bw', new T.BufferAttribute(w, 4, true)); add(g, skin, 'hand' + side);
    const l = new T.BufferGeometry(), p = f32(d.lp), n = p.length / 3, b = new Uint8Array(n * 4), bw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { b[i * 4] = fore; bw[i * 4] = 255; } l.setAttribute('position', new T.BufferAttribute(p, 3)); l.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.ln)), 3, true)); l.setAttribute('color', new T.BufferAttribute(f32(d.lc), 3)); l.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.li)), 1)); l.setAttribute('bi', new T.BufferAttribute(b, 4)); l.setAttribute('bw', new T.BufferAttribute(bw, 4, true)); add(l, lining, 'cuff' + side);
  }
  return out;
}
