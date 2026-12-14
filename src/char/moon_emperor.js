// 月の帝 — the eclipse is borne on a scaffold behind the shoulders.
// Geometry uses metres and faces +Z. One batched mesh per articulated part.
const T=THREE,V=(...p)=>new T.Vector3(...p), {sin,cos,PI,pow}=Math,tau=2*PI;
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const mix=(x,y,u)=>x+(y-x)*u, polar=(a,r,y,z=0)=>[r*sin(a),y,z+r*cos(a)];
const track=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
const sides=[-1,1];
const robeInk=[.020,.023,.042,0],night=[.044,.047,.082,0],veil=[.024,.032,.07,4],damask=[.071,.074,.113,4];
const obsidian=[.031,.037,.055,1],steel=[.123,.143,.197,1],ash=[.279,.287,.332,1];
const ivory=[.761,.72,.582,1], pewter=[.492,.464,.412,1],bronze=[.254,.138,.066,2],gold=[.64,.423,.196,2];
const ember=[2.15,1.31,.66,3],white=[2.75,2.15,1.47,3],abyss=[.002,.0015,.006,0];
function reliquary(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{lunar:{value:new T.Vector4()}},
    vertexShader:`
      uniform vec4 lunar;
      attribute vec4 enamel;
      varying vec4 vClay;
      varying vec2 vUV;
      varying vec3 vP,vN,vE;
      void main(){
        vClay=enamel;vP=position;vUV=uv;
        vec3 p=position;
        // The vanes lag behind the wing spar. The cloth seams travel with
        // the pleats, including the metal wire sewn along the hem.
        if(enamel.w>4.5&&enamel.w<5.5){
          float wind=sin(lunar.x*1.67-p.x*.64+p.y*.28);
          p.z+=.32*wind*uv.x*uv.x;
          p.y+=.12*sin(2.2*lunar.x+position.z*.92)*uv.x;
        }
        if(enamel.w>6.5){
          float w=smoothstep(.1,4.56,-p.y);
          p.x+=w*.102*sin(3.2*p.z+1.52*lunar.x+p.y*.823);
          p.z+=w*.134*sin(2.5*p.x+1.76*lunar.x+p.y*1.2);
        }
        vec4 world=modelMatrix*vec4(p,1.);
        vN=mat3(modelMatrix)*normal;vE=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform vec4 lunar;
      varying vec4 vClay;
      varying vec2 vUV;
      varying vec3 vP,vN,vE;
      float sh(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*vec3(.1137,.1031,.1179));
        p3+=dot(p3,p3.yzx+23.41);return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+1.),f.x),f.y);
      }
      void main(){
        float m=vClay.a;
        if(m>6.5)m-=7.;
        vec3 N=normalize(vN),V=normalize(vE);
        if(dot(N,V)<0.)N=-N;
        float d=dot(N,normalize(vec3(-.23,.8,.48)));
        float facing=clamp(dot(V,N),0.,1.);
        float edge=pow(1.-facing,3.8);
        vec3 R=reflect(-V,N);
        vec3 paint=vClay.rgb;
        float metal=0.,warm=0.,spark=0.;
        vec2 st=vP.xy+vP.z*vec2(.49,-.583);
        float grain=noise(st*52.);
        float stone=noise(st*8.1);
        if(m>4.5&&m<5.5){
          // Each feather has a dark overlapping root, folded vanes, a
          // fine shaft and a comb of barbs catching the rim light.
          float u=vUV.x,v=abs(vUV.y*2.-1.);
          float h=u*73.-6.2*v+1.5*sin(u*12.);
          float fine=1.-smoothstep(.28,.86,fwidth(h));
          float barb=.5+.5*cos(h*6.283);
          paint*=.48+.69*smoothstep(.05,.89,u)-.32*v+.24*fine*(barb-.5);
          paint=mix(paint,vec3(.486,.38,.26),.44*(1.-smoothstep(.015,.04,v))*smoothstep(.13,.84,u));
          paint=mix(paint,vec3(.029,.023,.063),lunar.y*.42);
          float wax=.5+.5*sin(21.*dot(R,vec3(.27,.21,.49))+4.*u+.5*v);
          paint+=vec3(.079,.107,.17)*pow(wax,2.)*u*(1.-v*.81);
          paint+=vec3(.154,.118,.091)*smoothstep(.76,1.,u)*(.24+.49*barb*fine);
          spark=smoothstep(.74,.95,stone)*smoothstep(.69,.98,u)*lunar.y;
          metal=.29+.15*barb*fine;
        }else if(m>5.5){
          // An ink-black eclipse with a calm centre and a turbulent limb.
          float r=vUV.x;
          float a=vUV.y*6.283185;
          vec2 w=vec2(cos(a),sin(a));
          float rim=pow(r,18.);
          float fil=noise(w*27.+lunar.x*.16);
          vec3 c=mix(vec3(.001,.001,.006),vec3(.059,.031,.054),rim);
          c+=vec3(1.,.54,.25)*rim*(.056+.21*fil)+vec3(.62,.41,.26)*pow(r,120.);
          gl_FragColor=vec4(c,1.);return;
        }else if(m>3.5){
          // Woven lozenges with a four-petal damask inside.
          vec2 p=st*vec2(4.3,3.6);
          float fade=1.-smoothstep(.12,.54,length(fwidth(p)));
          vec2 k=fract(vec2(p.x+p.y,p.x-p.y))-.5;
          float petal=abs(dot(k,k)-.053-.037*cos(4.*atan(k.y,k.x+.0001)));
          float weave=1.-smoothstep(.003,.012,petal);
          float hem=smoothstep(.44,.49,max(abs(k.x),abs(k.y)));
          paint+=vec3(.094,.072,.052)*(weave+.45*hem)*fade;
          metal=.085;
        }else if(m>2.5){
          gl_FragColor=vec4(paint*(.8+.12*sin(lunar.x*2.+vP.y)+lunar.w*.86+lunar.y*.36),1.);return;
        }else if(m>.5){
          metal=.79;warm=step(1.5,m);
          // Aged gold, mottled silver and inlaid ribbing.
          paint*=.82+.20*stone+.13*grain;
          float etch=fract(25.*st.y+sin(37.*st.x)*1.37);
          paint*=1.-.21*smoothstep(.74,.9,etch)*(1.-smoothstep(.004,.03,length(fwidth(st))));
        }
        vec3 light=mix(vec3(.19,.23,.38),vec3(1.02,.978,.857),smoothstep(-.56,.87,d));
        float sky=smoothstep(-.042,.13,R.y);
        float cloud=smoothstep(.53,.98,.56+.39*cos(R.x*11.+R.y*7.)+.09*sin(R.z*31.));
        vec3 env=mix(vec3(.06,.083,.144),vec3(.314,.372,.441),sky)*(.32+.73*cloud);
        env+=vec3(1.01,.814,.595)*exp(-22.*abs(R.y-.081))*(.61+.35*R.x);
        env+=vec3(.94,.842,.697)*pow(max(0.,dot(R,normalize(vec3(-.62,.53,-.535)))),56.);
        env+=vec3(.43,.551,.844)*pow(max(0.,dot(R,normalize(vec3(.74,.42,.43)))),31.);
        vec3 color=paint*light*(.77+.19*stone+.08*grain);
        color+=env*mix(vec3(.28)+paint*.81,paint*1.63,warm)*metal;
        color+=edge*mix(vec3(.163,.184,.271),vec3(.64,.536,.407),warm)*(.48+.82*metal);
        color+=vec3(.59,.32,.13)*spark;
        color+=vec3(.775,.56,.302)*lunar.z*(.25+edge*.75);
        gl_FragColor=vec4(color,1.);
      }
    `
  });
}
class Clay {
  constructor(){this.P=[];this.I=[];this.C=[];this.U=[];}
  grid(m,n,c,fn){
    const k=this.P.length/3;
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const p=fn(i/m,j/n);
      this.P.push(p.x,p.y,p.z);this.C.push(...c);this.U.push(i/m,j/n);
      if(i&&j){
        const a=k+i*(n+1)+j;
        this.I.push(a-n-2,a-n-1,a,a-n-2,a,a-1);
      }
    }
  }
  tube(path,r,c,n=6){
    const pts=path.map(p=>V(...p));let last=-1,f,b,j,rr;
    this.grid(pts.length-1,n,c,(u,v)=>{
      const i=Math.round(u*(pts.length-1));
      if(last!==i){
        const t=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(i-1,0)]).normalize();
        f=(f||V(0,0,1));
        if(Math.abs(t.dot(f))>.999)f=V(0,1,0);
        b=V().crossVectors(t,f).normalize();f=V().crossVectors(b,t).normalize();
        last=i;j=pts[i];rr=Array.isArray(r)?r[i]:r;
      }
      return j.clone().addScaledVector(f,rr*Math.cos(tau*v)).addScaledVector(b,rr*Math.sin(tau*v));
    });
  }
  oval(p,x,y,z,c,n=10){
    this.grid(Math.ceil(n*.7),n,c,(u,v)=>{
      const a=tau*v,b=(u-.5)*Math.PI,l=Math.cos(b);
      return V(p[0]+x*l*Math.cos(a),p[1]+y*Math.sin(b),p[2]+z*l*Math.sin(a));
    });
  }
  circ(x,y,z,r,w,c,a=0,b=tau,n=50){
    const pts=[];
    for(let i=0;i<=n;i++){const u=a+(b-a)*i/n;pts.push([x+r*Math.cos(u),y+r*Math.sin(u),z]);}
    this.tube(pts,w,c);
  }
  shell(rows,c,n=30,fold=0){
    this.grid(rows.length-1,n,c,(u,v)=>{
      const [y,x,z,center=0]=rows[Math.round(u*(rows.length-1))],a=tau*v;
      const f=1+fold*Math.sin(12*a+u*2.);
      return V(Math.sin(a)*x*f,y,center+Math.cos(a)*z*f);
    });
  }
  leaf(p,q,w,curve,c,vein,depth=.033,steps=10){
    const D=V(...q).sub(V(...p)),N=V(-D.y,D.x,0).normalize(),Z=V(0,0,1);
    const at=(u,v)=>{
      const a=Math.sin(u*Math.PI),h=.01+Math.pow(a,.67)*(.78+.34*u);
      return V(...p).addScaledVector(D,u).addScaledVector(N,curve*a+v*w*h)
        .addScaledVector(Z,depth*a*(1.-Math.abs(v)));
    };
    this.grid(steps,2,c,(u,v)=>at(u,2*v-1));
    if(vein)this.tube(Array.from({length:steps+1},(_,i)=>at(i/steps,0).toArray()),
      Math.min(.009,w*.046),vein,4);
  }
  finish(parent,mat,x=0,y=0,z=0){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));
    g.setAttribute('enamel',new T.Float32BufferAttribute(this.C,4));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.U,2));
    g.setIndex(this.I);g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
}
function group(p,x=0,y=0,z=0){
  const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;
}
function pendant(a,p,len,w,c=gold){
  const [x,y,z]=p;
  a.tube([p,[x,y-len*.71,z+.012]],w*.16,bronze,4);
  a.oval([x,y-len*.68,z+.011],w*.62,w*.96,w*.62,gold,6);
  a.leaf([x,y-len*.68,z+.012],[x,y-len,z+.019],w,0,c,null,w*.75,5);
}
// Pearlescent skull enclosed in a mantle. The dark seam down the face
// and the two narrow eye sockets are cut into the sculpted cheek planes.
function mask(){
  const a=new Clay();
  a.shell([[-.53,.025,.15,-.059],[-.41,.233,.266,-.044],[-.18,.336,.326,-.042],[.11,.358,.367,-.048],[.33,.309,.331,-.05],[.48,.15,.18],[.5,.001,.001]],obsidian,46);
  const at=(i,s,u,v)=>{
    const rows=[[-.485,.01,.185],[-.39,.133,.281],[-.28,.192,.31],[-.17,.219,.367],[-.097,.257,.348],[-.008,.272,.286],[.056,.293,.32],[.116,.325,.341],[.219,.296,.346],[.34,.218,.243],[.442,.029,.1]];
    const [y,w,z]=rows[i];
    return V(s*(w*v+.003),y+v*v*(i<5?.142:.083),z-.133*v*v+.027*sin(v*PI)-.087*pow(v,7));
  };
  for(const s of sides){
    for(const [lo,hi,c] of [[0,5,pewter],[6,10,ivory]]){
      a.grid(hi-lo,16,c,(u,v)=>at(lo+Math.round((hi-lo)*u),s,u,v));
    }
    a.tube([[s*.024,.013,.322],[s*.099,.008,.322],[s*.216,.057,.24],[s*.255,.083,.154]],[.004,.012,.009,.002],white);
    a.tube([[s*.004,.068,.345],[s*.085,.059,.361],[s*.23,.116,.327],[s*.369,.126,.162],[s*.439,.268,.006]],[.014,.024,.029,.049,.002],gold);
    a.tube(track(7,u=>at(Math.round(7*u),s,0,.94).toArray()),.012,bronze,4);
    a.tube([[s*.014,-.149,.372],[s*.056,-.199,.36],[s*.164,-.123,.307],[s*.294,-.052,.186],[s*.428,.047,.056]],[.008,.011,.019,.032,.002],bronze);
    // Crown ribs branch away from the brow then curl back towards the moon.
    for(let i=0;i<4;i++){
      let x=.056*i;
      const tip=[s*(.091+.238*i),1.57-.162*i,-.21-.016*i],root=[s*x,.12+.053*i,.334-.046*i];
      a.leaf(root,tip,.085+i*.008,s*(.055+.018*i),i%2?obsidian:ash,gold,.084,17);
      a.tube([root,[s*(x+.107),.398,.336-.053*i],[s*(.102+i*.173),.671,.146-.048*i],[s*(.118+i*.22),1.06-.103*i,-.04],tip],[.012,.023,.032,.021,.001],i%2?gold:pewter);
    }
    // Hanging sides of the crown, followed by an iron-coloured veil.
    for(let j=0;j<9;j++){
      const k=j/8,l=1.51+.426*k+.07*sin(9*j);
      let start=[s*(.311+.051*sin(k*PI)),.234,.11-.373*k];
      a.leaf(start,[s*(.645+.48*k),-l,-.417-.371*k],.128,-s*.103, j%3?ash:pewter,j%2?steel:bronze,.08,16);
    }
    a.circ(s*.349,-.022,.049,.085,.021,gold);
    for(let i=0;i<5;i++)pendant(a,[s*(.3+.038*i),-.054,.119-i*.026],.728+.36*sin(i*.81),.024);
    for(let i=0;i<6;i++){
      const x=.291+i*.047;
      const y=.22+.126*i,z=.16-i*.051;
      a.leaf([s*.266,.044,-.104],[s*(x+.421),y+.424,z-.33],.074,-s*.139,i%2?bronze:steel,pewter,.063);
    }
  }
  a.leaf([0,-.179,.365],[0,.419,.325],.032,0,ivory,gold,.04,13);
  a.leaf([0,.15,.386],[0,.746,.194],.044,0,obsidian,gold,.048);
  a.tube([[0,.197,.439],[0,.338,.405],[0,.53,.322]],[.002,.016,.001],white,5);
  return a;
}
function body(){
  const a=new Clay();
  a.shell([[-.26,.699,.433],[.03,.643,.44],[.393,.588,.389],[.88,.717,.447],[1.43,1.076,.564],[1.798,1.238,.565],[2.109,1.116,.411],[2.362,.447,.347],[2.677,.276,.31],[3.06,.276,.31]],night,64,.053);
  // A fitted cuirass of overlapping bowed plates converging on the sternum.
  for(let j=0;j<9;j++){
    const l=j/8,w=.613+.472*l;
    const arch=(t,u)=>{
      const angle=t*1.41;
      return [w*sin(angle),.255+1.361*l+.134*u+(.217+.224*l)*t*t,(.442+.199*l)*cos(angle)+.059*sin(PI*u)+.063*(1.-Math.abs(t))];
    };
    a.grid(26,4,j<3?steel:obsidian,(u,v)=>V(...arch(2*u-1,v)));
    a.tube(track(26,u=>arch(2*u-1,0)),.018,j%3?ash:gold,4);
  }
  // An engraved, stepped collar surrounds the neck of the wearer.
  for(let j=0;j<5;j++){
    const y=2.193+j*.082,r=.476-j*.029;
    a.shell([[y,r,.409],[y+.041,r+.024,.420],[y+.089,r-.011,.39]],j===4?bronze:obsidian,32);
    a.shell([[y+.03,r+.025,.423],[y+.043,r+.026,.426]],j===0?gold:pewter,32);
  }
  for(const s of sides){
    // Deeply folded ceremonial sash. The outside edge is wired into a standing fan.
    for(let j=0;j<4;j++){
      const at=(u,v)=>[s*(.036+.985*u+.047*j+v*.223),1.24+.28*u+.67*u*u+.094*j-.087*v,.658-.382*u*u+.052*sin(PI*u)+.072*sin(PI*v)+.016*j];
      a.grid(20,7,j%2?robeInk:damask,(u,v)=>V(...at(u,v)));
      a.tube(track(20,u=>at(u,0)),.017,j%2?pewter:gold,4);
    }
    for(let j=0;j<5;j++){
      a.leaf([s*.313,2.04,.21-.038*j],[s*(.714+.214*j),2.92-.117*j,-.44-.14*j],.176,s*.12,j%2?steel:veil,gold,.086);
    }
    for(let j=0;j<3;j++){
      const wire=track(20,(u,i)=>{
        const p=[s*(.031+1.092*u),.827-.142*j+1.138*u*u,.755-.362*u*u+.023*j];
        if(i%2===1)a.oval(p,.034,.043,.033,j===1?ash:gold,5);
        return p;
      });
      a.tube(wire,.012,bronze,4);
    }
    for(let j=0;j<6;j++){
      const f=j/5;
      a.leaf([s*.403,.005,.336],[s*(.813+.318*f),-.949+.681*f,.546-.487*f],.171,-s*.117,j%2?ash:steel,bronze,.112);
    }
  }
  for(const [i,w] of [[0,.735],[1,.749],[2,.703]]){
    const y=i*.098-.019;
    a.shell([[y,w,.547],[y+.047,w+.028,.563],[y+.107,w,.543]],i===1?bronze:obsidian,48,.021);
    a.shell([[y,w+.021,.563],[y+.023,w+.021,.567]],gold,48);
  }
  // A narrow fissure, repeating the split in his mask.
  for(let j=0;j<4;j++){
    a.tube(track(19,u=>{
      const x=u*2-1;
      return [x*(.55+.152*j),2.066-.097*j+(.247+.047*j)*x*x,.527+.062*j-.195*x*x];
    }),j===1?.027:.016,j===1?gold:ash,5);
  }
  a.leaf([0,.697,.779],[0,2.172,.65],.249,0,bronze,pewter,.129,15);
  a.leaf([0,.774,.802],[0,2.134,.667],.179,0,abyss,gold,.161,16);
  a.leaf([0,.972,.887],[0,1.922,.776],.031,0,ember,null,.077,14);
  for(const s of sides){
    a.tube([[s*.014,.74,.791],[s*.114,1.147,.874],[s*.202,1.419,.78],[s*.15,1.795,.747],[0,2.154,.674]],[.013,.02,.039,.024,.01],gold);
    for(let i=0;i<4;i++)pendant(a,[s*(.31+.16*i),1.214+.158*i,.724-.041*i],.417+.163*sin(i*5),.029,pewter);
  }
  return a;
}
function robe(){
  const a=new Clay();
  const seam=c=>[c[0],c[1],c[2],c[3]+7];
  // All layers are cut from the same drape. The central placket and gold
  // bands follow the changing normal and do not float above the folds.
  const at=(t,v,o=0)=>{
    const twist=t+.08*sin(5*v+3*t)*v,folds=sin(twist*22+v*.76)+.46*cos(14*twist+v*.9);
    const r=.638+.742*v+.403*pow(v,3)+(.063+.084*v)*folds+o;
    return [r*sin(twist),-v*(4.506+.091*sin(13*t)+.058*cos(17*t)),r*.808*cos(twist)-v*v*.357];
  };
  a.grid(166,24,seam(veil),(u,v)=>V(...at(u*tau,v)));
  for(let j=0;j<16;j++){
    const k=tau*j/16,span=(u,v)=>at(k+(v-.5)*(.45-.098*u),u,.062+.051*sin(v*PI));
    a.grid(20,11,seam(j%3?robeInk:damask),(u,v)=>V(...span(u,v)));
    a.tube(track(20,u=>span(u,.042)),.012,seam(bronze),4);
    for(const v of [.815,.85,.96,.98]){
      a.tube(track(12,u=>span(v+.012*cos(u*tau),u)),v===.96?.021:.012,seam(v===.96?gold:bronze),4);
    }
  }
  for(let j=-3;j<=3;j++){
    const c=j===0?damask:Math.abs(j)===3?steel:night;
    const ext=j===0?.968:.844+.047*Math.abs(j);
    const fold=(u,v)=>{
      const t=j*.238+.042*sin(5*u+j)+(.467-.195*u)*(v-.5);
      const p=at(t,u*(ext-.091*Math.abs(v-.5)),.185+.14*sin(v*PI));
      p[2]+=.066*(1.-Math.abs(j)/3);return p;
    };
    a.grid(24,14,seam(c),(u,v)=>V(...fold(u,v)));
    for(const v of [.044,.112,.885,.958])a.tube(track(24,u=>fold(u,v)),v===.044?.022:.01,seam(Math.abs(j)===1?pewter:gold),5);
    for(const u of [.35,.794,.943,.985])a.tube(track(18,v=>fold(u,v)),.014,seam(bronze),4);
    for(let i=0;i<4;i++){
      let u=.388+i*.102;
      for(let h of sides){
        a.tube(track(15,v=>fold(u+.041*cos(v*tau)*h,v*.756+.122)),.014,seam(i%2?bronze:gold),5);
      }
      const d=fold(u,.5);d[2]+=.016;
      a.oval(d,.034,.116,.042,seam(i%2?pewter:bronze),7);
    }
  }
  return a;
}

