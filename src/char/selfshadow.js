// Her own shadow on herself. A toon figure lit only by its normals has no depth: hair lies on the shoulders without touching them,
// an arm crosses the body and leaves no mark. So once a frame she is drawn alone, from the key light, into a small depth map fitted
// round her, and every toon material looks itself up in it (toon.js selfLit). The front of the face opts out — its shadows are
// drawn by hand (heroine_head.js) and stay clean.
// The pass uses the scene itself with a camera that only sees one layer: her meshes are put on that layer (and given a depth-only
// material for the pass), so nothing else is drawn and nothing has to be moved.
import { GU } from './toon.js';

const LAYER = 5, R = 1.38, FAR = 6.5;
const PACK = 'vec4 packD(float v){ vec4 r = fract(v * vec4(1.0, 255.0, 65025.0, 16581375.0)); r -= r.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); return r; }';
const depthMat = (skinning) => new THREE.ShaderMaterial({
  skinning, side: THREE.DoubleSide,
  vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ngl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }',
  fragmentShader: `precision highp float;\n${PACK}\nvoid main(){ gl_FragColor = packD(gl_FragCoord.z); }`,
});

export class SelfShadow {
  constructor(renderer, size = 1024) {
    this.r = renderer; this.size = size;
    this.rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
    this.cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.5, FAR);
    this.cam.layers.set(LAYER);
    this.mat = [depthMat(false), depthMat(true)];
    this.m = new THREE.Matrix4(); this.list = []; this.owner = null; this.kids = -1; this.cc = new THREE.Color();
    GU.uSelfMap.value = this.rt.texture; GU.uSelfTexel.value = 1 / size;
  }
  // whatever of hers is drawn with a toon set casts (body, head, hair, hands, gear, cloth); her blade of light does not
  collect(h) {
    for (const o of this.list) o.layers.disable(LAYER);
    this.owner = h; this.list.length = 0; this.kids = 0;
    h.group.traverse((o) => { this.kids++; if (!o.isMesh) return; const m = o.material; if (Array.isArray(m) && m[0] && m[0].uniforms && m[0].uniforms.uOutlineW) { o.layers.enable(LAYER); this.list.push(o); } });
  }
  // center: the middle of her (world); draws the map and tells the materials where it is
  render(scene, h, center) {
    let n = 0; h.group.traverse(() => { n++; });
    if (this.owner !== h || n !== this.kids) this.collect(h);
    const cam = this.cam, r = this.r;
    cam.position.copy(center).addScaledVector(GU.uLightDir.value, 3.4); cam.up.set(0, 1, 0); cam.lookAt(center); cam.updateMatrixWorld(true);
    for (const o of this.list) { o._sm = o.material; o.material = this.mat[o.isSkinnedMesh ? 1 : 0]; }
    const prev = r.getRenderTarget(), ca = r.getClearAlpha(), bg = scene.background, au = scene.autoUpdate; r.getClearColor(this.cc);
    scene.background = null; scene.autoUpdate = false;
    r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 1); r.clear(true, true, false);
    r.render(scene, cam);
    r.setRenderTarget(prev); r.setClearColor(this.cc, ca); scene.background = bg; scene.autoUpdate = au;
    for (const o of this.list) { o.material = o._sm; o._sm = null; }
    this.m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    GU.uSelfMat.value.copy(this.m); GU.uSelfOn.value = 1;
  }
  off() { GU.uSelfOn.value = 0; }
  dispose() { this.rt.dispose(); for (const m of this.mat) m.dispose(); GU.uSelfOn.value = 0; }
}
