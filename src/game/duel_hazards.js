// Telegraphs, persistent ground effects and parryable curved shots for the new duels.
// All damage still goes through Player.tryHit, including dodge invulnerability.
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const TAU=Math.PI*2;
const angleDelta=(a,b)=>((a-b+Math.PI)%TAU+TAU)%TAU-Math.PI;
export class DuelHazards {
 constructor(boss){this.boss=boss;this.G=boss.G;this.fields=[];this.shots=[];this.waves=[];this.cones=[];this.returns=[];this.events=[];this.clock=0;this.damageLock=0;this.serial=0;this.epoch=0;this.root=new THREE.Group();this.root.name='duel-spell-fields';this.G.scene.add(this.root);}
 schedule(delay,fn){this.events.push({at:this.clock+Math.max(0,delay),fn});}
 mesh(geometry,color,opacity=.5){return new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide}));}
 destroy(group){this.root.remove(group);group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});}
 addField(o={}){
  if(this.fields.length>=12)return null;
  const r=Math.max(.45,o.r||2),inner=Math.max(0,o.inner||0),gap=o.safeAngle??null,gapWidth=o.safeWidth||.9;
  const start=gap===null?0:gap+gapWidth*.5,length=gap===null?TAU:TAU-gapWidth;
  const root=new THREE.Group();root.position.set(o.x||0,this.G.stage.groundY+.028,o.z||0);
  const fill=this.mesh(new THREE.RingGeometry(Math.max(.001,inner),r,96,1,start,length),o.color||0xff794a,.10);fill.rotation.x=-Math.PI/2;root.add(fill);
  const ring=this.mesh(new THREE.RingGeometry(r-.045,r+.025,96,1,start,length),o.color||0xff794a,.85);ring.rotation.x=-Math.PI/2;ring.position.y=.006;root.add(ring);
  this.root.add(root);
  const f={...o,id:++this.serial,root,fill,ring,r,inner,age:0,delay:Math.max(.6,o.delay??.85),duration:Math.max(.08,o.duration??.3),tick:o.tick||.72,nextHit:0,fx:0,gap,gapWidth};
  if(o.eruption){
   // Broken black-violet flame columns fill only the marked annulus. Every
   // column is inset from the safe wedge and inner pocket, including its flare.
   const pos=[],uv=[],ix=[];
   for(let row=0;row<3;row++)for(let i=0,count=28+row*7;i<count;i++){
    const a=start+length*(i+.5+.17*Math.sin(i*2.1+row*3))/count,rr=inner+(r-inner)*(.18+row*.32),half=Math.min(.28,length/count*.29),h=2.1+row*.37+.78*Math.sin(i*4.61+row*7.3)**2;
    const base=pos.length/3,points=[[-half,0,0],[-half*.74,h*.46,.14],[half*.22,h,.06],[half*.71,h*.53,-.08],[half,0,0]];
    for(let j=0;j<points.length;j++){const [da,y,dr]=points[j],theta=a+da;pos.push(Math.cos(theta)*(rr+dr),y,-Math.sin(theta)*(rr+dr));uv.push(j/4,y/h);}
    ix.push(base,base+1,base+2,base,base+2,base+4,base+2,base+3,base+4);
   }
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
   const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uTime:{value:0},uFade:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`precision highp float;varying vec2 vUv;uniform float uTime,uFade;
     void main(){float core=pow(max(0.,1.-abs(vUv.x-.5)*2.),1.2);float wave=.70+.30*sin(vUv.y*19.-uTime*14.+sin(vUv.x*13.+uTime*3.)*3.);
      vec3 col=mix(vec3(.065,.004,.085),vec3(1.35,.028,.61),core*wave);col+=vec3(.68,.21,.82)*pow(core*wave,6.);
      gl_FragColor=vec4(col,(.12+.63*core*wave)*uFade*(1.-smoothstep(.8,1.,vUv.y)));}`});
   f.columns=new THREE.Mesh(g,m);f.columns.visible=false;f.columns.renderOrder=8;root.add(f.columns);f.linger=.32;
  }
  this.fields.push(f);return f;
 }
 addShot(o={}){
  if(this.shots.length>=18)return null;
  const source=o.from||[this.boss.pos.x,this.boss.pos.z],target=o.target||[this.G.player.pos.x,this.G.player.pos.z],dx=target[0]-source[0],dz=target[1]-source[1],l=Math.hypot(dx,dz)||1;
  const root=new THREE.Group();root.position.set(source[0],this.G.stage.groundY+1.05,source[1]);
  const orb=this.mesh(new THREE.SphereGeometry(o.radius||.20,12,8),o.color||0x9de4ff,.95);root.add(orb);
  const halo=this.mesh(new THREE.SphereGeometry((o.radius||.20)*1.7,12,8),o.color||0x9de4ff,.20);root.add(halo);
  this.root.add(root);const q={...o,root,orb,halo,age:0,delay:Math.max(.45,o.delay??.75),speed:o.speed||9,dir:V(dx/l,0,dz/l),source:V(source[0],root.position.y,source[1]),last:root.position.clone(),travel:0,life:o.life||6,curve:o.curve||0,bow:o.bow||0,span:Math.max(1,l),reflected:false};this.shots.push(q);return q;
 }
 // A travelling greatsword wave. Its narrow red lane is fixed when announced;
 // the dark body and luminous edge then travel over that exact lane. Swept
 // collision keeps it honest at low frame rates, without filling the arena.
 addWave(o={}){
  if(this.waves.length>=6)return null;
  const x=o.x??this.boss.pos.x,z=o.z??this.boss.pos.z,yaw=o.yaw??this.boss.yaw;
  const width=Math.max(.6,o.width||1.05),length=Math.min(24,Math.max(6,o.length||18)),height=o.height||3.5;
  const root=new THREE.Group(),warning=new THREE.Group(),body=new THREE.Group();
  root.position.set(x,this.G.stage.groundY+.035,z);root.rotation.y=yaw;root.add(warning,body);
  const fill=this.mesh(new THREE.PlaneGeometry(width*2,length),0xe44236,.12);fill.rotation.x=-Math.PI/2;fill.position.z=length*.5;warning.add(fill);
  for(const side of [-1,1]){const edge=this.mesh(new THREE.PlaneGeometry(.035,length),0xff5245,.80);edge.rotation.x=-Math.PI/2;edge.position.set(side*width,.006,length*.5);warning.add(edge);}
  // A tapered crescent cut, not a circular portal. Its cutting edge curls
  // from the high point into the floor; two faint strokes leave depth behind it.
  const shape=new THREE.Shape();shape.moveTo(-width*.88,.025);
  shape.bezierCurveTo(width*.28,height*.18,width*.72,height*.54,width*.28,height);
  shape.bezierCurveTo(width*1.35,height*.72,width*1.40,height*.28,width*.10,.025);
  shape.lineTo(-width*.88,.025);
  // tint: the cut's own colour (the lane stays red: it is the warning). 'water' = Shizuru's tide.
  const tint=o.tint==='water'?{trail:0x1f7fa6,core:0x04131c,rim:[.25,1.55,2.3],inner:[1.5,2.45,2.7]}:(o.tint||{});
  for(let i=2;i>=1;i--){
   const trail=this.mesh(new THREE.ShapeGeometry(shape,36),tint.trail??0x8a1e75,.12/i);
   trail.position.set(-width*.10*i,0,-.34*i);trail.scale.set(1-.12*i,1-.08*i,1);body.add(trail);
  }
  const core=this.mesh(new THREE.ShapeGeometry(shape,36),tint.core??0x160b1c,.94);body.add(core);
  const edge=new THREE.CubicBezierCurve3(V(width*.28,height,.035),V(width*1.35,height*.72,.035),V(width*1.40,height*.28,.035),V(width*.10,.025,.035));
  const ribbon=(offset,thickness,color,opacity)=>{
   const positions=[],indices=[];
   for(let i=0;i<=40;i++){
    const t=i/40,p=edge.getPoint(t),taper=Math.sin(Math.PI*t)**.55;
    positions.push(p.x-offset*taper,p.y,p.z,p.x-(offset+thickness)*taper,p.y,p.z);
    if(i<40){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
   }
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);
   const mesh=this.mesh(geometry,color,opacity);body.add(mesh);return mesh;
  };
  const rim=ribbon(0,width*.16,0xc638b9,.96);rim.material.color.setRGB(...(tint.rim||[1.75,.10,1.35]));
  const inner=ribbon(width*.19,width*.035,0xefb0e9,.83);inner.material.color.setRGB(...(tint.inner||[2.1,.9,2.35]));
  body.visible=false;this.root.add(root);
  const wave={...o,id:++this.serial,root,warning,body,fill,width,length,height,yaw,age:0,travel:0,lastTravel:0,delay:Math.max(.75,o.delay??1),speed:o.speed||18,source:V(x,this.G.stage.groundY+1,z),hit:false};
  wave.duration=length/wave.speed;this.waves.push(wave);return wave;
 }
 // A dragon breath sweeps a narrow live flame inside one fixed announced fan.
 // Neither the fan nor its sweep follows the player after creation.
 addCone(o={}){
  if(this.cones.length>=3)return null;
  const radius=Math.max(4,o.radius||12.5),half=Math.max(.2,Math.min(1.15,o.halfAngle||.60)),inner=Math.max(0,o.inner??.35);
  const root=new THREE.Group();root.position.set(o.x??this.boss.pos.x,this.G.stage.groundY+.035,o.z??this.boss.pos.z);root.rotation.y=o.yaw??this.boss.yaw;
  const fill=this.mesh(new THREE.RingGeometry(inner,radius,72,1,-Math.PI/2-half,half*2),0xef3c55,.12);fill.rotation.x=-Math.PI/2;root.add(fill);
  const rim=this.mesh(new THREE.RingGeometry(radius-.045,radius+.035,72,1,-Math.PI/2-half,half*2),0xff5771,.8);rim.rotation.x=-Math.PI/2;root.add(rim);
  for(const sign of [-1,1]){
   const line=this.mesh(new THREE.PlaneGeometry(.045,radius-inner),0xff5771,.85);line.rotation.set(-Math.PI/2,0,sign*half);line.position.set(Math.sin(sign*half)*(radius+inner)*.5,.006,Math.cos(sign*half)*(radius+inner)*.5);root.add(line);
  }
  const flames=[];
  for(let plane=0;plane<3;plane++){
   const pos=new Float32Array(13*2*3),uv=new Float32Array(13*2*2),ix=[];
   for(let i=0;i<=12;i++){uv.set([0,i/12,1,i/12],i*4);if(i<12){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(ix);
   const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:{value:0},uPlane:{value:plane},uFade:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`precision highp float;varying vec2 vUv;uniform float uTime,uPlane,uFade;
     void main(){float edge=pow(max(0.,sin(vUv.x*3.141593)),.6);float noise=.70+.30*sin(vUv.y*41.-uTime*22.+sin(vUv.x*19.+uTime*5.+uPlane)*2.8);
     float tip=smoothstep(0.,.08,vUv.y)*(1.-smoothstep(.82,1.,vUv.y));float tongues=smoothstep(.1,.8,edge*noise);
     vec3 color=mix(vec3(.15,.008,.19),vec3(1.8,.06,1.28),tongues);color+=vec3(.8,.32,.9)*pow(tongues,7.);
     gl_FragColor=vec4(color,(.17+.54*tongues)*tip*uFade);}`});
   const mesh=new THREE.Mesh(g,m);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=9;root.add(mesh);flames.push(mesh);
  }
  this.root.add(root);
  const cone={...o,id:++this.serial,root,fill,rim,flames,radius,half,inner,age:0,delay:Math.max(.75,o.delay??1.3),duration:Math.max(.2,o.duration??1.8),sweepHalf:Math.min(half,.16),hit:false,activeAngle:0};
  this.cones.push(cone);return cone;
 }
 reflectShot(q,onReturn){
  const root=new THREE.Group(),from=q.root.position.clone();root.position.copy(from);
  const orb=this.mesh(new THREE.SphereGeometry(.22,12,8),0xd7f9ff,.98);root.add(orb);
  const halo=this.mesh(new THREE.SphereGeometry(.38,12,8),0x74dbff,.25);root.add(halo);this.root.add(root);
  const dist=Math.hypot(from.x-this.boss.pos.x,from.z-this.boss.pos.z);
  const r={root,from,age:0,duration:Math.max(.3,Math.min(.8,dist/22)),onReturn};this.returns.push(r);return r;
 }
 impact(damage,from,options={}){
  const p=this.G.player;if(this.damageLock>0||!p.control||p.hp<=0)return 'immune';
  const result=p.tryHit({dmg:damage*this.G.diff.dmg,from,owner:this.boss,knock:options.knock||5,projectile:!!options.projectile,unblockable:!!options.unblockable,keen:false});
  if(result==='hit'||result==='blocked')this.damageLock=.42;
  return result;
 }
 tick(dt){
  if(!this.boss.alive){this.clear();return;}this.clock+=dt;this.damageLock=Math.max(0,this.damageLock-dt);
  const epoch=this.epoch,ready=this.events.filter(e=>e.at<=this.clock);this.events=this.events.filter(e=>e.at>this.clock);for(const e of ready){if(this.epoch!==epoch)break;e.fn();}
  const p=this.G.player;
  for(let i=this.fields.length-1;i>=0;i--){const f=this.fields[i];if(!f)continue;f.age+=dt;
   if(f.age>f.delay+f.duration+(f.linger||0)){this.destroy(f.root);this.fields.splice(i,1);continue;}
   const active=f.age>=f.delay,progress=Math.min(1,f.age/f.delay);
   f.fill.material.opacity=active?.24:.07+.10*progress;f.ring.material.opacity=active?.9:.5+.4*Math.sin(progress*Math.PI*.5);f.ring.scale.setScalar(active?1:.94+.06*progress);
   if(f.columns){const age=f.age-f.delay,fade=Math.max(0,1-Math.max(0,age-f.duration)/(f.linger||.32));f.columns.visible=active;f.columns.scale.y=Math.min(1,Math.max(0,age/.11))*(.83+.17*fade);f.columns.material.uniforms.uTime.value=this.clock;f.columns.material.uniforms.uFade.value=fade;f.fill.material.opacity*=fade;f.ring.material.opacity*=fade;}
   if(f.age>f.delay+f.duration)continue;
   if(!active)continue;
   f.fx-=dt;if(f.fx<=0){f.fx=.20;const pos=V(f.root.position.x,f.root.position.y+.06,f.root.position.z);if(!f.singleHit||f.gap===null)this.G.vfx.ring(pos,f.r*.90,f.r,f.fxColor||[2.8,.65,.25],.22);}
   const dx=p.pos.x-f.root.position.x,dz=p.pos.z-f.root.position.z,dist=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx);
   const safe=f.gap!==null&&Math.abs(angleDelta(angle,f.gap))<f.gapWidth*.5;
   if(!safe&&!f.hit&&dist<f.r+(p.radius||.28)&&dist>f.inner-(p.radius||.28)&&f.age>=f.nextHit){
    const result=this.impact(f.damage||65,f.root.position,{unblockable:f.unblockable!==false,knock:f.knock||3});
    if(result!=='immune'){f.nextHit=f.age+f.tick;if(f.singleHit&&result!=='pending'&&result!=='invuln')f.hit=true;}
   }
  }
  for(let i=this.shots.length-1;i>=0;i--){const q=this.shots[i];if(!q)continue;q.age+=dt;
   if(q.age<q.delay){const k=.6+.4*q.age/q.delay;q.root.scale.setScalar(k);q.halo.material.opacity=.22+.18*Math.sin(q.age*14);continue;}
   if(q.age>q.delay+q.life){this.destroy(q.root);this.shots.splice(i,1);continue;}
   q.last.copy(q.root.position);q.root.scale.setScalar(1);q.travel+=q.speed*dt;
   // curve: drifts aside as it flies (the ranged duel). bow: swings out and comes back onto the point it was aimed at.
   const u=Math.max(0,q.age-q.delay),bend=q.bow?q.bow*Math.sin(Math.PI*Math.min(1.25,q.travel/q.span)):q.curve*Math.sin(u*1.45)*Math.min(1,u/.5);
   q.root.position.copy(q.source).addScaledVector(q.dir,q.travel);q.root.position.x+=q.dir.z*bend;q.root.position.z-=q.dir.x*bend;
   const hit=V(p.pos.x,q.root.position.y,p.pos.z),segment=q.root.position.clone().sub(q.last),ll=segment.lengthSq();
   const t=ll?Math.max(0,Math.min(1,hit.clone().sub(q.last).dot(segment)/ll)):0,nearest=q.last.clone().addScaledVector(segment,t);
   if(nearest.distanceToSquared(hit)<Math.pow((q.radius||.20)+(p.radius||.3)+.12,2)){
    const res=this.impact(q.damage||95,q.last,{projectile:true,unblockable:q.parryable===false,knock:q.knock||5});
    if(!this.shots.includes(q))continue; // A death, break or counter may have cleared the field inside tryHit.
    if(res==='parried'){
     this.G.vfx.ring(q.root.position,.2,1.0,[.7,2.3,3.2],.25);this.destroy(q.root);this.shots.splice(i,1);q.onParry?.(q);
    }else if(res==='hit'||res==='blocked'||res==='miss'){this.destroy(q.root);this.shots.splice(i,1);q.onHit?.(res);}
   }
  }
  for(let i=this.waves.length-1;i>=0;i--){const w=this.waves[i];if(!w)continue;w.age+=dt;
   if(w.age>w.delay+w.duration+.12){this.destroy(w.root);this.waves.splice(i,1);continue;}
   if(w.age<w.delay){w.fill.material.opacity=.07+.10*Math.min(1,w.age/w.delay);continue;}
   w.body.visible=true;w.warning.visible=w.age<w.delay+.16;w.lastTravel=w.travel;w.travel=Math.min(w.length,(w.age-w.delay)*w.speed);w.body.position.z=w.travel;
   const remain=Math.max(0,Math.min(1,(w.delay+w.duration+.12-w.age)/.15));w.body.scale.setScalar(remain);
   if(w.hit)continue;
   const dx=p.hitPos?.x??p.pos.x,dz=p.hitPos?.z??p.pos.z;
   const px=dx-w.source.x,pz=dz-w.source.z,forward=px*Math.sin(w.yaw)+pz*Math.cos(w.yaw),side=px*Math.cos(w.yaw)-pz*Math.sin(w.yaw),r=p.radius||.3;
   if(Math.abs(side)<w.width+r&&forward>w.lastTravel-r-.15&&forward<w.travel+r+.15){
    const from=w.source.clone().add(V(Math.sin(w.yaw)*w.lastTravel,0,Math.cos(w.yaw)*w.lastTravel));
    const result=this.impact(w.damage||140,from,{unblockable:true,knock:w.knock||13});
    if(result!=='immune'&&result!=='pending')w.hit=true;
   }
  }
  for(let i=this.cones.length-1;i>=0;i--){const c=this.cones[i];if(!c)continue;c.age+=dt;
   if(c.age>c.delay+c.duration+.12){this.destroy(c.root);this.cones.splice(i,1);continue;}
   const active=c.age>=c.delay,progress=Math.max(0,Math.min(1,(c.age-c.delay)/c.duration));
   c.fill.material.opacity=active?.11:.07+.11*Math.min(1,c.age/c.delay);c.rim.material.opacity=active?.95:.55+.3*Math.min(1,c.age/c.delay);
   if(!active)continue;
   c.activeAngle=(-c.half+c.sweepHalf)+(2*(c.half-c.sweepHalf))*progress;
   c.root.updateMatrixWorld(true);
   const mouth=c.mouth?c.mouth(V()):c.root.localToWorld(V(0,3.8,0));const source=c.root.worldToLocal(mouth.clone());
   for(let j=0;j<c.flames.length;j++){
    const mesh=c.flames[j],a=mesh.geometry.attributes.position;mesh.visible=true;mesh.material.uniforms.uTime.value=this.clock;mesh.material.uniforms.uFade.value=Math.min(1,(c.delay+c.duration+.12-c.age)/.15);
    for(let k=0;k<=12;k++){
     const t=k/12,forward=c.radius*t;
     for(let sign=-1;sign<=1;sign+=2){
      const sway=Math.sin(t*11.-this.clock*7.+j)*.13*t;
      const ray=c.activeAngle+c.sweepHalf*sign;
      let x=source.x*(1-t)+Math.sin(ray)*forward,z=source.z*(1-t)+Math.cos(ray)*forward;
      // The falling flame can bend from the animated mouth, but its floor
      // footprint and tip remain inside the fan announced before the attack.
      if(t>.1){const r=Math.min(c.radius,Math.hypot(x,z)),a=Math.max(-c.half,Math.min(c.half,Math.atan2(x,z)));x=Math.sin(a)*r;z=Math.cos(a)*r;}
      const y=source.y*(1-t)+(.28+j*.29+sway)*t+Math.sin(Math.PI*t)*(.18+j*.14)*sign;
      a.setXYZ(k*2+(sign>0?1:0),x,y,z);
     }
    }a.needsUpdate=true;
   }
   if(c.hit)continue;
   const hit=p.hitPos||p.pos,dx=hit.x-c.root.position.x,dz=hit.z-c.root.position.z,dist=Math.hypot(dx,dz),a=Math.atan2(dx,dz)-c.root.rotation.y;
   const pad=Math.asin(Math.min(.99,(p.radius||.3)/Math.max(.31,dist)));
   if(dist>=c.inner-(p.radius||.3)&&dist<c.radius+(p.radius||.3)&&Math.abs(angleDelta(a,c.activeAngle))<c.sweepHalf+pad){
    const result=this.impact(c.damage||165,mouth,{unblockable:true,knock:c.knock||12});
    // A successful dodge consumes this flame just as it consumes one sword cut.
    if(result!=='immune'&&result!=='pending'&&result!=='invuln')c.hit=true;
   }
  }
  for(let i=this.returns.length-1;i>=0;i--){const r=this.returns[i];if(!r)continue;r.age+=dt;
   const t=Math.min(1,r.age/r.duration),target=this.boss.pos.clone().add(V(0,1.15,0));r.root.position.copy(r.from).lerp(target,t);r.root.position.y+=Math.sin(t*Math.PI)*.7;
   if(t>=1){this.destroy(r.root);this.returns.splice(i,1);this.G.vfx.ring(target,.2,1.35,[.8,2.6,3.2],.3);r.onReturn?.();}
  }
 }
 clear(){this.epoch++;for(const f of this.fields)this.destroy(f.root);for(const s of this.shots)this.destroy(s.root);for(const w of this.waves)this.destroy(w.root);for(const c of this.cones)this.destroy(c.root);for(const r of this.returns)this.destroy(r.root);this.fields.length=0;this.shots.length=0;this.waves.length=0;this.cones.length=0;this.returns.length=0;this.events.length=0;}
 dispose(){this.clear();this.G.scene.remove(this.root);}
}
