// The settled stance, kept from a run of tools/stance.cjs. The key changes with the skeleton, the hulls and the physics code, so an old stance is never used for a new body.
const Stance = {
  saved: null,
  key(rig, hulls) { let h = 7; const add = v => { h = (h * 31 + Math.round(v * 1e5)) | 0; }; rig.rest.forEach(v => { add(v.x); add(v.y); add(v.z); }); for (const k in hulls) hulls[k].forEach(add); const t = Physics.toString(); for (let i = 0; i < t.length; i += 3) add(t.charCodeAt(i) / 1e3); return h; },
  use(ph, rig, hulls) { const s = this.saved; if (!s || s.key !== this.key(rig, hulls)) return false; ph.start = s.start.map(([p, q]) => [new THREE.Vector3(...p), new THREE.Quaternion(...q)]); ph.goal = new THREE.Vector3(...s.goal); ph.startGoal = ph.goal.clone(); ph.reset(); for (let i = 0; i < 24; i++) ph.step(); ph.read(); return true; }
};