// Long primary feathers sweep back from a bent, substantial leading edge.
// The smaller coverts follow the bone, rather than radiating from a hub.
function pinion(s,lower){
  const a=new Clay();
  const bone=(u,o=0)=>{
    let x=.07+4.47*u,y=.04+3.29*u-1.34*sin(PI*u)*u+.181*sin(PI*u*2.);
    if(lower){x=.21+3.77*u;y=.32-.85*u+.6*sin(4.8*u);}
    return [s*x,y+o,-.21-.98*u-.27*sin(PI*u)];
  };
  const n=lower?17:23;
  for(let j=0;j<4;j++){
    const count=n+4*j;
    for(let i=0;i<=count;i++){
      let f=i/count,root=bone(.083+.891*f,-.016*j),k=(.3+.748*f);
      let x=.25+f*6.67+1.01*sin(1.89*f),y=-4.21+8.88*pow(f,1.56);
      let sweep=sin(3.43*i+1.18*j+.497*s)+.48*cos(8.66*i+1.28*s);
      y+=sweep*.091+Math.max(0,f-.68)*.77*sin(i*4.412+s*1.091);
      if(lower){x=.84+4.92*f+.42*sin(3.33*f)+sweep*.101;y=-5.13+4.25*f*f+.156*sweep;}
      let z=-3.73+1.66*f+.231*sin(f*PI*2.);
      const fac=[1,.743,.54,.297][j],l=fac*(1+.057*cos(i*5.6+j*2+s*.51)+.047*sin(i*134)+.023*sweep);
      const dx=(s*x-root[0])*l,dy=(y-root[1])*l,dz=(z-root[2])*l;
      const len=Math.hypot(dx,dy),nx=-s*dy/len,ny=s*dx/len;
      const w=(lower?.305:.37)*(.98+.103*f)*[.915,1.02,.864,.766][j];
      const bent=.41*fac*cos(2.87*f)-.017*k+.074*sweep;
      let tone=[.232,.148,.112,.202][j]*(.85+.09*cos(i*2.418)+.13*f)*(lower?.69:1);
      const color=[tone*.966,tone*.99,tone*1.167+.014,5];
      a.grid(j?10:16,6,color,(u,v)=>{
        const r=2*v-1,arc=sin(PI*u),g=pow(arc,j?.651:.887)*(.989+.17*u);
        const cut=(u>.64&&((Math.floor(u*173)+i)%7===1))?.84:1;
        const off=(r*w*g*cut+bent*arc+u*u*(.141*sin(i*5.61+s)));
        return V(root[0]+dx*u+nx*off,
          root[1]+dy*u+ny*off,
          root[2]+dz*u+.197*j+g*(.142-.152*r*r-.106*r)+.373*arc);
      });
    }
  }
  a.tube(track(24,u=>bone(u,.04)),track(24,u=>.004+.39*pow(1-u,.606)),obsidian,12);
  for(let j=0;j<3;j++){
    let path=track(22,u=>{
      const [x,y,z]=bone(.96*u,j*.059);
      return [x,y,z+.619*pow(1-u,.55)+.043*j];
    });
    a.tube(path,track(22,u=>.008+.049*(1-u)),[ash,bronze,gold][j],6);
  }
  for(let i=0;i<19;i++){
    let k=i/19,[x,y,z]=bone(k);
    let r=.91-.479*k+.062*sin(i*2);
    a.leaf([x,y-.17,z+.483],[x+s*r,y+r*.826,z+.139],.175*r,s*.103,i%2?steel:obsidian,pewter,.087);
  }
  if(!lower)for(let j=0;j<2;j++){
    a.tube(track(32,(u,i)=>{
      const [x,y,z]=bone(.183+.747*u);
      const p=[x,y-(.945+.62*j)*sin(u*PI),z+.95];
      if(i%3===2)pendant(a,p,.279+.506*sin(PI*u),.042,j?pewter:bronze);
      return p;
    }),.013,j===1?bronze:gold,5);
  }
  return a;
}
function arm(s){
  const a=new Clay();
  a.tube([[0,.124,.02],[s*.13,-.24,.089],[s*.388,-.77,.174],[s*.535,-1.207,.204],[s*.63,-1.58,.22]],[.284,.369,.289,.297,.253],damask,24);
  // Sliding shoulder lames. Each lip turns back on itself into a raised spur.
  for(let i=0;i<5;i++){
    const d=i*.198,w=.532-.164*d;
    const layer=(u,v)=>{
      const angle=PI*(v*1.44-.6);
      const bend=cos(angle);
      return [s*(.087+.321*d+.153*u+w*(.797+.32*u)*bend+.458*pow(u,3)*pow(Math.max(bend,0),8)),
        .416-.332*u-d+.093*sin(PI*u)+.308*pow(u,4)*pow(Math.max(bend,0),5),
        .106+w*.992*sin(angle)*(.759+.32*u)+.049*d];
    };
    a.grid(7,29,i===0?ash:i%2?steel:obsidian,(u,v)=>V(...layer(u,v)));
    a.tube(track(34,u=>layer(1,u)),.021,i%2?pewter:gold);
    a.tube(track(21,u=>layer(.779,u)),.009,bronze,4);
    a.leaf([s*(.157+.367*d),.48-d,.417],[s*(1.119+.216*d),.512-d,.158],.147,s*.11,obsidian,gold,.073);
  }
  a.oval([0,0,.014],.452,.423,.473,steel,20);
  for(let j=0;j<6;j++){
    const x=s*(.226+.11*j);
    a.leaf([x,.082-j*.10,.534-.062*j],[s*(.958+j*.197),-.367-j*.38,.176-.176*j],.199,s*.126,j%2?steel:obsidian,bronze,.098);
    pendant(a,[x,-.141-.102*j,.487-.038*j],.822+.113*j,.039);
  }
  // Split sleeves hanging from the elbow.
  for(let j=0;j<3;j++){
    const edge=(u,v)=>[s*(.403+.626*v+.214*u+j*.065+.06*sin(13*v+u*4)),
      -.79-1.486*u-v*(.701+u*.64)+.224*cos(5*v)*u+.24*j,
      .025+.21*v+.13*sin(17*v+2*u)-u*u*.53-.223*j];
    a.grid(14,17,j?veil:damask,(u,v)=>V(...edge(u,v)));
    a.tube(track(16,u=>edge(u,1)),.021,bronze);
    a.tube(track(16,v=>edge(.958,v)),.011,gold);
  }
  return a;
}
function fore(s){
  const a=new Clay();
  const center=z=>[s*.113*z,.006,z];
  a.oval([0,0,0],.291,.264,.303,obsidian,16);
  a.tube([-.13,.051,.247,.669,1.02,1.21,1.35].map(center),[.206,.327,.336,.253,.19,.197,.14],steel,23);
  for(let i=0;i<6;i++){
    let z=.154+i*.188,r=.35-.0276*i;
    a.tube([z-.09,z,z+.09,z+.11].map(center),[r*.986,r*1.045,r,r*.88],i%2?obsidian:steel,22);
    a.tube([z+.038,z+.056].map(center),[r*1.03,r*1.028],i%2?bronze:pewter,20);
  }
  for(let j=0;j<5;j++){
    let k=(j-2)*.654,x=s*cos(k),y=sin(k);
    a.tube([[s*.113+x*.181,y*.181,1.22],[s*.056+x*.318,y*.318,.637],[x*.412,y*.412,.162],[x*.493,y*.507,-.39]],[.013,.047,.083,.003],j%2?bronze:steel,7);
  }
  a.oval([s*.171,0,1.39],.141,.227,.192,obsidian,13);
  for(let i=0;i<4;i++){
    const y=(i-1.5)*.092,l=1.067-.14*Math.abs(i-1.5);
    let finger=s<0?[[s*.219,y,1.423],[s*.242,y,1.519],[s*.14,y,1.58],[s*.04,y,1.531],[s*.059,y,1.417]]:
      [[s*.181,y,1.451],[s*.17,y*1.2,1.58],[s*.137,y*1.49,1.55+l*.22],[s*.056,y*1.74,1.55+l*.33],[s*-.077,y*1.86,1.55+l*.439]];
    a.tube(finger,[.068,.056,.051,.043,.008],ash,8);
    a.oval(finger[1],.059,.048,.059,pewter,8);
    a.oval(finger[2],.049,.043,.045,gold,7);
  }
  a.tube([[s*.19,.11,1.312],[s*.086,.24,1.36],[s*.019,.182,1.486],[s*.002,.092,1.522]],[.106,.091,.062,.024],ash,10);
  return a;
}
function nimbus(){
  const a=new Clay();
  for(let [r,w,c] of [[.872,.013,bronze],[.932,.016,gold],[1.58,.021,bronze],[1.65,.029,obsidian],[1.746,.018,gold],[1.759,.008,white],[1.87,.012,bronze]]){
    a.circ(0,0,0,r,w,c,0,tau,118);
  }
  const at=(t,r,z=.02)=>[r*cos(t),r*sin(t),z];
  for(let i=0;i<56;i++){
    let t=tau*i/56,r=i%7===0?2.39:i%2?1.918:2.121;
    a.leaf(at(t,1.61),at(t,r),i%7?.037:.074,0,i%2?bronze:gold,null,.038,6);
    if(i%7===0)a.tube([at(t,1.08),at(t,1.727),at(t,r)],[.002,.035,.003],pewter);
    if(i%2===0)for(const s of sides){
      a.tube(track(8,u=>at(t+s*(.112*u+.049*sin(PI*u)),.933+.646*u)),.009,bronze,4);
    }
  }
  return a;
}
function occultation(){
  const a=new Clay(),r=2.45;
  a.grid(12,116,[0,0,0,6],(u,v)=>V(r*cos(v*tau)*u,r*sin(v*tau)*u,-.05));
  a.circ(0,0,0,r,.019,white,0,tau,126);
  for(let i=0;i<72;i++){
    const t=i*tau/72,k=i%9===0?1.84:i%3===0?.87:.373+.14*cos(i*2.46);
    a.leaf([r*cos(t),r*sin(t),-.02],[(r+k)*cos(t),(r+k)*sin(t),-.12],.036,0,i%3?bronze:ember,null,.02,7);
  }
  return a;
}
function scepter(){
  const a=new Clay();
  a.shell([[-4.927,.007,.007],[-4.261,.117,.117],[-3.92,.063,.063],[-1.03,.059,.059],[.7,.071,.071],[1.79,.078,.078],[2.242,.126,.126],[2.98,.016,.016]],obsidian,19);
  for(let k of [-4.257,-4.031,-.576,-.447,.37,.639,1.873,1.954,2.17,2.21]){
    const r=Math.abs(k)>1.5?.124:.088;
    a.shell([[k,r,.97*r],[k+.027,r*1.17,r*1.17],[k+.087,.86*r,.86*r],[k+.115,.74*r,.74*r]],gold,17);
  }
  for(let i=0;i<5;i++){
    a.tube(track(35,u=>polar(i*tau/5+.413*sin(u*13),.069,-4.17+6.394*u)),.016,i%2?pewter:gold,6);
  }
  for(let s of sides){
    const path=(u,z)=>[s*(.052+.437*sin(u*PI)+.403*u*u),1.894+2.002*u,z];
    a.tube(track(21,u=>path(u,0)),track(21,u=>.002+.097*pow(sin(u*PI),.7)),steel,9);
    a.tube(track(24,u=>path(u,.069*sin(PI*u))),track(24,u=>.004+.024*sin(u*PI)),gold,7);
    for(let i=0;i<6;i++){
      let p=path(.13+i*.084,0);a.leaf(p,[p[0]+s*(.16+.041*i),p[1]+.455,.008],.072,-s*.061,i%2?ash:bronze,pewter,.07);
    }
    pendant(a,[s*.492,2.714,.048],.942,.042);
  }
  a.circ(0,3.17,0,.503,.027,gold);
  a.circ(0,3.17,0,.447,.012,ember);
  a.oval([0,3.17,0],.348,.349,.133,abyss,36);
  a.leaf([0,2.109,.038],[0,3.96,.095],.088,0,pewter,white,.113,22);
  return a;
}

