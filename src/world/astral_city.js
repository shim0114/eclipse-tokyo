import {architecture} from './architecture.js';
import {mansei} from './mansei.js';
import {commuter} from './commuter.js';
import {chuo} from './chuo.js';
import { eclipseMoon, corona } from './eclipse_sky.js';
import {orbitalKeep} from './tenshu.js';
import {bakeDistrict} from './district_probe.js';
import {buildingMaps} from './building_skin.js';
import {lightProbe} from './street_light.js';
import {spill,bakeSpill,monumentShader} from './monument_light.js';
import {towerTerrace} from './tower_terrace.js';
import { ASTRAL_HEAVENS } from './star_floor.js';
import {shibuyaTerminal} from './shibuya_terminal.js';
import {chochin} from './kaminarimon.js';
import {festivalLamps} from './festival_lights.js';
import {scrambleVision} from './scramble_vision.js';
import {districtSigns} from './district_signs.js';
import {eastWards} from './east_wards.js';
// World-space landmarks. A batch contains true triangles with a face normal,
// an optional window lattice and a per-triangle radiance, never a skyline card.
import {outerArcade,metropolis,railway,mountainRange,pagoda,temple,waterfront,celestial,district} from './astral_wards.js';
import {rng} from './common.js';
const T=THREE, tau=2*Math.PI, {sin,cos}=Math;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],unit=a=>mul(a,1/(Math.hypot(...a)||1));
const white=[1.44,1.58,1.8],cold=[.22,.83,1.72],gold=[1.55,.806,.34],ember=[2.15,.28,.112],red=[.55,.078,.132],iron=[.061,.061,.129],tile=[.166,.115,.212],silver=[.59,.56,.67];
const toRGB=c=>[c>>16&255,c>>8&255,c&255].map(x=>x/255);
import {facadeLight as win} from './astral_light.js';
class Batch {
  constructor(){this.cells=new Map();this.p=[];this.n=[];this.uv=[];this.c=[];this.idx=[]}
  face(P,c,emit=0,uv=null){
    const n=unit(cross(sub(P[1],P[0]),sub(P[2],P[0]))),i=this.p.length/3;
    for(const p of P){this.p.push(...p);this.n.push(...n);this.c.push(...c,emit)}
    if(uv)this.uv.push(...uv);else if(P.length>3)this.uv.push(0,0,1,0,1,1,0,1);else this.uv.push(0,0,1,0,1,1);
    this.idx.push(i,i+1,i+2); if(P.length>3)this.idx.push(i,i+2,i+3);
  }
  block(x,y,z,w,h,d,c,l=0,a=0,top=1){
    const u=cos(a),v=sin(a);
    if(l===1 && Math.max(w,d,h)>.26){
      const len=Math.max(w,d,h),steps=Math.min(6,Math.ceil(len/2.6));
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps-.5,dx=len===w?t*w:0,dz=len===d?t*d:0;
        spill(this,[x+u*dx+v*dz,y+(len===h?t*h:0),z-v*dx+u*dz],c,Math.min(3.9,1.46+.56*len),.34);
      }
    }
    const p=(i,j,k,f=j>0?top:1)=>[x+.5*f*(u*i*w+v*k*d),y+j*h*.5,z+.5*f*(-v*i*w+u*k*d)];
    for(const i of [-1,1]){
      this.face([p(i,-1,-i),p(i,1,-i),p(i,1,i),p(i,-1,i)],c,l);
      this.face([p(-i,-1,i),p(i,-1,i),p(i,1,i),p(-i,1,i)],c,l);
    }
    this.face([p(1,1,1),p(1,1,-1),p(-1,1,-1),p(-1,1,1)],c,Math.max(l,0));
    if(y>h*.5)this.face([p(1,-1,-1),p(1,-1,1),p(-1,-1,1),p(-1,-1,-1)],c,Math.max(l,0));
  }
  rod(a,b,r,c,l=0,n=5,t=r){
    const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.86?[1,0,0]:[0,1,0])),v=cross(d,u);
    const at=i=>add(mul(u,cos(tau*i/n)),mul(v,sin(tau*i/n)));
    const smooth=n>=6&&l!==-7;
    const slope=(r-t)/Math.max(.001,Math.hypot(...sub(b,a)));
    for(let j=0;j<n;j++){
      const k=at(j),p=at(j+1),index=this.n.length;
      this.face([add(a,mul(k,r)),add(a,mul(p,r)),add(b,mul(p,t)),add(b,mul(k,t))],c,l);
      if(smooth){
        const tilt=mul(d,slope),P=unit(add(p,tilt)),K=unit(add(k,tilt));
        for(let i=0;i<3;i++){
          this.n[index+i]=this.n[index+9+i]=K[i];
          this.n[index+3+i]=this.n[index+6+i]=P[i];
        }
      }
    }
  }
  hoop(center,rad,tube,col,phi,tilt=0,start=0,arc=tau,N=60,l=1){
    const at=a=>add(center,mul([cos(a)*cos(phi)+sin(a)*sin(phi)*sin(tilt),sin(a)*cos(tilt),-cos(a)*sin(phi)+sin(a)*cos(phi)*sin(tilt)],rad));
    for(let i=0;i<N;i++)this.rod(at(start+arc*i/N),at(start+arc*(i+1)/N),tube,col,l,4);
  }
  mesh(u,wind=false){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [['position',this.p,3],['normal',this.n,3],['aTint',this.c,4],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(this.idx);
    g.setAttribute('aSpill',bakeSpill(this));
    return new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:u,extensions:{derivatives:true},vertexShader:`
      attribute vec3 aSpill; varying vec3 vSpill,vBuilding; varying vec3 vP,vN; varying vec4 tint; varying vec2 pane; attribute vec4 aTint;uniform float clock;
      void main(){
        vec3 p=position;pane=uv;vSpill=aSpill;
        // Keep the metres, glazing pattern and wall finish fixed to their
        // own building even when an entire assembly rises or moves.
        vec2 uvM=abs(normal.y)>.77?position.xz:vec2(dot(position.xz,vec2(normal.z,-normal.x)),position.y);
        vBuilding=vec3(uvM,dot(position,normal));
        if(aTint.w==-3.){float f=(1.-uv.y)*sin(2.47*clock+position.x*.86+position.y*1.44);p.x+=f*.19;p.z+=f*.136;}
        ${wind?'p.x+=.066*sin(.81*clock+.71*p.y+p.z*.28)*smoothstep(.8,4.,p.y);p.y+=.03*cos(1.81*clock+p.x);':''}
        tint=aTint;vP=(modelMatrix*vec4(p,1.)).xyz;vN=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,fragmentShader:monumentShader(win,wind)}));
  }
}
const dir=a=>[sin(a),0,cos(a)],spot=(a,r,y)=>[sin(a)*r,y,cos(a)*r];
// Harbor offices: concave glazed corners, setbacks with a luminous parapet,
// curtain-wall spandrels, and connecting galleries two storeys high.
function harborDistrict(b,lite){
 const steel=[.243,.263,.38],glass=[.036,.128,.205];
 for(const [a,r,w,h,lean,tone] of [[-.243,74,6.33,19.45,-1.7,cold],[-.335,72,5.94,17.1,1.2,gold],
   [.417,83,6.77,16.95,-1.5,cold],[.51,81,6.61,20.24,1.3,white],
   [1.162,74,11.3,34.7,3.5,gold],[-2.027,73,10.2,30.1,-2.6,cold],[2.772,91,10.2,36,5.5,cold]]){
   const count=lite?12:20;
   const rounded=v=>Math.sign(v)*Math.pow(Math.abs(v),.502);
   const P=(i,t,delta=0)=>{
     const theta=tau*i/count+.158*t, k=.5*w*(1.-.247*t*t)+delta;
     const X=rounded(cos(theta))*k+lean*t*t,Z=rounded(sin(theta))*k*.91+r;
     return [cos(a)*X+sin(a)*Z,h*t,-sin(a)*X+cos(a)*Z];
   };
   const band=(low,high,c,m,ext)=>{
    for(let j=0;j<count;j++)b.face([P(j,low,ext),P(j,high,ext),P(j+1,high,ext),P(j+1,low,ext)],c,m);
   };
   for(let j=0;j<5;j++){
     const low=j/5,high=low+.2;
     band(low,high,glass,-1,0);
     band(high-.023,high-.004,steel,0,.156);
     band(high-.004,high,mul(j===4?white:tone,j===4?.96:.49),1,.17);
     if(j>0)band(low,low+.013,mul(gold,.38),1,.05);
     for(let i=0;i<count;i++){
       let end=i%Math.floor(count/4)===0;
       b.rod(P(i,low,.093),P(i,high,.093),end?.065:.027,end?silver:steel,0,4);
       if(end)b.rod(P(i,low,.161),P(i,high,.161),.03,mul(tone,.85),1,4);
     }
   }
   band(.999,1.043,steel,0,-.37);band(1.043,1.047,tone,1,-.39);
   for(let i of [0,2]){
     b.rod(P(i,.99,-1),P(i,1.123+i*.024,-1),.047,steel,0,4);
     b.rod(P(i,1.123+i*.024,-1),P(i,1.134+i*.024,-1),.072,ember,2,4);
   }
 }
 for(let [a,r,y] of [[-.291,73,10.4],[.46,82,11.773]]){
   const o=spot(a,r,y);
   b.block(...o,9,1.42,1.9,glass,-1,a);
   for(let j of [-.74,.74])b.block(...add(o,[0,j,0]),9,.075,2.13,j<0?silver:cold,j<0?0:1,a);
 }
}
function skyline(b,rng,urban,look,id){
  // The avenues run out into low neighbourhoods. Tower clusters fall on
  // the blocks in between them, so the view holds as the player circles.
  const open=['stage1','akiba','tower','glass'].includes(id);
  const streets=id==='akiba'?5:id==='glass'?8:4;
  for(let i=0;i<304;i++){
    const a=i*2.39996,r=(urban?76:86)+rng()*130;
    let [x,,z]=spot(a,r,0);
    const w=3.2+rng()*8,d=4+rng()*6;
    let h=(.043+.19*rng()**2)*r*(urban?1.7:.9);
    if(!urban && cos(a-.145)>.90)h*=.63;
    if(!urban && cos(a-.175)>.995)h*=.294;
    const ink=[.048+.025*rng(),.066+.042*rng(),.153+.058*rng()];
    if(open){
      // Consume the original random sequence before omitting a building:
      // shop lights, trees, train lines and other wards keep their seeds.
      const ridge=.5-.5*cos(streets*a+(id==='stage1'?Math.PI:0)+.38*sin(3*a));
      if(i%4===0 || (ridge<.25 && i%3===1))continue;
      h*=.16+.28*ridge*ridge;
      if(id==='stage1'&&r<118){
        // The last shuttle stop lies just beyond the shop arcade. Keep
        // the four diagonal approaches clear up to the first distant bend.
        const sign=x*z<0?-1:1;
        const across=(x-sign*z)*Math.SQRT1_2;
        const setback=10.16+.5*(w+d)*Math.SQRT1_2;
        const shift=Math.max(0,setback-Math.abs(across))*Math.sign(across)*Math.SQRT1_2;
        x+=shift;z-=sign*shift;
      }
      if(id==='akiba'){
        // A broad cutting follows the station tracks; two shorter alleys
        // flank the electronics stores. Pull rooftop plant and parapets
        // back with each lot instead of letting the far blocks bridge them.
        const bearing=Math.abs(Math.atan2(x,z));
        const clearance=Math.min(bearing-.164,Math.abs(bearing-.563)-.019);
        const setback=.5*Math.hypot(w,d)/r;
        if(clearance<setback)continue;
        const shoulder=Math.min(1,(clearance-setback)*8);
        h*=.42+.58*shoulder*shoulder*(3-2*shoulder);
      }
    }
    b.block(x,h/2-1,z,w,h+2,d,ink,-1);
    const c=i%5===0?gold:i%7===0?look:cold;
    if(i%3===1)b.block(x,h,z,w+.08,.16,d+.08,mul(c,.77),1);
    if(i%5===1)b.block(x,h*.49,z+d*.505,.22,h, .24,c,1);
    if(i%4===2&&r<151&&h>16.){
      // Recessed mechanical crown and a glazed setback, with two offset
      // cooling boxes. Break the flat distant silhouette between billboards.
      const crown=1.87+h*.13;
      b.block(x,h+.23,z,w*.88,.553,d*.93,iron);
      b.block(x-w*.12,h+.47+crown*.5,z,w*.64,crown,d*.78,ink,-1);
      b.block(x-w*.12,h+.47+crown,z,w*.69,.23,d*.83,silver);
      for(let side of [-1,1]){
        b.block(x-w*.12,h+.29+crown,z+side*d*.396,w*.62,.086,.081,mul(c,.81),1);
        b.block(x+w*.32,h+.94,z+side*d*.164,w*.16,1.76,d*.24,iron);
      }
    }
    if(i%3===0){
      b.block(x,h+.46,z,w*.66,1.2,d*.65,iron);
      b.rod([x,h,z],[x,h+3,z],.15,iron);
      b.block(x,h+3,z,.23,.35,.23,ember,1);
    }
  }
}
function tower(b,angle,r,f,light,featured=false){
  const at=(x,y,z)=>add(spot(angle,r,0),mul([x,y,z],f));
  const levels=[[0,3.6],[3.6,2.28],[7.7,1.34],[10.5,.98],[14.1,.59],[19.8,.40],[23.6,.19]];
  for(let j=1;j<levels.length;j++)for(let s of [-1,1])for(let e of [-1,1]){
    const [lo,w]=levels[j-1],[hi,v]=levels[j]; const p=at(s*w,lo,e*w),q=at(s*v,hi,e*v);
    b.rod(p,q,.155*f,j===4?white:light,1);
    const sign=e*s;
    for(let k=(featured&&j===1?2:0);k<3;k++){
      const P=(t,u)=>{let x=w+(v-w)*t;return at((u&&sign<0?-s:s)*x,lo+(hi-lo)*t,(u&&sign>0?-e:e)*x)};
      b.rod(P(k/3,0),P((k+1)/3,1),.061*f,mul(light,.625),1,3);
      b.rod(P(k/3,1),P((k+1)/3,0),.057*f,red,0,3);
      b.rod(P(k/3,0),P(k/3,1),.065*f,mul(light,.776),1,3);
    }
  }
  for(const [y,w] of [[10.5,4.6],[19.9,2.06]]){
    if(featured&&y<12)continue;
    b.block(...at(0,y,0),w*f,1.31*f,w*f,red);
    for(let k=-1;k<2;k++)b.block(...at(0,y+k*.56,0),w*f+.04,(k?.19:.35)*f,w*f+.04,k===0?gold:white,1);
  }
  for(let i=0;i<9;i++)b.rod(at(0,23.6+i,0),at(0,24.6+i,0),(.24-i*.017)*f,i%2?white:light,1,7);
}
function bridge(b,angle,r){
  const at=(x,y,z=0)=>add(spot(angle,r+z,y),[cos(angle)*x,0,-sin(angle)*x]);
  for(let s of [-1,1]) {
    for(let i=-7;i<=7;i++){
      const x=i*5.26;
      b.rod(at(x,2.821,1.74*s),at(x,3.942,1.74*s),.065,iron,0,4);
      b.rod(at(x,3.942,1.74*s),at(x,4.064,1.74*s),.099,gold,1,4);
      b.rod(at(x,2.911,1.79*s),at(x+5.26,2.182,1.79*s),.061,silver,0,3);
    }
    for(let i of [-1,1]) {
      b.block(...at(21*s,6.45,i*2),.9,13,1.1,silver,0,angle);
      b.block(...at(21*s,13.01,i*2),1.31,.19,1.37,iron,0,angle);
      b.block(...at(21*s,12.73,i*2),.93,.091,1.126,gold,1,angle);
      spill(b,at(21*s,4.07,i*2.75),cold,4.15,.71);
      spill(b,at(21*s,12.16,i*2.75),gold,4.05,.68);
      for(let j=0;j<5;j++){
        b.block(...at(21*s+j*.061,5.3+j*1.172,i*2.562),.142,.571,.04,cold,1,angle);
      }
    }
    for(let i of [-1,1]) b.block(...at(21*s,11+i),1,.52,4.44,white,1,angle);
    for(let i=0;i<21;i++){
      const Y=x=>4.15+8.1*(x/21)**2;
      const h=Y(i);
      b.rod(at(i*s,h),at((i+1)*s,Y(i+1)),.067,white,1,4);
      b.rod(at(i*s,3),at(i*s,h),.032,cold,1,3);
      b.rod(at((42-i)*s,h),at((41-i)*s,Y(i+1)),.067,white,1,4);
      b.rod(at((42-i)*s,3),at((42-i)*s,h),.032,cold,1,3);
    }
  }
  b.block(...at(0,2.45),125,1.04,3.9,iron,0,angle);
  b.block(...at(0,2.99),125,.15,4.05,[1.5,.51,.22],1,angle);
  for(let i=-8;i<=8;i++){
    b.block(...at(i*7,1.1),1.05,2.3,3.75,tile,0,angle);
    b.block(...at(i*7,1.52),1.18,.67,3.82,silver,0,angle,2.75);
    b.block(...at(i*7,1.946),2.574,.078,3.86,cold,1,angle);
    b.rod(at(i*7-3.5,2.026,-2.),at(i*7+3.5,2.026,-2.),.038,gold,1,3);
  }
}
function gate(b,a,r,f,pendant=false){
  const P=(x,y,z=0)=>add(spot(a,r,0),mul([cos(a)*x+sin(a)*z,y,cos(a)*z-sin(a)*x],f));
  const beam=(x,y,z,w,h,d,c,k=0)=>b.block(...P(x,y,z),w*f,h*f,d*f,c,k,a);
  const span=(x,y,v,w,q,c,l=0)=>b.rod(P(x,y),P(v,w),q*f,c,l,8);
  const scarlet=[.912,.109,.162];
  for(const m of [-1,1]){
    spill(b,P(m*2.23,1.18,-.32),gold,3.66*f,.55);
    spill(b,P(m*2.57,5.24,-.6),[1.23,.46,.12],2.44*f,.72);
  }
  for(let m of [-1,1]){
    const x=m*2.97;
    span(x,0,x*.88,6,.243,scarlet);
    for(const [y,dh,r,col] of [[0,.63,.39,iron],[.61,.15,.4,gold],[.74,.8,.292,tile],[1.51,.075,.31,gold],[4.3,.1,.28,gold],[5.36,.11,.32,gold],[5.49,.33,.41,tile]])
      span(x*(1-y*.02),y,x*(1-(y+dh)*.02),y+dh,r,col,col===gold?1:0);
    for(let j=0;j<9;j++){
      const y=v=>6.01+.64*(v/9)**3;
      for(const [h,t,c,l] of [[0,.21,scarlet,0],[.2,.21,iron,0],[.42,.045,gold,1]])span(m*j*.49,y(j)+h,m*(j+1)*.49,y(j+1)+h,t,c,l);
    }
    span(x*.73,4.51,x*.73,3.85,.022,gold);
    lantern(b,P(x*.73,3.61),.92*f);
  }
  beam(0,4.65,0,7.92,.29,.29,scarlet);beam(0,4.51,-.013,8.02,.059,.31,gold,1);
  beam(0,5.291,0,.637,1.34,.368,gold);beam(0,5.3,-.024,.541,1.225,.389,iron);
  b.hoop(P(0,5.34,-.239),.186*f,.039*f,gold,a,0,0,tau,16);
  if(pendant){
    // A relief bolt in the gate plaque catches the same light as the lantern.
    const coin=(x,y)=>P(x,5.34+y,-.271);
    b.face([coin(-.058,.159),coin(.108,-.023),coin(.017,-.012)],white,1);
    b.face([coin(.108,-.023),coin(-.083,.029),coin(.035,-.141)],gold,1);
    for(const s of [-1,1]){
      const y0=s*.347;
      b.face([coin(-.056,y0),coin(0,y0-.103),coin(.056,y0),coin(0,y0+.103)],gold,1);
      b.rod(coin(.239*s,-.534),coin(.239*s,.463),.007*f,gold,1,4);
    }
  }
  const X=i=>-2.44+.244*i,Y=i=>4.41-.479*Math.sin(i*tau/40);
  for(let i=0;i<20;i++){
    if(pendant&&i>=5&&i<15)continue;
    span(X(i),Y(i),X(i+1),Y(i+1),.026,gold);
    if(i%3===1){
      const p=P(X(i),Y(i));
      b.face([p,P(X(i)+.15,Y(i)-.14),P(X(i)-.09,Y(i)-.56),P(X(i)-.14,Y(i)-.36)],white,1);
    }
  }
}
function walkway(b,a,r,accent,scale=1){
  const P=(x,y,z=0)=>add(spot(a,r,0),mul([cos(a)*x+sin(a)*z,y,cos(a)*z-sin(a)*x],scale));
  b.block(...P(0,.18),2*scale,.36*scale,1.97*scale,tile,0,a);
  for(let i=0;i<5;i++)b.block(...P(0,.41+.142*i),(.96-.105*i)*scale,.145*scale,(.96-.105*i)*scale,i%2===0?iron:silver,0,a);
  b.rod(P(0,1.06),P(0,2.08),.21*scale,tile,0,7,.148*scale);
  b.block(...P(0,2.14),scale,.25*scale,scale,iron,0,a);
  spill(b,P(0,2.555),accent,2.5*scale,1.02);
  b.block(...P(0,2.555),.619*scale,.613*scale,.619*scale,accent,-6,a);
  for(let face=0;face<4;face++){
    const d=face*Math.PI*.5;
    const rail=(x,y,z=-.32)=>P(x*cos(d)+z*sin(d),y,z*cos(d)-x*sin(d));
    for(let x of [-.175,.175])b.rod(rail(x,2.23),rail(x,2.88),.016*scale,iron,0,4);
    for(let y of [2.346,2.76])b.rod(rail(-.307,y),rail(.307,y),.021*scale,iron,0,4);
    b.rod(rail(-.657,2.871,-.665),rail(.657,2.871,-.665),.016*scale,accent,1,4);
    b.rod(rail(-.226,3.183,-.217),rail(-.659,2.87,-.665),.027*scale,silver,0,4);
  }
  for(let i of [-1,1])for(let j of [-1,1])b.rod(P(i*.306,2.15,j*.306),P(i*.306,2.91,j*.306),.062*scale,iron,0,4);
  b.block(...P(0,3.032),1.36*scale,.38*scale,1.36*scale,tile,0,a,.27);
  b.rod(P(0,3.154),P(0,3.2),.253*scale,accent,1,8,.241*scale);
  b.rod(P(0,3.22),P(0,3.553),.22*scale,gold,0,6,.018*scale);
}

function tree(b,petals,rand,angle,r,scale,rose){
  const side=angle<0?1:-1;
  const point=(x,y,z)=>add(spot(angle,r,0),mul([cos(angle)*x+sin(angle)*z,y,cos(angle)*z-sin(angle)*x],scale));
  const bark=[.21,.093,.126];
  spill(b,point(.55,.539,-.68),[1.19,.447,.286],scale*3.84,.43);
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    b.rod(point(.071*cos(a),.19+.663*(.5+.5*cos(5*a)),.071*sin(a)),point(.869*cos(a),.137,.705*sin(a)),.196*scale,bark,.32,6,.063*scale);
  }
  // The waterline meets a little stone island under each tree.
  b.block(...point(0,.079,0),2.18*scale,.239*scale,1.832*scale,tile,0,angle,.91);
  for(let i=0;i<10;i++){
    const t=i*tau/10;
    b.block(...point(.994*cos(t),.073,.862*sin(t)),.576*scale,(.29+.113*cos(t*3.))*scale,.59*scale,i%3?iron:tile,0,angle+t,.626);
  }
  const crown=(p,s)=>{
    for(let j=0;j<15;j++){
      const a=rand()*tau,d=s*rand(),o=add(p,[cos(a)*d,.22*rand()+.13*sin(a),sin(a)*d*.8]);
      const R=(.159+rand()*.371)*scale, color=mul(rose,.56+.73*rand());
      const q=k=>add(o,[R*cos(k*tau/5),R*(.49*rand()-.24),R*sin(k*tau/5)]);
      let prev=q(0);const top=add(o,[0,.43*R,0]);
      // Keep the rim closed, and give the leaf clusters radial coordinates.
      const first=prev;
      for(let k=1;k<=5;k++){
        const vert=q(k),next=k===5?first:vert;
        petals.face([prev,top,next],color,-2,[0,0,.5,1,1,0]);
        prev=next;
      }
      if(j%2===0)petals.face([o,add(o,[.09,-.1,0]),add(o,[-.01,.1,.08])],mul(rose,1.38),1);
    }
  };
  const arm=(p,x,y,z,len,w,depth)=>{
    const q=point(x,y,z);
    if(depth<2)b.rod(p,q,w*scale,bark,.32,6,w*scale*.69);
    else {
      let last=p;
      for(let k=1;k<=6;k++){
        const t=k/6,d=sin(t*Math.PI)*scale;
        const v=add(add(mul(p,1-t),mul(q,t)),[side*.25*d,.148*d,-.133*d]);
        b.rod(last,add(v,mul(sub(v,last),.097)),w*scale*(1.08-.31*(t-1/6)),bark,.32,8,w*scale*(1.052-.31*t));
        last=v;
      }
    }
    if(depth===0){crown(q,1.05*scale);return;}
    for(let m=0;m<3;m++){
      const ang=tau*(m/3+rand()*.24);
      arm(q,x+len*(sin(ang)+.23*side),y+len*(rand()*.9+.07),z+len*cos(ang),len*.62,w*.53,depth-1);
    }
  };
  for(let j=0;j<6;j++){
    const at=t=>point(-.24*side*t-.138*sin(t*Math.PI),2*t-.2,.136*sin(t*Math.PI));
    b.rod(at(j/6),at((j+1.16)/6),(.397-j*.017)*scale,bark,.32,9,(.37-j*.017)*scale);
  }
  arm(point(-.24*side,1.8,0),.3*side,3.63,0,2.34,.26,3);
}
function lantern(b,p,s){
  spill(b,p,[1.48,.425,.121],s*3.95,.71);
  if(b.festivalLamp)return b.festivalLamp(p,s);
  const q=(x,y,z)=>add(p,[x*s,y*s,z*s]);
  const levels=[[-.46,.182],[-.369,.268],[-.204,.346],[.212,.346],[.366,.268],[.446,.182]];
  for(let i=0;i<levels.length-1;i++){
    const [h,w]=levels[i],[k,v]=levels[i+1];b.rod(q(0,h,0),q(0,k,0),s*w,i%4?[1.718,.577,.195]:red,i%4?-6:0,7,s*v);
  }
  b.rod(q(0,.431,0),q(0,.55,0),s*.196,iron,0,6,s*.163);
  b.rod(q(0,-.47,0),q(0,-.99,0),.047*s,ember,1,5,.016*s);
}
function astrolabe(b,a,r,y,R,c){
  const center=spot(a,r,y);
  for(let j=0;j<3;j++)b.hoop(center,R*(1-.085*j),R*(j?.004:.011),j===1?gold:c,a,.13*j,0,tau,72);
  const P=(t,f)=>add(center,add(mul([cos(a),0,-sin(a)],R*f*cos(t)),[0,R*f*sin(t),0]));
  for(let i=0;i<48;i++){
    let t=tau*i/48; b.rod(P(t,.98),P(t,i%4?.949:.882),R*.004,gold,1,3);
    if(i%6===0)b.face([P(t,.67),P(t-.058,.81),P(t,1.20),P(t+.058,.81)],mul(c,.82),1);
  }
}
// Light scatters through a different shell from the opaque lunar sphere.
export const atmosphere=`
uniform float clock;
uniform vec3 haze,halo,lunar;
uniform float lunarRad,totality;
float hsh(vec2 p) {vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+31.32);return fract((q.x+q.y)*q.z);}
float air(vec2 p){vec2 g=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(g),hsh(g+vec2(1.,0.)),f.x),mix(hsh(g+vec2(0.,1.)),hsh(g+1.),f.x),f.y);}
vec3 heaven(vec3 d){
 float a=atan(d.x,d.z), h=max(0.,d.y);
 // Evaluate the cloud field from the unit direction. Angular noise
 // used to jump from +pi to -pi over the bridge and behind the station.
 vec2 p=vec2(d.x+.39*d.z,h+.057*d.z);
 vec3 c=mix(vec3(.018,.023,.109),haze,exp(-h*6.25));
 c+=vec3(.38,.163,.27)*exp(-h*16.);
 vec2 wind=p*vec2(5.,29.)+vec2(.013*clock,0.);
 wind.y+=1.5*sin(a*4.+h*7.);
 float q=air(wind)*.6+.25*air(wind*2.6)+.15*air(wind*6.);
 float veil=smoothstep(.29,.78,q)*smoothstep(.01,.30,h);
 c+=veil*vec3(.201,.084,.217);
 c+=vec3(.196,.158,.214)*smoothstep(.62,.93,q)*smoothstep(.03,.29,h);
 float edge=smoothstep(.54,.62,q)*(1.-smoothstep(.62,.69,q));
 c+=halo*.087*edge*smoothstep(.07,.37,h);
 float thick=h-.24-.13*sin(a*2.+.12*clock);
 c+=halo*.14*exp(-abs(thick)*13.)*(.5+.5*air(wind*vec2(9.,.08)));
 vec2 sp=vec2(d.x+.44*d.z,d.y+.32*d.z)*152.;float st=hsh(floor(sp));
 c+=vec3(.87,.89,1.07)*step(.976,st)*(1.-smoothstep(.04,.21,length(fract(sp)-.5)))*(.71+.25*cos(284.*st+clock*1.45));
 vec3 m=normalize(lunar-cameraPosition);
 float dist=length(d-m), rad=lunarRad/length(lunar-cameraPosition);
 float th=atan(d.y-m.y,d.x-m.x);
 float drag=air(vec2(cos(th),sin(th))*18.+clock*.15);
 float e=abs(dist-rad);
 float ribbon=(.46+.54*sin(12.*th+.21*clock+3.*drag));
 c+=halo*pow(max(0.,ribbon),4.)*.19*exp(-e*15.)*smoothstep(.003,.019,e);
 c+=vec3(.53,.205,.265)*veil*exp(-e*5.9);
 c+=halo*(.18+.36*drag)*exp(-e*20.)+vec3(.86,.86,1.18)*exp(-e*282.);
 c+=halo*(.34*exp(-e*(90.-drag*41.)));
 ${corona}
 return c;
}`;
function moon(u){
 const m=new T.Mesh(new T.SphereGeometry(1,84,44),new T.ShaderMaterial({uniforms:u,
 vertexShader:`varying vec3 vN,vW;void main(){vN=normal;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
 fragmentShader:u.keepMoon?.value ? eclipseMoon : `uniform vec3 halo;uniform float clock;varying vec3 vN,vW;
 void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
  float a=max(0.,dot(V,N));
  vec3 c=vec3(.046,.044,.139)+vec3(.056,.049,.132)*(1.-a);
  float l=clamp(dot(N,normalize(vec3(-.68,.76,-.02))),0.,1.);
  c+=halo*.42*pow(1.-a,5.);
  c+=vec3(1.,.81,.69)*(1.6+pow(l,6.))*exp(-a*a*(66.-51.*pow(l,5.)));
  gl_FragColor=vec4(c,1.);
 }`}));
 m.position.copy(u.lunar.value);m.scale.setScalar(u.lunarRad.value);return m;
}
const skies={
 moonBay:[0x5555b6,0x9bf4ff],stage1:[0x564698,0xff488d],akiba:[0x3951a0,0x56eafa],asakusa:[0x873f78,0xffba87],tower:[0x563d82,0xfb7644],
 stage2:[0x343065,0x99b8ff],maple:[0xa85966,0xffc55e],purgatory:[0x8e3a3a,0xff873b],glass:[0x256b86,0x61ffd9],ruins:[0x43456e,0xbbbafa],astral:[0x405689,0xffe0a2],
 roof:[0x29486f,0x7ef6ff],station:[0x446887,0x97ffdc],moon:[0x6c5c96,0xff99ee],court:[0x535f8d,0x95e7ff]
};
export function worldUniforms(id,clock){
 const [h,c]=skies[id]||skies.moonBay,bay=id==='moonBay',a=bay?.175:-.28;
 return {clock,haze:{value:new T.Vector3(...toRGB(h))},halo:{value:new T.Vector3(...toRGB(c))},
    totality:{value:0},keepMoon:{value:id==='stage2'||id==='moon'},
    lunar:{value:id==='stage2'?new T.Vector3(146,135,371):new T.Vector3(...spot(a,425,bay?38:130))},lunarRad:{value:id==='stage2'?61:bay?24:44}};
}
// Buildings follow the boulevards around a free, circular combat space.
// Width is along the tangent. Local negative Z faces the player.
function wardLayers(id,b,r,accent,lite,letters){
  if(id==='asakusa'||id==='court'||id==='maple'){
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      if(j%2===0){
        if(id==='court'&&j!==4)continue;
        gate(b,a,29,id==='maple'?1.33:1.63,id==='asakusa'&&j===0);
        temple(b,a,48,j===0?1.73:1.39,lantern);
      }
      else pagoda(b,a,33,1.67,3);
      for(const m of [-1,1]){
        walkway(b,a+.21*m,25.38,gold,1.21);
        const cable=(i,h=0)=>spot(a+m*(.175+i*.043),25.788,5.223+Math.pow(i-2,2)*.133+h);
        for(let i=0;i<5;i++){
          lantern(b,cable(i,-.563),1.);
          if(i<4)b.rod(cable(i),cable(i+1),.031,iron,0,3);
        }
        for(let i of [0,4]){
          // Let the end lanterns swing clear of the support posts.
          const k=b.festivalLamp?i+(i===0?-.49:.49):i;
          if(k!==i)b.rod(cable(i),cable(k),.031,iron,0,3);
          b.rod(cable(k),cable(k,k===i?-6:-6.4),.081,iron,0,5);
          b.rod(cable(k),cable(k,.26),.113,gold,1,6);
        }
      }
    }
  }
  if(id==='stage1'||id==='akiba'||id==='tower') metropolis(b,id,r,letters,lite);
  if(id==='purgatory'||id==='astral')outerArcade(b,id,lite);
}
function orbitCity(root,u,lite){
  const rails=new Batch(),collars=[];
  const arch=orbitalKeep(Batch,u,lite,true);
  for(let j=0;j<16;j++){
    const a=(j+.5)*tau/16;
    for(let d of [-1,1]){
      const v=a+d*.018;
      rails.rod(spot(v,23,-74),spot(v,23,154),.188,d<0?iron:cold,d>0?1:0);
    }
    for(let h=-72;h<=152;h+=9.37){
      rails.block(...spot(a,23,h),1.19,.327,.583,iron,0,a);
      rails.block(...spot(a,23,h+.138),1.194,.046,.588,cold,1,a);
      if(j%2===0){
        rails.rod(spot(a-.015,23,h),spot(a+.015,23,h+2.46),.041,silver,0,4);
        rails.rod(spot(a+.015,23,h+2.46),spot(a-.015,23,h+4.92),.041,silver,0,4);
      }
    }
  }
  const lift=rails.mesh(u);lift.userData.noProbe=true;root.add(arch,lift);
  const ring=new Batch();
  for(let j=0;j<64;j++){
    const a=tau*j/64;
    for(let z of [22.21,23.81])
      ring.block(...spot(a,z,0),2.48,.487,.362,z>23?iron:silver,0,a);
    ring.block(...spot(a,21.975,0),2.044,.093,.035,cold,1,a);
    ring.rod(spot(a,22.21,.162),spot(a+tau/64,23.81,.162),.122,iron);
    if(j%4===0) ring.block(...spot(a,23,0),2,.974,2.24,iron,0,a);
  }
  const collar=ring.mesh(u);collar.userData.noProbe=true;
  for(let i=0;i<5;i++){const g=i?collar.clone():collar;collars.push(g);root.add(g);}
  return alt=>{
    arch.position.y=170*(1-alt);
    // At docking the guide rails descend below the sight line of the
    // battlements. Leave the eclipse unobstructed above the forecourt.
    const t=Math.min(1,Math.max(0,(alt-.80)/.20));
    lift.position.y=-162*t*t*(3-2*t);
    lift.visible=alt<1;
    collars.forEach((o,i)=>{
      o.position.y=((i*35+875-alt*783)%175)-70+lift.position.y;
      o.visible=lift.visible;
    });
  };
}

