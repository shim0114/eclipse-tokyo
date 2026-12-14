import { cast } from './cast.js';
// One continuous lens track, from the opening portrait into the lobby.
const smooth = u => (u=Math.min(1,Math.max(0,u)),u*u*(3-2*u));
const mix=(a,b,u)=>a+(b-a)*u;
const tau=2*Math.PI;
export function opening(G){
  const el=document.getElementById('splash'), dock=document.getElementById('lens'),
    buttons=[...dock.querySelectorAll('[data-lens]')];
  const s={angle:0,az:0,dist:0,zoom:0,lift:0,dy:0,down:null,press:0,paint:0};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const select=z=>{
    s.zoom=Math.max(-.38,Math.min(1,z));
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(s.zoom>.51?1:0))));
  };
  const home=()=>{s.az-=Math.round(s.az/tau)*tau;s.angle-=Math.round(s.angle/tau)*tau;s.az=0;s.dy=0;select(0);};
  home();
  const actors=cast(G,home);
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{ if(!i)home();else select(1); }));
  const show=on=>{el.classList.toggle('quiet',on);document.getElementById('still').setAttribute('aria-pressed',String(on))};
  document.getElementById('still').onclick=()=>show(!el.classList.contains('quiet'));
  el.addEventListener('pointerdown',e=>{
    if(e.target.closest('button')||el.classList.contains('entering')||e.button>0)return;
    s.down={x:e.clientX,y:e.clientY,id:e.pointerId,a:s.az,v:s.dy};el.setPointerCapture?.(e.pointerId);
    el.classList.add('turning');
  });
  el.addEventListener('pointermove',e=>{
    const p=s.down;if(!p||p.id!==e.pointerId)return;
    s.az=p.a-(e.clientX-p.x)*5.2/Math.max(300,Math.min(G.w,G.h));
    s.dy=Math.max(-.38,Math.min(.38,p.v+(e.clientY-p.y)/G.h));
  });
  const release=e=>{
    const p=s.down;if(!p||e.pointerId!==p.id)return;
    if(e.type==='pointerup'&&Math.hypot(p.x-e.clientX,p.y-e.clientY)<5)s.press=G.rawTime;
    s.down=null;el.classList.remove('turning');
  };
  el.addEventListener('pointerup',release);el.addEventListener('pointercancel',release);
  el.addEventListener('wheel',e=>{e.preventDefault();select(s.zoom+Math.max(-.18,Math.min(.18,e.deltaY*.0016)))},{passive:false});
  return {
    s,home,actors,
    cancel(){s.down=null;el.classList.remove('turning');show(false);actors.clear();},
    pose(t,p){
      const a=p.anim.add, bell=Math.exp(-Math.pow((G.rawTime-s.press-.41)*4,2))*(s.press>0?1:0);
      const sway= reduced?0:Math.sin(t*1.05);
      a[10]-=5.4; a[11]+=2.75; a[14]-=1.15*sway;
      a[17]+=1.8+2.2*sway+4*bell;
      const delayed=Math.exp(-(((G.rawTime-s.press-.638)*3.34)**2))*(s.press>0?1:0);
      const settle=1-smooth(t/2.21);
      const ease=reduced?0:1;
      a[4]+=ease*(3.17*sway+4.61*delayed);
      a[6]+=ease*(1.39*Math.sin(.81*t-.616)+2.17*delayed);
      a[8]-=ease*(1.84*sway+.96*bell);
      a[10]+=ease*(6.12*settle+1.79*Math.sin(1.07*t-.43));
      a[15]+=ease*(6.24*settle-3.85*bell+1.241*delayed);
      a[16]-=ease*(9.81*settle+3.89*bell);
      a[18]+=.0086*ease*sway;
      a[19]+=.013*ease*Math.sin(.94*t-.92);
      a[31]+=.0081*ease*Math.sin(1.05*t-.65);
      p.h.blush=.193+.42*bell;
    },
    sample(t){
      const wide=G.w/G.h, tall=wide<=1, delta=G.rawDt||.016;
      actors.update(t,delta);const spider=actors.kind==='tank',bird=spider||actors.kind==='yata'||actors.kind==='dragon',foe=!!actors.group;
      const follow=-Math.expm1(-delta*13);
      s.angle+=(s.az-s.angle)*follow;s.lift+=(s.dy-s.lift)*follow;
      s.dist+=(s.zoom-s.dist)*(1-Math.exp(-delta*5.6)); s.paint=t;
      let wave=reduced?0:1, u=wave*(1-smooth(t/2.65)), z=s.dist;
      // Keep the bright lunar rim out of the strands on the portrait's
      // left edge. Pull back to the gallery orbit as the lens widens.
      const portrait=!foe&&!tall?1-smooth(Math.max(0,z)):0;
      let a=.125+s.angle+wave*(.041*Math.sin(t*.39)+.071*u)
        -portrait*(.014+wave*(.018*Math.sin(t*.39)+.052*u));
      const posz=Math.max(z,0);
      const dragon=actors.kind==='dragon',flight=actors.showcase;
      const broad=dragon?mix(posz,1,flight):0;
      const fov= (tall?29:24.7)+(dragon?broad:posz)*9.0, tan=Math.tan(fov*Math.PI/360);
      const span=(bird?(tall?2.21:1.275):(tall?1.115:actors.knight?.803:foe?.834:.682))+z*(bird?1.131:tall?1.64:1.46)+.09*u+wave*.016*Math.sin(t*.57);
      const near=Math.max(2.12,1.43/wide)+Math.min(z,0)*1.47;
      const margin=tall||el.classList.contains('quiet')?0:.186;
      const far=Math.max(3.05,(5.1+margin*8.6)/wide);
      const machine=actors.machine;
      const heavy=actors.kind==='heavy', blades=actors.kind==='elite'||actors.kind==='ninja';
      const metalFrame=mix(tall?1.04:heavy?1.054:blades?.948:.84,actors.kind==='ninja'?2.553:tall?2.54:heavy?2.37:2.225,posz)+Math.min(0,z)*.79;
      const h=machine?Math.max(.46/wide,metalFrame):dragon?mix(near,far,broad)+flight*.37:Math.max(span,(bird?1.16+posz*2:tall?.475:.62)/wide), d=h/(2*tan);
      const rise=dragon?flight*smooth(actors.model.body.position.y/4.1):0;
      const height=actors.kind==='ninja'?1.795:heavy?1.48:actors.kind==='shield'?1.395:blades?1.52:1.478;
      const y=machine?mix(height,height*.637,posz)+Math.max(-z,0)*.43:dragon?mix(1.44,1.138,broad)+rise*.682+Math.max(-z,0)*.44:spider?.457+Math.max(-z,0)*.118:mix(bird?1.32:tall?1.28:actors.kind==='hozuki'?1.531:actors.kind==='hibana'?1.401:actors.knight?1.448:foe?1.332:1.434,bird?1.33:tall?.56:actors.knight?.939:.899,posz)+Math.max(-z,0)*.365;
      const ty=y+.004*wave*Math.sin(t*.51), lift=s.lift*h*.64;
      s.shift=(s.shift??.186)+((tall||el.classList.contains('quiet')?0:.186)-(s.shift??.186))*follow;
      const off=(tall?0:s.shift)*(1.-.52*broad-.24*flight)*h*wide, x=Math.cos(a)*off, zz=-Math.sin(a)*off;
      const hc=ty+(spider?.151:0)+(machine?mix(-.148,.016,posz):mix(tall?.11:.043,.18,posz))+lift+.014*wave*Math.sin(.37*t);
      return {pos:[x-Math.sin(a)*d,hc,-2+zz-Math.cos(a)*d],tgt:[x,ty,-2+zz],fov:fov/(tall?1+(1-wide)*.8:1),roll:wave*.012*Math.sin(.5*t)};
    }
  };
}
