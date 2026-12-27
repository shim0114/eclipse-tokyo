// Fringe and jewellery share the head's acceleration. Each has its own resonance.
// Integrate a damped oscillator exactly over dt for a constant target, avoiding
// extra drift when a render frame lands between two simulation ticks.
const offset = new THREE.Vector3(), gust = new THREE.Vector3();
const limit = (x, k) => Math.max(-k, Math.min(k, x));
function headSprings(h) {
  const list = [
    [h.hairCap.ahoge, 1, 150, 8],
    [h.headRibbon, .45, 110, 9],
    [h.santaTip, .7, 70, 6.5],
    [h.pendant, -.65, 108, 7.5],
    [h.earrings?.[0], -.54, 196, 11],
    [h.earrings?.[1], -.54, 196, 11],
    [h.hairCap.fringe, -1.55, 174, 12],
  ].filter(a => a[0]).map(([o, g, k, c]) => ({ o,g,k,c,rx:0,rz:0,vx:0,vz:0 }));
  return { list, p: new THREE.Vector3(), init: false };
}
export function stepHeadSprings(h, dt, bone, inverse) {
  if (dt <= 0) return;
  const a = h._ah || (h._ah = headSprings(h));
  if (!a.list.length) return;
  // Track the brow instead of the neck joint, so a turn also produces a tug.
  offset.set(0, .076, .082).applyMatrix4(bone.matrixWorld);
  if (!a.init || offset.distanceToSquared(a.p) > .85 || dt > .12) { a.p.copy(offset); a.init = true; }
  offset.sub(a.p); a.p.add(offset);
  offset.multiplyScalar(1 / Math.max(.001, dt)).applyQuaternion(inverse);
  gust.copy(h.hair.wind).applyQuaternion(inverse);
  const m = bone.matrixWorld.elements;
  // Gravity in head coordinates, with a limit to stop the chain passing through the temple.
  const leanX = limit(-m[1], .34), leanZ = limit(-m[9], .34);
  for (const e of a.list) {
    const pin = e.o === h.pendant, bang = e.o === h.hairCap.fringe;
    const ear = e.o === h.earrings?.[0] ? 1 : e.o === h.earrings?.[1] ? -1 : 0;
    let tx = limit(-offset.z * .071 + offset.y * .032, .53) * e.g;
    let tz = limit(offset.x * .072, .53) * e.g;
    if (pin || ear || bang) {
      tx -= (pin || ear ? .82 : .42) * leanZ + limit(gust.z * (pin || ear ? .07 : .38), .21);
      tz += (pin || ear ? .82 : .42) * leanX + limit(gust.x * (pin || ear ? .1 : .72), .31);
    }
    const k = e.k, c = .5 * e.c, w = Math.sqrt(k - c*c);
    const falloff = Math.exp(-c * dt), cs = falloff * Math.cos(w * dt), sn = falloff * Math.sin(w * dt) / w;
    const dx = e.rx - tx, dz = e.rz - tz;
    e.rx = tx + (cs + c * sn) * dx + sn * e.vx;
    e.rz = tz + (cs + c * sn) * dz + sn * e.vz;
    e.vx = (cs - c * sn) * e.vx - k * sn * dx;
    e.vz = (cs - c * sn) * e.vz - k * sn * dz;
    if (bang) {
      // The longer wisps trail behind the short fringe by a fraction of a beat.
      e.o.set(e.rz, -e.rx, e.rz - .042 * e.vz, -e.rx + .042 * e.vx).clampScalar(-1,1);
    } else if (ear) {
      e.o.rotation.set(e.rx, ear * .32 - .18 * e.rz, ear * Math.max(-.18, ear * e.rz));
    } else if (pin) {
      const lift = Math.max(0, (e.rx - e.rz - .085) * .5);
      e.o.rotation.set(e.rx - lift, -.16 * e.rz, e.rz + lift);
    } else e.o.rotation.set(e.rx, 0, e.rz);
  }
}

export const FRINGE_VERTEX = /* glsl */`
uniform vec4 uFringe;
void deform(inout vec3 localPosition, inout vec3 localNormal) {
  // Taper from pinned root to free tip. Cap and rear locks have zero weight.
  vec3 p = localPosition;
  float w = smoothstep(0.30, 1.0, aData.x) * smoothstep(0.010, 0.050, p.z)
            * (1.0 - smoothstep(1.64, 1.716, p.y));
  float longLock = 1.0 - smoothstep(1.52, 1.646, p.y);
  vec2 d = mix(uFringe.xy, uFringe.zw, longLock);
  float amp = mix(0.0065, 0.025, longLock) * w;
  vec2 bend = vec2(d.x, d.y * 0.62);
  // Slide over the cheek instead of tunnelling into it.
  vec2 outward = normalize(p.xz + vec2(0.0,0.012));
  bend -= outward * min(0.0, dot(bend, outward)) * 0.90;
  localPosition.xz += amp * bend;
  localPosition.y += amp * (0.15 * dot(bend,bend) + 0.07 * d.x * sign(p.x));
}
`;
