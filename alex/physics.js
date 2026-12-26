// Ragdoll that always stands: Jolt bodies and joints, feet fixed to the floor, muscle tone in the trunk, loose arms.
class Physics {
  static MASS = { pelvis: 11.5, spine1: 6, spine2: 6, chest: 15.8, clavL: 1, clavR: 1, neck: 1.2, head: 5.5, upperL: 2.3, upperR: 2.3, foreL: 1.3, foreR: 1.3, handL: .5, handR: .5, thighL: 8.3, thighR: 8.3, shinL: 3.9, shinR: 3.9, footL: 1.0, footR: 1.0, toeL: .2, toeR: .2 };   // 83 kg
  static DT = 1 / 240;
  constructor(J, rig, hulls) {
    this.J = J; this.rig = rig; const T = THREE, V = (x, y, z) => new J.Vec3(x, y, z), R3 = (x, y, z) => new J.RVec3(x, y, z); this.tmpV = V(0, 0, 0); this.f = V(0, 0, 0); this.tmpR = R3(0, 0, 0); this.tmpQ = new J.Quat(0, 0, 0, 1);
    const st = new J.JoltSettings(), of = new J.ObjectLayerPairFilterTable(2), bp = new J.BroadPhaseLayerInterfaceTable(2, 2); of.EnableCollision(0, 1); of.EnableCollision(1, 1); bp.MapObjectToBroadPhaseLayer(0, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(1, new J.BroadPhaseLayer(1));
    st.mObjectLayerPairFilter = of; st.mBroadPhaseLayerInterface = bp; st.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, of, 2); st.mMaxBodies = 64; st.mMaxBodyPairs = 1024; st.mMaxContactConstraints = 1024; st.mMaxWorkerThreads = 0;
    this.jolt = new J.JoltInterface(st); this.sys = this.jolt.GetPhysicsSystem(); this.bi = this.sys.GetBodyInterface(); const ps = this.sys.GetPhysicsSettings(); ps.mNumVelocitySteps = 14; ps.mNumPositionSteps = 4; ps.mAllowSleeping = false; this.sys.SetPhysicsSettings(ps); this.sys.SetGravity(V(0, -9.81, 0));
    const n = rig.n, table = new J.GroupFilterTable(n + 3), id = rig.id, off = (a, b) => table.DisableCollision(id[a], id[b]); this.bodies = []; this.mass = [];
    // floor
    const fs = new J.BodyCreationSettings(new J.BoxShape(V(6, .1, 6), .02), R3(0, -.1005, 0), new J.Quat(0, 0, 0, 1), J.EMotionType_Static, 0); fs.mFriction = .8; this.bi.CreateAndAddBody(fs, J.EActivation_DontActivate);
    rig.bones.forEach((b, i) => {
      const cs = new J.ConvexHullShapeSettings(), h = hulls[b.name]; for (let k = 0; k < h.length; k += 3) cs.mPoints.push_back(V(h[k], h[k + 1], h[k + 2])); cs.mMaxConvexRadius = .006; const shape = cs.Create().Get(), p = rig.rest[i];
      const s = new J.BodyCreationSettings(shape, R3(p.x, p.y, p.z), new J.Quat(0, 0, 0, 1), J.EMotionType_Dynamic, 1); s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = Physics.MASS[b.name]; s.mInertiaMultiplier = /hand|toe|foot|neck|clav/.test(b.name) ? 2.5 : 1.3;
      s.mLinearDamping = .12; s.mAngularDamping = /upper|fore|hand/.test(b.name) ? 1.1 : /thigh|shin|foot|toe/.test(b.name) ? 1.4 : 1.0; s.mFriction = /foot|toe|shin/.test(b.name) ? .5 : .06; s.mMaxLinearVelocity = 14; s.mMaxAngularVelocity = 26; s.mUserData = i + 1; s.mCollisionGroup.SetGroupFilter(table); s.mCollisionGroup.SetGroupID(0); s.mCollisionGroup.SetSubGroupID(i);
      const o = this.bi.CreateBody(s); this.bi.AddBody(o.GetID(), J.EActivation_Activate); this.bodies.push(o); this.mass.push(Physics.MASS[b.name]);
    });
    // neighbours that overlap in the scan do not collide
    rig.bones.forEach((b, i) => { if (b.parent >= 0) { table.DisableCollision(i, b.parent); const g = rig.bones[b.parent].parent; if (g >= 0) table.DisableCollision(i, g); } });
    for (const s of ['L', 'R']) { const o = s === 'L' ? 'R' : 'L'; for (const t of ['chest', 'spine2', 'neck', 'clav' + o]) off('upper' + s, t); off('clav' + s, 'neck'); off('clav' + s, 'clav' + o > 'clav' + s ? 'clav' + o : 'clav' + o); off('thigh' + s, 'spine1'); off('thigh' + s, 'spine2'); off('clav' + s, 'spine2'); off('toe' + s, 'shin' + s); }
    const trunk = ['pelvis', 'spine1', 'spine2', 'chest', 'clavL', 'clavR', 'neck', 'head']; trunk.forEach((a, i) => trunk.forEach((b, j) => { if (j > i && !(b === 'head' && /clav/.test(a)) && !(a === 'head' && /clav/.test(b))) off(a, b); }));   // the head does collide with the shoulders
    off('thighL', 'thighR'); off('neck', 'spine2'); off('head', 'chest'); off('spine1', 'chest');
    // joints
    this.joint = {}; const D = Math.PI / 180, nrm = v => new T.Vector3(...v).normalize(), perp = v => { const a = Math.abs(v.x) > .8 ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0); return a.addScaledVector(v, -a.dot(v)).normalize(); }, sv = v => V(v.x, v.y, v.z);
    const ball = (name, axis, centre, cone, twist, friction, stiff, damp, torque, target, box) => {   // cone of motion around `centre`; `axis` is the bone direction in the rest pose
      const i = id[name], p = rig.bones[i].parent, a2 = nrm(axis), a1 = nrm(centre), q = new T.Quaternion().setFromUnitVectors(a2, a1), n2 = perp(a2), n1 = n2.clone().applyQuaternion(q), s = new J.SwingTwistConstraintSettings(), r = rig.rest[i]; s.mSpace = J.EConstraintSpace_WorldSpace; s.mPosition1 = s.mPosition2 = R3(r.x, r.y, r.z);
      s.mTwistAxis1 = sv(a1); s.mPlaneAxis1 = sv(n1); s.mTwistAxis2 = sv(a2); s.mPlaneAxis2 = sv(n2); s.mNormalHalfConeAngle = (cone[0] || cone) * D; s.mPlaneHalfConeAngle = (cone[1] || cone) * D;   // [forward and back, sideways]
      s.mTwistMinAngle = -twist * D; s.mTwistMaxAngle = twist * D; s.mMaxFrictionTorque = friction; if (box) s.mSwingType = J.ESwingType_Pyramid;
      const c = J.castObject(s.Create(this.bodies[p], this.bodies[i]), J.SwingTwistConstraint); this.sys.AddConstraint(c); this.joint[name] = { c, ball: true, stiff, damp, torque }; if (stiff) { c.SetSwingMotorState(J.EMotorState_Position); c.SetTwistMotorState(J.EMotorState_Position); if (target) { this.tmpQ.Set(target.x, target.y, target.z, target.w); c.SetTargetOrientationBS(this.tmpQ); this.tmpQ.Set(0, 0, 0, 1); } else c.SetTargetOrientationBS(this.tmpQ); }
    };
    const hinge = (name, axis, lo, hi, friction, stiff, damp, torque, rest = 0) => {
      const i = id[name], p = rig.bones[i].parent, a = nrm(axis), nn = perp(a), s = new J.HingeConstraintSettings(), r = rig.rest[i]; s.mSpace = J.EConstraintSpace_WorldSpace; s.mPoint1 = s.mPoint2 = R3(r.x, r.y, r.z); s.mHingeAxis1 = s.mHingeAxis2 = sv(a); s.mNormalAxis1 = s.mNormalAxis2 = sv(nn); s.mLimitsMin = lo * D; s.mLimitsMax = hi * D; s.mMaxFrictionTorque = friction;
      const c = J.castObject(s.Create(this.bodies[p], this.bodies[i]), J.HingeConstraint); this.sys.AddConstraint(c); this.joint[name] = { c, stiff, damp, torque }; if (stiff) { c.SetMotorState(J.EMotorState_Position); c.SetTargetAngle(rest * D); }
    };
    const up = [0, 1, 0], lean = [0, .966, .259];
    const NECK_UP = [2.8, 1.7], nod = a => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -a * D);   // the weight of the head bends both joints forward by about 5 degrees; the muscles aim that much higher, so the head rests upright
    ball('spine1', up, lean, [24, 8], 8, 1, 1900, 95, 700); ball('spine2', up, lean, [24, 8], 8, 1, 1900, 90, 700); ball('chest', up, lean, [23, 8], 8, 1, 1900, 85, 700); ball('neck', up, [0, 1, .02], [23, 13], 27, .3, 95, 4.5, 40, nod(NECK_UP[0])); ball('head', up, [0, 1, .02], [22, 13], 36, .2, 75, 3, 30, nod(NECK_UP[1]));
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const at = n => rig.rest[id[n + k]], dir = (a, b) => at(b).clone().sub(at(a)).normalize(), ua = dir('upper', 'fore'), fa = dir('fore', 'hand'), el = ua.clone().add(fa).normalize().cross(new T.Vector3(0, 0, 1)).normalize();
      ball('clav' + k, [s, 0, 0], [s, .20, 0], 24, 8, .5, 520, 22, 110); ball('upper' + k, ua.toArray(), [s * .76, -.16, .60], 92, 75, .3, 3.6, .42, 14, new T.Quaternion().setFromUnitVectors(ua, nrm([s * .20, -.97, .10]))); hinge('fore' + k, el.toArray(), -6, 130, .12, 1.3, .14, 3, 14); ball('hand' + k, fa.toArray(), fa.toArray(), 48, 40, .05, .5, .03, 1.2);
      ball('thigh' + k, [0, -1, 0], [s * .174, -.732, .659], [68, 35], 32, 1, 9, 1.6, 60, null, true); hinge('shin' + k, [1, 0, 0], -2, 138, .6, 7, .9, 30, 1); ball('foot' + k, [0, -1, 0], [0, -1, 0], 34, 16, .4, 30, 2, 25); hinge('toe' + k, [1, 0, 0], -52, 12, .05, 5, .15, 8);
    }
    // every foot hangs on a moving anchor: fixed while he stands, free while the leg is pulled, led home afterwards
    this.feet = {}; for (const k of ['L', 'R']) { const i = id['foot' + k], r = rig.rest[i], s = new J.BodyCreationSettings(new J.SphereShape(.01), R3(r.x, r.y, r.z), new J.Quat(0, 0, 0, 1), J.EMotionType_Kinematic, 0); s.mCollisionGroup.SetGroupFilter(table); s.mCollisionGroup.SetGroupID(0); s.mCollisionGroup.SetSubGroupID(n + 1); s.mIsSensor = true; const a = this.bi.CreateBody(s); this.bi.AddBody(a.GetID(), J.EActivation_Activate); const f = new J.FixedConstraintSettings(); f.mAutoDetectPoint = true; const c = f.Create(a, this.bodies[i]); this.sys.AddConstraint(c); this.feet[k] = { a, c, i, home: r.clone(), state: 'down', t: 0 }; }
    // the pelvis hangs on a moving anchor through soft motors, solved implicitly together with the joints
    { const r = rig.rest[0], b = new J.BodyCreationSettings(new J.SphereShape(.01), R3(r.x, r.y, r.z), new J.Quat(0, 0, 0, 1), J.EMotionType_Kinematic, 0); b.mIsSensor = true; b.mCollisionGroup.SetGroupFilter(table); b.mCollisionGroup.SetGroupID(0); b.mCollisionGroup.SetSubGroupID(n + 1); this.carrier = this.bi.CreateBody(b); this.bi.AddBody(this.carrier.GetID(), J.EActivation_Activate);
      const s = new J.SixDOFConstraintSettings(), X = J.SixDOFConstraintSettings_EAxis_RotationX, Y = J.SixDOFConstraintSettings_EAxis_RotationY, Z = J.SixDOFConstraintSettings_EAxis_RotationZ, tr = [J.SixDOFConstraintSettings_EAxis_TranslationX, J.SixDOFConstraintSettings_EAxis_TranslationY, J.SixDOFConstraintSettings_EAxis_TranslationZ]; s.mSpace = J.EConstraintSpace_WorldSpace; s.mPosition1 = s.mPosition2 = R3(r.x, r.y, r.z); tr.forEach(a => s.MakeFreeAxis(a)); s.SetLimitedAxis(X, -12 * D, 78 * D); s.SetLimitedAxis(Y, -22 * D, 22 * D); s.SetLimitedAxis(Z, -20 * D, 20 * D);
      const c = J.castObject(s.Create(this.carrier, this.bodies[0]), J.SixDOFConstraint); this.sys.AddConstraint(c); [...tr, X, Y, Z].forEach(a => c.SetMotorState(a, J.EMotorState_Position)); this.tmpV.Set(0, 0, 0); c.SetTargetPositionCS(this.tmpV); c.SetTargetOrientationCS(this.tmpQ);
      this.hold = (soft, tone) => { const set = (a, k, d, lim, turn) => { const m = c.GetMotorSettings(a), q = m.mSpringSettings; q.mMode = J.ESpringMode_StiffnessAndDamping; q.mStiffness = k; q.mDamping = d; if (turn) { m.mMinTorqueLimit = -lim; m.mMaxTorqueLimit = lim; } else { m.mMinForceLimit = -lim; m.mMaxForceLimit = lim; } }; const w = soft ? .22 : 1; tr.forEach((a, i) => set(a, 26000 * w, 2700 * (w + 1) / 2, i === 1 ? 4000 : 2200)); const t = .012 + .988 * tone * tone; set(X, 2600 * t, 210 * (.16 + .84 * tone), 900, 1); set(Y, 1500, 110, 700, 1); set(Z, 700 + 1900 * t, 150, 900, 1); }; this.hold(false, 1); }
    this.total = Object.values(Physics.MASS).reduce((a, b) => a + b); this.home = rig.rest[0].clone(); this.tone = 1; this.grabs = new Map(); this.quiet = 0; this.awake = true; this.time = 0; this.push = [];
    this.ray = { cast: new J.RRayCast(), set: new J.RayCastSettings(), bpf: new J.DefaultBroadPhaseLayerFilter(this.jolt.GetObjectVsBroadPhaseLayerFilter(), 1), olf: new J.DefaultObjectLayerFilter(this.jolt.GetObjectLayerPairFilter(), 1), bf: new J.BodyFilter(), sf: new J.ShapeFilter() };
    if (!Stance.use(this, rig, hulls)) { for (let i = 0; i < 1400; i++) this.step(); this.start = this.snapshot(); this.startGoal = this.goal.clone(); this.read(); }
  }
  P(i, out = new THREE.Vector3()) { const p = this.bodies[i].GetPosition(); return out.set(p.GetX(), p.GetY(), p.GetZ()); }
  Q(i, out = new THREE.Quaternion()) { const q = this.bodies[i].GetRotation(); return out.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); }
  vel(i, out = new THREE.Vector3()) { const v = this.bodies[i].GetLinearVelocity(); return out.set(v.GetX(), v.GetY(), v.GetZ()); }
  spin(i, out = new THREE.Vector3()) { const v = this.bodies[i].GetAngularVelocity(); return out.set(v.GetX(), v.GetY(), v.GetZ()); }
  force(i, f, at) { this.tmpV.Set(f.x, f.y, f.z); if (at) { this.tmpR.Set(at.x, at.y, at.z); this.bodies[i].AddForce(this.tmpV, this.tmpR); } else this.bodies[i].AddForce(this.tmpV); }
  torque(i, t) { this.tmpV.Set(t.x, t.y, t.z); this.bodies[i].AddTorque(this.tmpV); }
  read() { for (let i = 0; i < this.bodies.length; i++) { this.P(i, this.rig.pos[i]); this.Q(i, this.rig.rot[i]); } this.rig.upload(); }
  snapshot() { return this.bodies.map((_, i) => [this.P(i), this.Q(i)]); }
  reset() {
    this.grabs.clear(); this.push = []; this.tone = 1; this.tilt = 0; const J = this.J, q = new J.Quat(0, 0, 0, 1); this.start.forEach(([p, r], i) => { this.tmpR.Set(p.x, p.y, p.z); q.Set(r.x, r.y, r.z, r.w); this.bi.SetPositionAndRotation(this.bodies[i].GetID(), this.tmpR, q, J.EActivation_Activate); this.tmpV.Set(0, 0, 0); this.bodies[i].SetLinearVelocity(this.tmpV); this.bodies[i].SetAngularVelocity(this.tmpV); });
    for (const f of Object.values(this.feet)) { this.anchor(f, f.home, new THREE.Quaternion(), 0); f.c.SetEnabled(true); f.state = 'down'; } q.Set(0, 0, 0, 1); this.goal.copy(this.startGoal); this.tmpR.Set(this.goal.x, this.goal.y, this.goal.z); this.bi.SetPositionAndRotation(this.carrier.GetID(), this.tmpR, q, J.EActivation_Activate); this.tmpV.Set(0, 0, 0); this.carrier.SetLinearVelocity(this.tmpV); this.carrier.SetAngularVelocity(this.tmpV); J.destroy(q); this.wake();
  }
  wake() { this.awake = true; this.quiet = 0; this.alone = 0; }
  anchor(f, p, r, dt) { const q = this.tmpQ; this.tmpR.Set(p.x, p.y, p.z); q.Set(r.x, r.y, r.z, r.w); if (dt) f.a.MoveKinematic(this.tmpR, q, dt); else { this.bi.SetPositionAndRotation(f.a.GetID(), this.tmpR, q, this.J.EActivation_Activate); this.tmpV.Set(0, 0, 0); f.a.SetLinearVelocity(this.tmpV); f.a.SetAngularVelocity(this.tmpV); } q.Set(0, 0, 0, 1); }
  /** First body on a ray: { bone, point } or null. */
  pick(o, d, far = 12) {
    const J = this.J, r = this.ray; r.o = r.o || new J.RVec3(0, 0, 0); r.d = r.d || new J.Vec3(0, 0, 0); r.o.Set(o.x, o.y, o.z); r.d.Set(d.x * far, d.y * far, d.z * far); r.cast.mOrigin = r.o; r.cast.mDirection = r.d; const c = new J.CastRayClosestHitCollisionCollector(); this.sys.GetNarrowPhaseQuery().CastRay(r.cast, r.set, c, r.bpf, r.olf, r.bf, r.sf); let out = null;
    if (c.HadHit()) { const i = this.bodies.findIndex(b => b.GetID().GetIndexAndSequenceNumber() === c.mHit.mBodyID.GetIndexAndSequenceNumber()); if (i >= 0) out = { bone: i, name: this.rig.bones[i].name, point: new THREE.Vector3().copy(o).addScaledVector(d, c.mHit.mFraction * far) }; } J.destroy(c); return out;
  }
  static HIP = { soft: 31, stop: 45, tilt: .14 };   // thigh to the side, degrees from the pelvis: resistance starts, end of the range; radians the pelvis gives after it
  static HOLD = { hand: [1.6, 170], fore: [2.6, 220], upper: [4, 300], clav: [16, 620], chest: [22, 700], spine2: [22, 700], spine1: [22, 700], pelvis: [26, 700], neck: [7, 320], head: [7, 300], thigh: [10, 520], shin: [6, 460], foot: [4, 420], toe: [3, 380] };
  grab(key, bone, point) { const name = this.rig.bones[bone].name, side = name.slice(-1), q = this.Q(bone).invert(), kind = name.replace(/[LR]$/, ''); this.grabs.set(key, { bone, name, kind, side, local: point.clone().sub(this.P(bone)).applyQuaternion(q), target: point.clone(), from: point.clone(), hold: Physics.HOLD[kind] }); this.wake(); }
  move(key, target) { const g = this.grabs.get(key); if (!g || !Number.isFinite(target.x + target.y + target.z)) return; g.target.copy(target).sub(g.from).clampLength(0, 1.6).add(g.from); g.target.y = Math.max(.02, g.target.y); this.wake(); }
  release(key) { if (this.grabs.delete(key)) this.wake(); }
  releaseAll() { if (this.grabs.size) { this.grabs.clear(); this.wake(); } }
  /** Largest distance of any body from the stance, metres. */
  error() { const p = new THREE.Vector3(); let m = 0; this.start.forEach(([s], i) => { m = Math.max(m, this.P(i, p).distanceTo(s)); }); return m; }
  shake() { this.wake(); const t0 = this.time, s = Math.random() < .5 ? 1 : -1; for (let k = 0; k < 7; k++) { const a = k % 2 ? -1 : 1; this.push.push({ t: t0 + k * .17, d: .085, bone: 'head', f: new THREE.Vector3(s * a * 210, 0, (k % 3 - 1) * 130) }, { t: t0 + k * .17, d: .085, bone: 'chest', f: new THREE.Vector3(s * a * 620, 0, (k % 3 - 1) * 380) }); } }
  step() {
    const dt = Physics.DT, T = THREE, id = this.rig.id, v = new T.Vector3(), f = new T.Vector3(), p = new T.Vector3(), c = new T.Vector3(), q = new T.Quaternion(); this.time += dt; this.alone = this.grabs.size || this.push.length ? 0 : (this.alone || 0) + dt;
    // muscle tone: full at rest, fades while the trunk or head is being dragged, returns smoothly
    let want = 1, lift = 0; const held = { L: false, R: false };
    for (const g of this.grabs.values()) {
      const pull = g.target.distanceTo(g.from), k = Math.min(1, Math.max(0, (pull - .05) / .28)); if (/chest|clav|spine/.test(g.kind)) want = Math.min(want, 1 - .93 * k); else if (/neck|head/.test(g.kind)) want = Math.min(want, 1 - .62 * k); else if (/pelvis/.test(g.kind)) want = Math.min(want, 1 - .15 * k); else if (/upper|fore|hand/.test(g.kind)) want = Math.min(want, 1 - .38 * Math.min(1, Math.max(0, (pull - .35) / .6)));
      if (/thigh|shin|foot|toe/.test(g.kind) && pull > .012) held[g.side] = true;
    }
    if (held.L && held.R) held[[...this.grabs.values()].pop().side] = false;   // one leg always carries him
    this.tone += (want - this.tone) * Math.min(1, dt * (want < this.tone ? 7 : 2.6)); const tone = this.tone;
    // grabbing: capped damped spring at the touched point
    for (const g of this.grabs.values()) { this.P(g.bone, p); this.Q(g.bone, q); c.copy(g.local).applyQuaternion(q); p.add(c); this.vel(g.bone, v); const w = this.spin(g.bone, f); v.add(w.clone().cross(c)); const [m, cap] = g.hold, k = 25; f.copy(g.target).sub(p); if (/thigh|shin|foot|toe/.test(g.kind)) f.z += .24 * Math.max(0, Math.min(1, (g.from.x - g.target.x) * (g.side === 'L' ? 1 : -1) / .10)) * (g.target.z - g.from.z < -.1 ? 0 : 1);   /* a crossing leg passes in front of the other one */ f.multiplyScalar(m * k * k).addScaledVector(v, -2 * .9 * k * m).clampLength(0, cap); this.force(g.bone, f, p); }
    for (const s of this.push) if (this.time >= s.t && this.time < s.t + s.d) this.force(id[s.bone], s.f); if (this.push.length && this.time > this.push[this.push.length - 1].t + 1) this.push = [];
    // feet
    for (const k of ['L', 'R']) {
      const F = this.feet[k]; F.t += dt;
      if (held[k]) { if (F.state !== 'free') { F.c.SetEnabled(false); F.state = 'free'; } F.t = 0; lift = k === 'L' ? -1 : 1; }
      else if (F.state === 'free') { const h = this.P(F.i, p).y - F.home.y; lift = k === 'L' ? -1 : 1; if (F.t > .12 + .16 * Math.min(1, h * 2)) { F.p0 = this.P(F.i); F.q0 = this.Q(F.i); F.state = 'back'; F.t = 0; F.T = .32 + .45 * Math.min(1, F.p0.distanceTo(F.home)); this.anchor(F, F.p0, F.q0, 0); F.c.SetEnabled(true); } }
      else if (F.state === 'back') { const u = Math.min(1, F.t / F.T), e = u * u * (3 - 2 * u); p.lerpVectors(F.p0, F.home, e); p.y = Math.max(F.home.y, F.p0.y + (F.home.y - F.p0.y) * e * e) + .035 * Math.sin(Math.PI * u) * Math.min(1, F.p0.distanceTo(F.home) * 4); q.copy(F.q0).slerp(new T.Quaternion(), e); this.anchor(F, p, q, dt); if (u >= 1) { F.state = 'down'; this.anchor(F, F.home, new T.Quaternion(), 0); } }
    }
    // pelvis: carried over the feet, moves back when the trunk leans forward so the weight stays above the shoes
    c.set(0, 0, 0); let up = 0; for (const n of ['chest', 'spine2', 'head', 'clavL', 'clavR', 'upperL', 'upperR']) { this.P(id[n], p); const m = this.mass[id[n]]; c.addScaledVector(p, m); up += m; } c.multiplyScalar(1 / up);
    const loose = Math.min(1, 1.25 * (1 - tone)), goal = this.goal || (this.goal = this.home.clone()), gx = loose * Math.max(-.09, Math.min(.09, -.40 * (c.x - .004))) + lift * .035, gz = this.home.z + loose * Math.max(-.17, Math.min(.05, -.42 * (c.z + .035))); goal.x += (gx - goal.x) * dt * 5; goal.z += (gz - goal.z) * dt * 5; const dx = goal.x - this.home.x, dz = goal.z - this.home.z; goal.y = this.home.y - (dx * dx + dz * dz) / 1.62 - .002;
    // a leg pulled far to the side tilts the pelvis after it
let tilt = 0; const H = Physics.HIP; for (const [k, s] of [['L', 1], ['R', -1]]) {
      this.P(id['thigh' + k], p); this.P(id['shin' + k], v).sub(p).normalize(); const side = new T.Vector3(s, 0, 0).applyQuaternion(this.Q(0, q)), down = new T.Vector3(0, -1, 0).applyQuaternion(q), a = Math.atan2(v.dot(side), Math.max(.5, v.dot(down))) * 57.2958, e = (a - H.soft) / (H.stop - H.soft); this.side = this.side || {}; this.side[k] = a;
      if (e > 0) { const i = id['thigh' + k], w = this.spin(i, f).sub(this.spin(0, c)), ax = v.clone().cross(side).normalize(), t = Math.min(520, 50 * e + 350 * e ** 3) + 14 * Math.min(1, 2 * e) * w.dot(ax); ax.multiplyScalar(-t); this.torque(i, ax); this.torque(0, ax.negate()); if (held[k]) { const u = Math.min(1, e); tilt = s * H.tilt * u * u * (3 - 2 * u); } }
    }
    this.tilt = (this.tilt || 0) + (tilt - (this.tilt || 0)) * dt * 5; if (Math.abs(this.tilt) < 1e-4 && !tilt) this.tilt = 0;
    this.tmpR.Set(goal.x, goal.y, goal.z); this.tmpQ.Set(0, 0, Math.sin(this.tilt / 2), Math.cos(this.tilt / 2)); this.carrier.MoveKinematic(this.tmpR, this.tmpQ, dt); this.tmpQ.Set(0, 0, 0, 1); this.f.Set(0, (this.total - 14) * 9.81, 0); this.bodies[0].AddForce(this.f); const soft = this.grabbed(/pelvis/); if (soft !== this.soft || Math.abs(tone - (this.toneHold ?? -1)) > .004) { this.soft = soft; this.toneHold = tone; this.hold(soft, tone); }
    // joint tone
    if (Math.abs(tone - (this.toneSet ?? -1)) > .004) { this.toneSet = tone; for (const [n, j] of Object.entries(this.joint)) if (j.stiff) { const trunk = /spine|chest/.test(n), neck = /neck|head/.test(n), ks = trunk ? .012 + .988 * tone * tone : neck ? .05 + .95 * tone * tone : 1, kd = trunk ? .14 + .86 * tone : neck ? .22 + .78 * tone : 1;   // stiffness in N m per radian
      for (const m of j.ball ? [j.c.GetSwingMotorSettings(), j.c.GetTwistMotorSettings()] : [j.c.GetMotorSettings()]) { const q = m.mSpringSettings; q.mMode = this.J.ESpringMode_StiffnessAndDamping; q.mStiffness = j.stiff * ks; q.mDamping = j.damp * kd; m.mMinTorqueLimit = -j.torque; m.mMaxTorqueLimit = j.torque; } } }
    // the shoulder girdle rises with the arm, as it does in people
    if ((this.tick = (this.tick || 0) + 1) % 4 === 0) for (const k of ['L', 'R']) { const s = k === 'L' ? 1 : -1; this.Q(id.chest, q).invert(); this.P(id['fore' + k], p).sub(this.P(id['upper' + k], c)).normalize().applyQuaternion(q); const el = Math.max(0, Math.min(1, (p.y + .45) / 1.2)), a = s * .36 * el * el * (3 - 2 * el), o = this.girdle || (this.girdle = {}); if (Math.abs(a - (o[k] ?? 9)) > .004) { o[k] = a; const t = this.tmpT || (this.tmpT = new this.J.Quat(0, 0, 0, 1)); t.Set(0, 0, Math.sin(a / 2), Math.cos(a / 2)); this.joint['clav' + k].c.SetTargetOrientationBS(t); } }
    // the neck gets stiffer towards the end of its range, so a pull reaches the chest and spine before the hard stop
    for (const [n, b, lim] of [['neck', 'chest', .33], ['head', 'neck', .31]]) { this.Q(id[b], q).invert().multiply(this.Q(id[n], new T.Quaternion())); const j = this.joint[n], a = 2 * Math.asin(Math.min(1, Math.hypot(q.x, q.z))) / lim, e = 1 + 7 * Math.min(1.2, a) ** 4; if (Math.abs(e - (j.end || 1)) > .05 || j.toneAt !== this.toneSet) { j.end = e; j.toneAt = this.toneSet; const w = .05 + .95 * tone * tone, m = j.c.GetSwingMotorSettings(), s = m.mSpringSettings; s.mStiffness = j.stiff * w * e; s.mDamping = j.damp * (.22 + .78 * tone) * Math.sqrt(e); m.mMinTorqueLimit = -j.torque * e; m.mMaxTorqueLimit = j.torque * e; } }
    this.jolt.Step(dt, 1);
    let s = 0; for (let i = 0; i < this.bodies.length; i++) s = Math.max(s, this.vel(i, v).length() + .1 * this.spin(i, p).length()); if (!(s < 200)) { this.failed = (this.failed || 0) + 1; this.reset(); }
    this.speed = s; this.quiet = s < .006 && !this.grabs.size && !this.push.length && tone > .995 && this.feet.L.state === 'down' && this.feet.R.state === 'down' ? this.quiet + dt : 0; if (this.quiet > .6) this.awake = false;
  }
  grabbed(re) { for (const g of this.grabs.values()) if (re.test(g.kind)) return true; return false; }
}
