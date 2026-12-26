import { CamelliaRain } from '../fx/camellia_rain.js';

// Two clocks share the same falling crystals. A swing adds its own pattern,
// without ever consuming or resetting the rain that starts in the second form.
// The ground mark, the ruby and its single damage event use the same snapshot.
const TAU=Math.PI*2;
export class CamelliaStorm {
  constructor(boss,hazards){
    this.b=boss;
    this.hazards=hazards;
    this.fx=new CamelliaRain(boss.G.scene,boss.G.stage);
    this.drops=[];
    this.clear();
  }
  clear(){
    this.drops.length=0;
    this.nextRain=.13;
    this.beat=0;
    this.soundDelay=0;
    this.fx.hide();
  }
  dispose(){
    if(this.disposed)return;
    this.clear();
    this.disposed=true;
    this.fx.dispose();
  }
  // Uniform by area, independent of both fighters. Keep the whole warning
  // on the floor and avoid stacking rings that are still counting down.
  randomSite(r){
    const st=this.b.G.stage;
    for(let i=0;i<32;i++){
      const a=TAU*Math.random(),dist=(st.arena-r)*Math.sqrt(Math.random());
      const x=st.cx+dist*Math.sin(a),z=st.cz+dist*Math.cos(a);
      if(!this.drops.some(d=>d.age<d.wind&&!d.seed?.gone&&
        Math.hypot(x-d.origin.x,z-d.origin.z)<r+d.r+.18))return {x,z};
    }
    return null;
  }
  drop(r,wind,power,heavy=false){
    if(this.disposed||this.drops.length>=this.fx.capacity)return;
    const site=this.randomSite(r);
    if(!site)return;
    const b=this.b,origin=new THREE.Vector3(site.x,b.G.stage.groundY,site.z);
    this.drops.push({origin,r,wind,age:0,heavy,damage:power*(b.duel?.damage||1)});
  }
  seed(seed,r){
    this.drops.push({seed,origin:seed.root.position,r,age:0,wind:seed.warn,heavy:false});
  }
  cut(heavy=false){
    const ph=this.b.phase,wind=(heavy?.94:.86)-.052*ph;
    this.drop(heavy?1.46:1.10,wind,(heavy?124:88)+ph*8,heavy);
    if(heavy||ph===2)this.drop(1.04,wind+.13,95);
    if(heavy)this.drop(1.04,wind+.13,95);
  }
  slam(){
    for(let i=1;i<4+this.b.phase;i++)this.drop(1.09,.89+.065*i,116);
  }
  shower(){
    const last=this.b.phase===2,wind=last?.76:.91,damage=last?113:89;
    this.drop(last?1.19:1.04,wind,damage);
    this.drop(1.02,wind+.13,damage);
    if(last||this.beat%2)this.drop(.98,wind+.23,damage);
    if(last)this.drop(1.06,wind+.32,damage);
    this.beat++;
  }
  update(dt){
    if(this.disposed)return;
    const b=this.b,G=b.G,p=G.player;
    if(!b.alive||b.state==='dead'||b.state==='wait'||b.state==='phase'||p.dead){
      this.clear();return;
    }
    if(G.cinematic||G.flow?.ultActive||p.control===false){
      this.fx.hide();return;
    }
    this.soundDelay-=dt;
    const h=p.hitPos||p.pos;
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i],age=d.age;
      // Sown crystals already advance in CrystalGarden, even on a slow frame.
      if(d.seed?.gone){this.drops.splice(i,1);continue;}
      d.age=d.seed?d.seed.age:d.age+dt;
      if(!d.seed&&age<d.wind&&d.age>=d.wind){
        const q=d.origin;
        if(Math.hypot(q.x-h.x,q.z-h.z)<=d.r)
          this.hazards.impact(d.damage,q,{unblockable:true,knock:d.heavy?6:3.4});
        if(this.soundDelay<=0){
          G.audio.sfx('shard',d.heavy?.52:.29,d.heavy?.82:1.25);
          this.soundDelay=.14;
        }
      }
      if(d.age>d.wind+.43)this.drops.splice(i,1);
    }
    if(b.phase>=1){
      this.nextRain-=dt;
      if(this.nextRain<=0){
        this.shower();
        this.nextRain+=b.phase===2?.58:.94;
      }
    }
    this.fx.show(this.drops);
  }
}
