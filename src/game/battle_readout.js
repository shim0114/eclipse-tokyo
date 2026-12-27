// Fast-changing readouts own their localized text. The document translator
// skips these leaves so a countdown can never re-translate the previous tick.
import { getLang, onLang } from '../core/i18n.js';

const words = {
  ja: {
    hp:'体力', art:'奥義', ready:'発動可', near:'敵に接近', form:'形態', hit:'連撃', damage:'斬撃', time:'秒',
    balance:'体勢', open:'崩し中', clash:'鍔迫り合い', tap:'連打で押し切れ', touch:'ここを連打して押し切れ', mouse:'左クリック', ranks:['','閃','煌','極','月華'],
    goal:'満タンで勝利　時間切れなら40%超で勝利',
    chargeHelp:'攻撃を当てるか、弾きや紙一重の回避を決めると紫のゲージが溜まる。100%で敵に近づいて奥義を放つ。',
    balanceHelp:'攻撃や弾きでボスの金色のゲージを削る。「崩し中」と出たら、秒数が消えるまで追撃。',
    clashHelp:'攻撃を連打。満タンで即勝利。時間切れでも目盛りの40%を超えていれば勝てる。'
  },
  en: {
    hp:'HP', art:'Ultimate', ready:'Ready', near:'Move closer', form:'Phase', hit:'HITS', damage:'Slash', time:'s',
    balance:'Poise', open:'Stagger', clash:'Blade lock', tap:'Tap rapidly to win', touch:'Tap here repeatedly to win', mouse:'LMB', ranks:['','Flash','Flare','Zenith','Moonlight'],
    goal:'Fill the bar or stay above 40% at timeout',
    chargeHelp:'Hits, parries and perfect dodges fill the violet bar. At 100%, move close to an enemy and use your ultimate.',
    balanceHelp:'Hits and parries drain the gold bar. If the boss staggers at zero, attack before the timer runs out.',
    clashHelp:'Tap attack repeatedly. Fill the bar to win immediately, or finish above the 40% mark when time runs out.'
  },
  'zh-Hans': {
    hp:'生命', art:'奥义', ready:'可发动', near:'靠近敌人', form:'形态', hit:'连击', damage:'斩击', time:'秒',
    balance:'架势', open:'破防', clash:'拼刀', tap:'连按压制对手', touch:'连续点击此处压制对手', mouse:'鼠标左键', ranks:['','闪','煌','极','月华'],
    goal:'蓄满获胜，或在时间结束时超过40%',
    chargeHelp:'命中、弹反和极限闪避可积攒紫色奥义槽。达到100%后靠近敌人发动。',
    balanceHelp:'攻击和弹反削减首领的金色架势槽。归零后若首领失衡，趁倒计时结束前追击。',
    clashHelp:'连按攻击键。蓄满立即获胜，时间结束时超过40%刻度也能获胜。'
  },
  'zh-Hant': {
    hp:'生命', art:'奧義', ready:'可發動', near:'靠近敵人', form:'形態', hit:'連擊', damage:'斬擊', time:'秒',
    balance:'架勢', open:'破防', clash:'拚刀', tap:'連按壓制對手', touch:'連續點擊此處壓制對手', mouse:'滑鼠左鍵', ranks:['','閃','煌','極','月華'],
    goal:'蓄滿獲勝，或在時間結束時超過40%',
    chargeHelp:'命中、彈反和極限閃避可累積紫色奧義量表。達到100%後靠近敵人發動。',
    balanceHelp:'攻擊和彈反削減首領的金色架勢量表。歸零後若首領失衡，趁倒數結束前追擊。',
    clashHelp:'連按攻擊鍵。蓄滿立即獲勝，時間結束時超過40%刻度也能獲勝。'
  },
  ko: {
    hp:'체력', art:'필살기', ready:'사용 가능', near:'적에게 접근', form:'단계', hit:'연격', damage:'참격', time:'초',
    balance:'자세', open:'무방비', clash:'검 겨루기', tap:'연타로 밀어내기', touch:'여기를 연타해 밀어내기', mouse:'좌클릭', ranks:['','섬광','광휘','극','월화'],
    goal:'가득 채우거나 종료 시 40%를 넘기면 승리',
    chargeHelp:'공격 적중, 쳐내기, 아슬아슬한 회피로 보라색 게이지를 채우세요. 100%가 되면 적에게 다가가 필살기를 쓸 수 있습니다.',
    balanceHelp:'공격과 쳐내기로 보스의 금색 자세 게이지를 깎으세요. 0에서 자세가 무너지면 남은 시간 동안 몰아치세요.',
    clashHelp:'공격을 연타하세요. 게이지를 가득 채우면 바로 이기고, 제한 시간이 끝나도 40%를 넘기면 이깁니다.'
  }
};
const $ = id => document.getElementById(id);
const print = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const ratio = k => Math.min(1, Math.max(0, k));
const outOf = (k, max) => Math.ceil(ratio(k)*max-1e-6);
const formatTime = (value, lang) => (Math.ceil(Math.max(0,value)*10)/10).toFixed(1)+lang.time;
const phase = ['Ⅰ','Ⅱ','Ⅲ'];
const keys = {
  keyboard: ['Q','E','K','Space','J'],
  pad: ['RB','Y','B','A','X']
};