export function worldLayers(root,id,u,lite=false,home=false){
  Object.assign(u,buildingMaps(lite));
  const bay=id==='moonBay',lift=id==='stage2', city=['stage1','akiba','tower','roof','station','glass'].includes(id),japan=['maple','asakusa','court','ruins'].includes(id);
  const r=rng(63*id.charCodeAt(0)+id.length*45),b=new Batch(),flowers=new Batch(),hang=new Batch(),far=new Batch();
  const accent=u.halo.value.toArray(),color=mul(accent,1.45);
  const festival=id==='asakusa'?festivalLamps(root,u,lite):null;
  if(festival){
    b.festivalLamp=festival.lamp;
    hang.festivalLamp=(p,s)=>festival.lamp(p,s,true);
  }
  const turnTower=towerTerrace(root,b,u,id,lite);
  const liftStep=lift?orbitCity(root,u,lite):null;
  const preview=id==='moon';
  if(preview){
    // The selection camera looks south, opposite the arrival cinematic.
    const keep=orbitalKeep(Batch,u,true);
    keep.rotation.y=Math.PI+.038;
    root.add(keep);
  }
  let railStep,waterStep;
  const orbitalStep=(lift||id==='astral'||id==='purgatory')?celestial(root,b,u,id,rng(667),lite):null;
  district(b,id,rng(941));
  {
    if(!bay){
      const sky=new T.Mesh(new T.SphereGeometry(768,42,26),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,extensions:{derivatives:id==='astral'},
        vertexShader:`varying vec3 W;void main(){W=position;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
        fragmentShader:`varying vec3 W;${atmosphere}
          ${id==='astral'?ASTRAL_HEAVENS:''}
          void main(){gl_FragColor=vec4(${id==='astral'?'astralHeaven':'heaven'}(normalize(W-cameraPosition)),1.);}`}));
      sky.renderOrder=-120;root.add(sky);
    }
    root.add(moon(u));
    if(!city)mountainRange(far,rng(346),id,lite);
    if(city||bay)skyline(far,r,city,color,id);
    if(bay){
      harborDistrict(far,lite);
      waterStep=waterfront(root,b,u,lite,home);
      tower(b,-.155,94,.501,[2.06,.51,.11]);bridge(b,.67,82);
      pagoda(b,-.393,53,.98,5);pagoda(b,2.86,56,1.7,5);
      bridge(b,2.31,87);tower(b,-1.74,93,1.3,cold);
      astrolabe(b,-1.022,55,16,12,gold);
    }
    if(japan||bay){
      if(id!=='ruins')for(let i=0;i<(bay?3:7);i++)pagoda(b,1.33+i*1.93,36+r()*24,.78+.66*r(),3+2*(i%2));
      const angles=bay?[-.19,.331,1.55,-2.25,2.37]:[-.74,.88,1.66,-1.94,2.69];
      angles.slice(0,lite?3:5).forEach((a,i)=>{
        const radius=(bay?20:28)+r()*5, height=1+r()*.38;
        // Lift the lowest branch over the moon in the lobby's long lens.
        tree(b,flowers,r,a,radius,bay&&home&&i===1?1.55:height,id==='maple'?[1.2,.36,.124]:[1.04,.5,.77]);
      });
    }
    const festivalLights=bay||id==='asakusa'||id==='maple'||id==='court'||id==='tower';
    for(let i=0;!lift&&!preview&&i<(lite?29:68);i++){
      const a=r()*tau;let y=.62+11*r()**2;
      const p=spot(a,(bay?19:30)+r()*18,y),size=.26+.65*r();
      if(festivalLights)lantern(hang,p,size);
    }
    if(bay){
      for(let i=0;i<34;i++){
        const a=r()*tau;lantern(hang,spot(a,18+r()*8,.28),.35);
      }
    }else if(city){
      const crossing=id==='akiba'||id==='stage1';
      if(!crossing)tower(b,2.64,68,1.44,color);
      if(id==='tower'){
        for(const sx of [-1,1])for(const sz of [-1,1]){
          spill(b,[sx*6.38,1.1,39+sz*6.13],[1.87,.419,.064],7.8,.859);
          spill(b,[sx*5.31,6.21,39+sz*5.51],gold,4.22,.62);
        }
        // Stay clear of the four avenue axes, parked signs and arcade eaves.
        for(let [angle,radius] of [[-.51,30],[.53,30],[1.838,31.45],[-2.023,30]]){
          tree(b,flowers,r,angle,radius,1.258,[1.03,.486,.266]);
        }
      }
      if(crossing)railStep=commuter(root,b,u,id,lite);
      else{
        bridge(b,-1.72,66);astrolabe(b,.94,45,24,12,color);
        if(id==='station'||id==='glass')railStep=railway(root,b,u,id==='station'?28:27.62,id==='station'?5.26:9.51,color,lite);
      }
    }
  }
  const signs=['stage1','akiba','tower'].includes(id)?districtSigns(lite,id):null;
  wardLayers(id,b,r,color,lite,signs?.letters);signs?.finish(root,u);
  const traffic=id==='stage1'?shibuyaTerminal(root,b,u,lite):null;
  if(festival){chochin(root,b,u,lite);festival.finish();}
  const display=id==='akiba'?scrambleVision(lite,true):null;
  if(display){
    eastWards(root,b,u,id,lite,display);
    mansei(root,b,u,lite);
    chuo(root,b,u,lite);
  }
  display?.finish(root,u);
  if(!bay&&!lift&&!preview&&id!=='stage1'&&id!=='akiba'){
    // Each duel court has its own occluding constellation, in front of its sky.
    const N=id==='astral'?9:japan?2:3;
    for(let i=0;i<N;i++){
      const a=i*tau/N+.54,f=.6+r();
      const P=spot(a,38+15*r(),13+18*r());
      const w=(id==='purgatory'?2.7:1.2)*f;
      b.rod(add(P,[0,-6*f,0]),P,.02,iron,0,5,w);
      b.rod(P,add(P,[0,11*f,0]),w,mul(accent,.58),0,5,.023);
      for(let k=0;k<3;k++)b.rod(add(P,[0,k*.54,0]),add(P,[0,k*.54+.133,0]),w*1.06,color,1,5);
      if(i===0&&id!=='astral'&&id!=='purgatory')astrolabe(b,a,46,P[1],8.6*f,color);
    }
  }
  if(bay){
    for(let [a,f] of [[-.72,1.33],[.92,1.33],[2.28,1.19],[-2.33,1.41],[Math.PI,1.62]])gate(b,a,23,f);
    for(let j=0;j<24;j++){if(!j||j===1||j===23)continue;walkway(b,j*tau/24,17.63,gold,.79);}
    tree(b,flowers,r,-.35,18.4,.81,[1.19,.59,.86]);
    tree(b,flowers,r,.648,18.99,.77,[.94,.416,.794]);
  }
  if(city)architecture(root,b,u,id,lite);
  if(far.idx.length)root.add(far.mesh(u));
  if(b.idx.length)root.add(b.mesh(u));
  if(flowers.idx.length)root.add(flowers.mesh(u,true));
  const floating=hang.idx.length?hang.mesh(u,true):null;if(floating)root.add(floating);
  u.tDistrict=bakeDistrict(root,lite);
  return (t,alt=0)=>{liftStep?.(alt);turnTower?.(t);railStep?.(t);traffic?.(t);waterStep?.(t);orbitalStep?.(t,alt);u.clock.value=t;if(floating){floating.rotation.y=.014*t;floating.position.y=.085*Math.sin(t*.8)}};
}
export function rebuildHorizon(st,G){
 if(!st||st.astra||st.name==='moonBay')return st;
 st.astra=true;
 if(st.name!=='stage2'&&st.sky?.mesh)st.sky.mesh.visible=false;
 const u=worldUniforms(st.name,{value:0}), advance=worldLayers(st.root,st.name,u,G.qname==='low'||G.qname==='mid');
 // Duel stages have no avenue probe. Bake just the lights in their own sky.
 const probe=lightProbe(st.root,null), release=st.dispose;
 u.tStreetLight={value:probe};
 st.dispose=function(){u.tDistrict.value.dispose();probe.dispose();release?.call(st);};
 const original=st.update;
 st.update=function(dt,t){original?.call(st,dt,t);advance(t);};
 return st;
}
