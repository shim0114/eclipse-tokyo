// Translucent colour sits on the surface while the hot filaments add light.
// Keeps even a bright street sign visible through the body of a slash.
export const silkBlend = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
};

// Separate the luminous cutting edge from the dark, translucent afterimage.
// The two curved threads follow blade coordinates even on a stopped frame.
export const silkGLSL = /* glsl */`
float thread(float y, float width) {
  float q = y / width;
  return 1.0/(1.0+q*q);
}
vec4 silk(vec3 col, float x, float y, float weight, float phase, float crest) {
  float taper = 1.0-x;
  float mist = vnoise(vec2(5.0*x+phase, 16.0*y));
  float line = vnoise(vec2(x*8.0+phase, 38.0*y+1.8*mist));
  float grain = .70*mist+.30*line;
  float edge = .966-.065*x*x;
  float body = smoothstep(.03, .65, y-(.26-grain)*.36) * (1.-smoothstep(edge, 1., y));
  float pearl = thread(y-edge,.016+.012*taper);
  float wake = thread(y-edge,.087);
  float inlay = thread(y-.83+.29*x+.035*mist,.009);
  float streamer = thread(y-.60+.45*x-.08*mist,.011)*smoothstep(.12,.45,y);
  // Cold filaments accent lilac; enemy signals keep their exact colour family.
  float amethyst = smoothstep(.05,.37,col.b-max(col.r,col.g));
  vec3 ice = mix(col,vec3(.34,.84,1.0),amethyst*.88);
  vec3 mid = col * (.19+grain*.34) * body;
  mid += col * (.49*wake + .45*streamer*grain);
  mid += ice * (.85*inlay + .18*smoothstep(.72,.94,line)*body);
  mid += mix(col, ice, .56) * (1.58+crest) * pearl;
  // Subdued shadow in the broad, cooler interior of the ribbon.
  float cover = body*(.24 + .18*mist) + .14*wake;
  return vec4(mid, cover)*weight;
}
`;

// Camera-oriented sparks share the existing particle batch with the softer
// dust and flares. Project true 3D velocities so glancing sparks foreshorten.
export const particleVertex = /* glsl */`
attribute vec3 aCol, aVelocity;
attribute vec2 aSize;
uniform float uScale;
varying vec3 vC, vAxis;
varying float vShape;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vC = aCol; vShape = aSize.y;
  float diameter = aSize.x*uScale/max(.3, -mv.z);
  vAxis = vec3(1., 0., 1.);
  if (vShape > 1.5 && vShape < 2.5) {
    vec3 vel = mat3(viewMatrix)*aVelocity;
    vec2 projected = vel.xy + vel.z*mv.xy/max(.3,-mv.z);
    float speed = length(projected);
    vAxis.xy = speed<.0001 ? vec2(1.,0.) : projected/speed;
    vAxis.z = 1.+min(3.6, speed*.35);
    diameter *= vAxis.z;
  }
  gl_PointSize = aSize.x <= 0.0 ? 0.0 : clamp(diameter,1.,380.);
  if (aSize.x <= 0.0) gl_Position = vec4(2.,2.,2.,1.);
}`;

export const particleFragment = /* glsl */`
precision highp float;
varying vec3 vC, vAxis;
varying float vShape;
float thinRay(vec2 p, float w) {
  float d = abs(p.y) * (.26 + abs(p.x)) / w;
  return (1.0-smoothstep(.14,1.0,abs(p.x))) / (1.0+d*d);
}
void main(){
  vec2 d = (gl_PointCoord - .5) * vec2(2.,-2.);
  float r2 = dot(d,d);
  if (r2 >= 1.) discard;
  vec3 c = vC;
  if (vShape < .5) {                      // motes, diffuse glows
    c *= exp(-4.5*r2) * (1.-smoothstep(.55,1.,r2));
  } else if (vShape < 1.5) {              // warning stars
    float s = max(0.,1.-abs(d.x)*9.*(.25+abs(d.y))) + max(0.,1.-abs(d.y)*9.*(.25+abs(d.x)));
    c *= s*(1.-smoothstep(.6,1.,sqrt(r2))) + exp(-9.*r2)*1.2;
  } else if (vShape < 2.5) {              // sparks, length follows velocity
    vec2 p = vec2(dot(d,vAxis.xy), dot(d,vec2(-vAxis.y,vAxis.x))*vAxis.z);
    float cut = abs(p.x-.28)*.89+abs(p.y)*2.15;
    float tip = (1.-smoothstep(.2,.85,cut))*(1.+p.x*.55);
    float tail = exp(-p.y*p.y*6.)*(1.-smoothstep(.08,1.,abs(p.x)));
    c *= tip*1.28 + tail*.32;
  } else {
    // Narrow crossed cuts leave the pose and enemy silhouette legible.
    vec2 p = mat2(.951,-.309,.309,.951)*d;
    float strike = thinRay(p,.007) + .68*thinRay(p.yx,.009);
    float core = exp(-r2*114.)+.13*exp(-r2*9.);
    c *= strike+core;
    if (vShape > 3.5) {                   // successful parry, gold cross and violet crescent
      vec2 q = mat2(.588,.809,-.809,.588)*p;
      float lens = thinRay(q,.0065)+thinRay(q.yx,.005);
      float crescent = abs(length(p+vec2(.032,0.))-.335);
      float fine = 1./(1.+crescent*crescent*9000.);
      c += vec3(.48,.22,1.0)*vC.g * (lens*.75+fine*smoothstep(-.08,.33,p.x));
    }
  }
  c *= 1.-smoothstep(.84,1.,r2);
  c /= 1.+max(c.r,max(c.g,c.b))*.42;
  gl_FragColor = vec4(c, 1.);
}`;
