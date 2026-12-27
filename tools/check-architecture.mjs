// node --no-warnings tools/check-architecture.mjs
// Check converted Blender data and its final placements without a GL context.
import assert from 'node:assert/strict';
import {architecture} from '../src/world/architecture.js';
import {blocks} from '../src/world/architecture_mesh.js';

let sourceBytes=0;
for(const [name,data] of Object.entries(blocks)){
  const view=Buffer.from(data,'base64');
  sourceBytes+=view.length;
  const n=view.readUInt16LE(0),faces=view.readUInt16LE(2),stride=n>256?2:1;
  assert(n&&faces,name+' is empty');
  let i=4+n*6;
  for(let j=0;j<faces;j++){
    const tag=view.readUInt8(i++),indices=new Set(),arity=tag&128?4:3;
    assert((tag&127)<10,name+' has an unbound material');
    for(let k=0;k<arity;k++){
      const index=view.readUIntLE(i,stride);
      assert(index<n,name+' has an invalid index');
      i+=stride;
      indices.add(index);
    }
    assert.equal(indices.size,arity,name+' has a repeated face corner');
  }
  assert.equal(i,view.length,name+' has trailing data');
}
console.log('PASS',Object.keys(blocks).length,'indexed modules,',sourceBytes,'bytes');
function build(id,lite){
  let tris=0;
  const finite=v=>assert(v.every(Number.isFinite),id+' has invalid geometry');
  const visible=([x,y,z])=>{
    finite([x,y,z]);
    assert(Math.hypot(x,z)>24,id+' has a prop inside the combat approach');
  };
  const batch={
    cells:new Map(),
    face(points,col,m=0){
      points.forEach(visible);
      finite([...col,m]);
      const [a,b,c]=points;
      const u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]);
      assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],
                        u[0]*v[1]-u[1]*v[0])>1e-7,id+' has a collapsed face');
      tris+=points.length-2;
    },
    block(x,y,z,w,h,d,c,m=0,a=0){
      visible([x,y,z]);
      finite([w,h,d,...c,m,a]);
      assert(w>0&&h>0&&d>0);
      tris+=12;
    },
    rod(a,b,r,col,m,n){
      visible(a);visible(b);
      finite([r,...col,m,n]);
      assert(r>0&&n>=3);
      tris+=2*n;
    }
  };
  architecture(null,batch,null,id,lite);
  return tris;
}
for(const id of ['stage1','akiba','tower']){
  const high=build(id,false),low=build(id,true);
  assert(high<16000&&low>0&&low<high*.77,id+' level of detail');
  console.log('PASS',id,'triangle bounds',high,low);
}
for(const name of ['moonBay','station','glass','roof','court'])assert.equal(build(name,false),0);
