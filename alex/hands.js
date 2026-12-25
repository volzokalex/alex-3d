// Hands with fingers and the cuff linings. The mesh and the finger bones come from build/8i_hands.py; nails, folds and skin tone are painted in the shader from hand coordinates.
function makeHands(rig, bytes, neon) {
  const T = THREE, D = DATA.hands, f32 = s => new Float32Array(bytes(s)), hp = f32(D.hp), fl = f32(D.fl), mk = new Uint8Array(bytes(D.mk)), k = new Int16Array(bytes(D.k)), w = new Uint8Array(bytes(D.w)), out = [];
  const lining = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }); lining.onBeforeCompile = s => rig.patch(s); lining.customProgramCacheKey = () => 'lining';
  const skin = new T.MeshStandardMaterial({ color: new T.Color(...D.tone), roughness: .58 }); skin.customProgramCacheKey = () => 'hand';
  skin.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hp, fl; attribute vec4 mk; varying vec3 vH, vF, vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = hp; vF = fl; vM = mk.xyz;'); neon.skin(s, 'hand'); rig.patch(s);
    // vF: along the finger (1 and 2 are the joints, 3 the tip), height and side in radii; vM: finger shaft 0..1, open sky 0..1, thumb
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vH, vF, vM; float hNail, hEdge;
      float h1(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float line(float d, float w) { return exp(-d * d / (w * w)); }
      float nailD() { vec2 q = vec2((vF.x - 2.61) / .265, vF.z / .74); q.x *= 1. + .10 * q.y * q.y; return pow(pow(abs(q.x), 3.) + pow(abs(q.y), 3.), 1. / 3.) + 3. * smoothstep(.45, .05, vF.y) + 2. * (1. - vM.x); }
      float creases() {   // soft skin folds, 0..1, broken up so that they never read as a cut
        float back = smoothstep(.1, .7, vF.y) * vM.x, front = smoothstep(-.1, -.65, vF.y) * vM.x, wob = (n3(vH * 260.) - .5) * .05, t = vF.x + wob, a = 0., br = .35 + .9 * n3(vH * 330.);
        float j1 = 1. - vM.z; for (int i = -2; i <= 2; i++) { float o = float(i); a += line(t - 1. - o * .062 - .05 * vF.z * vF.z * sign(o), .020) * (1. - .2 * abs(o)) * j1; a += line(t - 2. - o * .055, .020) * (.42 + .4 * vM.z) * (1. - .3 * abs(o)); } a *= back * .75;
        a += (line(t - 1., .035) * j1 + .6 * line(t - 1.09, .028) * j1 + line(t - 2., .035)) * front * .9; return a * br; }
      float palmLines() {
        float w = (n3(vH * 120.) - .5) * .0035, p = smoothstep(-.004, -.010, vH.y) * (1. - vM.x); vec2 c = vH.xz + w; float life = line(length(c - vec2(.030, .034)) - .034, .0011) * smoothstep(-.002, .012, vH.x) * smoothstep(.034, .024, vH.z);
        float head = line(c.x - .069 - .20 * (c.y - .02) + 5. * (c.y - .015) * (c.y - .015), .0011) * smoothstep(-.030, -.018, vH.z) * smoothstep(.032, .024, vH.z), heart = line(c.x - .081 - .11 * c.y + 5. * (c.y - .0) * (c.y - .0) * step(c.y, 0.), .0011) * smoothstep(.016, .006, vH.z); return max(life, max(head, heart)) * p * (.5 + .7 * n3(vH * 200.)); }
      float veins() { float w = .0025 * sin(vH.x * 62. + 1.), k = smoothstep(.004, .011, vH.y) * smoothstep(.004, .026, vH.x) * smoothstep(.088, .064, vH.x); return (line(vH.z - .007 - w - .12 * (vH.x - .05), .0017) + .8 * line(vH.z + .012 + w + .10 * (vH.x - .05), .0016) + .6 * line(vH.z - .001 + .0045 * cos(vH.x * 75.), .0013)) * k * (.4 + .8 * n3(vH * 70.)); }
      float relief() {   // height in metres
        float h = -creases() * .00011 - palmLines() * .00022 + veins() * .00022 + (n3(vH * 900.) - .5) * .000055 + (n3(vH * 2100.) - .5) * .000032, n = nailD(); hNail = smoothstep(1., .95, n);
        h = mix(h, .00012, hNail); return h - line(n - 1.02, .09) * .00012; }
    `).replace('#include <map_fragment>', `
      { float n = nailD(); hNail = smoothstep(1., .95, n); hEdge = line(n - 1.02, .07); float back = smoothstep(-.1, .5, vF.y) * vM.x, palm = mix(smoothstep(.002, -.008, vH.y), smoothstep(.25, -.45, vF.y), vM.x);
        float red = (.85 * line(vF.x - 1., .20) * (1. - vM.z) + .60 * line(vF.x - 2., .17)) * back + .75 * smoothstep(2.1, 2.9, vF.x) * vM.x + .70 * line(vH.x - .092, .013) * smoothstep(.0, .008, vH.y) * (1. - vM.x) + .25 * palm * n3(vH * 60.);
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), diffuseColor.rgb, .80);   // paler than the warm cheeks
        float mot = n3(vH * 85.) * .55 + n3(vH * 240.) * .45; vec3 c = diffuseColor.rgb; c *= mix(vec3(1.), vec3(1.04, .82, .78), clamp(red, 0., 1.)); c *= mix(vec3(.95, .96, .97), vec3(1.07, 1.13, 1.16), palm); c *= 1. + (mot - .5) * vec3(.12, .22, .22) + (n3(vH * 38.) - .5) * vec3(.05, .12, .10);
        c *= mix(vec3(1.), vec3(.93, .985, 1.02), min(1., veins()) * .7); c *= 1. - vec3(.13, .20, .22) * min(1., creases() * .8 + palmLines()); c *= mix(vec3(.62, .46, .42), vec3(1.), smoothstep(.15, .95, vM.y));
        vec3 nl = diffuseColor.rgb * vec3(1.05, .93, .96) + vec3(.025); nl = mix(nl, vec3(.74, .62, .54), smoothstep(2.83, 2.855, vF.x) * .6); nl = mix(nl, nl * 1.12 + .02, smoothstep(.62, .42, length(vec2((vF.x - 2.345) / .16, vF.z / .62)))); c = mix(c, nl, hNail); c *= 1. - vec3(.20, .28, .28) * hEdge; diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + .08 * (n3(vH * 700.) - .5), .34, hNail);')
      .replace('#include <normal_fragment_maps>', `{ float h = relief(); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), hx = dFdx(h), hy = dFdy(h); float tight = min(1., (length(px) + length(py)) / (length(dFdx(vH)) + length(dFdy(vH)) + 1e-7)), fade = smoothstep(.0012, .0003, length(px)) * tight * tight * tight;   // pressed skin in a fold does not get rougher
        vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * fade); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .6;');
  };
  const depth = () => { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = s => rig.patch(s); return m; };
  const add = (g, m, name) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = depth(); out.push(o); };
  for (const side of ['L', 'R']) {
    const d = D.side[side], g = new T.BufferGeometry(), fore = rig.id['fore' + side], hand = rig.id['hand' + side], base = rig.id['Thumb1' + side]; g.setAttribute('position', new T.BufferAttribute(f32(d.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.n)), 3, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.i)), 1));
    g.setAttribute('hp', new T.BufferAttribute(hp, 3)); g.setAttribute('fl', new T.BufferAttribute(fl, 3)); g.setAttribute('mk', new T.BufferAttribute(mk, 4, true)); g.setAttribute('bi', new T.BufferAttribute(Uint8Array.from(k, v => v === -2 ? fore : v === -1 ? hand : base + v), 4)); g.setAttribute('bw', new T.BufferAttribute(w, 4, true)); add(g, skin, 'hand' + side);
    const l = new T.BufferGeometry(), p = f32(d.lp), n = p.length / 3, b = new Uint8Array(n * 4), bw = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { b[i * 4] = fore; bw[i * 4] = 255; } l.setAttribute('position', new T.BufferAttribute(p, 3)); l.setAttribute('normal', new T.BufferAttribute(new Int16Array(bytes(d.ln)), 3, true)); l.setAttribute('color', new T.BufferAttribute(f32(d.lc), 3)); l.setIndex(new T.BufferAttribute(new Uint32Array(bytes(d.li)), 1)); l.setAttribute('bi', new T.BufferAttribute(b, 4)); l.setAttribute('bw', new T.BufferAttribute(bw, 4, true)); add(l, lining, 'cuff' + side);
  }
  return out;
}
