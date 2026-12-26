// The mark on the floor where he goes: a thin soft ring of light, drawn as light on the floor, without a lamp. Two rings (under the pointer, chosen) are one draw call.
class FloorRing {
  static SET = { y: .003, radius: .21, line: .0045, glow: .030, size: .80, color: [1.0, .93, .84], hover: .16, bright: .95, beat: .28, wave: [1.0, .42], fade: [.16, .55, .9] };   // metres; brightness under the pointer and chosen; how much a beat adds; seconds and way of the wave; seconds to come under the pointer, to go, to go after arriving
  constructor(T, scene) {
    const S = FloorRing.SET, g = new T.InstancedBufferGeometry(), s = S.size; g.setAttribute('position', new T.Float32BufferAttribute([-s, 0, -s, s, 0, -s, s, 0, s, -s, 0, s], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 2;
    this.at = new T.InstancedBufferAttribute(new Float32Array(8), 4); this.at.setUsage(T.DynamicDrawUsage); g.setAttribute('ring', this.at);   // x, z, brightness, age of the wave 0..1 (2: none)
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: true,
      uniforms: { beat: { value: 0 }, tint: { value: new T.Color(...S.color) } },
      vertexShader: 'attribute vec4 ring; varying vec2 q; varying vec2 k; void main() { q = position.xz; k = ring.zw; gl_Position = ring.z < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(position.x + ring.x, ' + S.y + ', position.z + ring.y, 1.); }',
      fragmentShader: `varying vec2 q; varying vec2 k; uniform float beat; uniform vec3 tint; float line(float d, float w) { float a = fwidth(d); w = max(w, a * .75); return exp(-d * d / (2. * w * w)); }
        void main() { float r = length(q), b = k.x * (1. + ${S.beat} * beat), d = r - ${S.radius}, l = line(d, ${S.line}) * .85 + .20 * exp(-d * d / ${(2 * S.glow ** 2).toFixed(6)}) + .05 * smoothstep(${S.radius}, 0., r) * (.4 + beat); float w = 0.; if (k.y < 1.) { float e = 1. - (1. - k.y) * (1. - k.y), o = r - ${S.radius} - e * ${S.wave[1]}; w = exp(-o * o / (2. * mix(.00006, .0012, e))) * .5 * (1. - e) * (1. - e); }
          gl_FragColor = vec4(tint * (l + w) * b, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new T.Mesh(g, m); this.mesh.name = 'ring'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; scene.add(this.mesh); this.u = m.uniforms; this.h = 0; this.want = 0; this.c = 0; this.on = 0; this.age = 9; this.at.array[7] = this.at.array[3] = 2;
  }
  /** Pale ring under the pointer; no arguments: none. */
  hover(x, z) { if (x === undefined) { this.want = 0; return; } this.want = 1; const a = this.at.array; a[0] = x; a[1] = z; }
  /** The chosen place: bright, with one wave. */
  choose(x, z) { const a = this.at.array; a[4] = x; a[5] = z; this.on = 1; this.age = 0; this.slow = false; }
  /** He is there, or the order was given up. */
  arrive() { this.on = 0; this.slow = true; }
  cancel() { this.on = 0; this.slow = false; }
  /** phase: position in the beat 0..1, or null in silence. Returns true while something is visible. */
  frame(dt, phase) {
    const S = FloorRing.SET, a = this.at.array, go = (v, to, up, down) => v + Math.max(-dt / down, Math.min(dt / up, to - v)); this.h = go(this.h, this.want, S.fade[0], S.fade[0] * 1.6); this.c = go(this.c, this.on, .14, this.slow ? S.fade[2] : S.fade[1]); this.age += dt; const s = v => v * v * (3 - 2 * v);
    a[2] = S.hover * s(this.h) * (1 - .8 * (this.on && Math.hypot(a[0] - a[4], a[1] - a[5]) < .25 ? 1 : 0)); a[6] = S.bright * s(this.c); a[7] = this.age < S.wave[0] ? this.age / S.wave[0] : 2; const b = phase === null || phase === undefined ? .25 + .25 * Math.cos(this.age * 2.6) : Math.exp(-3.2 * phase) * (1 - Math.exp(-40 * phase)) + Math.exp(-40 * (1 - phase)); this.u.beat.value += (b - this.u.beat.value) * (1 - Math.exp(-dt * 30)); this.at.needsUpdate = true; return this.mesh.visible = a[2] > .002 || a[6] > .002;
  }
}
