// 界外の星廊. Two independent optical surfaces. The sky goes all the way
// under the floating islands, even when the cinematic camera looks down.
// Light entering the central disc bends through the slab and reaches a
// second, deeper stratum. Only the engraved lines coincide with the feet.
const STARLIGHT = /* glsl */`
float starHash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float dustField(vec2 p){
 vec2 g=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(starHash(g),starHash(g+vec2(1.,0.)),f.x),
            mix(starHash(g+vec2(0.,1.)),starHash(g+1.),f.x),f.y);
}
float silk(vec2 p){
 mat2 warp=mat2(1.51,-1.44,1.44,1.51);
 float x=.57*dustField(p); p=warp*p+5.2;
 x+=.255*dustField(p); p=warp*p+4.4;
 x+=.117*dustField(p); p=warp*p;
 return x+.058*dustField(p);
}
// Sparse points. The analytic pixel footprint stabilises motion at a
// shallow angle and prevents grid-shaped moiré at the horizon.
float spangles(vec2 uv,float t,float cut){
 vec2 cell=floor(uv),p=fract(uv)-.5;
 float id=starHash(cell);
 p-=.68*(vec2(starHash(cell.yx+87.2),starHash(cell+33.1))-.5);
 float px=max(.014,max(length(dFdx(uv)),length(dFdy(uv))));
 float r=dot(p,p),s=.014+.034*id*id;
 float k=s*s+.20*px*px;
 float star=exp2(-r/k)*s*s/k;
 float halo=.145*exp2(-r*59.);
 float flick=.755+.245*sin(t*(.85+.73*id)+id*388.);
 return (star+halo)*flick*smoothstep(cut,1.,id)*(1.-smoothstep(.23,.67,px));
}
`;

export const ASTRAL_HEAVENS = STARLIGHT + /* glsl */`
vec3 celestialDepth(vec3 d){
 // Continuous stereographic charts keep the zenith and nadir free of
 // seams. A pale dust lane curls across the lower celestial hemisphere.
 vec2 q=d.xz/(1.+abs(d.y));
 float od=-d.y;
 vec2 flow=mat2(.92,.392,-.392,.92)*q;
 vec2 st=flow*vec2(7.,9.)+vec2(.005*clock,.002*clock);
 float n=silk(st);
 float veil=silk(st*2.5+vec2(.014*clock,n*1.17));
 float thread=1.-smoothstep(.007,.11,abs(veil-.55));
 float arc=od-.36-.139*d.x+.135*d.z+.244*(n-.5);
 float b=exp2(-abs(arc)*11.)*(.36+1.19*veil);
 vec3 nebula=vec3(.012,.027,.088)+vec3(.064,.099,.197)*n;
 nebula+=vec3(.145,.131,.259)*smoothstep(.33,.82,veil)*(.5+n);
 nebula+=vec3(.103,.235,.41)*b;
 nebula+=vec3(.19,.286,.36)*(thread*.48+smoothstep(.49,.86,n))*b;
 nebula+=vec3(.014,.086,.18)*exp(-abs(d.y)*6.);
 nebula+=vec3(1.02,1.27,1.68)*spangles(flow*67.,clock,.731);
 nebula+=vec3(.66,.75,1.)*spangles(q*154.,clock,.58)*(.44+.8*b);
 nebula+=vec3(.99,.829,.48)*spangles(q.yx*38.+5.5,clock,.935);
 return nebula;
}
vec3 astralHeaven(vec3 d){
 vec3 voidLight=celestialDepth(d);
 vec3 high=heaven(d);
 // The luminous horizon dissipates in front of the mountains. It must
 // never become a single-colour lower hemisphere.
 return mix(voidLight,high*vec3(.71,.92,1.06),smoothstep(.025,.25,d.y));
}
`;

