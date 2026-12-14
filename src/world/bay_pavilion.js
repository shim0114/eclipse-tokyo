// A waterfront theatre with a ribbon of light across its deep eaves.
// The festival boats pass under the same lamps reflected in the LED glass.
// This is only instantiated by the title and lobby's waterfront.
const ink=[.039,.061,.128], alloy=[.231,.287,.437], iris=[.355,.341,.943];
const warm=[.97,.64,.41], white=[.748,.911,1.19], blue=[.129,.657,1.02];
const steel=[.41,.515,.659], glass=[.054,.133,.289];
const {sin,cos}=Math;

// The facade is a continuously animated textile after Edo goldfish prints.
// Work in the LED panel's unfolded coordinates so the pattern follows the
// corners, including in the moving view reflected on the water.
const film=`
varying vec2 st;
varying vec3 W;
uniform vec3 haze;
uniform float clock;
float edge(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
float ring(vec2 p,float r,float aa){return edge(abs(length(p)-r)-.006,aa);}
float pattern(vec2 p,float aa){
  vec2 v=vec2(fract(p.x+.5)-.5,fract(p.y)-.73);
  float a=0.;
  for(int i=0;i<3;i++){
    float r=.19+.13*float(i);
    a+=ring(v*vec2(1.,.7),r,aa);
  }
  return a*smoothstep(-.01,.066,-v.y);
}
vec3 koi(vec3 base,vec2 p,float t,float aa,vec3 red){
  float k=clamp((.29-p.x)*1.08,0.,1.);
  p.y+=.147*sin(t*3.1+k*5.)*k*k-.056*p.x;
  vec3 gold=vec3(1.26,.728,.281), pearl=vec3(1.09,.897,.782);
  // A fan of folds continuing the spine. The two tips trail the
  // tailbeat by a third of a cycle, with a gold selvedge on each lobe.
  float tailPhase=(-.158-p.x)*1.88;
  float f=clamp(tailPhase,.0,1.);
  float sweep=sin(2.93*f);
  float flutter=.058*sin(t*2.4-4.3*f);
  float finWidth=.093*sweep+.068*(1.-f);
  float line=abs(p.y-.04*f)-f*(.208+flutter)+.031*sin(f*6.283);
  float df=max(abs(line)-finWidth,abs(tailPhase-.49)-.482);
  float fold=cos(12.*line/(finWidth+.013)+t);
  vec3 silk=mix(red,pearl,.25+.57*f)*(.68+.166*fold);
  base=mix(base,silk,edge(df,aa)*(.87-.47*f));
  base+=gold*edge(abs(df)-.005,aa)*.53;
  // Back fin and a warm patch of light along the gill plate.
  float crest=length((p-vec2(-.031,.083))*vec2(.76,1.68));
  base=mix(base,mix(gold,red,.73+.17*sin((p.x+p.y)*91.)),edge(crest-.159,aa)*.89);
  float wide=.234-.119*cos(4.*p.x+1.17);
  vec2 body=vec2(p.x-.049,p.y/ (.4+wide*.37));
  float d=length(body)-.282+.041*cos(8.*p.x+1.44);
  float marble=sin(p.x*21.1+p.y*9.)+.67*sin(p.y*32.5-p.x*6.);
  vec3 c=mix(pearl,red,smoothstep(-.159,.11,marble));
  c+=.264*pattern(p*13.,aa*5.)*edge(p.x-.173,aa);
  c*=.89+.178*cos(p.y*20.-.717);
  c+=gold*edge(abs(d)-.008,aa)*.71;
  c+=.24*ring(p-vec2(.285,.059),.127,aa);
  vec2 eye=p-vec2(.266,.047);
  c=mix(c,gold,edge(length(eye)-.028,aa));
  c=mix(c,vec3(.023,.024,.087),edge(length(eye)-.018,aa));
  c+=edge(length(eye-.006)-.006,aa)*1.4;
  base=mix(base,c,edge(d,aa*1.28));
  p-=vec2(.039,-.102);
  p.y-=p.x*(.86+.24*sin(t*2.97));
  float gill=length(p*vec2(.667,1.66))-.073;
  vec3 fan=mix(red,gold,.49+.23*cos(p.y*156.));
  return mix(base,fan,edge(gill,aa)*.966);
}
void main(){
  vec2 p=vec2((st.x-.5)*2.93,st.y-.5);
  float t=clock*.74;
  float aa=max(.001,.53*fwidth(p.x));
  float tide=.062*sin(5.4*p.x+t)+.056*sin(3.3*p.x-1.2*t);
  vec2 q=p+vec2(.053*t,tide);
  vec3 c=mix(vec3(.096,.223,.49),vec3(.029,.029,.133),smoothstep(-.5,.55,p.y));
  vec2 cell=q*vec2(2.48,-4.97);
  cell.x+=.5*mod(floor(cell.y),2.);
  c+=pattern(cell,aa*2.6)*vec3(.116,.232,.341);
  for(int i=0;i<5;i++){
    float k=float(i),y=q.y+.316+.057*k-.058*cos(q.x*5.1+.7*k-t*.87);
    vec3 dye=mix(vec3(.437,.427,.95),vec3(.073,.569,.836),k*.25);
    c=mix(c,dye,edge(y,aa)*.63);
    c+=vec3(.261,.434,.644)*edge(abs(y)-.009,aa);
  }
  float run=mod(.401*t+2.21,4.41)-2.205;
  float back=mod(.302*t+2.93,4.41)-2.205;
  c=koi(c,vec2(p.x-run,p.y-.062-.117*sin(run*2.66)),t,aa,vec3(1.23,.196,.203));
  c=koi(c,vec2(-p.x-back,p.y+.157-.065*cos(back*3.))*1.57,t+2.1,1.57*aa,vec3(.92,.53,.112));
  // Tiny flecks of gold rise past the schools in the current.
  vec2 drop=(q-vec2(.091*t,t*.068))*vec2(12.,7.);
  vec2 bin=floor(drop), v=fract(drop)-.5;
  float rnd=fract(sin(dot(bin,vec2(77.4,127.8)))*473.7);
  float d=length(v+.21*sin(vec2(4.8,7.3)*rnd));
  c+=vec3(.636,.450,.223)*edge(d-.085,aa*9.)*smoothstep(.75,.97,rnd);
  // Broad moving specular on the glass. The fine diode pitch fades away
  // before individual modules can alias on the distant skyline.
  vec2 panel=st*vec2(24.,8.);
  vec2 gap=abs(fract(panel+.5)-.5);
  vec2 footprint=max(fwidth(panel),vec2(.002));
  vec2 joint=1.-smoothstep(vec2(0.),.025+.36*footprint,gap);
  c*=1.-.119*max(joint.x,joint.y)*(1.-smoothstep(.056,.334,footprint.x));
  vec3 dir=normalize(cameraPosition-W);
  float glare=max(0.,1.-abs(st.x-.22+.46*dir.x-.07*st.y)*3.3);
  c+=glare*glare*vec3(.08,.115,.121);
  gl_FragColor=vec4(mix(c,haze*.41,.21),1.);
}`;

