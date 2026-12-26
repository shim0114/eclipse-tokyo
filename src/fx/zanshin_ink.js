// Match the cut in the moon and the projected brush on the composite.
// On phones the disc sits higher, so lift the stroke as the blade exits.
export const inkPath=/* glsl */`
 float uprightInk(float ar){return 1.-smoothstep(.62,1.50,ar);}
 float cutPath(float x,float ar,float f){
   float path=.47+.165*x+.012*sin(x*3.09);
   float lift=uprightInk(ar)*smoothstep(138.,140.,f);
   return path+lift*(.083+.143*x);
 }
`;

// Inserted in the ultimate composite. During the sprint split.xy holds
// the projected blade tip. Combat takes the same uniform back at frame 142.
export const inkExit=/* glsl */`
   // Start with a moment of untouched washi. The back foot breaks the
   // surface first. Flecks from the skid stretch into the slipstream.
   if(frameNow>=133.&&frameNow<149.&&still<.5) {
     vec2 p=vUv;
     float f=frameNow;
     float load=smoothstep(133.,136.,f);
     float accel=smoothstep(134.5,139.,f);
     float tail=1.-smoothstep(141.5,148.,f);
     float cut=smoothstep(138.1,140.,f);
     float beat=accel*tail;
     vec3 carbon=vec3(.011,.008,.022);
     vec3 vermilion=vec3(.82,.039,.012);
     vec3 ivory=vec3(1.,.967,.904)+.043*grain;
     float x=p.x,y=p.y,phone=uprightInk(uAspect);
     float t=f-135.;
     float h=clamp(f-136.,0.,6.);
     float runner=.39+.026*h+.045*h*h;
     float tip=f<142.?split.x:1.86;
     float moving=step(142.,f);
     float edge=smoothstep(-.1,.36,runner-x);
     // A fan of chiselled ink. Under the brush is a second coarser
     // layer of fibres that arrives one stroke later.
     float van=.63+.082*sin(f*.43);
     vec2 ray=vec2(x-1.29,y-van);
     float rad=length(ray*vec2(1.7,1.));
     float fan=atan(ray.y,-ray.x*1.7);
     float rows=fan*172.;
     float n=Hh(vec2(floor(rows),50.));
     float dx=fract(rad*.77-t*(.046+.084*n)+2.9*n);
     float lengthMask=smoothstep(.1,.58,dx)*(1.-smoothstep(.91,1.,dx));
     float nick=1.-smoothstep(.024,.054+.18*n,abs(fract(rows)-.5));
     float whip=max(0.,nick*lengthMask-.21);
     float fibre=Ng(vec2(1.3*rad-t*.15,fan*825.));
     float speed=whip*(.2+.8*n)+max(fibre-.68,0.)*2.3;
     float frameEdge=smoothstep(.26,.56,abs(y-.52))+.79*(1.-smoothstep(.0,.4,x));
     float fanMask=clamp(.11*load+.94*beat,0.,1.)*min(1.,frameEdge+.35*edge*beat);
     col=mix(col,mix(carbon,vec3(.53,.534,.931),moving),clamp(fanMask*speed,0.,.95)*tail);
     // Paper tears at the launch point. Each little spat has a dark
     // centre and a long, torn tail following the wave at ankle height.
     if(f<142.){
       vec2 heels=(p-vec2(.27-.148*accel,.071+.021*accel+.178*phone))*vec2(1.778-.8*phone,1.);
       float sy=atan(heels.y,-heels.x);
       float sd=length(heels);
       float rnd=Hh(vec2(floor(sy*31.),3.));
       float lines=Ng(vec2(sy*57.,sd*3.4-.47*t));
       float mud=Ng(p*vec2(87.,178.));
       float kick=1.-smoothstep(.02,.22+.26*rnd,sd/max(.001,load));
       float spray=smoothstep(.41,.66,lines+.41*(mud-.52));
       col=mix(col,carbon,load*kick*(.27+.73*spray)*(1.-smoothstep(.06,.47,heels.x)));
       // The ink reaches the horizon at different speeds. A band of
       // untouched paper below the hilt keeps the silhouette readable.
       float v=y-.083-.125*x-.168*phone;
       float w=Ng(vec2(x*3.+t*.52,v*58.));
       float dry=Ng(vec2(x*8.6+t*.83,v*248.));
       float mist=Ng(vec2(x*3.7+t*.38,v*12.));
       float shape=abs(v+.03+.077*(mist-.5));
       float skid=(1.-smoothstep(.014,.091+.2*dry,shape))*(1.-smoothstep(.23,max(.25,runner-.03),x));
       float spatter=smoothstep(.38,.67,w+.48*(dry-.54)+.42*(mist-.5));
       float dust=Ng(vec2((x+f*.063)*88.,(y-f*.016)*164.));
       float freckles=smoothstep(.791,.921,dust)*(1.-smoothstep(.12,.59,shape))*edge;
       col=mix(col,carbon,clamp(load*skid*spatter+beat*freckles,0.,1.));
     }
     // The line of flight follows the trailing red blade, then slips
     // between the two halves of the ink moon.
     float path=cutPath(x,uAspect,f);
     float nY=y-path;
     float warp=Ng(vec2(x*3.4-t*.18,nY*15.5))-.5;
     float br=Ng(vec2(x*5.6-t*.57,nY*184.))+grain*.078;
     float strand=Ng(vec2(x*2.87-t*.115,nY*496.+warp*4.));
     float fibre2=Ng(vec2(x*6.14-t*.62,nY*77.));
     float front=tip-x;
     float back=smoothstep(-.008,.26,front);
     float drag=beat*back;
     float cover=abs(nY-.079*warp-.024*(br-.5));
     float wake=1.-smoothstep(.013,.247+.19*br,cover);
     float ripped=smoothstep(.389,.679,.6*fibre2+.27*strand+.29*br+.27*warp);
     float scored=smoothstep(.54,.84,.84*strand+.37*br);
     float jet=drag*wake*clamp(ripped+.38*scored,0.,1.);
     float spill=Ng(vec2(x*157.-t*13.,nY*244.));
     jet+=smoothstep(.795,.975,spill)*drag*(1.-smoothstep(.126,.391,cover));
     col=mix(col,carbon,min(1.,jet)*mix(1.,.22,moving));
     // Two vermilion hairs at different depths tear the black stroke
     // apart. The brightest, hair-thin edge overtakes the blade on exit.
     float anchor=cutPath(tip,uAspect,f);
     float bend=(split.y-anchor)*(1.-smoothstep(139.-phone,140.-.85*phone,f));
     float centre=path+bend*(1.-smoothstep(.0,.78,abs(tip-x)));
     float s=y-centre;
     float leading=smoothstep(-.038,-.003,front);
     float ink=smoothstep(135.,138.,f)*leading;
     float scratch=.002+.019*br*br+.017*strand*strand;
     float score=1.-smoothstep(.001,scratch+.009*exp(-38.*abs(front)),abs(s+.007*warp));
     float dragEdge=exp(-483.*abs(s-.024-.043*front-.009*warp));
     float spines=exp(-341.*abs(s+.023+.039*front+.003*warp));
     float silk=exp(-397.*abs(s-.006));
     float razor=exp(-810.*abs(s+.006))*(.21+.77*strand);
     float hot=1.-smoothstep(141.,142.,f);
     float red=smoothstep(.06,.34,ink)*hot;
     col=mix(col,vermilion*(.74+.55*br),red*score);
     col+=red*vec3(1.,.193,.022)*(.31*exp(-47.*abs(s))+.28*razor);
     col=mix(col,ivory,min(.99,silk*cut*hot));
     col+=red*vec3(1.,.145,.021)*(.93*dragEdge+.63*spines)*(.39+.61*strand);
     if(f<142.){
       float flare=exp(-length(vec2(front*1.65,s))*93.)+.54*exp(-abs(s)*633.-abs(front)*14.);
       col+=vec3(1.,.602,.18)*accel*1.84*flare;
       // The sweeps opening to the night scene follow the exit vector.
       float distanceToCut=abs(nY)+.081*(fibre2-.5)+.076*(strand-.5);
       float close=smoothstep(139.,141.4,f);
       float shutter=smoothstep(.67-.556*close,.8-.552*close,distanceToCut);
       col=mix(col,carbon,shutter);
       col+=vec3(.81,.196,.04)*exp(-391.*abs(distanceToCut-.688+.556*close))*close*.39;
     }
     // Negative stroke on the return to the city, with a dry edge that
     // clears the face before the first contact.
     if(f>=142.){
       float edgeY=y-.093*x;
       float opening=smoothstep(141.,147.,f);
       float shutters=abs(edgeY-.48)+.104*(fibre2-.5)+.071*(strand-.5);
       float black=smoothstep(.112+.596*opening,.248+.661*opening,shutters);
       col=mix(col,carbon,black*.966);
       col+=vec3(.26,.114,.36)*speed*tail*.42;
     }
   }
`;