export class MoonEmperorModel {
  constructor(){
    const mat=this.material=reliquary();
    this.root=new T.Group();
    this.root.name='lunar-sovereign';
    const hips=this.hips=group(this.root,0,4.72,0);
    this.body=body().finish(hips,mat);
    this.skirt=robe().finish(hips,mat);
    this.head=mask().finish(this.body,mat,0,3.12,.068);
    this.head.scale.set(.96,.91,.97);
    this.halo=nimbus().finish(this.body,mat,0,3.12,-1.18);
    this.eclipse=occultation().finish(this.body,mat,0,3.12,-1.273);
    this.limbs=[];
    for(const s of sides){
      const upper=arm(s).finish(this.body,mat,s*1.15,1.985,0);
      const elbow=fore(s).finish(upper,mat,s*.63,-1.58,.22);
      const high=pinion(s,false).finish(this.body,mat,s*.62,1.85,-1.28);
      const low=pinion(s,true).finish(this.body,mat,s*.62,1.26,-1.01);
      if(s===-1){
        this.staff=scepter().finish(elbow,mat,s*.161,0,1.39);
        this.tip=group(this.staff,0,3.88,0);
      }
      this.limbs.push({upper,elbow,high,low,s});
    }
    this.strike=V();this.correction=new T.Quaternion();
    this.time=0;this.pose(0,0);
  }
  pose(dt,phase,p={}){
    const t=this.time+=dt;
    const {lift=0,smite=0,sweep=0,invoke=0,kneel=0,die=0,turn=0,flash=0,charge=0,unseal=1,drive=0}=p;
    const f=phase===1?unseal:phase>=2?1:0;
    const e=phase===2?unseal:0;
    const rest=sin(1.45*t),drop=smooth(die),slump=kneel+.96*drop;
    this.material.uniforms.lunar.value.set(t,e,flash,charge);
    this.hips.position.y=4.72+rest*.063+.32*invoke-.263*smite-.849*slump;
    this.hips.rotation.x=drive*.072;
    this.body.rotation.set(-.154*lift+.178*smite+.419*slump+.142*drive,turn+.035*sin(1.19*t),-.047*invoke+.081*sweep);
    this.skirt.rotation.set(.049+.034*rest+.262*drive+.24*slump,-.08*turn+.058*sin(1.09*t),.092*sweep);
    this.halo.rotation.z=.047*t-.38*invoke;
    this.eclipse.rotation.z=-.086*t;
    this.eclipse.visible=e>.001;
    this.eclipse.scale.setScalar(.001+.999*smooth(e));
    this.head.rotation.set(.147+.029*rest+.23*slump-.213*invoke,-turn*.78,-sweep*.086);
    for(const {s,upper,elbow,high,low} of this.limbs){
      const arc=sin(t*1.34-.26*s),span=invoke*.138+.054*charge+.135*f;
      high.rotation.set(-.052+arc*.034+.171*drive,s*(.126+.093*rest-.167*f+.16*slump),s*(-.113+.046*arc+span-.306*slump));
      low.rotation.set(.011+rest*.046,s*(.126+.076*arc-.182*f),s*(-.054-.041*rest-.084*invoke-.215*slump));
      low.visible=f>.001;
      low.scale.setScalar(.015+.985*smooth(f));
      const a=s<0?lift:invoke;
      upper.rotation.set(-.146-.742*a+.152*slump-.368*smite,-.038*s+s*.148*a,s*(.078+.026*arc+.593*a+.132*invoke-.146*slump));
      elbow.rotation.set((s<0?.241:.863)-.034*arc-(s<0?.31:1.12)*a+.369*slump+.366*smite,-.034*s+(s<0?sweep*.41:0),s*.042);
    }
    // Orient the crescent in actor space, then map it back to the wrist.
    // Every swing passes through the same contact point as the shock wave.
    const hand=this.strike.copy(this.staff.position),q=this.correction.identity();
    for(let joint=this.staff.parent;joint!==this.root;joint=joint.parent){
      hand.applyQuaternion(joint.quaternion).add(joint.position);
      q.premultiply(joint.quaternion);
    }
    hand.multiplyScalar(-1);hand.y+=1.05;hand.z+=3.20;
    // A half-turn can change sign between adjacent frames when interpolated
    // as a shortest-path quaternion. Drive the pitch continuously through
    // the front and let the wrist roll *after* the descent.
    const blend=smite<.76?smite/.88:1-(1-smite)**2/.4224;
    const len=hand.length(),pitch=PI-Math.atan2(hand.z,-hand.y);
    const bank=Math.atan2(-hand.x,Math.hypot(hand.y,hand.z));
    this.staff.scale.y=mix(1,len/3.88,blend**4);
    this.staff.rotation.set(
      mix(.081+.032*rest-.489*lift,pitch,blend),
      mix(-.068*turn,.078,blend),
      mix(.216+.019*rest+.083*lift+1.08*sweep,bank,blend),'XZY');
    this.staff.quaternion.premultiply(q.invert());
    this.hips.scale.setScalar(1-.999*smooth((drop-.252)/.748));
    this.root.visible=die<1;
  }
  dispose(){this.root.traverse(o=>o.geometry?.dispose());this.material.dispose();this.root.removeFromParent?.();}
}
