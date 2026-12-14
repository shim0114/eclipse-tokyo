// Reuse the original district material maps. The texture cache is shared with
// duel scenes. Request the matching size without changing a live Kit's preset.
import {districtGLSL} from './district_probe.js';
import {texRooms} from './kit_facade.js';
import {TQ,texPanel,texWood,texConcrete,texKawara} from './realtex.js';
export function buildingMaps(lite) {
  const old=TQ.k;
  try {
    TQ.k=lite?.5:1;
    return {
      offices:{value:texRooms()}, panels:{value:texPanel()},
      grainMap:{value:texWood()}, masonry:{value:texConcrete()},
      tileMap:{value:texKawara()}
    };
  } finally {TQ.k=old;}
}

export const buildingGLSL=/* glsl */`
${districtGLSL}
uniform sampler2D offices, panels, grainMap, masonry, tileMap, tStreetLight;
varying vec3 vBuilding;

// The probe is the same baked panorama the avenue sees at ground level.
// Project from *this* pane onto a cylinder across the street. This keeps
// reflections of opposite shop windows and station lights in place on turns.
vec3 streetImage(vec3 R,float gloss){
  vec2 ray=R.xz;
  float rr=max(.001,dot(ray,ray));
  float r=length(vP.xz);
  float along=dot(ray,vP.xz);
  float span=max(r+2.,34.);
  float t=(sqrt(max(.01,along*along+rr*(span*span-r*r)))-along)/rr;
  vec3 hit=vP+R*t;
  vec2 samplePos=vec2(.5+atan(hit.x,hit.z)*.15915494,hit.y*.03125);
  vec3 reflected=texture2D(tStreetLight,samplePos,1.8*(1.-gloss)).rgb;
  float falloff=smoothstep(-.17,.035,samplePos.y)*(1.-smoothstep(.72,1.14,samplePos.y));
  return reflected*falloff;
}

// Each picture in the interior atlas was painted in one-point perspective.
// Hit a side, ceiling or back wall in unit-room coordinates, then project to
// that picture's vanishing point. No extra transparent geometry or sorting.
vec3 officeView(vec2 coord,vec2 ray,float variant){
  vec2 p=clamp(coord*2.-1.,-.998,.998);
  vec2 reach=(1.+sign(ray)*p)/max(vec2(.001),abs(ray));
  float depth=min(1.,min(reach.x,reach.y));
  vec2 uv=clamp(.5+.5*(p-ray*depth)/(1.+depth),.012,.988);
  float slot=floor(variant*7.999);
  uv=(vec2(mod(slot,4.),1.-floor(slot*.25))+uv)*vec2(.25,.5);
  vec3 paint=texture2D(offices,uv,-.38).rgb;
  return .21*paint+1.49*paint*paint;
}
`;
