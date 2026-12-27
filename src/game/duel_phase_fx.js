// Costume changes for the new knights. These visual effects never allocate a
// hazard or damage the player. Their animation uses deterministic local noise.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const smooth = n => { n = clamp(n); return n * n * (3 - 2 * n); };
const noise = n => { const x = Math.sin(n * 91.3458 + 23.147) * 47453.5453; return x - Math.floor(x); };
const VERT = `attribute vec3 aSide;attribute float aEdge;uniform float uWidth;varying float vEdge;void main(){vEdge=aEdge;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+aSide*uWidth,1.0);}`;
const MESH_VERT = `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const FRAG = `uniform vec3 uColor;uniform float uOpacity;void main(){gl_FragColor=vec4(uColor,uOpacity);}`;
const BOLT_FRAG = `uniform vec3 uColor;uniform float uOpacity;varying float vEdge;void main(){float soft=pow(max(0.0,1.0-abs(vEdge)),1.45);gl_FragColor=vec4(uColor,uOpacity*soft);}`;

export class DuelPhaseFX {
  constructor(boss, kind, phase) {
    this.b = boss; this.kind = kind; this.phase = phase;
    this.age = 0; this.disposed = false;
    this.dragon=kind==='power'&&phase===2;
    this.duration=this.dragon?2.3:1.34;
    // A knight carries her own bonded streams. Keep the old free-standing
    // effects on the gatekeepers and the larger dragon silhouette.
    this.bonded=!!boss.aura && !this.dragon;
    if(this.bonded)return;
    this.tint=({neon:[.27,1.4,2.01],oni:[2.04,.66,.18],water:[.34,1.44,1.52],astral:[1.45,.92,2.05],power:[1.51,.22,2.22],scarlet:[2.14,.36,.72]})[kind];
    this.root = new THREE.Group(); this.root.name = kind+'-transfiguration';
    this.root.userData.visualOnly = true;
    this.geometry = new Set(); this.materials = new Set(); this.shards = [];
    boss.G.scene.add(this.root);
    this.tangent = V(); this.side = V(); this.view = V(); this.a = V(); this.z = V();
    if (kind === 'power') this.buildLightning(); else this.buildWater();
    this.buildStreams();
    this.update(0);
  }
  ownGeometry(g) { this.geometry.add(g); return g; }
  ownMaterial(m) { this.materials.add(m); return m; }
  lightMaterial(color) { return this.ownMaterial(new THREE.ShaderMaterial({ vertexShader: MESH_VERT, fragmentShader: FRAG,
    uniforms: { uColor: { value: V(...color) }, uOpacity: { value: 0 } }, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); }
  mesh(g, m) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.root.add(o); return o; }
  // The narrow luminous edge marks the front of the costume change. Each
  // taper is a continuous curved strip, orbiting behind the body in depth.
  buildStreams(){
    const count=this.kind==='astral'?5:this.kind==='neon'?4:3;
    const mat=this.lightMaterial(this.tint);
    mat.fragmentShader=`uniform vec3 uColor;uniform float uOpacity;varying vec2 vUv;
      void main(){
        float k=max(0.0,1.0-abs(vUv.y*2.0-1.0)), edge=pow(k,7.);
        float u=sin(vUv.x*3.14159);
        gl_FragColor=vec4(mix(uColor,uColor+.85,edge),uOpacity*u*(.28*k+edge));
      }`;
    mat.vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
    this.streams=[];
    for(let i=0;i<count;i++){
      const g=this.ownGeometry(new THREE.PlaneGeometry(1,1,48,1));
      for(let j=0;j<=48;j++){
        const u=j/48, a=(u-.5)*3.2, r=.51+.23*u;
        const y=(u-.5)*(this.kind==='water'?.36:.80);
        const width=Math.sin(Math.PI*u)*(.026+.042*u);
        for(let side=0;side<2;side++)
          g.attributes.position.setXYZ(j+49*side,r*Math.sin(a),y+(side?-width:width),r*Math.cos(a));
      }
      const m=this.mesh(g,mat);m.renderOrder=3;this.streams.push(m);
    }
  }
  stepStreams(){
    const t=this.age, k=smooth((t-.04)/.88), tail=smooth((t-.62)/.72);
    const spread=this.dragon?1+3.1*k:1+1.7*tail;
    this.streams[0].material.uniforms.uOpacity.value=smooth(t/.17)*(1-tail)*.91;
    this.streams.forEach((m,i)=>{
      m.rotation.y=i*Math.PI*2/this.streams.length+3.7*k+t*.76;
      m.rotation.z=(this.kind==='neon'?.53:.18)*Math.sin(i*1.8+t*2);
      if(this.kind==='oni')m.rotation.y*=-1;
      m.position.y=.035+k*(this.dragon?3.76:1.92)-.13*i;
      m.scale.set(spread,1+tail,spread);
    });
  }
  buildLightning() {
    const geometry = this.ownGeometry(new THREE.BufferGeometry());
    // One shared ribbon buffer, rendered as a violet corona and a pale core.
    this.positions = new Float32Array(192 * 6 * 3); this.sides = new Float32Array(this.positions.length); this.edges = new Float32Array(192 * 6);
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(this.sides, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aEdge', new THREE.BufferAttribute(this.edges, 1).setUsage(THREE.DynamicDrawUsage));
    this.lightning = geometry;
    const material = (color, width) => this.ownMaterial(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: BOLT_FRAG,
      uniforms: { uColor: { value: V(...color) }, uOpacity: { value: 0 }, uWidth: { value: width } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    this.corona = material([.88, .06, 1.8], .045); this.core = material([1.9, .85, 2.5], .007);
    this.mesh(geometry, this.corona).renderOrder = 3; this.mesh(geometry, this.core).renderOrder = 4;
    const dust = this.ownGeometry(new THREE.OctahedronGeometry(1, 0));
    this.dustMat = this.lightMaterial([.61, .19, .83]);
    for (let i = 0; i < 16; i++) {
      const m = this.mesh(dust, this.dustMat); m.scale.set(.016, .05 + noise(i) * .04, .016); this.shards.push(m);
    }
  }
  buildWater() {
    const shard = this.ownGeometry(new THREE.OctahedronGeometry(1, 0));
    this.shardMat = this.lightMaterial(this.tint.map(c=>c*.52+.30));
    for (let i = 0; i < 24; i++) {
      const m = this.mesh(shard, this.shardMat); m.scale.set(.014 + noise(i) * .012, .045 + noise(i + 2) * .06, .007); this.shards.push(m);
    }
    this.ringMat = this.lightMaterial(this.tint);
    const ring = this.ownGeometry(new THREE.TorusGeometry(1, .004, 4, 80));
    this.rings = [this.mesh(ring, this.ringMat), this.mesh(ring, this.ringMat)];
    for (const m of this.rings) m.rotation.x = Math.PI / 2;
  }
  segment(a, b, width = 1, endWidth = width) {
    if (this.vertexCount + 6 > this.positions.length / 3) return;
    this.tangent.copy(b).sub(a); this.side.crossVectors(this.tangent, this.view).normalize();
    if (this.side.lengthSq() < 1e-8) this.side.set(1, 0, 0);
    for (const [p, sign] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) {
      this.edges[this.vertexCount] = sign;
      const k = this.vertexCount++ * 3, size = p === b ? endWidth : width;
      this.positions[k] = p.x; this.positions[k + 1] = p.y; this.positions[k + 2] = p.z;
      this.sides[k] = this.side.x * sign * size; this.sides[k + 1] = this.side.y * sign * size; this.sides[k + 2] = this.side.z * sign * size;
    }
  }
  updateLightning() {
    const t = this.age, dragon = this.phase === 2;
    const spread = dragon ? 1 + 2.6 * smooth((t - .35) / 1.2) : 1;
    const height = dragon ? 2.2 + 2.2 * smooth((t - .35) / 1.1) : 2.25;
    const camera = this.b.G.camera;
    this.view.copy(camera?.position || V(3, 2, 5)).sub(this.root.position).normalize();
    const seed = Math.floor(t * 13), fade = smooth(t / .09) * (1 - smooth((t - this.duration + .27) / .27));
    const pulse = .65 + .35 * Math.pow(Math.cos(t * 29), 2);
    this.vertexCount = 0;
    for (let bolt = 0; bolt < 5; bolt++) {
      const az = bolt * Math.PI * 2 / 5 + t * .55;
      let prev = null;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12, a = az + Math.sin(u * 6 + bolt) * .40;
        const r = (.38 + noise(seed * 71 + bolt * 17 + j) * .20) * spread;
        const p = V(Math.sin(a) * r, .05 + u * height, Math.cos(a) * r);
        p.x += (noise(seed + j * 31 + bolt * 7) - .5) * .24 * spread;
        if (prev) this.segment(prev, p, 1 - u * .35);
        if (j === 4 || j === 8) {
          const q = p.clone().add(V(Math.sin(a + .7) * .24 * spread, .22, Math.cos(a + .7) * .24 * spread));
          const end = q.clone().add(V(Math.sin(a + 1.1) * .18 * spread, .22, Math.cos(a + 1.1) * .18 * spread));
          this.segment(p, q, .52, .28); this.segment(q, end, .28, .035);
        }
        prev = p;
      }
    }
    this.lightning.attributes.position.needsUpdate = true; this.lightning.attributes.aSide.needsUpdate = true;
    this.lightning.attributes.aEdge.needsUpdate = true;
    this.lightning.setDrawRange(0, this.vertexCount);
    this.corona.uniforms.uOpacity.value = fade * pulse * .38;
    this.core.uniforms.uOpacity.value = fade * pulse * .95;
    this.dustMat.uniforms.uOpacity.value = fade * .65;
    this.shards.forEach((m, i) => {
      const a = i * 2.399 + t * (i % 2 ? .9 : -.7), r = (.37 + noise(i) * .3) * spread;
      m.position.set(Math.sin(a) * r, .12 + ((noise(i + 4) + t * .33) % 1) * height, Math.cos(a) * r);
      m.rotation.set(t * .6, a, .4);
    });
  }
  updateWater() {
    const t = this.age*.60, open = smooth((t - .08) / .52);
    this.shardMat.uniforms.uOpacity.value = smooth(t / .10) * (1 - smooth((t - .30) / .46)) * .82;
    this.ringMat.uniforms.uOpacity.value = Math.sin(clamp(this.age / this.duration) * Math.PI) * .50;
    this.shards.forEach((m, i) => {
      const a = i * 2.399 + open * .35, r = .21 + (i % 3) * .05 + open * (.5 + noise(i) * .3);
      m.position.set(Math.sin(a) * r, .52 + noise(i + 5) * .96 + open * .40, Math.cos(a) * r);
      m.rotation.set(.3 + open * .5, a, open * .3);
      const size = 1 - smooth((t - .34) / .42); m.scale.set((.014 + noise(i) * .012) * size, (.045 + noise(i + 2) * .06) * size, .007 * size);
    });
    this.rings.forEach((m, i) => { const r = .24 + open * (.70 + i * .15); m.scale.setScalar(r); m.position.y = 1.02 + (i ? -.20 : .30) * open; });
  }
  update(dt) {
    if (this.disposed) return false;
    this.age += Math.max(0, Number.isFinite(dt) ? dt : 0);
    if(this.bonded){if(this.age>=this.duration){this.dispose();return false;}return true;}
    this.root.position.copy(this.b.pos);
    this.stepStreams();
    if (this.kind === 'power') this.updateLightning(); else this.updateWater();
    if (this.age >= this.duration) { this.dispose(); return false; }
    return true;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if(this.bonded)return;
    this.root.parent?.remove(this.root);
    for (const g of this.geometry) g.dispose(); for (const m of this.materials) m.dispose();
    this.streams.length=0;
  }
}
