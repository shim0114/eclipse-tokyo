// The light in the four knights' gear (rival_costumes, obsidian_regalia, nagi_dress, water_heavy_regalia).
// Before: a flat accent colour with a 10% pulse — a sticker. Now each inlay reads as a lit filament: hotter where it faces
// the eye, a slow breath along the body, and now and then a band of light climbing through the armour. HDR on purpose:
// the post bloom gives the halo. The hot core is the accent desaturated, never pure white (white is the parry glint).
export const GEAR_GLOW = /* glsl */`
vec3 gearGlow(vec3 c, float k, vec3 p, vec3 N){
  vec3 Vg = normalize(cameraPosition - vW);
  float face = pow(max(dot(N, Vg), 0.0), 1.3);
  float climb = pow(.5 + .5 * sin(p.y * 24.0 + p.x * 6.0 - uTime * 2.1), 16.0);
  float lum = max(max(c.r, c.g), c.b);
  vec3 hot = mix(c, vec3(lum) * vec3(1.0, .93, .97), .34);
  return (c * (.74 + .2 * sin(uTime * 1.5 + p.y * 7.0)) + hot * (.6 * face + 1.35 * climb)) * k;
}
`;
