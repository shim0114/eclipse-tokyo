// HDR render pipeline: scene (MSAA) -> bloom chain of four to six radii (the bright pass has a shoulder, so no pixel feeds the glow more than a
// sign does; the narrow radii are weighted down and the wide ones up and saturated: the long coloured tail of a neon glow comes from AREA —
// signs, screens — while point sources such as a parry glint or a spark keep a small halo), + a horizontal streak off the brightest lights,
// + halation (the warm fringe film gives a very bright light) -> composite (tone, grade,
// vignette, edge fringe, CA, radial blur, impact frames, speed lines)
// -> optional final pass (FXAA on the display-referred image + detail sharpening where there is no edge to smooth).
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function fsMat(frag, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
}

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const gl2 = renderer.capabilities.isWebGL2;
    const ext = (n) => renderer.extensions.get(n);
    this.gl2 = gl2;
    this.hdr = gl2 ? !!(ext('EXT_color_buffer_float') || ext('EXT_color_buffer_half_float')) : !!(ext('OES_texture_half_float') && ext('EXT_color_buffer_half_float') && ext('OES_texture_half_float_linear'));
    this.type = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.msaa = 4; this.samples = gl2 ? 4 : 0;   // MSAA needs WebGL2; setQuality() changes the count
    this.fxaa = false; this.sharp = 0;
    this.scale = 1;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.quad);
    this.levels = 6;
    this.u = {
      tScene: { value: null }, tBloom: { value: null },
      uBloom: { value: 0.95 }, uVignette: { value: 0.42 }, uCA: { value: 0.0 }, uRadial: { value: 0.0 },
      uFade: { value: new THREE.Vector4(0, 0, 0, 0) }, uImpact: { value: 0 }, uSat: { value: 1.08 }, uTime: { value: 0 },
      uDash: { value: new THREE.Vector2() }, uSpeed: { value: 0 }, uGrain: { value: 0.035 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uAspect: { value: 1 },
      // Transverse travel, receding travel, contact energy (negative for a parry), contact age.
      uFlow: { value: new THREE.Vector4(0,0,0,0) },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uExposure: { value: 1.0 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
      uMono: { value: 0 }, uGrainK: { value: 1 },
      // look: tStreak/uStreak anamorphic streak, uGrade filmic grade (teal shadows, warm highlights), uEdgeCA colour fringe towards the corners
      tStreak: { value: null }, uStreak: { value: 0 }, uGrade: { value: 0.6 }, uEdgeCA: { value: 0.0022 },
      // neon: the bloom radii are weighted from uBloomTight (the narrowest: the halo of small things) to uBloomWide (the widest: the haze
      // only large bright areas can fill); 1 and 1 = a plain sum. uBloomSat saturates the tail, uBloomTint colours the whole glow,
      // tHalo/uHalation is the tight warm fringe round the very brightest lights
      uBloomTight: { value: 1.0 }, uBloomWide: { value: 1.0 }, uBloomSat: { value: 1.0 }, uBloomTint: { value: new THREE.Vector3(1, 1, 1) }, tHalo: { value: null }, uHalation: { value: 0 },
      // uBloomCap: the most any one pixel may feed into the glow (the shoulder of the bright pass); low = point sources stay small
      uBloomCap: { value: 0.75 },
    };
    this.look = 1;       // 1 full (high, ultra), 0.6 medium, 0 low: set by setQuality
    this.mBright = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tScene; uniform float uThr, uCap;
      void main(){ vec3 c = texture2D(tScene, vUv).rgb; c = min(c, vec3(12.0));
        float l = max(c.r, max(c.g, c.b)); float k = max(l - uThr, 0.0); k = k * k / (k + 0.25);
        // shoulder: however bright the pixel, it feeds the glow at most uCap. A point source (glint, spark, bolt) then glows like a
        // small lamp, and only AREA (signs, screens) builds the wide tail, because area is what the blur adds up
        k = k / (1.0 + k / uCap);
        gl_FragColor = vec4(c * (k / max(l, 1e-4)), 1.0); }`, { tScene: { value: null }, uThr: { value: this.hdr ? 1.0 : 0.8 }, uCap: { value: 0.75 } });
    this.mDown = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main(){ vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
        + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
        gl_FragColor = vec4(c * 0.25, 1.0); }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel; uniform float uW, uSat, uA;
      void main(){ vec2 d = uTexel;
        vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
        c += (texture2D(tSrc, vUv + vec2(d.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(d.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, d.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, d.y)).rgb) * 2.0;
        c += texture2D(tSrc, vUv + d).rgb + texture2D(tSrc, vUv - d).rgb + texture2D(tSrc, vUv + vec2(d.x, -d.y)).rgb + texture2D(tSrc, vUv + vec2(-d.x, d.y)).rgb;
        c *= uW / 16.0; float l = dot(c, vec3(0.299, 0.587, 0.114)); c = max(mix(vec3(l), c, uSat), 0.0);
        gl_FragColor = vec4(c + texture2D(tAdd, vUv).rgb * uA, 1.0); }`, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 }, uSat: { value: 1 }, uA: { value: 1 } });
    this.mStreak = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel;
      void main(){ vec3 c = vec3(0.0); float ws = 0.0;
        for (int i = -8; i <= 8; i++) { float fi = float(i), w = exp(-fi * fi * 0.04); c += texture2D(tSrc, vUv + vec2(fi * uTexel.x * 2.6, 0.0)).rgb * w; ws += w; }
        gl_FragColor = vec4(c / ws, 1.0); }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mComp = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv;
      uniform sampler2D tScene, tBloom, tStreak, tHalo; uniform float uBloom, uVignette, uCA, uRadial, uImpact, uSat, uTime, uSpeed, uGrain, uGrainK, uAspect, uExposure, uMono, uStreak, uGrade, uEdgeCA, uHalation;
      uniform vec4 uFade, uFlash, uFlow; uniform vec3 uTint, uBloomTint; uniform vec2 uCenter, uDash;
      float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      vec3 sampleScene(vec2 uv){
        vec2 d = uv - uCenter;
        float radius=length(d*vec2(min(1.5,uAspect),1.));
        float beat=abs(uFlow.z);
        // A pressure wave crosses the *scenery* at the instant of a hit.
        // The rise is much faster than the trailing falloff.
        float crest=radius-.065-.87*uFlow.w;
        float refractK=beat*smoothstep(-.19,-.025,crest)*(1.-smoothstep(-.025,.04,crest));
        uv-=d*refractK*.062;
        float travel=dot(uFlow.xy,uFlow.xy);
        #ifdef EDGE_CA
          bool sweep=travel>.008 || beat>.135;
        #else
          bool sweep=travel>.18;
        #endif
        if (uRadial > 0.001 || sweep) {
          // Direction comes from motion along and across the street, so a
          // lateral dodge carries neon signs sideways instead of zooming in.
          float stretch = smoothstep(.15,.55,radius);
          vec2 track=vec2(uFlow.x*.070/max(.85,uAspect),0.) + d*uFlow.y*.078;
          vec2 delta=(track+d*(uRadial*.18+beat*.047))*stretch;
          vec3 lead=texture2D(tScene,uv).rgb;
          if (stretch<.003) return lead;
          // A crisp leading edge and a longer, dimmer tail, with the light
          // sources themselves pulling colour along the direction of travel.
          vec3 acc=lead*3.;
          for(int i=1;i<=5;i++){
            float t=float(i)*.2;
            acc+=texture2D(tScene,uv-delta*t).rgb*(1.6-t);
          }
          return acc*.125;
        }
        if (uCA > 0.0005) {
          float r2 = dot(d, d);
          // Reserve the central third for blade silhouettes and cue lights.
          vec2 o = d * min(.019,uCA) * (.07 + r2*.88);
          return vec3(texture2D(tScene, uv + o).r, texture2D(tScene, uv).g, texture2D(tScene, uv - o).b);
        }
        #ifdef EDGE_CA
          // a lens is only soft in its corners: the fringe grows with the fourth power of the radius
          float e2 = dot(d, d); vec2 eo = d * (uEdgeCA * e2 * e2 * 16.0);
          return vec3(texture2D(tScene, uv + eo).r, texture2D(tScene, uv).g, texture2D(tScene, uv - eo).b);
        #else
          return texture2D(tScene, uv).rgb;
        #endif
      }
      void main(){
        vec3 col = sampleScene(vUv);
        vec3 glow = texture2D(tBloom, vUv).rgb * (uBloom * uBloomTint);
        #ifdef EDGE_CA
          glow += texture2D(tStreak, vUv).rgb * (uStreak * vec3(0.5, 0.72, 1.0));
          vec3 hl = texture2D(tHalo, vUv).rgb; glow += (hl * 0.3 + dot(hl, vec3(0.34)) * vec3(1.0, 0.3, 0.12)) * uHalation;
        #endif
        // Many overlapping sparks can exhaust the entire range even when the bright pass is capped.
        // Compress the sum by its peak so coloured glows keep their hue and the underlying action stays visible.
        col += glow / (1.0 + 0.82 * max(glow.r, max(glow.g, glow.b)));
        col *= uExposure * uTint;
        // Match the slope of the mid-tones at the start of the shoulder. Even a bright sign
        // remains below display white until the final colour grade.
        vec3 x = max(col - 0.815, 0.0);
        col = min(col, 0.815) + x / (1.0 + x * 5.41);
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(vec3(l), col, mix(uSat, 1.0, smoothstep(0.78, 0.98, l)));
        // Cool shadows, a warm key, then return to neutral for the white parry signal.
        vec3 gr = mix(vec3(0.93, 0.99, 1.13), vec3(1.05, 1.0, 0.955), smoothstep(0.07, 0.72, l));
        gr = mix(gr, vec3(1.0), smoothstep(0.82, 1.0, l));
        vec3 gc = col * gr, cs = clamp(gc, 0.0, 1.0);
        col = mix(col, mix(gc, cs * cs * (3.0 - 2.0 * cs) + (gc - cs), 0.3), uGrade);
        col = mix(col, vec3(l) * vec3(0.92, 0.9, 1.08), uMono);
        vec2 q = vUv - 0.5; q.x *= uAspect;
        float r = length(q);
        col *= 1.0 - uVignette * smoothstep(0.32, 1.08, r) * (0.8 + 0.2 * smoothstep(0.5, 1.0, r));
        // Each filament stays in its own angular lane and travels to
        // the frame edge. A lateral dash moves the vanishing point.
        float speed=max(uSpeed,uDash.x);
        vec2 film=2.*vUv-1.;
        float edge=max(abs(film.x),abs(film.y));
        if (speed>.035 && edge>.43) {
          float hit=abs(uFlow.z);
          vec2 origin=mix(vec2(.5,.487),uCenter,min(1.,hit*2.));
          vec2 ray=(vUv-origin)*vec2(uAspect,1.)+vec2(uFlow.x*.53*uAspect,0.);
          float lane=(atan(ray.y,ray.x)+3.14159265)*66.20846;
          float id=floor(lane);
          float n=hash(vec2(id,7.15)), seed=hash(vec2(id,26.7));
          float phase=fract(seed+uTime*(1.85+n*1.9));
          float run=(edge-.43)/.57;
          if (uFlow.y<-.08) run=1.-run;
          float head=phase*1.62-.06;
          float len=.19+n*.58;
          float feather=smoothstep(head-len,head,run)*(1.-smoothstep(head,head+.058,run));
          float width=abs(fract(lane)-.5)/(.031+.16*seed);
          float thread=1./(1.+width*width);
          vec3 ink=mix(vec3(.31,.73,1.),vec3(.93,.66,1.),seed);
          ink=mix(ink,vec3(1.,.74,.36),clamp(-2.5*uFlow.z,0.,1.));
          float amount=speed*smoothstep(.43,.91,edge)*smoothstep(.17,.47,length(ray));
          // The outer accent sweeps with each contact instead of flashing
          // the whole image. Keep streaks out of the lock-on region.
          float fan=hit*smoothstep(.43,.92,n)*(1.-smoothstep(.05,.41,abs(run-uFlow.w*1.8)));
          col*=1.-.19*amount;
          col+=ink*amount*thread*(feather*(.37+.80*n)+fan);
        }
        // Negative values are a short cel exposure for Kaguya's blade.
        // Deepen shadow, hold local hue and pick out the bright edge.
        if (uImpact < -.001) {
          float light=smoothstep(.25,.49,l),fire=smoothstep(.68,.98,l);
          vec3 ink=mix(vec3(.017,.013,.079),vec3(.294,.304,.619),light);
          ink=mix(ink,vec3(.96,.884,.791),fire);
          col=mix(col,ink*.51+col*(.36+.17*light),-uImpact);
        } else if (uImpact > 0.001) {
          float bw = smoothstep(0.3, 0.36, l);
          vec3 inv = mix(vec3(0.96, 0.94, 1.0), vec3(0.03, 0.0, 0.08), bw);
          col = mix(col, inv, uImpact);
        }
        // film grain; when the final pass follows, only a dither stays here and the grain goes on after the sharpening
        col += (hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.0) - 0.5) * uGrain * uGrainK;
        col = mix(col, uFlash.rgb, uFlash.a);
        col = mix(col, uFade.rgb, uFade.a);
        gl_FragColor = vec4(col, 1.0);
      }`, this.u);
    // Final pass. MSAA resolves the HDR buffer before tone mapping, so very bright edges (signs, lamps, the blade) keep their
    // stair-steps; FXAA works on the finished image and removes exactly those. Where the neighbourhood holds no edge, the
    // same five taps drive a small unsharp term instead, so textures and line work come out crisper, not softer.
    this.mFinal = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uSharp, uGrain, uTime; uniform vec4 uFade, uFlash;
      float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        const vec3 LW = vec3(0.299, 0.587, 0.114);
        vec3 M = texture2D(tSrc, vUv).rgb;
        vec3 NW = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb, NE = texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb;
        vec3 SW = texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb, SE = texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
        float lM = dot(M, LW), lNW = dot(NW, LW), lNE = dot(NE, LW), lSW = dot(SW, LW), lSE = dot(SE, LW);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        // direction along the edge = perpendicular to the luminance gradient
        vec2 dir = vec2((lSW + lSE) - (lNW + lNE), (lNW + lSW) - (lNE + lSE));
        float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + red), -8.0, 8.0) * uTexel;
        vec3 A = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
        vec3 B = A * 0.5 + 0.25 * (texture2D(tSrc, vUv - dir * 0.5).rgb + texture2D(tSrc, vUv + dir * 0.5).rgb);
        float lB = dot(B, LW);
        vec3 col = (lB < lMin || lB > lMax) ? A : B;
        // Diagonal hairs and iris lines are thinner than the FXAA footprint. Hold on to the
        // centre sample and skip smoothing in low-contrast areas where it only smears the texture.
        col = mix(M, col, 0.82 * smoothstep(0.025, 0.15, lMax - lMin));
        vec3 detail = M - 0.25 * (NW + NE + SW + SE);
        col += detail * uSharp * (1.0 - smoothstep(0.05, 0.2, lMax - lMin));
        col += (hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 91.0) - 0.5) * uGrain * 0.88 * (1.0 - uFade.a) * (1.0 - uFlash.a);
        gl_FragColor = vec4(col, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSharp: { value: 0 }, uGrain: this.u.uGrain, uTime: this.u.uTime, uFade: this.u.uFade, uFlash: this.u.uFlash });
    // Portrait focus (the lobby, the viewer). Everything but her is drawn first, at half size, and thrown out of focus by a disc
    // blur that lets bright points open into round lights; then she is drawn over it, sharp. Two layers instead of a depth
    // buffer: her outline stays as clean as the multisampling makes it, and the street behind costs a quarter of the pixels.
    // portrait = { blur: radius in pixels of a 1080-line picture (0 = off), split(k): 0 hide her, 1 hide all but her, 2 as it was }
    this.portrait = null;
    this.mBokeh = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel, uStart; uniform float uR, uGain;
      #ifndef BOKEH_TAPS
        #define BOKEH_TAPS 22
      #endif
      void main(){
        vec3 acc = vec3(0.0); float ws = 0.0;
        // Rotate by the golden angle after each tap. A tiny spark behind the figure should
        // open to a disc of light without becoming an overexposed patch of the street.
        vec2 dir = uStart * uR;
        for (int i = 0; i < BOKEH_TAPS; i++) {
          float r = sqrt((float(i) + 0.5) / float(BOKEH_TAPS));
          vec3 c = texture2D(tSrc, vUv + dir * r * uTexel).rgb;
          float w = 1.0 + uGain * min(2.5, dot(c, vec3(0.299, 0.587, 0.114)));
          acc += c * w; ws += w;
          dir = mat2(-0.737369, 0.675490, -0.675490, -0.737369) * dir;
        }
        gl_FragColor = vec4(acc / ws, 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uR: { value: 6 }, uStart: { value: new THREE.Vector2() }, uGain: { value: 1.5 } });
    this.mBlit = fsMat(/* glsl */`
      precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform float uDim, uFocus;
      void main(){
        vec3 street = texture2D(tSrc, vUv).rgb;
        // Separate the warm skin from the cool, soft background in the same pass that lays
        // down the street. Fade with the lens so leaving the lobby never produces a brightness cut.
        float peak = max(street.r, max(street.g, street.b));
        vec3 defocused = street * vec3(0.79, 0.83, 0.91) / (1.0 + 0.38 * max(peak - 1.3, 0.0));
        gl_FragColor = vec4(mix(street, defocused, uFocus) * uDim, 1.0);
      }`, { tSrc: { value: null }, uDim: { value: 1 }, uFocus: { value: 0 } });
    this.mBlit.depthTest = false; this.mBlit.depthWrite = false;
    this.w = 0; this.h = 0;
    this.blooms = [];
    this.sceneRT = null; this.bgRT = null; this.bgA = null; this.bgB = null;
  }
  // the half-size targets of the portrait focus are made when it is first used, and again when the picture changes size
  _bgTargets() {
    const W = Math.max(4, this.w >> 1), H = Math.max(4, this.h >> 1);
    if (this.bgRT && this.bgRT.width === W && this.bgRT.height === H) return;
    for (const t of [this.bgRT, this.bgA, this.bgB]) if (t) t.dispose();
    const o = { format: THREE.RGBAFormat, type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.bgRT = new THREE.WebGLRenderTarget(W, H, Object.assign({ depthBuffer: true, stencilBuffer: true }, o));
    this.bgA = new THREE.WebGLRenderTarget(W, H, Object.assign({ depthBuffer: false, stencilBuffer: false }, o));
    this.bgB = new THREE.WebGLRenderTarget(W, H, Object.assign({ depthBuffer: false, stencilBuffer: false }, o));
  }
  // q: a preset from QUAL in main.js — { msaa: samples (WebGL2), fxaa: true | 'gl1' (only when MSAA is unavailable) | false, sharp: 0..0.4 }
  setQuality(q) {
    const msaa = q.msaa !== undefined ? q.msaa : 4;
    const samples = this.gl2 ? Math.min(msaa, this.r.capabilities.maxSamples || 4) : 0;
    const fxaa = q.fxaa === true || (q.fxaa === 'gl1' && !this.gl2);
    const look = q.fxaa === true ? 1 : (q.refl > 0 ? 0.6 : 0);
    const levels = look === 1 ? 6 : look > 0 ? 5 : 4;
    if (samples !== this.samples || fxaa !== this.fxaa || levels !== this.levels) {
      this.samples = samples; this.fxaa = fxaa; this.levels = levels;
      this.w = 0; if (this.cssW) this.setSize(this.cssW, this.cssH, this.pr);
    }
    this.sharp = fxaa ? (q.sharp || 0) : 0;
    // the look passes follow the preset: everything on high and ultra, a lighter streak on medium, none on low
    if (look !== this.look || !this.lookSet) {
      this.look = look; this.lookSet = true;
      this.mComp.defines = look > 0 ? { EDGE_CA: 1 } : {}; this.mComp.needsUpdate = true;
      this.mBokeh.defines = { BOKEH_TAPS: look === 1 ? 22 : 15 }; this.mBokeh.needsUpdate = true;
    }
    this.u.uStreak.value = 0.34 * look; this.u.uGrade.value = look > 0 ? 0.58 : 0.46;
    this.bloomBase = look > 0 ? 1.19 : 1.10; this.u.uBloom.value = this.bloomBase;
    this.u.uBloomCap.value = 0.64; this.u.uBloomTight.value = look > 0 ? 0.44 : 0.68;
    this.u.uBloomWide.value = 0.88 + 1.10 * look; this.u.uBloomSat.value = 1.0 + 0.17 * look;
    this.u.uHalation.value = 0.12 * look; this.u.uEdgeCA.value = 0.00115; this.u.uGrain.value = look > 0 ? 0.014 : 0.009;
  }
  setSize(w, h, pixelRatio) {
    this.cssW = w; this.cssH = h; this.pr = pixelRatio;
    const W = Math.max(8, Math.floor(w * pixelRatio * this.scale)), H = Math.max(8, Math.floor(h * pixelRatio * this.scale));
    if (W === this.w && H === this.h) return;
    this.w = W; this.h = H;
    if (this.sceneRT) this.sceneRT.dispose();
    const opt = { format: THREE.RGBAFormat, type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: true, depthBuffer: true };
    if (this.gl2 && this.samples > 0) { this.sceneRT = new THREE.WebGLMultisampleRenderTarget(W, H, opt); this.sceneRT.samples = this.samples; }
    else this.sceneRT = new THREE.WebGLRenderTarget(W, H, opt);
    if (this.ldrRT) { this.ldrRT.dispose(); this.ldrRT = null; }
    if (this.fxaa) this.ldrRT = new THREE.WebGLRenderTarget(W, H, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false });
    for (const b of this.blooms) { b.a.dispose(); if (b.b) b.b.dispose(); }
    this.blooms = [];
    if (this.streakRT) { this.streakRT.dispose(); this.streakRT = null; }
    let bw = W >> 1, bh = H >> 1;
    for (let i = 0; i < this.levels; i++) {
      const o2 = { format: THREE.RGBAFormat, type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
      this.blooms.push({ a: new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), o2), b: new THREE.WebGLRenderTarget(Math.max(2, bw), Math.max(2, bh), o2), w: Math.max(2, bw), h: Math.max(2, bh) });
      bw >>= 1; bh >>= 1;
    }
    { const b = this.blooms[2]; this.streakRT = new THREE.WebGLRenderTarget(b.w, b.h, { format: THREE.RGBAFormat, type: this.type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }); }
    this.u.uAspect.value = w / h;
  }
  setScale(s) { if (Math.abs(s - this.scale) < 0.01) return; this.scale = s; this.w = 0; this.setSize(this.cssW, this.cssH, this.pr); }
  _pass(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.fsScene, this.cam);
  }
  render(scene, camera, time) {
    const r = this.r;
    this.u.uTime.value = time;
    const P = this.portrait;
    // (a portrait takes less glow than a fight: on a long lens, close, her white plates would burn out)
    if (this.bloomBase) this.u.uBloom.value = this.bloomBase * (P && P.blur > 0.05 ? 1 - 0.24 * Math.min(1, P.blur / 12) : 1);
    if (P && P.blur > 0.05 && P.split) {
      this._bgTargets();
      const bw = this.bgRT.width, bh = this.bgRT.height, R = P.blur * (this.h / 1080) * 0.5;      // (in pixels of the half-size picture)
      P.split(0);
      r.setRenderTarget(this.bgRT); r.clear(true, true, true); r.render(scene, camera);
      const k = this.mBokeh.uniforms; k.uTexel.value.set(1 / bw, 1 / bh); k.uGain.value = P.gain !== undefined ? P.gain : 1.5;
      k.tSrc.value = this.bgRT.texture; k.uR.value = R; k.uStart.value.set(1, 0); this._pass(this.mBokeh, this.bgA);
      k.tSrc.value = this.bgA.texture; k.uR.value = R * 0.42; k.uStart.value.set(0.454, 0.891); this._pass(this.mBokeh, this.bgB);
      P.split(1);
      this.mBlit.uniforms.tSrc.value = this.bgB.texture; this.mBlit.uniforms.uDim.value = P.dim !== undefined ? P.dim : 1;
      this.mBlit.uniforms.uFocus.value = Math.min(1, P.blur / 9);
      r.setRenderTarget(this.sceneRT); r.clear(true, true, true);
      this._pass(this.mBlit, this.sceneRT);
      r.setRenderTarget(this.sceneRT); r.clearDepth();
      r.render(scene, camera);
      P.split(2);
    } else {
      r.setRenderTarget(this.sceneRT);
      r.clear(true, true, true);
      r.render(scene, camera);
    }
    // bright pass
    this.mBright.uniforms.tScene.value = this.sceneRT.texture; this.mBright.uniforms.uCap.value = this.u.uBloomCap.value;
    this._pass(this.mBright, this.blooms[0].a);
    for (let i = 1; i < this.levels; i++) {
      this.mDown.uniforms.tSrc.value = this.blooms[i - 1].a.texture;
      this.mDown.uniforms.uTexel.value.set(0.5 / this.blooms[i - 1].w, 0.5 / this.blooms[i - 1].h);
      this._pass(this.mDown, this.blooms[i].a);
    }
    // upsample & accumulate, each radius with its own weight (narrow .. wide)
    const NL = this.levels, tw = this.u.uBloomTight.value, ww = this.u.uBloomWide.value, wOf = (i) => tw + (ww - tw) * i / (NL - 1);
    let src = this.blooms[this.levels - 1].a;
    for (let i = this.levels - 2; i >= 0; i--) {
      this.mUp.uniforms.tSrc.value = src.texture;
      this.mUp.uniforms.tAdd.value = this.blooms[i].a.texture;
      this.mUp.uniforms.uTexel.value.set(1 / this.blooms[i + 1].w, 1 / this.blooms[i + 1].h);
      this.mUp.uniforms.uW.value = i === NL - 2 ? wOf(NL - 1) : 1.0; this.mUp.uniforms.uA.value = wOf(i); this.mUp.uniforms.uSat.value = this.u.uBloomSat.value;
      this._pass(this.mUp, this.blooms[i].b);
      src = this.blooms[i].b;
    }
    // anamorphic streak: the eighth-size bright image smeared sideways
    if (this.u.uStreak.value > 0 && this.streakRT) { this.mStreak.uniforms.tSrc.value = this.blooms[2].a.texture; this.mStreak.uniforms.uTexel.value.set(1 / this.blooms[2].w, 1 / this.blooms[2].h); this._pass(this.mStreak, this.streakRT); this.u.tStreak.value = this.streakRT.texture; }
    else this.u.tStreak.value = src.texture;
    this.u.tScene.value = this.sceneRT.texture;
    this.u.tBloom.value = src.texture; this.u.tHalo.value = this.blooms[1].a.texture;
    if (this.fxaa && this.ldrRT) {
      this.u.uGrainK.value = 0.12;
      this._pass(this.mComp, this.ldrRT);
      const f = this.mFinal.uniforms;
      f.tSrc.value = this.ldrRT.texture; f.uTexel.value.set(1 / this.w, 1 / this.h); f.uSharp.value = this.sharp;
      this._pass(this.mFinal, null);
    } else { this.u.uGrainK.value = 1; this._pass(this.mComp, null); }
  }
}
