// 月下演武: five steps, each a lesson in one move, and then a bout with Mikage.
//   一ノ段 斬る / 二ノ段 弾く / 三ノ段 弾丸を弾く / 四ノ段 避ける / 五ノ段 実践 / 月下の手合わせ
// Whether a move has been learnt, and how a step begins again when it has not: moon_lessons.js.
import { spawnEnemy } from './enemies.js';
import { RivalBoss } from './boss_rival.js';
import { MoonLessons } from './moon_lessons.js';
import { FACE } from '../char/face_tex.js';

export const BOUT = 5;      // the waves before this one are the steps
export const stepName = (n) => '一二三四五'[n] + 'ノ段';
const BARRIER = [.5, 2, 2.6];

// Bound to the existing skirmish controller. This class observes the player's
// inputs and cooldowns. It never queues attacks or grants energy or cooldowns.
export class MoonRun {
  constructor(sk) {
    this.sk=sk;
    this.G=sk.G;
    this.active=false;
    const g=this.guide=document.createElement('div');
    g.id='moon-guide';
    g.hidden=true;
    g.setAttribute('role','status');
    const extra = (key, label) => {
      const item = g.appendChild(document.createElement('span'));
      item.className = 'moon-extra';
      item.appendChild(document.createElement('kbd')).textContent = key;
      item.appendChild(document.createElement('span')).textContent = label;
      item.hidden = true;
      return item;
    };
    this.move = extra('WASD', '移動');
    this.key=g.appendChild(document.createElement('kbd'));
    this.label=g.appendChild(document.createElement('span'));
    this.finisher = extra('Q', '奥義');
    this.G.hud.el.appendChild(g);
    this.lessons=new MoonLessons(this);
    const duel=this.duelButton=document.createElement('button');
    duel.type='button';
    duel.className='sk-secondary hidden';
    duel.setAttribute('data-moon-duel','');
    const name=duel.appendChild(document.createElement('span'));
    name.textContent='直接ミカゲと戦う';
    const mark=duel.appendChild(document.createElement('small'));
    mark.textContent='1 vs 1';
    duel.addEventListener('click',()=>{
      if(this.sk.id!=='moon' || this.sk.screen!=='result' || this.sk.cleared!==BOUT+1)return;
      // The regular 1-on-1 route handles skirmish cleanup and starts Act V
      // in its standalone mode. No campaign checkpoint is written.
      this.G.duels.start('mikage');
    });
    sk.resultEl.querySelector('[data-select]').before(duel);
  }
  // from: BOUT when she lost to Mikage and tries again. The steps are not asked for twice.
  start(from=0) {
    this.active=true;
    this.G.hud.el.classList.toggle('moonrun',true);
    this.ultUsed=false;
    this.heavyFlag=this.G.toldHeavy;
    this.ninjaFlag=this.G.toldNinja;
    // What a machine does is learnt from the machine here. Its card is kept
    // for the first meeting in the city.
    this.seen=this.G.hud.seen;
    if(this.seen)this.G.hud.seen={has:()=>true};
    this.lessons.start(from);
  }
  close() {
    if(!this.active) return;
    this.active=false;
    this.G.hud.el.classList.toggle('moonrun',false);
    this.hide();
    this.endSpar();
    this.lessons.close();
    if(this.seen)this.G.hud.seen=this.seen;
    this.G.toldHeavy=this.heavyFlag;
    this.G.toldNinja=this.ninjaFlag;
  }
  result(won) {
    const go=this.sk.id==='moon' && won;
    const panel=this.sk.resultEl, next=panel.querySelector('[data-next]');
    this.duelButton.classList.toggle('hidden',!go);
    panel.classList.toggle('moon-win',go);
    // Keep visual order and keyboard/gamepad focus order in sync.
    const anchor=go ? panel.querySelector('[data-select]') : next;
    anchor.before(panel.querySelector('[data-retry]'));
    next.textContent=go?'物語を始める':'次の区画へ';
    if(go)panel.querySelector('[data-message]').textContent='物語の終盤、第五幕「天ノ柱」でミカゲと再び刃を交える。';
    else if(this.sk.id==='moon')panel.querySelector('[data-message]').textContent='ミカゲの刃も、白い光に合わせてパリィ。';
  }
  wave() {
    this.hide();
    const G=this.G, w=this.sk.waveIndex;
    G.toldHeavy=w===3 || w===4?1:this.heavyFlag;
    G.toldNinja=w===1 && this.sk.plan[0]?.kind==='ninja'?1:this.ninjaFlag;
    this.sk.plan.forEach((q,i)=>{
      q.at=w===BOUT ? .82 : .5+.07*i;
      // The real fight: the swordsmen, then the gun trooper, then the two big ones.
      if(w===4) q.at=[.48,.64,.80,1.5,2.6,5.2][i];
    });
    this.lessons.wave();
  }
  // A try at the fight begins. The fifth step uses the normal story crowd
  // limits and attack director; fought again, they come one at a time.
  fresh(again) {
    const G=this.G;
    this.opened=false;
    this.barrierT=this.pulseT=0;
    G.tokenMax.melee=G.tokenMax.ranged=this.sk.waveIndex===4 && !again ? 2 : 1;
    this.guide.classList.toggle('again',again>0);
  }
  // Everyone is down. Mikage takes her leave first; a step asks whether its
  // move was made.
  cleared(dt) {
    return this.sk.waveIndex===BOUT ? this.farewell(dt) : this.lessons.cleared();
  }
  spawn(q) {
    if(q.kind==='rival')return this.spar(q);
    const e=spawnEnemy(this.G,q.kind,q.x,q.z), w=this.sk.waveIndex;
    e.q=q;
    // In the real fight, bring back the lighter swordsmen and stagger their
    // first attacks. The guard keeps story moves, stance and difficulty scaling.
    if(w===4) {
      if(e.kind==='trooper') {
        e.hp=e.maxHp=138;
        e.cool=1.6+.47*this.sk.waveEnemies.length;
      } else if(e.kind==='elite') {
        e.hp=e.maxHp=700*this.G.diff.hp;
      } else if(e.kind==='heavy') {
        e.hp=e.maxHp=800*this.G.diff.hp;
        e.cool=1.4;
      } else {
        // Its shots keep the timing she has just learnt (enemies.js, evenFire).
        e.even=true;
      }
      return e;
    }
    if(w===0) {
      e.hp=e.maxHp=138;
      e.cool=2.4+this.sk.waveEnemies.length*.56;
    } else if(w===1 && e.kind==='elite') {
      // Several parry attempts. A single punish still feels substantial.
      e.hp=e.maxHp=900;
      e.brokenT=1.55;
      e.cool=1.1;
      this.prepareParryLesson(e);
    } else if(w===1) {
      // Retain the ninja's two real, independently timed white flashes and
      // normal stagger on two parries. Make the reappearance easy to see.
      e.hp=e.maxHp=600;
      e.cool=1.45;
      e.pickSpot=function(){
        const {player,cam,stage}=this.G;
        const p=player.pos, R=stage.arena-1;
        const lateral=this.strafeDir>0 ? .32 : -.32;
        for(const offset of [lateral,-lateral,.8,-.8,1.45,-1.45,2.3,-2.3,Math.PI]){
          const a=cam.forwardYaw+offset;
          const x=p.x+Math.sin(a)*2.5, z=p.z+Math.cos(a)*2.5;
          if(Math.hypot(x-stage.cx,z-stage.cz)<=R){
            this.spot.set(x,p.y,z);
            return;
          }
        }
        this.spot.set(stage.cx,p.y,stage.cz);
      };
      this.lighten(e,.6);
    } else if(w===2) {
      this.prepareShotLesson(e);
    } else if(w===3) {
      // Even a close-range follow-up uses the same red disc. Preserve the
      // native wind-up, tracking, impact, shockwave and punish window.
      e.beginSweep=e.beginSlam;
      e.hp=e.maxHp=1400;
      e.cool=1.05;
    }
    return e;
  }
  lighten(e,factor) {
    const strike=e.strikeCheck;
    e.strikeCheck=function(reach,arc,damage,options){
      return strike.call(this,reach,arc,Math.round(damage*factor),options);
    };
  }
  prepareParryLesson(e) {
    // Wave 2 only. Three unaided parries break this guard's stance.
    e.poise=e.maxPoise=160;
    this.lighten(e,.5);
    const think=e.think, wind=e.beginAttack, swing=e.startStrike;
    e.think=function(dt,d,dir){
      // The stock long-range thrust has a red trail yet permits a parry.
      // Keep closing instead, without prematurely claiming a melee token.
      if(d>5 && this.cool<=0)this.cool=.02;
      return think.call(this,dt,d,dir);
    };
    e.beginAttack=function(){
      return wind.call(this,'slash1',.88);
    };
    e.startStrike=function(){
      swing.call(this);
      this.combo=0;
    };
  }
  // One gun trooper, alone. It stands and fires; nothing gets through its
  // barrier but one of its own shots, sent home. They take no health, cannot
  // be cut down, and the first of a volley lands PARRY_LEAD after its glint
  // from any distance: this is where the timing is learnt.
  prepareShotLesson(e) {
    const G=this.G, way=new THREE.Vector3(), at=new THREE.Vector3();
    e.hp=e.maxHp=1;
    e.even=true;
    e.tut={mode:'stand',cool:1.1};
    e.cool=.5;
    e.ward={alive:true,links:[e],leak:0,home:true,wardHit:(_,hit)=>{
      way.set(hit.from.x-e.pos.x,0,hit.from.z-e.pos.z);
      at.set(e.pos.x,e.pos.y+e.hitHeight,e.pos.z);
      G.vfx.flare(at,1.8,BARRIER,.12);
      G.vfx.ring(at,.3,1.3,BARRIER,.25,false,way);
      G.audio.sfx('clash',.7,1.5);
      this.barrierT=G.rawTime+2.4;
    }};
  }
  // the barrier's pulse round its feet
  showBarrier(e) {
    const G=this.G;
    if(!e || e.state==='spawn' || G.time<(this.pulseT||0))return;
    this.pulseT=G.time+.55;
    const ring=G.vfx.ring(e.pos.clone().setY(e.pos.y+.07),e.radius+1.05,e.radius+.5,BARRIER,.5);
    if(ring)ring.lin=true;
  }
  hide() {
    if(this.guide.hidden && this.guide.dataset.action==='')return;
    this.guide.hidden=true;
    this.guide.dataset.action='';
    this.previous=null;
  }
  hint(action,line,hot=false) {
    const input=this.G.input;
    const keys=input.padInUse?{slash:'X',parry:'LB',dodge:'A',skill:'Y',ult:'RB'}:
      input.touch?{slash:'斬',parry:'受',dodge:'避',skill:'閃',ult:'奥義'}:
      {slash:'J',parry:'K',dodge:'Space',skill:'E',ult:'Q'};
    // The first step asks for cuts. The ultimate is offered beside them once they have landed, not before: it would
    // clear the step without a single one. Fought again, the line says more than the name of the key.
    const keyboardIntro = this.sk.waveIndex === 0 && !input.touch && !input.padInUse;
    const showFinisher = keyboardIntro && this.lessons.done[0] && !this.ultUsed && this.G.player.ult >= this.G.player.ultMax && this.G.canUlt();
    if (keyboardIntro && !this.lessons.again) line = '斬撃';
    const key = keys[action], sig = key + line + hot + keyboardIntro + showFinisher;
    if(this.previous===sig)return;
    this.previous=sig;
    this.move.hidden = !keyboardIntro;
    this.finisher.hidden = !showFinisher;
    this.guide.dataset.action=action;
    this.guide.classList.toggle('on-beat',hot);
    this.key.textContent=key;
    this.label.textContent=line;
    this.guide.hidden=false;
  }
  showUltimate() {
    this.hint('ult','奥義を放つ',true);
  }
  frame() {
    const G=this.G, w=this.sk.waveIndex, p=G.player;
    // A queued input can expire without a cast. Count only a real activation,
    // including one that defeats the last enemy and ends the wave.
    const casting=p.state==='ult' || G.flow.ultActive;
    if(casting)this.ultUsed=true;
    if(casting || G.cinematic || G.worldFreeze || p.dead || !p.control){
      return this.hide();
    }
    // No other tutorials during the two free fights. Let Mikage finish her
    // entrance line before displaying the key.
    if(w>=4){
      if(this.ultUsed || p.ult<p.ultMax || p.state==='hit' ||
         (p.state==='skill' && !p.skillReady?.()) ||
         G.hud.sayCur || G.hud.sayQ?.length || !G.canUlt())return this.hide();
      return this.showUltimate();
    }
    const e=this.sk.waveEnemies[0];
    if(w===0)return this.hint('slash','近づいて連続で斬る');
    if(e && !e.alive)return this.hide();
    // A guard that is simply held up turns nothing. Say so where it matters.
    const stuck=!this.lessons.done[w] && G.input.b?.guard.down && p.state==='guard' && p.guardT>.45;
    if(w===2){
      if(this.lessons.done[w])return this.hide();
      this.showBarrier(e);
      if(stuck)return this.hint('parry','一度離して、白い光に合わせて押す');
      if(e?.state==='fire' && e.lit)return this.hint('parry','今、パリィ！',true);
      return this.hint('parry',this.barrierT>G.rawTime?'結界は斬れない。弾をパリィで返そう':'銃口が光ったら、弾をパリィ');
    }
    if(w===1){
      if(e?.state==='broken')return this.hint('slash','体勢が崩れた！　反撃しよう',true);
      if(stuck)return this.hint('parry','一度離して、白い光に合わせて押す');
      if(e?.kind==='elite'){
        const flash=e.cueFired && (e.state==='wind' || (e.state==='strike' && !e.hitDone));
        const prompt=e.poise<=e.maxPoise-60 ? 'もう一度、パリィ！' : '今、パリィ！';
        return this.hint('parry',flash?prompt:'白い光に合わせてパリィ',!!flash);
      }
      if(e?.state==='out')return this.hint('slash','隙を突いて反撃');
      const second=e?.state==='high';
      const flash=(e?.state==='appear' || second) && e.cueFired && e.blowT>0;
      if(flash)return this.hint('parry',second?'もう一度、パリィ！':'今、パリィ！',true);
      return this.hint('parry',second?'二太刀目も白い光に合わせて':'白い光に合わせてパリィ');
    }
    if(e?.state==='slamWind' || e?.state==='slam'){
      this.opened=false;
      if(p.state==='dodge' || p.dodgeCD>0 || p.state==='hit')return this.hide();
      // Impact is 1.10s + .14s after wind-up. Highlight once the disc is fixed.
      const now=e.state==='slam' || e.t>=.80;
      return this.hint('dodge',now?'今！　円の外へ回避':'槌が落ちる直前に回避',now);
    }
    if(!e || !e.hittable || (!this.opened && e.state!=='stuck' && e.state!=='broken'))
      return this.hint('dodge','赤い円に注意。槌が落ちる直前に回避');
    if((e.state==="stuck" && e.stuckT>1) || e.state==="broken") this.opened=true;
    if(!this.opened || p.state==='hit' || p.state==='dodge' || (p.state==='skill' && !p.skillReady?.()))return this.hide();
    const inReach=e.dist()<=9.5;
    const opening=e.state==='stuck' || e.state==='broken';
    const useQ=p.ult>=p.ultMax && G.canUlt();
    if(opening && inReach && p.skillCD<=0 && (!useQ || e.t<1.3)){
      return this.hint('skill','敵に向かって突進',true);
    }
    if(useQ)return this.showUltimate();
    return this.hint('slash','斬って奥義を溜める');
  }
  spar(q) {
    const G = this.G, b = new RivalBoss(G, q.x, q.z);
    this.sparBoss = b;
    this.exitSeconds = null;
    G.flow.boss = b;
    G.enemies.push(b);
    b.place(q.x, q.z, b.dirP());
    b.h.bladeTarget = 1;
    b.begin();
    b.tideSpar = true;
    b.immortal = false;
    b.hp = b.maxHp = 2400;
    b.poise = b.maxPoise = 300;
    b.cool = 1.5;

    // Instance-local guard and reply. Never change shared attack definitions.
    b.bark = () => false;
    const { blocks, onBlocked, toRecover, startString, doHit } = b;
    b.blocks = function (hit) {
      if (G.flow.ultActive || G.player.state==='skill' || hit.riposte ||
          hit.quiet || hit.dot || this.broken>0) return false;
      // During a cut, crossing swords produces sparks without interrupting
      // her committed motion. A flank attack or a clean dodge beats this.
      if (this.state==='combo' && !this.earned) {
        const a = Math.atan2(hit.from.x-this.pos.x,hit.from.z-this.pos.z);
        return Math.cos(a-this.yaw) > .27;
      }
      return blocks.call(this,hit);
    };
    b.onBlocked = function (hit) {
      if (this.state!=='combo') onBlocked.call(this,hit);
    };
    b.startString = function (name, options) {
      // The native guard requests kaeshi after two cuts. Give the reply
      // a readable white flash, like the one learned in the second wave.
      const counter = name==='kaeshi' || name==='kaeshi2';
      this.hitN = 0;
      startString.call(this,counter ? [['a2',.72]] : name,options);
      for (const part of this.str) part.sw = { ...part.sw, dmg: counter ? 56 : 38 };
    };
    b.doHit = function (n) {
      const result=doHit.call(this,n);
      if (this.str && this.si===this.str.length-1 &&
          (result==='dodged' || result==='miss')) this.earned=true;
      return result;
    };
    b.toRecover = function (time,open) {
      toRecover.call(this,open ? Math.max(1.05,time) : time,open);
    };
    b.evade = function () {
      this.strafe = -(this.strafe || 1);
      const a=this.dirP()+Math.PI+this.strafe*.57;
      this.vel.set(Math.sin(a)*7,0,Math.cos(a)*7);
      this.anim.play('ready',{blend:.15});
      this.toRecover(.42,false);
    };
    b.choose = function (distance) {
      if (distance>4.4) { this.cool=.22; return; }
      const cuts=[['a1',.86]];
      if (++this.nAtk%3===0) cuts.push(['a3',.85]);
      this.startString(cuts);
    };

    G.vfx.ring(b.pos.clone().setY(b.pos.y + .08), .3, 2.8, [3, 1.2, .7], .45);
    G.audio.sfx('teleport', .5);
    G.audio.music('boss');
    G.hud.boss(b.name, b.en);
    G.hud.clearSay();
    G.hud.sayGap = 0;
    G.hud.say('ミカゲ', 'さあ、腕を見せて。', 2.2);
    this.lessons.moons.hidden = true;
    return b;
  }

