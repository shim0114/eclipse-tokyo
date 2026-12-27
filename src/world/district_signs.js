// One typeset glyph sheet per district. An opaque back box is part of the facade.
export function districtSigns(lite,id){
 const canvas=document.createElement('canvas'),n=lite?64:112;
 canvas.width=canvas.height=n*8;
 const g=canvas.getContext('2d'),pos=[],uv=[],index=[],glyphs=new Map();
 g.fillStyle='black';g.fillRect(0,0,canvas.width,canvas.height);
 g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
 g.font='700 '+(.88*n)+'px "Zen Kaku Gothic New",sans-serif';
 function letters(b,P,str,x,top,size,z){
   for(let i=0;i<str.length;i++){
     const c=str[i];let k=glyphs.get(c);
     if(k==null){k=glyphs.size;glyphs.set(c,k);g.fillText(c,(k%8+.5)*n,(Math.floor(k/8)+.48)*n,.91*n)}
     const y=top-size*(i*1.39+.5),s=.548*size,j=pos.length/3;
     for(const [sx,sy] of [[1,-1],[-1,-1],[-1,1],[1,1]]){
       pos.push(...P(x+sx*s,y+sy*s,z));uv.push((k%8+.5-.495*sx)/8,1-(Math.floor(k/8)+.5-.495*sy)/8);
     }
     index.push(j,j+1,j+2,j+2,j+3,j);
   }
 }
 function finish(root,u){
   if(!index.length)return;
   const m=new THREE.BufferGeometry(),tex=new THREE.CanvasTexture(canvas);tex.anisotropy=4;
   m.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));m.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));m.setIndex(index);
   const ink=new THREE.ShaderMaterial({uniforms:{paintMap:{value:tex},clock:u.clock,haze:u.haze},side:THREE.DoubleSide,depthWrite:false,transparent:true,
    vertexShader:`varying vec2 st;varying vec3 place;void main(){st=uv;place=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;varying vec3 place;uniform sampler2D paintMap;uniform float clock;uniform vec3 haze;
    void main(){float a=texture2D(paintMap,st).r;
      float pulse=.5+.5*sin(place.y*1.09+.4*place.x+clock*1.61);
      vec3 c=mix(vec3(1.73,1.87,2.04),haze,.48*smoothstep(22.,53.,length(cameraPosition-place)));
      gl_FragColor=vec4(c*(.965+.035*pulse),smoothstep(.025,.72,a));}`});
   const label=new THREE.Mesh(m,ink);label.name=id+' / directory';root.add(label);
 }
 return {letters,finish};
}
