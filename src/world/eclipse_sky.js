// Orbital keep. Project the penumbra onto the physical moon, in its local
// tangent frame, so reflections and free camera shots see the same transit.
export const eclipseMoon = /* glsl */`
uniform float totality;
uniform vec3 lunar;
varying vec3 vN,vW;
float ld(vec2 p){
  vec3 h=fract(p.xyx*vec3(.09321,.107,.1094));
  h+=dot(h,h.zxy+23.43);
  return fract((h.x+h.y)*h.z);
}
float dust(vec2 p){
  vec2 a=floor(p),q=fract(p);q=q*q*(3.-2.*q);
  return mix(mix(ld(a),ld(a+vec2(1,0)),q.x),mix(ld(a+vec2(0,1)),ld(a+1.),q.x),q.y);
}
float crater(vec2 p,vec2 c,float rad){
  vec2 d=(p-c)/rad;
  float r=length(d);
  return (.07+.135*d.x)*exp(-abs(1.-r)*22.)-.062*(1.-smoothstep(.63,1.,r));
}
void main(){
  vec3 N=normalize(vN), view=normalize(cameraPosition-vW);
  vec3 Z=normalize(-lunar), X=normalize(cross(Z,vec3(0.,1.,0.))), Y=cross(X,Z);
  vec2 p=vec2(dot(N,X),dot(N,Y));
  vec2 q=vec2(dot(N,X),dot(N,Y))*(1.+.52*(1.-dot(Z,N)));
  mat2 rot=mat2(1.51,-1.46,1.46,1.51);
  vec2 g=q*3.5;
  float d=0.;
  float w=.49;
  for(int i=0;i<6;i++){d+=w*dust(g);g=rot*g+vec2(1.,8.);w*=.56;}
  float basalt=smoothstep(.36,.65,d);
  float v=.83-.41*basalt+.17*(dust(q*45.)-.5)+.075*(dust(q*112.)-.5);
  v+=crater(q,vec2(.32,.27),.22)+crater(q,vec2(.47,.43),.084)
    +crater(q,vec2(-.21,-.44),.115)+crater(q,vec2(.7,-.27),.075)+crater(q,vec2(.61,-.35),.028);
  float a=clamp(dot(N,view),0.,1.);
  float limb=1.-a;
  vec3 col=v*mix(vec3(.55,.73,1.24),vec3(1.27,1.34,1.65),.62*a+.24+.13*p.y);
  float penumbra=length(p-vec2(2.08,-.58)*(1.-totality))-1.035;
  float shadow=1.-smoothstep(-.075,.042,penumbra);
  vec3 ember=vec3(.96,.19,.062)*pow(max(.0,1.-abs(penumbra)*4.),3.);
  vec3 umbra=vec3(.022,.011,.045)+vec3(.048,.024,.054)*(1.-basalt)*limb;
  col=mix(col,umbra,shadow)+ember*shadow*(1.-smoothstep(.72,.97,totality));
  col+=mix(vec3(.58,.84,1.),vec3(1.64,.38,.12),totality)*pow(limb,3.8);
  col+=vec3(1.65,1.1,.86)*exp(-a*a*111.);
  gl_FragColor=vec4(col,1.);
}`;

export const corona = /* glsl */`
  if (totality>0.){
    float k=totality*totality;
    vec2 radial=vec2(cos(th),sin(th));
    float knots=air(radial*13.+vec2(e*13.,-.21*clock));
    knots=.7*knots+.3*air(radial*44.+clock*.06);
    float flare=pow(max(0.,knots),3.)*exp(-e*18.);
    float band=abs(h-.205-.043*sin(a*3.+clock*.144)-q*.092);
    vec3 twilight=vec3(.56,.089,.105)*exp(-band*6.)*(.43+.8*q);
    twilight+=vec3(.48,.064,.11)*exp(-band*18.)*edge;
    c*=mix(vec3(1.),vec3(.91,.45,.57),k);
    c+=k*(twilight+vec3(2.54,.29,.059)*(1.42*flare+.39*exp(-e*41.))
        +vec3(1.37,.76,.42)*knots*exp(-e*150.));
  }`;