export class BattleReadout {
  constructor(hud) {
    this.hud = hud;
    this.G = hud.G;
    this.keys = [...document.querySelectorAll('#pad kbd')];
    this.health = 1;
    this.art = 0;
    this.enemyLife = this.balance = 1;
    this.lastMode = '';
    onLang(() => this.language());
    this.language();
  }
  language() {
    this.text = words[getLang()];
    document.querySelectorAll('[data-meter]').forEach(el => print(el, this.text[el.dataset.meter]));
    print($('art-label'),this.text.art);
    this.hero(this.health);
    this.enemy(this.enemyLife,this.balance);
    this.lastMode = '';
    this.update();
    if (this.hud.promptOn) this.lock(this.gauge,this.time);
    if (this.hud.combo) this.combo(this.hud.bonus());
    if (this.hud.rank) this.hud.rankText();
  }
  hero(k) {
    this.health = ratio(k);
    const max = this.G.player?.maxHp || 1000;
    print($('life-hero'),this.text.hp+'  '+outOf(k,max)+' / '+Math.ceil(max));
  }
  enemy(k, br) {
    // The story duelists commit a form change once their current attack
    // ends. Damage in excess of the phase gate is discarded by the boss.
    const actor = this.G.flow?.boss;
    const gate = actor?.immortal && actor.isBoss && actor.kind!=='emperor' ? [.66,.33,0][actor.phase] : 0;
    k = Math.max(gate || 0,ratio(k));
    this.enemyLife = k;
    this.balance = ratio(br);
    const b = actor, left = Math.max(0,b?.broken||0);
    const n = Math.min(2,Math.max(0,b?.phase||0));
    print($('boss-form'),this.text.form+' '+phase[n]);
    print($('boss-health'),this.text.hp+' '+outOf(k,100)+'%');
    print($('stability-label'), left ? this.text.open : this.text.balance);
    print($('stability-value'), left ? formatTime(left,this.text) : outOf(br,100)+'%');
    if (this.broken !== !!left) {
      this.broken = !!left;
      $('stability').classList.toggle('broken',this.broken);
    }
    // A last-form practice run starts at 100% of that form's own life.
    const practice = this.G.mode === 'duel' && this.G.duels?.practice && b?.duel;
    if (this.single !== !!practice) {
      this.single = !!practice;
      $('life-enemy').classList.toggle('single',this.single);
    }
    return k;
  }
  combo(bonus) { print($('combo-mul'),this.text.damage+' +'+bonus+'%'); }
  update() {
    const g = this.G;
    const mode = g.input?.padInUse ? 'pad' : g.input?.touch ? 'touch' : 'keyboard';
    if (mode !== this.lastMode) {
      this.lastMode = mode;
      const tags = keys[mode] || keys.keyboard;
      this.keys.forEach((e,i) => print(e,tags[i]));
      $('pad').classList.toggle('using-pad',mode === 'pad');
    }
    // A charged art can still need a target. Never round 99.9% to ready.
    const full = this.art >= 1;
    const ok = full && !!g.canUlt?.();
    const state = ok ? 2 : full ? 1 : 0;
    if (state !== this.state) {
      this.state = state;
      $('b-ult').classList.toggle('ready',ok);
      $('art-gauge').classList.toggle('active',ok);
      $('art-gauge').classList.toggle('charged',full);
    }
    print($('art-label'), ok && mode !== 'touch' ? this.text.art+'  ['+keys[mode][0]+']' : this.text.art);
    print($('art-value'), full ? '100%  '+(ok ? this.text.ready : this.text.near) : Math.min(99,Math.floor(ratio(this.art)*100+1e-8))+'%');
    const time = g.player?.skillCD || 0;
    print($('skill-time'), time > 0 ? formatTime(time,this.text) : '');
  }
  lock(gauge,remaining) {
    this.gauge = ratio(gauge);
    this.time = remaining;
    const tag = this.G.input?.padInUse ? 'X / □' : this.G.input?.touch ? '' : 'J / '+this.text.mouse;
    print($('clash-name'),this.text.clash+'   '+Math.min(this.gauge===1 ? 100 : 99,Math.floor(this.gauge*100+1e-8))+'%');
    print($('clash-clock'),formatTime(remaining,this.text));
    print($('prompt-t'),tag ? tag+'   '+this.text.tap : this.text.touch);
    $('prompt-b').style.transform = 'scaleX('+this.gauge+')';
    $('prompt').classList.toggle('ahead',this.gauge>.4);
  }
}
