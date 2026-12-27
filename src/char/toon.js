import { impacts,strikeGLSL } from '../fx/impact_light.js';
// Toon rendering: shared uniforms, vertex/fragment chunks, material factories.

export const GU = {
  ...impacts,
  uLightDir: { value: new THREE.Vector3(0.45, 0.75, 0.5).normalize() },
  uLightCol: { value: new THREE.Color(1.0, 0.99, 1.03) },
  uShadeCol: { value: new THREE.Color(0.6, 0.57, 0.8) },
  uSkinShade: { value: new THREE.Color(0.955, 0.8, 0.83) },
  uRimCol: { value: new THREE.Color(0.9, 0.45, 1.0) },
  uRimDir: { value: new THREE.Vector3(-0.8, 0.3, -0.5).normalize() },
  uRimCol2: { value: new THREE.Color(0.25, 0.8, 1.0) },
  uRimDir2: { value: new THREE.Vector3(0.8, 0.2, -0.5).normalize() },
  uTime: { value: 0 },
  uFogCol: { value: new THREE.Color(0.05, 0.04, 0.1) },
  uFogDensity: { value: 0.012 },
  uGroundY: { value: 0 },
  uBladePos: { value: new THREE.Vector3(0, -100, 0) },
  uBladeCol: { value: new THREE.Color(0.7, 0.45, 1.0) },
  uBladeInt: { value: 0 },
  uShadowAlpha: { value: 0.42 },
  // Environment for reflective (realistic) surfaces: an equirectangular LDR picture of the surroundings, set per stage
  // in applyMood(). Sample it with ENV_GLSL below so every material agrees on the mapping.
  uEnvMap: { value: null },
  uEnvGain: { value: 1.0 },
  // The heroine's own shadow on herself (selfshadow.js): a depth map from the key light, fitted round her. uSelfMat takes a world
  // position into it; uSelfOn 0 = none drawn this frame (low quality, or nobody to draw it for).
  // how brightly the lit seams of the heroine's suit burn (1 at rest; the game raises it with the rank of her chain, and for a moment on a parry)
  uSuitGlow: { value: 1 },
  // how wide the ink lines are drawn, as a share of their set width. They are sized for the fight's wide lens; through a long lens
  // (the lobby, the viewer's close-ups) the same lines would come out twice as heavy on the screen — the camera's owner narrows them.
  uOutlineK: { value: 1 },
  uSelfMap: { value: null }, uSelfMat: { value: new THREE.Matrix4() }, uSelfOn: { value: 0 }, uSelfTexel: { value: 1 / 1024 },
};
{ const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; GU.uSelfMap.value = t; }
// direction -> colour. `bias` blurs (mip bias): 0 = mirror, ~4 = rough metal, ~7 = diffuse-ish ambient.
export const ENV_GLSL = /* glsl */`
uniform sampler2D uEnvMap; uniform float uEnvGain;
vec3 envSample(vec3 d, float bias){ vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); return texture2D(uEnvMap, uv, bias).rgb * uEnvGain; }
`;
// default surroundings: a night sky over a neon horizon (zenith = top row of the canvas)
export function makeEnvTexture(paint) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  if (paint) paint(x, c.width, c.height);
  else {
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#05040e'); g.addColorStop(0.38, '#140c2e'); g.addColorStop(0.49, '#5a2378'); g.addColorStop(0.52, '#2a1238'); g.addColorStop(1, '#07060c');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    const blobs = [[60, '#ff4f9a'], [150, '#35d0ff'], [250, '#ffb347'], [330, '#b06bff'], [430, '#42ffd0'], [490, '#ff5a6a']];
    for (const [bx, col] of blobs) { const r = x.createRadialGradient(bx, 132, 2, bx, 132, 46); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.7; x.fillStyle = r; x.fillRect(bx - 50, 86, 100, 92); }
    x.globalAlpha = 1;
    const m = x.createRadialGradient(256, 58, 2, 256, 58, 26); m.addColorStop(0, '#fff6ff'); m.addColorStop(0.4, '#c9b6ff'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(226, 28, 60, 60);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
GU.uEnvMap.value = makeEnvTexture();

export const NOISE_GLSL = /* glsl */`
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash31(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x), mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x), mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;

// Vertex shader for toon meshes. Optional local deformation is shared by the fill, ink and projected shadow.
// Keep vBind anchored to the rest surface so the painted details travel with the moving locks.
function toonVertex(deform = '') { return /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uOutlineW, uOutlineK;
uniform vec3 uLightDir;
uniform float uGroundY;
attribute vec4 aData; // optional per-vertex data (x: along 0..1, y: inner flag, z: outline scale, w: misc)
#ifdef USE_SNORMAL
attribute vec3 aSN;  // optional painted shading normal (the outline keeps the true normal)
#endif
varying vec3 vBind;
varying vec3 vN;
varying vec3 vW;
varying vec4 vData;
varying float vH;
${deform}
void main(){
  vBind = position;
  vData = aData;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  ${deform ? 'deform(transformed, objectNormal);' : ''}
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec3 wn = normalize(mat3(modelMatrix) * objectNormal);
  vH = wp.y - uGroundY;
  #ifdef OUTLINE
    float dist = length(cameraPosition - wp.xyz);
    float w = uOutlineW * uOutlineK * clamp(dist, 0.35, 9.0);
    #ifdef USE_ADATA
      w *= aData.z;
    #endif
    wp.xyz += wn * w;
  #endif
  #ifdef SHADOWPASS
    float t = (wp.y - uGroundY - 0.012) / max(uLightDir.y, 0.2);
    wp.xyz -= uLightDir * t;
    wp.y = uGroundY + 0.012;
  #endif
  vN = wn; vW = wp.xyz;
  #if defined(USE_SNORMAL) && !defined(OUTLINE) && !defined(SHADOWPASS)
    vN = normalize(mat3(modelMatrix) * aSN);
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`; }
export const TOON_VERT = toonVertex();

export const TOON_FRAG_HEAD = /* glsl */`
precision highp float;
uniform vec3 uLightDir, uLightCol, uShadeCol, uSkinShade, uRimCol, uRimDir, uRimCol2, uRimDir2, uFogCol, uBladePos, uBladeCol;
uniform float uTime, uFogDensity, uBladeInt, uShadowAlpha;
uniform vec4 uFlash;
uniform float uDissolve;
uniform float uGhost;
${strikeGLSL}
${ENV_GLSL}
varying vec3 vBind;
varying vec3 vN;
varying vec3 vW;
varying vec4 vData;
varying float vH;
${NOISE_GLSL}
struct Surf { vec3 base; float skin; float spec; float gloss; vec3 emis; float rim; float shadow; };
float gLit = -1.0;   // surfaces may author their own light/shadow split (face shadow)
float gMetal = 0.0;  // 0..1: mat-cap style metal response
float gSheer = 0.0;  // 0..1: sheer fabric over skin (stockings)
vec3 gSheerSkin = vec3(1.0, 0.9, 0.87);
// "Real" materials (gear: suit polymer, ceramic plate, metal — the machines of this world are lit like the real thing while
// faces, hair and skin stay cel): gReal 0..1 blends from the cel response to a microfacet one. gRough: roughness, gF0: reflectance
// at normal incidence (dielectrics 0.04-0.08; gMetal 1 takes it from the base colour), gAO: authored occlusion, gH: height in
// metres for bump mapping (materials built with opt.bump), gCoat: a clear coat over the top (lacquer, wet polymer).
float gReal = 0.0, gRough = 0.5, gF0 = 0.045, gAO = 1.0, gH = 0.0, gCoat = 0.0;
// Her own shadow on herself: hair on the shoulders, an arm across the body, the chin on the neck. gSelf: how much of it a surface takes
// (the front of the face takes none: its shadows are drawn by hand, and stay clean). gSL: what selfLit found for this fragment.
uniform sampler2D uSelfMap; uniform mat4 uSelfMat; uniform float uSelfOn, uSelfTexel, uSuitGlow;
float gSelf = 1.0, gSL = 1.0;
float gSoftSpec = 0.0;      // 1: woven silk — its light is a soft sheen, not the cut shape that lacquer and leather take
// A surface may name the colour it takes in shade (hair: a deeper, cooler tone of its own colour, as it is painted, instead of
// the scene's one grey-violet over everything) and the colour of its own outline (gLineK > 0: gLine, not near-black).
vec3 gShadeCol = vec3(0.0); float gShadeK = 0.0; vec3 gLine = vec3(0.0); float gLineK = 0.0;
// A surface may also say that it is not there (gClip 1: nothing is drawn) or that it has no outline here (gClip 0.5: its
// far side is not drawn in line — cloth that goes into other cloth of its own colour then leaves no mark where it does).
float gClip = 0.0;
float unpackD(vec4 c){ return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }
float selfLit(vec3 N){
  if (uSelfOn < 0.5 || gSelf <= 0.0) return 1.0;
  float ndl = dot(N, uLightDir);
  if (ndl <= 0.0) return 1.0;                                   // turned from the light: the shading already has it dark
  vec4 sc = uSelfMat * vec4(vW + N * (0.004 + 0.012 * (1.0 - ndl)), 1.0);
  if (sc.x < 0.01 || sc.x > 0.99 || sc.y < 0.01 || sc.y > 0.99 || sc.z > 0.999) return 1.0;
  // nine texels round the point, weighted as two overlapping bilinear taps would weight them: the edge of a shadow then
  // moves smoothly across the texels of the map instead of stepping from one to the next (which showed as blocks on skin)
  float z = sc.z - 0.0008, a = 0.0;
  vec2 u = sc.xy / uSelfTexel - 0.5, n = floor(u + 0.5), g = u - n;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
    float wx = i == 0 ? 0.5 - g.x : i == 1 ? 1.0 : 0.5 + g.x, wy = j == 0 ? 0.5 - g.y : j == 1 ? 1.0 : 0.5 + g.y;
    a += wx * wy * step(z, unpackD(texture2D(uSelfMap, (n + vec2(float(i) - 0.5, float(j) - 0.5)) * uSelfTexel)));
  }
  return mix(1.0, smoothstep(0.2, 0.8, a * 0.25), gSelf);
}
#ifdef USE_BUMP
vec3 bumpNormal(vec3 N, float h){
  vec3 dpx = dFdx(vW), dpy = dFdy(vW);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
  float det = dot(dpx, r1);
  vec3 g = (hx * r1 + hy * r2) * sign(det);
  return normalize(abs(det) * N - g);
}
#endif
float ggxD(float ndh, float a){ float a2 = a * a, d = ndh * ndh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d + 1e-5); }
vec3 realLight(vec3 N, vec3 V, vec3 L, vec3 lc, vec3 diffC, vec3 F0, float a, float ndv, float diffW){
  float ndl = dot(N, L); float nl = max(ndl, 0.0);
  vec3 H = normalize(L + V); float ndh = max(dot(N, H), 0.0), vdh = max(dot(V, H), 0.0);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
  float k = a * 0.5 + 0.02, vis = 0.25 / ((nl * (1.0 - k) + k) * (ndv * (1.0 - k) + k));
  vec3 spec = min(vec3(8.0), F * ggxD(ndh, a) * vis) * nl;
  return lc * (diffC * nl * diffW + spec);
}
vec3 realShade(Surf s, vec3 N, vec3 V, float lit){
  float rough = clamp(gRough, 0.05, 1.0), a = rough * rough;
  float ndv = max(dot(N, V), 1e-3);
  vec3 F0 = mix(vec3(gF0), s.base, gMetal), diffC = s.base * (1.0 - gMetal);
  // key light: a soft terminator with a little of the cel step left in it, so the gear sits with the rest of the figure
  float ndl = dot(N, uLightDir);
  float soft = smoothstep(-0.22, 0.62, ndl + s.shadow * 0.6);
  float d = mix(soft, lit, 0.3) * mix(0.4, 1.0, gSL);
  vec3 col = diffC * mix(uShadeCol * 0.72, uLightCol, d) * mix(0.55, 1.0, gAO);
  vec3 H = normalize(uLightDir + V); float ndh = max(dot(N, H), 0.0), vdh = max(dot(V, H), 0.0);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
  float k = a * 0.5 + 0.02, nl = max(ndl, 0.0), vis = 0.25 / ((nl * (1.0 - k) + k) * (ndv * (1.0 - k) + k));
  col += uLightCol * min(vec3(8.0), F * ggxD(ndh, a) * vis) * nl * gAO * gSL;
  // the two neon side lights: colour on the flanks, and highlights that slide over polished parts
  col += realLight(N, V, uRimDir, uRimCol, diffC, F0, a, ndv, 0.32) * gAO;
  col += realLight(N, V, uRimDir2, uRimCol2, diffC, F0, a, ndv, 0.32) * gAO;
  // surroundings: blurred for the ambient term, sharper with polish for the reflection
  vec3 R = reflect(-V, N);
  vec3 Fe = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - ndv, 5.0);
  col += diffC * envSample(N, 7.0) * 0.55 * gAO;
  col += envSample(R, rough * 7.5) * Fe * mix(0.45, 1.0, gAO) * (0.55 + 0.45 * d);
  if (gCoat > 0.0) {
    float Fc = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
    col += (envSample(R, 0.6) * Fc * 0.9 + uLightCol * min(6.0, ggxD(ndh, 0.012) * 0.02) * nl) * gCoat;
  }
  // a thin rim so the silhouette still reads against a dark street
  float fr = 1.0 - ndv, rim = smoothstep(0.7, 0.92, fr) * s.rim;
  col += (uRimCol * smoothstep(0.0, 0.5, dot(N, uRimDir)) + uRimCol2 * smoothstep(0.0, 0.5, dot(N, uRimDir2))) * rim * 0.22;
  vec3 bl = uBladePos - vW; float bd = dot(bl, bl);
  col += (diffC + F0) * uBladeCol * uBladeInt * max(dot(N, normalize(bl)), 0.0) / (1.0 + bd * 3.0);
  return col + s.emis;
}
vec3 toonShadeCel(Surf s, vec3 N, vec3 V);
vec3 toonShade(Surf s, vec3 N, vec3 V){
  gSL = selfLit(N);
  if (gReal >= 0.999) return realShade(s, N, V, smoothstep(0.0, 0.075, dot(N, uLightDir) + s.shadow));
  vec3 cel = toonShadeCel(s, N, V);
  if (gReal <= 0.001) return cel;
  return mix(cel, realShade(s, N, V, smoothstep(0.0, 0.075, dot(N, uLightDir) + s.shadow)), gReal);
}
vec3 toonShadeCel(Surf s, vec3 N, vec3 V){
  float ndl = dot(N, uLightDir);
  float lit = smoothstep(0.0, 0.075, ndl + s.shadow);
  if (gLit >= 0.0) lit = gLit;
  lit *= gSL;
  float ndv = max(dot(N, V), 0.0);
  // sheer fabric: skin shows through where the cloth faces the eye and stretches thin
  if (gSheer > 0.0) { float see = pow(ndv, 1.6) * gSheer; s.base = mix(s.base, gSheerSkin * mix(vec3(0.5, 0.38, 0.5), vec3(0.74, 0.6, 0.7), ndv), see); s.skin = max(s.skin, see * 0.6); }
  vec3 shadeMul = mix(uShadeCol, uSkinShade, s.skin);
  vec3 col = mix(mix(s.base * shadeMul, gShadeCol * mix(vec3(1.0), shadeMul, 0.3), gShadeK), s.base * uLightCol, lit);
  // warm scatter band on skin terminator
  float band = lit * (1.0 - lit) * 4.0;
  #ifdef HERO_LIGHT
    // Gently turn the two painted tones over the form. Keep the face's authored light boundary,
    // including the shadow of the fringe. The underside gets reflected colour from the pavement.
    float sky = smoothstep(-0.65, 0.85, N.y);
    float wrap = smoothstep(-0.35, 0.95, ndl);
    float plane = 0.62 * sky + 0.38 * wrap;
    col *= mix(mix(0.84, 1.07, plane), mix(0.929, 1.035, plane), s.skin);
    col += vec3(0.018, 0.013, 0.035) * (1.0 - sky) * (1.0 - lit) * gSL;
    col *= mix(vec3(1.0), vec3(1.02, 0.974, 0.972), s.skin * (1.0 - wrap));
    col += s.skin * band * vec3(0.069, 0.009, 0.016);
  #else
  col += s.skin * band * vec3(0.13, 0.022, 0.03);
  #endif
  if (gMetal > 0.0) {
    // view-space normal -> painted metal bands (bright sky band, dark horizon, warm bounce)
    vec3 up = normalize(vec3(0.0, 1.0, 0.0) - V * V.y + 1e-4), rt = cross(up, V);
    float my = dot(N, up), mx = dot(N, rt);
    float bandM = smoothstep(0.1, 0.42, my) * (1.0 - smoothstep(0.62, 0.8, my)) + smoothstep(-0.2, -0.55, my) * 0.45;
    float glint = smoothstep(0.985, 0.995, 1.0 - length(vec2(mx + 0.32, my - 0.5)) * 0.35);
    vec3 mc = s.base * (0.42 + 1.05 * bandM) + vec3(1.0, 0.95, 0.85) * glint * 0.8;
    col = mix(col, mc * mix(vec3(0.72), vec3(1.0), lit), gMetal);
  }
  // stylised specular
  vec3 H = normalize(uLightDir + V);
  float ndh = max(dot(N, H), 0.0);
  float spw = pow(ndh, s.gloss);
  #ifdef HERO_LIGHT
    // A broad, low lobe below the graphic highlight lets the light travel across dark leather as she turns.
    // Widen the transition on tiny highlights so they do not wink on and off between frames.
    float sw = clamp(fwidth(spw) * 0.55, 0.085, 0.42);
    float flash = smoothstep(0.55 - sw, 0.55 + sw, spw);
    float sp = mix(0.56 * flash + 0.40 * spw, 0.66 * spw, max(gSoftSpec, s.skin)) * s.spec;
    col += sp * mix(vec3(0.94, 0.91, 1.0), s.base, 0.28) * (0.22 + 0.78 * lit);
  #else
  float sp = mix(smoothstep(0.5, 0.56, spw), spw * spw * (3.0 - 2.0 * spw) * 0.7, gSoftSpec) * s.spec;
  col += sp * mix(vec3(1.0), s.base + 0.35, 0.35) * (0.35 + 0.65 * lit);
  #endif
  // glossy parts catch the street: signs and lamps slide over patent leather, lacquer and metal (kept soft: this is cel shading)
  float glossy = smoothstep(0.22, 0.6, s.spec);
  if (glossy > 0.0) {
    vec3 R = reflect(-V, N);
    vec3 env = envSample(R, mix(4.6, 2.8, smoothstep(40.0, 90.0, s.gloss)));
    col += env * glossy * (0.3 + 0.7 * pow(1.0 - ndv, 2.0)) * mix(0.3, 0.46, gMetal) * (0.5 + 0.5 * lit);
  }
  // neon rim lights
  float fr = 1.0 - max(dot(N, V), 0.0);
  #ifdef HERO_LIGHT
    // The lights on either side of the street have a soft skirt and a thin core. Pale surfaces
    // reflect their colour without blowing out; dark hair keeps a longer feathered edge.
    vec3 sides = uRimCol * smoothstep(0.0, 0.78, dot(N, uRimDir))
               + uRimCol2 * smoothstep(0.0, 0.78, dot(N, uRimDir2));
    float pale = smoothstep(0.22, 0.86, dot(s.base, vec3(0.30, 0.58, 0.12)));
    float feather = smoothstep(0.23, 0.9, fr);
    float edge = smoothstep(0.69, 0.91, fr);
    col += sides * (0.145 * feather + 0.29 * edge) * s.rim * (1.0 - 0.69 * pale);
    vec3 bl = uBladePos - vW;
    float power = uBladeInt * max(dot(N, normalize(bl)), 0.0) / (1.0 + dot(bl, bl) * 3.0);
    col += s.base * uBladeCol * power / (1.0 + power * (0.42 + 1.9 * pale)) * (1.0 - 0.54 * s.skin);
  #else
  float rim = smoothstep(0.66, 0.86, fr) * s.rim;
  col += uRimCol * rim * smoothstep(0.0, 0.5, dot(N, uRimDir)) * 0.5;
  col += uRimCol2 * rim * smoothstep(0.0, 0.5, dot(N, uRimDir2)) * 0.5;
  // glow from the blade
  vec3 bl = uBladePos - vW; float bd = dot(bl, bl);
  col += s.base * uBladeCol * uBladeInt * max(dot(N, normalize(bl)), 0.0) / (1.0 + bd * 3.0) * (1.0 - 0.5 * s.skin);      // (bare skin beside the blade would burn out to white)
  #endif
  col += s.emis;
  return col;
}
vec3 finish(vec3 col){
  if(uStrikeLamp[0].w+uStrikeLamp[1].w>0.)
    col+=(.21+.39*min(col,vec3(1.)))*impactReflection(vW,normalize(vN),normalize(cameraPosition-vW),.27);
  if (uFlash.a>0. && min(min(uFlash.r,uFlash.g),uFlash.b)>.99) {
    float silhouette=1.-abs(dot(normalize(vN),normalize(cameraPosition-vW)));
    col+=uFlash.a*(.23*col+vec3(.87,.80,1.)*(.23+.49*silhouette*silhouette));
  } else col = mix(col, uFlash.rgb, uFlash.a);
  float dist = length(cameraPosition - vW);
  float fog = 1.0 - exp(-uFogDensity * dist);
  col = mix(col, uFogCol, fog);
  return col;
}
void dissolveClip(){
  if (uDissolve > 0.0) {
    float n = vnoise3(vBind * 38.0) * 0.75 + vnoise3(vBind * 90.0) * 0.25;
    if (n < uDissolve) discard;
  }
}
vec3 dissolveEdge(vec3 col){
  if (uDissolve > 0.0) {
    float n = vnoise3(vBind * 38.0) * 0.75 + vnoise3(vBind * 90.0) * 0.25;
    col += vec3(3.0, 1.2, 4.0) * (1.0 - smoothstep(uDissolve, uDissolve + 0.07, n));
  }
  return col;
}
`;

function baseUniforms(extra) {
  const u = {};
  for (const k in GU) u[k] = GU[k];
  u.uOutlineW = { value: 0.0016 };
  u.uFlash = { value: new THREE.Vector4(1, 1, 1, 0) };
  u.uDissolve = { value: 0 };
  u.uGhost = { value: 0 };
  if (extra) for (const k in extra) u[k] = extra[k];
  return u;
}

// the outline and ground-shadow materials of every toon set: the mirror pass leaves them out (see main.js: a blurred
// reflection in wet ground needs neither, and each is a full extra draw of the character)
export const TOON_AUX = new Set();
const aux = (m) => { TOON_AUX.add(m); m.addEventListener('dispose', () => TOON_AUX.delete(m)); return m; };
// surfGLSL must define: Surf surface(vec3 p, vec3 N)  (p = bind-space position)
// returns { main, outline, shadow, uniforms }
export function makeToonSet(surfGLSL, opt = {}) {
  const uniforms = baseUniforms(opt.uniforms);
  const defines = Object.assign({}, opt.defines || {});
  const vertexShader = opt.vertexDeform ? toonVertex(opt.vertexDeform) : TOON_VERT;
  // New faces, hair, hands and fitted outfits identify themselves through their controls.
  // Accessories can opt in. Legacy materials keep their original light response.
  if (opt.hero || uniforms.uFaceManual || uniforms.uHairSilk || uniforms.uBare || uniforms.C_DENIM) defines.HERO_LIGHT = 1;
  if (opt.aData) defines.USE_ADATA = 1;
  if (opt.post) defines.HAS_POST = 1;
  if (opt.sNormal) defines.USE_SNORMAL = 1;
  const mainDefines = opt.bump ? Object.assign({ USE_BUMP: 1 }, defines) : defines;   // (the outline and shadow passes have no use for it)
  const side = opt.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
  const common = { skinning: !!opt.skinning, extensions: { derivatives: true } };
  const main = new THREE.ShaderMaterial(Object.assign({
    uniforms, defines: mainDefines, side,
    vertexShader,
    fragmentShader: TOON_FRAG_HEAD + surfGLSL + /* glsl */`
void main(){
  dissolveClip();
  vec3 N = normalize(vN);
  #ifdef DOUBLE_SIDED_N
    if (!gl_FrontFacing) N = -N;
  #endif
  vec3 V = normalize(cameraPosition - vW);
  Surf s = surface(vBind, N);
  if (gClip > 0.75) discard;
  #ifdef USE_BUMP
    N = bumpNormal(N, gH);
  #endif
  vec3 col = toonShade(s, N, V);
  #ifdef HAS_POST
    col = surfacePost(col, vBind, N, V);
  #endif
  col = dissolveEdge(col);
  if (uGhost > 0.0) {
    float fr = 1.0 - max(dot(N, V), 0.0);
    col = mix(col, vec3(1.6, 0.9, 3.0) * (0.35 + fr * 1.4), uGhost);
  }
  gl_FragColor = vec4(finish(col), 1.0);
}`,
  }, common));
  if (opt.doubleSide) main.defines.DOUBLE_SIDED_N = 1;
  let outline = null;
  if (opt.outline !== false) {
    outline = new THREE.ShaderMaterial(Object.assign({
      uniforms, defines: Object.assign({ OUTLINE: 1 }, defines), side: THREE.BackSide,
      vertexShader,
      fragmentShader: TOON_FRAG_HEAD + surfGLSL + /* glsl */`
void main(){
  dissolveClip();
  Surf s = surface(vBind, normalize(vN));
  if (gClip > 0.25) discard;
  vec3 col = mix(s.base * s.base * vec3(0.34, 0.2, 0.3), vec3(0.03, 0.02, 0.06), 0.45);
  col = mix(col, s.base * vec3(0.5, 0.26, 0.3), s.skin * 0.75);
  col = mix(col, gLine, gLineK);
  if (uGhost > 0.0) discard;
  gl_FragColor = vec4(finish(col), 1.0);
}`,
    }, common));
  }
  let shadow = null;
  if (opt.shadow !== false) {
    shadow = new THREE.ShaderMaterial(Object.assign({
      uniforms, defines: Object.assign({ SHADOWPASS: 1 }, defines),
      vertexShader,
      fragmentShader: /* glsl */`
precision highp float;
uniform float uShadowAlpha; uniform float uDissolve; uniform float uGhost;
varying float vH;
void main(){
  if (uGhost > 0.0) discard;
  gl_FragColor = vec4(0.01, 0.0, 0.04, uShadowAlpha * (1.0 - uDissolve));
}`,
      transparent: true, depthWrite: false,
      stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    }, common));
  }
  if (outline) aux(outline);
  if (shadow) aux(shadow);
  return { main, outline, shadow, uniforms };
}

// simple solid toon material set for rigid parts
export function solidSurf({ color = [1, 1, 1], spec = 0.0, gloss = 40, emis = [0, 0, 0], rim = 1, skin = 0, shadow = 0 }) {
  const v3 = (c) => `vec3(${c.map((x) => (+x).toFixed(4)).join(',')})`;
  return /* glsl */`
Surf surface(vec3 p, vec3 N){
  Surf s; s.base = ${v3(color)}; s.skin = ${(+skin).toFixed(3)}; s.spec = ${(+spec).toFixed(3)}; s.gloss = ${(+gloss).toFixed(2)};
  s.emis = ${v3(emis)}; s.rim = ${(+rim).toFixed(3)}; s.shadow = ${(+shadow).toFixed(3)};
  return s;
}`;
}

// Attach [main, outline, shadow] as multi-material groups on a geometry
export function applyToonSet(geometry, set) {
  const mats = [set.main];
  if (set.outline) mats.push(set.outline);
  if (set.shadow) mats.push(set.shadow);
  geometry.clearGroups();
  const n = geometry.index ? geometry.index.count : geometry.attributes.position.count;
  mats.forEach((m, i) => geometry.addGroup(0, n, i));
  return mats;
}
