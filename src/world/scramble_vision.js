// Each district uses a single screen mesh. Live motion, no downloads or
// CPU redraws. Three texture sheets separate the copy from the merchandise.
import {districtGLSL,emptyDistrict} from './district_probe.js';
import {citySpot} from './shibuya_spots.js';
import {electricSpot} from './merch.js';
export function scrambleVision(lite,akiba=false){
 // Twelve Electric Town creatives at a smaller pitch fit below the old
 // 3×3 atlas budget. The widest sheet stays at or below 2048 pixels.
 const cols=akiba?4:3,w=(akiba?512:640)/(lite?2:1),h=w*9/16;
 const pos=[],uv=[],channel=[],idx=[];
 const maps=[0,1,2].map(layer=>{
   const canvas=document.createElement('canvas');canvas.width=w*cols;canvas.height=h*3;
   const g=canvas.getContext('2d');
   for(let i=0;i<cols*3;i++){
     g.save();g.translate(w*(i%cols),h*Math.floor(i/cols));
     (akiba?electricSpot:citySpot)(g,i,layer,w,h);
     g.restore();
   }
   const tex=new THREE.CanvasTexture(canvas);tex.anisotropy=4;
   return {value:tex};
 });
 function panel(P,id,lo=0,hi=1){
   let k=pos.length/3;
   for(let j=0;j<4;j++){
    pos.push(...P[j]);uv.push(j===0||j===3?lo:hi,j<2?0:1);channel.push(id);
   }
   idx.push(k,k+1,k+2,k,k+2,k+3);
 }
 function face(p,x,y,z,w,h,id){
   panel([p(x+w/2,y-h/2,z),p(x-w/2,y-h/2,z),p(x-w/2,y+h/2,z),p(x+w/2,y+h/2,z)],id);
 }
 function finish(root,u){
   if(!idx.length){maps.forEach(t=>t.value.dispose());return}
   const m=new THREE.BufferGeometry();
   for(let [name,buffer,n] of [['position',pos,3],['uv',uv,2],['aSize',channel,1]])
      m.setAttribute(name,new THREE.Float32BufferAttribute(buffer,n));
   m.setIndex(idx);
   const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,extensions:{derivatives:true},
    uniforms:{tDistrict:emptyDistrict(),backdrop:maps[0],product:maps[1],copyMap:maps[2],clock:u.clock,haze:u.haze},
    vertexShader:`
     attribute float aSize;
     varying vec2 st;varying float ch;varying vec3 world;
     void main(){st=uv;ch=aSize;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
     ${districtGLSL}
     uniform sampler2D backdrop,product,copyMap;uniform float clock;uniform vec3 haze;
     varying vec2 st;varying float ch;varying vec3 world;
     const bool electric=${akiba?'true':'false'};
     const bool lite=${lite?'true':'false'};
     const float cols=${cols}.;
     float plateau(float p,float d){return smoothstep(0.,d,p)*(1.-smoothstep(1.-d,1.,p));}
     vec2 atlas(vec2 base,vec2 p){
       return (base+clamp(p,vec2(.006,.011),vec2(.994,.989)))/vec2(cols,3.);
     }
     vec3 reel(float key,vec2 p,float t,float id,bool upright,vec2 sight,float detail){
       vec2 tile=vec2(mod(key,cols),2.-floor(key/cols));
       float snd=sin(6.283185*t+key*.93);
       float angle=.077*snd;
       vec2 anchor=vec2(upright?.5:.712,.5);
       if(electric){
          if(key==1.||key==10.)anchor.x=.277;
          if(key==6.)anchor.x=.5;
       }
       float ratio=upright?.8:1.778;
       vec2 q=(p-anchor)*vec2(ratio,1.);
       if(electric){
         // Screen-space animation from three still layers. No video
         // element, texture uploads or per-frame text rasterisation.
         float snap=exp(-max(0.,t)*15.);
         float rise=sin(3.14159*t);
         angle=.014*snd;
         if(key==1.){ // catch and lift the crane prize
           float pull=smoothstep(.13,.42,t)*(1.-smoothstep(.56,.77,t));
           q.y+=(.035-.084*pull)+.011*cos(12.566*t);
           q.x+=.031*snd;
           angle=.072*snd;
         }else if(key==9.){ // the cat's stepped arcade motion
           angle=0.;
           q.x+=.013*floor(snd*4.);q.y+=.015*floor(3.*sin(18.85*t));
         }else if(key==5.||key==10.){
           q/=.944+.028*rise+.058*snap;
           angle=.11*snd;
           q.y+=.014*sin(12.566*t);
         }else if(key==2.){
           q/=1.029+.106*rise;angle=0.;q.x+=.023*snd;
         }else if(key==6.){
           q/=1.06+.158*snap+.044*rise;
           angle=0.;
         }else{
           q/=1.054+.052*rise+.098*snap;
           q.x+=.012*snd;
           if(key==3.)angle=.037*sin(t*25.133);
           if(upright)q.y+=.011*cos(12.566*t);
         }
       }else{
         // Independent product movement. Keep the base of the handbag
         // still, let the lanterns swing, and run vinyl at a constant rpm.
         float bounce=cos(t*12.56637+id);
         q/=.991+.034*sin(3.14159*t);
         if(key==8.){angle=clock*1.97;q+=vec2(.003,.002);}
         else if(key==4.){
           float sway=.089*sin(3.19*clock);
           angle=sway;q.x+=sway*.51;
         }else if(key==6.){
           angle=.019*snd;q.x+=.012*snd;
         }else if(key==0.){
           q-=vec2(.023,.027)*bounce;angle=.075*snd;
         }else if(key==2.){
           angle=.138*snd;q.y+=.019*bounce;
         }else if(key==7.)angle=.43*snd;
         else q.y+=.022*bounce;
         q+=sight*.011;
       }
       q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
       q=anchor+q/vec2(ratio,1.);
       vec2 bg=.5+(p-.5)*(.922+.028*snd)+vec2(.018*cos(6.283*t),.012*snd);
       bg+=sight*vec2(upright?.032:.018,.026);
       vec3 base=texture2D(backdrop,atlas(tile,bg)).rgb;
       vec4 subject=texture2D(product,atlas(tile,q));
       vec4 words=texture2D(copyMap,atlas(tile,p));
       float speed=fract(clock*(electric?.34:.26)+.271*id);
       float l=p.x+.173*p.y;
       float flare=1.-smoothstep(.01,.149,abs(l+1.17-2.82*speed));
       if(electric){
         if(key==0.||key==4.||key==8.){
           // Pinpricks of light drift at different speeds behind the talent.
           vec2 uv=p*vec2(ratio,1.)*7.;
           uv.y-=clock*.58;
           uv.x+=.19*sin(uv.y*.5+clock);
           vec2 tileId=floor(uv);
           float z=fract(dot(tileId,vec2(.383,.777)));
           vec2 r=abs(fract(uv)-.5);
           float pulse=.5+.5*sin(clock*3.+z*19.);
           float sparkle=1.-smoothstep(.007,.17*pulse+.01,length(r)+3.*min(r.x,r.y));
           base+=sparkle*vec3(.68,.79,.92)*step(.38,z)+vec3(.14,.09,.23)*flare;
         }else if(key==3.){
           float col=floor(46.*p.x);
           float meter=.047+.048*(.5+.46*cos(.86*col+clock*8.)+.37*sin(col*1.265-clock*9.));
           float led=step(.18,fract(p.x*46.))*step(.14,fract(72.*p.y))*step(p.y,meter);
           base+=detail*led*vec3(.23,.71,.82)*smoothstep(.41,.54,p.x);
         }else if(key==2.||key==5.){
           float scan=1.-smoothstep(.002,.023,abs(q.y-fract(clock*.39)));
           if(key==5.)base+=vec3(.23,.71,.61)*scan;
           subject.rgb+=vec3(.11,.29,.34)*scan;
         }else if(key==6.){
           float e=abs(snd);
           float line=1.-smoothstep(.007,.097,abs(p.x-.5-.36*(p.y-.5)));
           base+=line*e*vec3(.41,.76,.98);
         }else if(key==7.){
           base+=vec3(.18,.1,.04)*(.5+.5*snd);
         }else if(key==9.){
           float streak=step(.953,fract(p.y*11.+.1))*step(.83,fract(p.x*1.77+clock*.81+floor(p.y*11.)*.31));
           base+=vec3(.21,.41,.46)*detail*streak;
         }else{
           subject.rgb+=flare*vec3(.11,.19,.21);
         }
       }else{
         // Simulated backlights behind a translucent LED screen. The
         // light travels across the backing without bleaching the type.
         vec2 v=(bg-anchor)*vec2(ratio,1.);
         vec2 lamp=v-vec2(.26*cos(clock*1.41+key),.28*snd);
         float light=exp2(-6.9*dot(lamp,lamp));
         base+=light*(.064+.121*base)+.038*flare;
         if(key==2.){
           // Bubbles rise through the drink poster only.
           vec2 f=v*vec2(13.,7.);
           f.y-=clock*.82+.31*floor(f.x);
           float phase=fract(dot(floor(f),vec2(.234,.733)));
           vec2 b=(fract(f)-.5)*vec2(1.,1.8);
           float sphere=length(b);
           float r=.055+.18*phase;
           float shell=1.-smoothstep(.006,.032,abs(sphere-r));
           base+=detail*step(.55,phase)*shell*vec3(.27,.17,.12)*smoothstep(.34,.55,p.x);
         }else if(key==1.||key==5.){
           float x=floor(p.x*53.);
           float h=.037+.035*sin(.58*x+clock*5.)+.024*cos(x*1.21-clock*7.);
           float wave=step(.2,fract(p.x*53.))*step(abs(p.y-.49-.044*snd),abs(h));
           base+=vec3(.25,.6,.57)*detail*wave*smoothstep(.44,.56,p.x);
         }else if(key==4.){
           base+=vec3(.23,.097,.029)*light;
           subject.rgb*=1.+.091*sin(clock*3.7+p.x*18.);
         }else if(key==8.){
           vec2 a=p-anchor;
           subject.rgb+=vec3(.19,.14,.10)*(1.-smoothstep(.019,.12,abs(a.y+.54*a.x+.09*snd)));
         }else if(key==3.||key==7.)subject.rgb+=light*.12;
         else base+=.035*smoothstep(.93,.99,fract(2.*l-t*2.));
       }
       float bound=plateau(q.x,.009)*plateau(q.y,.011);
       vec3 rgb=mix(base,subject.rgb+flare*(electric?.061:.24),subject.a*bound);
       rgb=mix(rgb,words.rgb,words.a);
       // Large Electric Town walls are not one perfectly even lightbox.
       // Pull the hottest whites back before bloom so copy keeps its edge
       // and the facade still reads behind it at night.
       if(electric){
         float whitePeak=smoothstep(.66,1.,dot(rgb,vec3(.2126,.7152,.0722)));
         rgb*=1.-.105*whitePeak;
       }
       // Retain colour in bright lettering under the scene's bloom pass.
       rgb*=.58+.49*rgb;
       return rgb-.51*max(rgb-.925,vec3(0.));
     }
     float choose(float id,float frame,bool upright){
       if(!electric)return mod(id+frame*3.,9.);
       // Each neighbourhood has one extra spot in reserve. Advance the
       // last channel first so an ad vacates its screen before the next
       // acquires it. All nine boards stay distinct, even mid-transition.
       if(upright){
         float i=mod((id==4.?0.:1.)+frame,3.);
         return i==0.?4.:(i==1.?7.:11.);
       }
       if(id==0.||id==2.||id==5.){
         float i=mod((id==0.?0.:(id==2.?1.:2.))+frame,4.);
         return i==0.?0.:(i==1.?2.:(i==2.?5.:10.));
       }
       float i=mod((id==1.?0.:(id==3.?1.:(id==8.?2.:3.)))+frame,5.);
       return i==0.?1.:(i==1.?3.:(i==2.?8.:(i==3.?6.:9.)));
     }
     void main(){
       float id=floor(ch+.5);
       bool upright=electric&&(id==4.||id==7.);
       // Three Shibuya channels carry independent schedules across the
       // square. Adjacent boards on each frontage never run the same spot.
       float group=mod(id,3.);
       float timeline=clock/(5.18+group*.84)+.436-.17*group+.027*floor(id/3.);
       if(electric){
         if(upright)timeline=clock/6.77+(id==4.?.02:.44);
         else if(id==0.||id==2.||id==5.)timeline=clock/6.16+(id==0.?.09:(id==2.?.36:.63));
         else timeline=clock/5.48+(id==1.?.03:(id==3.?.218:(id==8.?.406:.594)));
       }
       float frame=floor(timeline),t=fract(timeline);
       float key=choose(id,frame,upright);
       float sweep=(t-.843)*9.4-mix(st.x,1.-st.x,mod(id,2.))-.222*(1.-st.y);
       if(electric)sweep+=.091*step(.5,fract(st.y*14.));
       // Reconstruct the orientation of each screen, curved facades
       // included. A shallow separation between copy and backing makes
       // their parallax respond to camera motion from the street below.
       vec3 dx=dFdx(world),dy=dFdy(world);
       vec2 sx=dFdx(st),sy=dFdy(st);
       vec3 N=normalize(cross(dx,dy)),V=normalize(cameraPosition-world);
       float signUV=sign(sx.x*sy.y-sx.y*sy.x);
       vec3 U=signUV*normalize(dx*sy.y-dy*sx.y);
       vec3 D=signUV*normalize(dy*sx.x-dx*sy.x);
       vec2 sight=vec2(dot(U,V),dot(D,V));
       float detail=1.-smoothstep(.007,.022,length(vec2(sx.y,sy.y)));
       vec3 rgb=reel(key,st,t,id,upright,sight,detail);
       if(t>.84){
         vec3 next=reel(choose(id,frame+1.,upright),st,t-1.,id,upright,sight,detail);
         rgb=mix(rgb,next,smoothstep(-.028,.104,sweep));
         rgb+=vec3(.24,.33,.39)*max(0.,1.-abs(sweep)*19.);
       }
       vec2 grid=st*vec2(upright?198.:361.,208.);
       vec2 pixel=fwidth(grid);
       float dotmask=.5+.25*cos(6.283185*grid.x)+.25*cos(6.283185*grid.y);
       rgb*=1.-.24*dotmask*(1.-smoothstep(.22,1.,max(pixel.x,pixel.y)));
       rgb+=.018*max(0.,cos(6.283*(st.y-clock*.31+id*.23)));
       // Separate the LED stock from the protective cover sheet.
       // Joint widths vanish at distance to avoid interference patterns.
       vec2 modules=st*(upright?vec2(5.,13.):vec2(16.,9.));
       vec2 gap=abs(fract(modules+.5)-.5);
       vec2 fw=clamp(fwidth(modules),vec2(.0003),vec2(.365));
       vec2 joins=(1.-smoothstep(vec2(.004),.008+.52*fw,gap))*(1.-smoothstep(vec2(.033),vec2(.233),fw));
       // Driver calibration differs slightly from cabinet to cabinet. The
       // variation is filtered out before it can alias in the far view.
       vec2 cabinet=floor(modules);
       float calibration=fract(sin(dot(cabinet+id*11.7,vec2(12.9898,78.233)))*43758.5453);
       float cabinetDetail=1.-smoothstep(.09,.33,max(fw.x,fw.y));
       rgb*=1.+(calibration-.5)*.073*cabinetDetail;
       // Black seal, a bevel on the cover glass and a narrow specular
       // catch along its inner lip. Filter the bevel to subpixel width.
       vec2 side=(.5-abs(st-.5))*vec2(upright?.8:1.778,1.);
       float edge=min(side.x,side.y);
       float aa=clamp(.59*fwidth(edge),.00041,.016);
       float seal=1.-smoothstep(.008-aa,.008+aa,edge);
       float bevel=1.-smoothstep(.008,.027+aa,edge);
       float rim=1.-smoothstep(.001,.0046+aa,abs(edge-.014));
       vec2 outDir=sign(st-.5)*vec2(step(side.x,side.y),step(side.y,side.x));
       vec3 normal=normalize(N+(U*outDir.x+D*outDir.y)*(.42*bevel));
       vec3 R=reflect(-V,normal);
       float fresnel=pow(clamp(1.-abs(dot(V,normal)),0.,1.),3.);
       float skyline=exp2(-abs(R.y-.233+.14*R.x)*7.);
       float seam=max(joins.x,joins.y);
       float transmission=.962-.146*seam-.212*fresnel;
       rgb*=transmission*(1.-.37*bevel-.44*seal);
       rgb+=mix(haze,vec3(.38,.58,.89),.56)*(.028+.28*fresnel+.087*skyline);
       // District reflection is the most expensive part of this material.
       // On the low preset retain the same silhouette and Fresnel cue with
       // the already-computed skyline instead of probing the city field.
       vec3 hood=lite?haze*(.16+.27*skyline):districtReflection(world,R,.142);
       rgb+=hood*(.078+.27*fresnel+.17*bevel)*(1.-.54*seam);
       float mirror=.46+.26*outDir.y+.17*dot(sight,outDir);
       rgb+=vec3(.43,.68,.95)*rim*mirror*(1.-.7*seal);
       // Narrow rain residue lives on the cover glass, not in the ad
       // texture. It catches the city only at grazing angles and therefore
       // never turns into a repeating white stripe from street distance.
       float rainPhase=sin(st.x*173.1+id*13.7)+sin(st.x*61.7-id*7.1);
       float rain=pow(clamp(.5+.25*rainPhase,0.,1.),12.)
         *smoothstep(.08,.92,st.y)*(1.-smoothstep(.92,.995,st.y))*cabinetDetail;
       rgb+=mix(haze,vec3(.48,.72,.96),.58)*rain*(.009+.056*fresnel);
       float fog=1.-exp(-.004*max(0.,length(cameraPosition-world)-13.));
       gl_FragColor=vec4(mix(rgb,haze*.54,fog),1.);
     }`});
   const obj=new THREE.Mesh(m,material);obj.name=akiba?'Electric Vision':'Scramble Vision';root.add(obj);
 }
 return {panel,face,finish};
}
