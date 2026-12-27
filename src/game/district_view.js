// The same stages and clock used in battle, seen from a set of walk-up points.
// Poses hold a lens position, an azimuth, an elevation and a vertical FOV.
export const points={
  1:[['スクランブル交差点',-7.8,12.6,-21,.258,-.209,55],['ツキマル',.82,2.12,-16,2.49,.077,38],['ハチ公口',-4.5,1.65,-4,2.937,.122,48],['ルナ10',3.7,1.6,11,.445,.388,52],['センター街',1.1,1.67,8,.026,.201,53]],
  2:[['電気街口',0,1.35,-4,0,.239,54],['ラジオ会館',1.1,1.75,7.9,.536,.311,53],['ゲームセンター',-4,1.55,8,-.42,.328,54],['万世橋',-2.5,3.48,-12,3.54,.04,37],['中央通り',-3.1,2.14,-3,2.844,.206,51],['街頭ビジョン',-7.2,1.58,8.6,-.825,.271,45]],
  3:[['雷門',0,1.52,-6,0,.186,50],['大提灯',-3,1.39,15,.176,.236,50],['五重塔',10.57,1.78,9.9,.82,.213,48]],
  4:[['紅ノ塔',1,1.31,-4,-.037,.399,55],['鉄骨のアーチ',-7,1.42,13,.233,.658,58],['展望台',10.41,3.38,2.5,-.267,.58,35]],
  6:[['東京湾',0,1.33,-5,.156,.127,47],['桜と五重塔',-5,1.62,-5,-.298,.128,36],['湾岸大橋',6,1.42,-2,.726,.087,34]]
};
const bound=(n,a,b)=>Math.max(a,Math.min(n,b));
export function districtView(menu){
 const G=menu.G,el=menu.selectEl,view=document.createElement('div');
 view.className='street-view';view.innerHTML=`
 <div class="sv-head"><button data-svexit>区画選択へ</button><b data-area></b></div>
 <div class="sv-foot"><div class="sv-controls"><button data-prev aria-label="前の地点">‹</button><button data-point aria-label="視点を戻す"></button><button data-next aria-label="次の地点">›</button></div>
 <div class="sv-controls"><button data-out aria-label="縮小">−</button><button data-in aria-label="拡大">＋</button></div>
 <button data-fight>出撃</button></div>`;
 el.appendChild(view);
 const get=k=>view.querySelector('[data-'+k+']');
 const toggle=el.querySelector('[data-walk]');
 let index=0,list,down,target,live,last,prior,active=false;
 function frame(){
    const t=G.rawTime,s=1-Math.exp(-11*Math.min(.095,Math.max(.001,t-last)));
    last=t;for(let i=0;i<6;i++)live[i]+=s*(target[i]-live[i]);
    const [x,y,z,a,b,fov]=live,k=Math.cos(b);
    return {pos:[x,y,z],tgt:[x+k*Math.sin(a),y+Math.sin(b),z+k*Math.cos(a)],fov:Math.min(84,fov*(G.camera.aspect<.91?1.2:1))};
 }
 function point(j,immediate=false){
   index=(j+list.length)%list.length;down=null;
   const [name,...pose]=list[index];get('point').textContent=name;
   target=pose;
   if(immediate)live=pose.slice();
   else target[3]+=2*Math.PI*Math.round((live[3]-target[3])/(2*Math.PI));
 }
 function open(){
   if(menu.screen!=='select'||active)return;
   active=true;prior=G.cam.cine;last=G.rawTime;
   list=points[menu.course.stage];get('area').textContent=menu.course.name.split('・')[0];
   point(0,true);el.classList.add('street');
   G.player.h.setVisible(false);G.cam.play(frame);get('next').focus({preventScroll:true});
 }
 function close(){
   if(!active)return false;
   active=false;down=null;el.classList.remove('street');G.player.h.setVisible(true);
   if(prior)G.cam.play(prior);else G.cam.stopCine();
   prior=null;toggle.focus({preventScroll:true});return true;
 }
 toggle.onclick=open;get('svexit').onclick=close;
 get('fight').onclick=()=>{close();G.audio.init?.();menu.start()};
 get('prev').onclick=()=>point(index-1);get('next').onclick=()=>point(index+1);get('point').onclick=()=>point(index);
 const zoom=amount=>{target[5]=bound(target[5]+amount,16,77)};
 get('out').onclick=()=>zoom(8);get('in').onclick=()=>zoom(-8);
 view.addEventListener('wheel',e=>{e.preventDefault();zoom(bound(e.deltaY*.048,-8,8))},{passive:false});
 view.onpointerdown=e=>{
   if(e.target.closest('button')||e.button>0)return;
   down={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:target[3],pitch:target[4]};view.setPointerCapture?.(e.pointerId);
 };
 view.onpointermove=e=>{
   if(down?.id!==e.pointerId)return;
   const rate=target[5]*.024/Math.max(280,G.h);
   target[3]=down.yaw+(e.clientX-down.x)*rate;
   target[4]=bound(down.pitch+(e.clientY-down.y)*rate,-1.13,1.47);
 };
 view.onpointerup=view.onpointercancel=view.onlostpointercapture=()=>{down=null};
 return {open,close,get active(){return active}};
}