  farewell(dt) {
    const G = this.G, p = G.player, b = this.sparBoss;
    if (!b) return true;
    if (G.flow.ultActive) return false;
    if (this.exitSeconds === null) {
      this.exitSeconds = 0;
      this.hide();
      G.cinematic = true;
      G.projectiles.length = 0;
      G.curTarget = p.target = null;
      G.reticle.visible = false;
      p.control = false;
      p.invuln = 99;
      p.clearInputs();
      p.setState('idle');
      p.vel.set(0, 0, 0);
      p.h.setVisible(false);
      G.companion?.setVisible(false);

      b.broken = 0;
      b.vel.set(0, 0, 0);
      b.yaw = b.dirP();
      b.anim.play('stand', { blend: .24, force: true });
      b.h.bladeTarget = 0;
      b.h.setExpression(FACE.neutral);
      const { x, y, z } = b.pos, yaw = b.yaw;
      G.cam.play(t => {
        const k = Math.min(1, t / 4.45), a = yaw + .33 - .18 * k, d = 2.8 - .55 * k;
        return { pos: [x + Math.sin(a) * d, y + 1.5, z + Math.cos(a) * d],
                 tgt: [x, y + 1.34, z], fov: 32 };
      });
      G.audio.music('calm');
      G.hud.boss(null);
      G.hud.bars(true, true);
      G.hud.clearSay();
      G.hud.sayGap = 0;
      G.hud.say('ミカゲ', '稽古はここまで。月へ行くなら、私を倒してみせて。', 4.35);
      b.h.talk=3.65;
    }
    const before = this.exitSeconds;
    this.exitSeconds += dt;
    if (before < 4.05 && this.exitSeconds >= 4.05) {
      const at = b.pos.clone().setY(b.pos.y + 1.15);
      G.audio.sfx('teleport', .45);
      G.vfx.burst(at, 32, { speed: 4, color: [3, 1.2, .7], grav: 0, life: .55 });
      G.vfx.flare(at, 2.4, [3, 1.2, .7], .18);
      b.remove = true;
      if (G.flow.boss === b) G.flow.boss = null;
    }
    return this.exitSeconds >= 4.45;
  }

  endSpar() {
    if (!this.sparBoss) return;
    // Skirmish.clear already calls flow.clearWorld for camera, HUD, player
    // visibility and disposal, even when the player leaves mid-fight.
    if (this.G.flow.boss === this.sparBoss) this.G.flow.boss = null;
    this.sparBoss = null;
    this.exitSeconds = null;
  }

}
