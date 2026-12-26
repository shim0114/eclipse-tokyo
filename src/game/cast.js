import { MoonEmperorModel } from '../char/moon_emperor.js';
import { DuelForms } from './duel_forms.js';
import { HibanaModel,HozukiModel } from '../char/boss_models.js';
import {inspectionGlass,inspectMachine} from './machine_portrait.js';
import {FLIGHT} from './dragon_flight.js';
import {TankBoss} from './boss_tank.js';
import {BlackDragon} from '../char/black_dragon.js';
// Actors in the title are the battle models, attached only while selected.
import { Android } from '../char/android.js';
import { Animator } from '../char/anim.js';
import { androidClips } from '../char/clips_android.js';
import { YataModel } from '../char/mech_yata.js';
import { DUELISTS, EMPEROR } from './duel_roster.js';
import { createMikage, MikageRegalia } from '../char/mikage_court.js';
import { Heroine } from '../char/heroine.js';
import { lookPalette, PAL_MIKAGE } from '../char/palettes.js';
import { heroineClips } from '../char/clips_heroine.js';
import { FACE } from '../char/face_tex.js';
const roster=[
  ['kaguya','カグヤ'], ...DUELISTS.map(d=>[d.id,d.name,d]),
  [EMPEROR.id, EMPEROR.name, EMPEROR],
  ['elite','紅月の衛士'],['yata','八咫烏'],
  ['dragon','黒龍'],['ninja','夜叉'],['trooper','白面'],['shield','金剛'],['gunner','青藍'],
  ['sniper','遠見'],['heavy','荒神'],['hibana','ヒバナ'],['hozuki','鬼灯'],['tank','土蜘蛛'],
];
export function cast(G,home){
  const name=document.getElementById('cast-name');
  const duel=document.getElementById('cast-duel'),box=document.getElementById('cast');
  const fly=document.createElement('button');
  fly.id='cast-flight';fly.type='button';fly.textContent='飛翔';fly.hidden=true;
  fly.title='紫電天翔を再生';fly.setAttribute('aria-label','紫電天翔を再生');
  box.insertBefore(fly,duel);
  const mirror=document.createElement('button');
  mirror.id='cast-mirror';mirror.type='button';mirror.textContent='分身戦';mirror.hidden=true;
  mirror.title='シズルの最終形態と練習';box.insertBefore(mirror,duel);
  mirror.addEventListener('click',()=>{
    if(mirror.hidden||box.classList.contains('changing')||G.state!=='title')return;
    G.audio.init();G.opening.cancel();G.input.flush();
    G.duels.start('shizuru',true,'mirrors');
  });
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let airTime=null,showcase=0,glass=null;
  const smooth=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
  fly.addEventListener('click',()=>{
    if(fly.hidden||fly.disabled||box.classList.contains('changing'))return;
    airTime=-.68;G.audio.init();
  });
  let current=0, actor=null, animator=null, group=null,reg=null,knight=null;
  const gaze=new THREE.Vector3();
  // Each sitter has a different resting line through the hips, shoulders and neck.
  const bearing={
    mikage:[-.21, 6, 3,-3,-2, -.035,.028,.022, FACE.neutral],
    tsubaki:[.28,-9,-5, 2,-4,  .046,.041,.017, FACE.soft],
    shizuru:[.12,-4, 4, 3, 1,  .029,-.041,.039, FACE.soft],
    nagi:[-.29, 7,-6,-2,-1,  .011,.016,.013, FACE.soft],
    astraya:[.22,-4, 3, 1,-6, .021,.077,.061, FACE.neutral]
  };
  let galleryRegalia=null;
  function pose(t,dt,start){
    const k=bearing[knight.id],b=animator.add,breath=Math.sin(t*1.72+current),turn=Math.sin(t*.73);
    group.rotation.y=Math.PI+k[0]+.047*turn;
    b.fill(0);b[4]=k[1];b[11]=k[2]+.64*breath;
    b[13]=-k[1]*.52;b[15]=k[4]+.87*breath;b[16]=-k[0]*38-k[1]*.47+2.23*turn;
    b[17]=k[3]+.79*Math.sin(t*.83);b[18]=-.018;b[19]=-.012+.006*breath;
    b[30]=k[5];b[31]=k[6]+.008*Math.sin(t*1.72-.63);b[32]=k[7];
    if(start)gaze.set(0,1.58,-4);else gaze.copy(G.camera.position);
    actor.gazeTarget=gaze;
    animator.update(dt);
    if(start)actor.resetSoft();
    actor.update(dt,0);
    galleryRegalia?.update(dt);
    if(reg){group.updateMatrixWorld(true);reg.update(dt,group.rotation.y);}
  }
  function choose(id){
    const d=DUELISTS.find(d=>d.id===id),pal=lookPalette(d.look,PAL_MIKAGE);
    const lite=d.legacy||G.qname==='low'||G.qname==='mid';
    const opt={lite,faceRes:G.qname==='low'?512:1024,
      faceEdge:lite?2048:Math.min(G.renderer?.capabilities?.maxTextureSize||2048,4096)};
    actor=d.legacy?createMikage(G.scene,opt):new Heroine(G.scene,pal,{...opt,look:d.look,costume:d.costume,portrait:d.portrait,weapon:'katana'});
    group=actor.group;group.position.set(0,0,-2);
    if(d.legacy){reg=new MikageRegalia(actor,G.scene);reg.setForm(0);}
    for(const l of actor.garments||[]){
      const range=l.mesh.userData.costumePhaseRange;
      if(range)l.mesh.visible=range[0]<=0&&range[1]>=0;
    }
    if(id==='tsubaki'||id==='astraya'){
      galleryRegalia=new DuelForms({h:actor,G,duel:d});
      galleryRegalia.phase=2;galleryRegalia.setPhase(2);
    }
    knight=d;animator=new Animator(actor,heroineClips());
    animator.sway=.46;animator.play('stand',{blend:0});
    actor.bladeTarget=0;actor.setExpression(bearing[d.id][8]);
    pose(0,0,true);
  }
  function change(index){
    if(galleryRegalia){galleryRegalia.dispose();galleryRegalia=null;}
    if(glass){glass.dispose();glass=null;}
    if(reg){reg.dispose();reg=null;}
    if(actor){G.scene.remove(group);actor.dispose();actor=animator=group=knight=null;}
    current=(index+roster.length)%roster.length;
    const [kind,label,entry]=roster[current];
    const dragon=kind==='dragon';
    fly.hidden=!dragon;fly.disabled=false;
    mirror.hidden=kind!=='shizuru';
    document.getElementById('splash').classList.remove('dragon-sky');
    airTime=dragon&&!reduced?-2.82:null;showcase=0;
    const ready=(!!entry&&kind!=='emperor')||kind==='hibana'||kind==='hozuki'||kind==='tank'||kind==='yata'||kind==='dragon';
    duel.hidden=!ready;box.classList.toggle('challenger',ready);
    if(ready)duel.setAttribute('aria-label',label+'と対決');else duel.removeAttribute('aria-label');
    box.style.setProperty('--crest',entry?.accent||'#ffe0c9');
    name.textContent=label;name.dataset.kind=kind;
    G.player.h.setVisible(!current);home();
    if(!current)return;
    if(G.refl)G.refl.fresh=false;
    if(kind==='emperor'){
      actor=new MoonEmperorModel();group=actor.root;knight=entry;
      group.position.set(0,0,-2);group.scale.setScalar(.198);group.rotation.y=Math.PI;
      G.scene.add(group);actor.pose(1,1);return;
    }
    if(entry){choose(kind);return;}
    if(kind==='hibana'||kind==='hozuki'){
      const gun=kind==='hibana', Model=gun?HibanaModel:HozukiModel;
      actor=new Model(G.scene,{faceRes:1024});group=actor.h.group;
      actor.anim.play(gun?'hbEasy':'hzTall',{blend:0});
      actor.h.setExpression(gun?FACE.grin:FACE.smile);
      actor.place(new THREE.Vector3(0,0,-2),Math.PI+(gun?.19:-.22));
      actor.pose(0);actor.h.resetSoft();return;
    }
    if(kind==='tank'){
      actor=new TankBoss(G,0,0);actor.place(0,0,0);
      group=actor.root;
      group.scale.setScalar(.185);
    }else if(kind==='dragon'){
      actor=new BlackDragon(G.scene,{detailed:G.qname!=='low'});group=actor.root;group.scale.setScalar(.265);
    }else if(kind==='yata'){
      actor=new YataModel();actor.snap('hover');actor.flap(.31,.52);actor.em.weapon=.63;
      group=actor.root;G.scene.add(group);group.scale.setScalar(.18);
    }else{
      actor=new Android(G.scene,kind);group=actor.group;
      glass=inspectionGlass(G.scene,kind);
      if(kind==='gunner')actor.gripLocal=[0,.4,.03];
      animator=new Animator(actor,androidClips());animator.breath=.106;
      const ready={ninja:'njIdle',elite:'idle',gunner:'aimIdle',sniper:'aimIdle',heavy:'hvIdle',shield:'shIdle'};
      animator.play(ready[kind]||'idle',{blend:0});
      group.scale.setScalar(kind==='heavy'?1.065:.988);
      actor.rig.worldScale=group.scale.x;
    }
    group.position.set(0,1,-2);group.rotation.y=Math.PI;
    if(G.refl)G.refl.fresh=false;
    if(G.post.portrait)G.post.portrait.blur=0;
  }
  // Let the browser paint the pending name before a cold costume mesh is built.
  let pending=null,serial=0;
  function schedule(index){
    const seq=++serial;
    pending=(index+roster.length)%roster.length;
    name.textContent=roster[pending][1];box.classList.add('changing');
    duel.disabled=true;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(seq!==serial)return;
      const next=pending; pending=null;
      try{if(next!==current)change(next);else name.textContent=roster[current][1];}
      finally{box.classList.remove('changing');duel.disabled=false;}
    }));
  }
  for(const b of document.querySelectorAll('[data-swap]'))b.addEventListener('click',()=>schedule((pending??current)+Number(b.dataset.swap)));
  duel.addEventListener('click',()=>{
    if(duel.hidden||duel.disabled||G.state!=='title'||knight===EMPEROR)return;
    const id=roster[current][0],isKnight=!!knight;
    G.audio.init();G.opening.cancel();G.input.flush();
    if(id==='hibana'||id==='hozuki')G.flow.jumpTo(id==='hibana'?2:3,'boss');
    else if(id==='dragon') G.duels.start('nagi',true,true);
    else if(isKnight)G.duels.start(id);else G.skirmish.start(id);
  });
  name.addEventListener('click',()=>schedule(0));
  return {
    get machine(){return !!glass},get showcase(){return showcase},get group(){return group},get knight(){return knight},get model(){return actor},get kind(){return roster[current][0]},change,
    show(id){
      const i=roster.findIndex(row=>row[0]===id);
      if(i>=0)change(i);
    },
    update(t,dt){
      if(!actor)return;
      if(knight?.id==='emperor'){
        group.rotation.y=Math.PI+.124*Math.sin(t*.67);actor.pose(dt,1);return;
      }
      if(knight){pose(t,dt,false);return;}
      if(actor instanceof HibanaModel||actor instanceof HozukiModel){
        const gun=actor instanceof HibanaModel;
        actor.h.gazeTarget=G.camera.position;
        group.rotation.y=Math.PI+(gun?.19:-.22)+.068*Math.sin(t*.82);
        actor.anim.add[16]=(gun?-9:8)+1.46*Math.sin(t*.74);
        actor.pose(dt);actor.h.update(dt,0);return;
      }
      if(actor instanceof TankBoss){
        // Solve six legs at game scale, then move the entire posed figure.
        group.position.set(0,0,0);group.rotation.set(0,0,0);group.scale.setScalar(1);
        group.updateMatrixWorld(true);
        actor.turretYaw=.34*Math.sin(t*.91);actor.tiltT=.035*Math.cos(t*.79);
        actor.hullYT=2.46+.099*Math.sin(t*1.66);
        actor.updateModel(dt);
        group.scale.setScalar(.185);group.position.set(0,.013,-2);
        group.rotation.y=Math.PI+.29*Math.sin(t*.62);
        return;
      }
      const air=actor instanceof YataModel;
      group.rotation.x=air?.16:0;
      group.position.y=air?1.29+.075*Math.sin(2.41*t):0;
      group.rotation.y=Math.PI+(air?.28:.095)*Math.sin(t*.62);
      if(actor instanceof BlackDragon){
        const a=airTime,duration=FLIGHT.duration;
        const p=a===null?0:Math.max(0,Math.min(1,a/duration));
        const flying=a!==null&&a>=0&&a<duration;
        showcase=a===null?0:smooth((a+.68)/.94)*(1-smooth((a-duration+.04)/.84));
        const curve=smooth((p-.12)/.27)*(1-smooth((p-.4)/.42));
        group.rotation.y=Math.PI+.39*Math.cos(actor.time*.49)+curve*.99;
        actor.update(dt,flying?{action:'flight',progress:p,bank:-.79*curve}:{action:'idle',progress:0});
        if(a!==null){
          const next=a+Math.min(dt,.1);
          if(next>=duration+.8)airTime=null;
          else airTime=next;
        }
        fly.disabled=airTime!==null&&airTime>-.675;
        document.getElementById('splash').classList.toggle('dragon-sky',showcase>.28);
      }else if(air){actor.look(.24*Math.sin(t*1.4),.15);actor.update(dt);}
      else {
        const age=actor.servoTime;
        group.rotation.y=Math.PI+((actor.type==='heavy'||actor.type==='shield')?.595:.205)+.11*Math.cos(age*.62);
        glass.update(age);
        inspectMachine(actor,animator,age,reduced);
        animator.update(dt);actor.post(dt);
      }
    },
    clear(){serial++;pending=null;box.classList.remove('changing');duel.disabled=false;if(current)change(0);else name.textContent=roster[0][1]}
  };
}
