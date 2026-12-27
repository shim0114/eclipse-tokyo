// The edge is local to Kaguya. Enemy telegraphs and secondary strike arcs
// still use the shared blade material, including its exact authored colours.
import { BladeTrail } from './vfx.js';
import { NOISE_GLSL } from '../char/toon.js';

const vert = /* glsl */`
attribute float aRush;
attribute vec3 aOutside;
uniform float uReach;
uniform vec4 uBeat;
varying vec3 vStroke;
varying vec2 vCut;
void main() {
  vStroke = vec3(uv, aRush);
  // Pin the first sample to the actual tip. Air curls outward only
  // behind it, following the existing swept arc between the poses.
  float t=clamp(uv.x,0.,1.);
  // Every knot carries its own distance from the crossing pose. This
  // keeps the winding and returning edge much dimmer than the strike.
  vec3 lag=uBeat.xyz-.188*t;
  // A tight intake keeps the hilt's wind-up from painting the ground.
  // The same cut opens more slowly after contact and hangs in the air.
  vec3 distanceInTime=abs(lag)*mix(vec3(1.72),vec3(1.),step(vec3(0.),lag));
  float swing=1.-smoothstep(.013,.066,min(distanceInTime.x,min(distanceInTime.y,distanceInTime.z)));
  vCut=vec2(swing,uBeat.w);
  float flare=smoothstep(.0,.24,t)*(1.-smoothstep(.41,1.,t));
  flare*=mix(1.,.38+.62*swing,uBeat.w);
  vec3 p=position+aOutside*(uReach*flare*aRush);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

// x follows the rig's historic poses, y runs from the hand to the tip.
// Shear the wisps away from the leading band as their velocity decays.
const frag = /* glsl */`
uniform vec3 uCol;
uniform float uAlpha, uTime;
varying vec3 vStroke;
varying vec2 vCut;
${NOISE_GLSL}
float ray(float q, float w) {
  q /= w;
  return 1./(1.+q*q);
}
void main() {
  float x = clamp(vStroke.x, 0., 1.), y = vStroke.y, rush = vStroke.z;
  float fresh = 1.-x;
  float phase = 3.1*uTime;
  float sweep = x*(.36+.64*x);
  float fibre = vnoise(vec2(5.*x-phase, 22.*(y+.31*sweep)));
  float wisps = vnoise(vec2(9.*x-phase, 61.*(y+.21*sweep)+1.75*fibre));
  float edge = .931-.082*sweep;
  float q = y-edge;
  float taper = smoothstep(.04+.57*sweep+.12*(1.-rush), .71+.10*sweep,
                           y+.125*(fibre-.45)+.052*(wisps-.4));
  float body = taper*(1.-smoothstep(edge-.026,edge+.027,y));
  float core = ray(q, .008+.016*rush*fresh);
  float aura = ray(q, .052+.058*rush);
  float glint = ray(y-.985+.031*x,.0065)*smoothstep(.27,.71,fibre+.26*wisps);
  float fork = ray(q+.088+.20*sweep+.021*fibre,.009);
  float silk = ray(q+.19+.38*sweep-.065*fibre,.014);
  float dust = smoothstep(.70,.94,wisps)*smoothstep(.34,.82,fibre);
  // A travelling burr splits off from the tip. Its leading point is
  // white, the torn edge behind it picks up the equipped sword colour.
  float burr = y-.74+.46*sweep+.047*fibre;
  float guide = ray(burr,.013+.017*fresh)*smoothstep(.29,.73,wisps+.26*fibre);
  float bright = ray(x-.136,.094);
  float split = ray(q+.041+.22*sweep,.006)*smoothstep(.18,.44,fibre);
  // The secondary glint runs cold for violet blades. Keep custom red and
  // gold blades warm enough that their identity survives even a fast swing.
  float cool = smoothstep(.03,.32,uCol.b-uCol.r);
  vec3 accent = mix(mix(uCol,vec3(1.,.88,.71),.46),vec3(.18,.82,1.),cool);
  vec3 mantle = mix(uCol*uCol,uCol,.35);
  vec3 pearl = mix(accent,vec3(1.),.79);
  vec3 rgb = mantle*(.12+.34*fibre+.12*wisps)*body;
  rgb += uCol*(aura*.83 + silk*(.33+.48*fibre));
  rgb += accent*(.93*fork + .91*glint + 1.02*dust*body);
  rgb += rush*(guide*(.54*accent+.32*uCol)+split*pearl*.68);
  rgb += pearl*core*(1.02+(1.51+.98*bright)*rush);
  float veil = body*(.23+.11*fibre)+.115*aura;
  float weight = uAlpha*(.23+.77*rush)*(1.-smoothstep(.04,1.,x));
  weight *= (1.-smoothstep(.989,1.,y))*smoothstep(.02,.22,y);
  // The normal cut has a fine hot rim, a translucent, darker inside and
  // a broken secondary edge, all on the same sampled blade surface.
  // Cinematics retain their original ribbon profile.
  float penumbra=ray(q+.126+.19*sweep,.058);
  vec3 rim=accent*(aura*.22+fork*.56+glint*.43+guide*.21);
  rim+=pearl*(core*(.54+1.24*rush)+split*.43);
  vec3 indigo=mix(mantle,vec3(.24,.071,.91),.58*cool);
  rim+=indigo*((.043+.15*fibre+.081*wisps)*body+.214*silk+.52*penumbra);
  float inner=ray(q+.28+.23*sweep+.065*fibre,.037);
  rim+=indigo*inner*(.16+.13*wisps);
  float bodyShade=body*(.33+.16*fibre)+.097*aura;
  vec4 cut=vec4(rim,bodyShade)*(.028+.94*vCut.x);
  gl_FragColor=mix(vec4(rgb,veil),cut,vCut.y)*weight;
}`;

export class PlayerTrail extends BladeTrail {
  constructor(...args) {
    super(...args);
    this.life = .188;
    this.flow = new THREE.BufferAttribute(new Float32Array(this.pa.count),1)
      .setUsage(THREE.DynamicDrawUsage);
    this.outside = new THREE.BufferAttribute(new Float32Array(this.pa.count*3),3)
      .setUsage(THREE.DynamicDrawUsage);
    this.mesh.geometry.setAttribute('aRush',this.flow);
    this.mesh.geometry.setAttribute('aOutside',this.outside);
    this.u.uBeat={value:new THREE.Vector4(0,0,0,0)};
    this.u.uReach={value:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:.215};
    this.mesh.material.vertexShader = vert;
    this.mesh.material.fragmentShader = frag;
    this.mesh.name = 'Kaguya • cutting edge';
  }

  clear(){
    super.clear();
    this.lastBeat=this.previousBeat=-1;
    this.parryTime=-1;
  }

  // Preserve both recent strokes on a quick combo or immediate riposte.
  // These times stay on the blade clock after the new clip starts at zero.
  mark(offset) {
    this.previousBeat=this.lastBeat;
    this.lastBeat=(this.bladeClock||0)+offset;
  }
  stroke(state,next,t,rate,delayed) {
    const now=this.bladeClock||0;
    if(state==='parry' && (this.parryTime<0 || t<this.parryTime))this.mark(.048-t);
    this.parryTime=state==='parry'?t:-1;
    const nextBeat=delayed!=null ? -delayed : state==='attack' && next && rate>0 ? (t-next.t)/rate : -1;
    const active=state==='attack'||state==='parry'||
      ((state==='idle'||state==='guard'||state==='run') && now-this.lastBeat<this.life);
    this.u.uBeat.value.set(now-this.lastBeat,now-this.previousBeat,nextBeat,active?1:0);
  }

  // Measure speed locally along the Hermite curve, not once per rendered
  // frame. A quick slice leaves a hot section behind as the hand slows.
  put(i,base,tip,age) {
    super.put(i,base,tip,age);
    if (!i) return;
    const p=this.pos, k=i*6, rush=this.flow.array;
    const dx=tip.x-p[k-3], dy=tip.y-p[k-2], dz=tip.z-p[k-1];
    const delta=Math.max(.00001,(age-this.uv[i*4-4])*this.life);
    const t=Math.max(0,Math.min(1,(Math.sqrt(dx*dx+dy*dy+dz*dz)/delta-2.3)/20));
    const speed=t*t*(3-2*t);
    rush[i*2]=rush[i*2+1]=speed;
    this.outside.setXYZ(i*2+1,tip.x-base.x,tip.y-base.y,tip.z-base.z);
    if (i===1) rush[0]=rush[1]=speed;
  }
  update(now,dt) {
    if(this.cineActive)this.u.uBeat.value.w=0;
    super.update(now,dt);
    if (!this.mesh.geometry.drawRange.count) return;
    this.flow.updateRange.count=this.pa.updateRange.count/3;
    this.outside.updateRange.count=this.pa.updateRange.count;
    this.flow.needsUpdate=true;
    this.outside.needsUpdate=true;
  }
}