// The low tier does not have a planar reflection pass. Trace its rays to
// the twenty columns on the three real colonnade radii. These streaks
// remain locked to the architecture when circling an opponent.
export const STELLAR_SLAB = STARLIGHT + /* glsl */`
vec3 colonnade(vec2 p,vec3 R){
 float h=max(.01,length(R.xz));
 vec2 dir=R.xz/h;
 float k=dot(dir,p);
 vec3 env=vec3(.105,.173,.319)+vec3(.051,.151,.272)*exp(-R.y*3.);
 for(int j=0;j<3;j++){
    float J=float(j),r=24.+3.6*J;
    float travel=sqrt(max(0.,r*r-dot(p,p)+k*k))-k;
    vec2 wall=p+dir*travel;
    float i=atan(wall.x,wall.y)*3.18309886;
    float column=mod(i+20.,20.);
    float side=abs(mod(column-J+1.,3.)-1.5);
    float y=travel*R.y/h+.25-1.5*J;
    float cutoff=9.+mod(floor(column),5.)*2.1;
    float shape=(1.-smoothstep(.03,.166,side))*(1.-smoothstep(cutoff-1.,cutoff+1.,y))*smoothstep(-.2,1.,y);
    env+=vec3(.374,.414,.509)*shape;
    env+=vec3(.52,.397,.17)*shape*exp(-abs(y-.55)*1.6);
 }
 return env;
}
vec3 starGlass(vec2 p,float r,vec3 V,float engraved){
 vec3 R=vec3(-V.x,V.y,-V.z);
 vec3 T=refract(-V,vec3(0.,1.,0.),.696);
 vec2 offset=T.xz/max(.4,-T.y);
 vec2 deep=p+offset*3.55, shallow=p+offset*.485;
 float flow=silk(deep*.155+vec2(uTime*.004,0.));
 float feather=dustField(deep*.763+flow*1.84);
 float seam=dustField(shallow*.377+feather*.32);
 float cloud=pow(max(0.,1.-abs(flow-.47)),6.)*smoothstep(.18,.96,feather);
 // Cool blue seen through the sheet, with a brighter silver rim and
 // hairline strata of mother of pearl just beneath the top face.
 vec3 color=mix(vec3(.066,.117,.218),vec3(.176,.318,.498),flow);
 color+=vec3(.126,.198,.222)*cloud;
 color+=vec3(.346,.459,.521)*spangles(shallow*1.38,uTime,.77);
 color+=vec3(.348,.548,.831)*spangles(deep*2.81,uTime,.68)*(.65+.47*cloud);
 color+=vec3(.021,.040,.072)*smoothstep(.28,.81,seam);
 color+=vec3(.031,.046,.067)*(1.-smoothstep(.0,.087,abs(seam-.46)))*cloud;
 float fres=1.-clamp(V.y,0.,1.);
 vec3 reflected;
 if(uMirror>.5&&vRefl.w>.0){
   vec2 uv=vRefl.xy/vRefl.w;
   vec2 o=vec2(.00135,.0021);
   reflected=texture2D(tRefl,uv).rgb*.52
     +.12*(texture2D(tRefl,uv+o).rgb+texture2D(tRefl,uv-o).rgb+
             texture2D(tRefl,uv+o*vec2(-1.,1.)).rgb+texture2D(tRefl,uv+o*vec2(1.,-1.)).rgb);
   reflected=min(reflected,vec3(1.18,1.27,1.42))*vec3(.89,.97,1.04);
 }else reflected=colonnade(p,R);
 color=mix(color,reflected,.139+.392*fres*fres*fres);
 vec3 glassN=reliefNormal(p,flow*.022+feather*.004);
 color+=lustre(p,glassN,V,.52+.4*cloud,.92)*.54;
 float angle=atan(p.x,p.y+.00001);
 float band=line(r-15.52,.015)+.38*line(r-15.63,.007)+.57*line(r-16.,.021);
 float scale1=abs(fract(48.*angle/6.2831853+.5)-.5);
 float scale2=abs(fract(192.*angle/6.2831853+.5)-.5);
 band+=line(scale1,.022)*step(abs(15.784-r),.127);
 band+=.52*line(scale2,.056)*step(abs(15.854-r),.058);
 float lunar=smoothstep(-.55,.75,cos(angle*2.+1.2));
 vec3 gild=mix(vec3(.426,.723,1.04),vec3(1.,.826,.539),lunar);
 float proximity=1.-smoothstep(.04,.43,max(fwidth(p.x),fwidth(p.y)));
 color+=gild*clamp(band,0.,1.)*(.34+.24*proximity);
 float waves=.86+.14*cos(.98*uTime-1.47*r);
 color+=gild*engraved*(.198+.14*proximity)*waves;
 color+=vec3(.079,.16,.26)*smoothstep(12.2,16.,r);
 color+=vec3(.157,.263,.34)*exp(-abs(r-15.85)*3.61);
 color=mix(color,color*vec3(.41,.56,.69),smoothstep(16.1,16.46,r));
 return color;
}
`;
