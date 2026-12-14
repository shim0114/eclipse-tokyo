// Compile the live LED scheduler, then let GLES calculate all 36,000
// moments at once. R/G encode the current and incoming creative per screen.
// This tests GPU arithmetic and the actual edit points, independent of art.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import GL from './gl.cjs';
const code=fs.readFileSync(new URL('../../src/world/scramble_vision.js',import.meta.url),'utf8');
const cut=(start,end)=>{
 const a=code.indexOf(start),b=code.indexOf(end,a);
 assert(a>=0&&b>a,'Review shader test boundaries after editing '+start);
 return code.slice(a,b);
};
const selector=cut('float choose(', 'void main()');
const clock=cut('bool upright=electric', 'float sweep=');
const screens=9,columns=200,rows=180;
const gl=GL(columns*screens,rows);
function compile(type,source){
 const shader=gl.createShader(type);
 gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source);
 gl.compileShader(shader);
 assert(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader));
 return shader;
}
gl.disable(gl.DITHER);
gl.viewport(0,0,columns*screens,rows);
for(const electric of [true,false]){
 const vertex=compile(gl.VERTEX_SHADER,`
 void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
 }`);
 const fragment=compile(gl.FRAGMENT_SHADER,`
 out vec4 result;
 const bool electric=${electric};
 ${selector}
 void main(){
   float i=floor(gl_FragCoord.x);
   float id=mod(i,9.);
   float clock=(floor(i/9.)+floor(gl_FragCoord.y)*200.)/60.;
   ${clock}
   float next=t>.84?choose(id,frame+1.,upright):-1.;
   result=vec4(key+1.,next+1.,upright?1.:0.,255.)/255.;
 }`);
 const program=gl.createProgram();
 gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
 assert(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));
 gl.useProgram(program);
 gl.drawArrays(gl.TRIANGLES,0,3);
 const pixels=gl.pixels();
 assert.equal(gl.getError(),gl.NO_ERROR);
 const all=new Set(),visits=Array.from({length:screens},()=>new Set());
 for(let offset=0;offset<pixels.length;offset+=4*screens){
   const used=new Set();
   for(let id=0;id<screens;id++){
     const at=offset+id*4;
     assert(pixels[at]>0&&pixels[at+3]===255);
     visits[id].add(pixels[at]-1);
     for(let k=0;k<2;k++){
       const ad=pixels[at+k]-1;
       if(ad===-1)continue;
       assert(ad>=0&&ad<(electric?12:9));
       if(electric){
         assert(!used.has(ad),'Akiba duplicate ad '+ad+' at pixel '+at/4);
         assert.equal([4,7,11].includes(ad),[4,7].includes(id));
       }else assert.equal(ad%3,id%3);
       all.add(ad);used.add(ad);
     }
   }
 }
 assert.equal(all.size,electric?12:9);
 assert(visits.every(s=>s.size>=3));
 console.log('PASS',electric?'Akiba':'Shibuya',all.size,'spots over',columns*rows,'frames. Per screen:',visits.map(s=>s.size).join(', '));
 gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
}