export function bayPavilion(root,b,u,lite,{P,slab,rod}){
  const n=lite?18:32, positions=[],uv=[],tint=[],indices=[];
  // A deep footprint against the quay. The upper deck retreats as it
  // approaches the moon, keeping the sightline open even on long lenses.
  const contour=(t,y,offset=0)=>{
    const a=(t-.5)*1.73, r=7.37+offset;
    return P(sin(a)*r,y,4.92-r*cos(a));
  };
  const roof=t=>8.37+1.37*t+.394*cos(6.283185*t+.319);
  const face=(t,s,y,Y,z,c,m=0)=>b.face([contour(s,y,z),contour(t,y,z),contour(t,Y,z),contour(s,Y,z)],c,m);
  slab(0,.209,.935,12.48,.484,6.39,ink);
  slab(0,.515,.944,12.604,.15,6.491,alloy);
  slab(0,.577,-2.334,12.56,.052,.099,blue,1);
  slab(0,4.065,2.05,10.846,6.976,3.514,glass,-1);
  slab(0,7.593,1.98,11.09,.221,3.746,alloy);
  for(const side of [-1,1]){
    slab(side*5.337,5.059,.227,.45,5.56,.841,alloy);
    slab(side*5.342,5.117,-.227,.088,4.907,.118,iris,1);
    rod([side*4.084,.626,-2.087],[side*5.673,2.634,-1.673],.165,steel,0,8,.118);
    rod([side*3.705,.626,-2.087],[side*4.055,2.634,-2.065],.125,alloy);
    for(let i=0;i<3;i++){
      slab(side*5.461,2.513+i*2.438,2.11,.172,.32,3.81,ink);
      slab(side*5.537,2.517+i*2.438,2.101,.078,.064,3.817,blue,1);
    }
  }
  for(let j=0;j<=n;j++){
    const t=j/n,h=roof(t);
    // Lamp-lit glazing at the waterline, and a clerestory above the display.
    for(const [lo,hi] of [[.638,2.342],[7.41,h]]){
      b.rod(contour(t,lo,-.074),contour(t,hi,-.074),.037,steel);
    }
    if(j%3===0)b.rod(contour(t,7.556,-.111),contour(t,h,.398),.043,warm,1);
    const x=1-t;
    positions.push(...contour(t,2.888,.072),...contour(t,7.198,.072));
    uv.push(x,0,x,1);
    // Stable low-pass light for non-reflecting quality presets.
    tint.push(.109,.258,.497,1,.216,.183,.419,1);
    if(j===n)break;
    const s=(j+1)/n,k=roof(s);
    face(t,s,.607,2.339,-.125,j%5===2?[.24,.338,.584]:[.447,.344,.264],3);
    face(t,s,2.338,2.816,.246,ink);
    face(t,s,2.422,2.501,.261,white,1);
    face(t,s,2.747,2.921,.138,alloy);
    face(t,s,7.177,7.446,.163,ink);
    face(t,s,7.294,7.344,.183,blue,1);
    b.face([contour(s,7.416,-.127),contour(t,7.416,-.127),contour(t,h,-.127),contour(s,k,-.127)],glass,-1);
    // The overhanging roof is a physical shell with an illuminated soffit.
    for(const [height,depth,col] of [[0,.51,ink],[.165,.617,alloy]]){
      const at=(v,y,z)=>contour(v,y+height,z);
      b.face([at(t,h,-.27),at(t,h,depth),at(s,k,depth),at(s,k,-.27)],col);
      b.face([at(s,k,depth),at(t,h,depth),at(t,h+.136,depth),at(s,k+.136,depth)],col);
      b.rod(at(t,h+.116,depth),at(s,k+.116,depth),.026,height?blue:warm,1);
    }
    const i=j*2;
    indices.push(i+2,i,i+1,i+2,i+1,i+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('aTint',new THREE.Float32BufferAttribute(tint,4));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  const screen=new THREE.Mesh(g,new THREE.ShaderMaterial({
    uniforms:{clock:u.clock,haze:u.haze},side:THREE.DoubleSide,extensions:{derivatives:true},
    vertexShader:`varying vec2 st; varying vec3 W;
      void main(){st=uv;W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
    fragmentShader:film
  }));
  screen.name='harbour-theatre-koi';
  root.add(screen);
}
