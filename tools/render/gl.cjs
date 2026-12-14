const koffi=require("koffi"),{GL}=require("@luma.gl/constants")
process.env.EGL_PLATFORM='surfaceless';process.env.LIBGL_ALWAYS_SOFTWARE='1';process.env.LP_NUM_THREADS||='4'
const egl=koffi.load('libEGL.so.1'),gles=koffi.load('libGLESv2.so.2')
const A=(...a)=>Int32Array.from([...a,0x3038])
function context(W,H){
let E=(n,r,...p)=>egl.func('egl'+n,r,p)
const P='void *',I='int',U='uint32_t',F='float',B='uint8_t',L='intptr_t'
let d=E("GetDisplay",P,P)(null);const ok=v=>{if(!v)throw Error(E('GetError',I)().toString(16));return v}
ok(E("Initialize",I,P,P,P)(d,null,null));let cfg=Buffer.alloc(8),count=new Int32Array(1)
ok(E("ChooseConfig",I,P,P,P,I,P)(d,A(0x3033,1,0x3040,64,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3026,8),cfg,1,count))
let c=koffi.decode(cfg,P)
let s=ok(E('CreatePbufferSurface',P,P,P,P)(d,c,A(0x3057,W,0x3056,H)))
let ctx=ok(E('CreateContext',P,P,P,P,P)(d,c,null,A(0x3098,3)))
ok(E("MakeCurrent",I,P,P,P,P)(d,s,s,ctx))
class WebGL2RenderingContext{}
global.WebGL2RenderingContext=WebGL2RenderingContext
const gl=Object.assign(new WebGL2RenderingContext(),GL,{drawingBufferWidth:W,drawingBufferHeight:H})
const fn=(n,r,...p)=>gles.func('gl'+n,r,p),v=(n,...p)=>fn(n,'void',...p)
const lower=k=>k.charAt(0).toLowerCase()+k.substring(1)
const gstr=fn('GetString','str',U),gint=v('GetIntegerv',U,P)
gl.getParameter=k=>{if([GL.VERSION,GL.RENDERER,GL.VENDOR,GL.SHADING_LANGUAGE_VERSION].includes(k))return gstr(k)
let a=new Int32Array(16);gint(k,a);return [GL.VIEWPORT,GL.SCISSOR_BOX].includes(k)?a.slice(0,4):[GL.ALIASED_LINE_WIDTH_RANGE,GL.ALIASED_POINT_SIZE_RANGE,GL.MAX_VIEWPORT_DIMS].includes(k)?a.slice(0,2):a[0]}
gl.getExtension=k=>['EXT_color_buffer_float','EXT_color_buffer_half_float','OES_texture_float_linear','OES_texture_half_float_linear'].includes(k)?{}:null
gl.getContextAttributes=()=>({alpha:true,depth:true,antialias:false,stencil:true,preserveDrawingBuffer:true})
gl.getShaderPrecisionFormat=()=>({precision:23,rangeMin:127,rangeMax:127});gl.isContextLost=()=>false
for(let t of ['Buffer','Framebuffer','Renderbuffer','Texture','VertexArray']){
 let gen=v('Gen'+t+'s',I,P),del=v('Delete'+t+'s',I,P)
 gl['create'+t]=()=>{let a=new Uint32Array(1);gen(1,a);return a[0]}
 gl['delete'+t]=n=>del(1,Uint32Array.of(n))
}
const kv={i:I,u:U,p:P,b:B,f:F,l:L,s:'str'}
for(let [n,p] of Object.entries({Enable:'u',Disable:'u',Viewport:'iiii',Scissor:'iiii',ColorMask:'bbbb',ClearColor:'ffff',ClearStencil:'i',StencilMask:'u',StencilFunc:'uiu',StencilOp:'uuu',DepthMask:'b',DepthFunc:'u',BlendColor:'ffff',BlendEquation:'u',BlendFunc:'uu',BlendEquationSeparate:'uu',BlendFuncSeparate:'uuuu',FrontFace:'u',CullFace:'u',LineWidth:'f',PolygonOffset:'ff',Clear:'u',ActiveTexture:'u',TexParameteri:'uui',TexParameterf:'uuf',GenerateMipmap:'u',FramebufferTexture2D:'uuuui',FramebufferRenderbuffer:'uuuu',RenderbufferStorage:'uuii',RenderbufferStorageMultisample:'uiuii',BlitFramebuffer:'iiiiiiiiuu',BindBuffer:'uu',BindTexture:'uu',BindFramebuffer:'uu',BindRenderbuffer:'uu',BindVertexArray:'u',BindAttribLocation:'uus',EnableVertexAttribArray:'u',DisableVertexAttribArray:'u',VertexAttribDivisor:'uu',VertexAttrib1fv:'up',VertexAttrib2fv:'up',VertexAttrib3fv:'up',VertexAttrib4fv:'up',DrawArrays:'uii',DrawArraysInstanced:'uiii',ReadPixels:'iiiiuup',UseProgram:'u',LinkProgram:'u',DeleteProgram:'u',DeleteShader:'u',CompileShader:'u',ValidateProgram:'u',AttachShader:'uu',DetachShader:'uu',Finish:'',Flush:''})){
 let f=v(n,...p.split('').map(x=>kv[x]));gl[lower(n)]=(...a)=>f(...a.map(x=>x===null?0:typeof x==='boolean'?+x:x))
}
for(let n of ['CreateShader','CreateProgram','GetError','CheckFramebufferStatus'])gl[lower(n)]=fn(n,U,...(n=='CreateShader'||n=='CheckFramebufferStatus'?[U]:[]))
for(let k of ["renderbufferStorage","renderbufferStorageMultisample"]){let f=gl[k];gl[k]=(...a)=>f(...a.map(x=>x===0x84f9?0x88f0:x))}
gl.clearDepth=v('ClearDepthf',F)
for(let type of ['Program','Shader']){
 let test=v('Get'+type+'iv',U,U,P),log=v('Get'+type+'InfoLog',U,I,P,P)
 gl['get'+type+'Parameter']=(n,k)=>{let a=new Int32Array(1);test(n,k,a);return [GL.LINK_STATUS,GL.COMPILE_STATUS,GL.VALIDATE_STATUS].includes(k)?!!a[0]:a[0]}
 gl['get'+type+'InfoLog']=n=>{let b=Buffer.alloc(4096);log(n,b.length,null,b);return b.toString().split('\0')[0]}
}
for(let t of ['Attrib','Uniform']){
 let get=v('GetActive'+t,U,U,I,P,P,P,P)
 gl['getActive'+t]=(p,i)=>{let b=Buffer.alloc(512),size=new Int32Array(1),type=size.slice();get(p,i,b.length,null,size,type,b);return {name:b.toString().split('\0')[0],size:size[0],type:type[0]}}
 let loc=fn('Get'+t+'Location',I,U,'str');gl['get'+t+'Location']=(p,k)=>{let l=loc(p,k);return t==='Uniform'&&l<0?null:l}
}
const source=v('ShaderSource',U,I,'const char **',P),sh=new Map()
gl.shaderSource=(n,s)=>{sh.set(n,s);source(n,1,[s],null)};gl.getShaderSource=n=>sh.get(n)
let bd=v('BufferData',U,L,P,U),bsd=v('BufferSubData',U,L,L,P)
gl.bufferData=(t,a,u)=>typeof a==='number'?bd(t,a,null,u):bd(t,a.byteLength,a,u)
gl.bufferSubData=(t,o,a,off,len)=>{if(off!=null)a=a.subarray(off,off+len);bsd(t,o,a.byteLength,a)}
const vp=v('VertexAttribPointer',U,I,U,B,I,L),vip=v('VertexAttribIPointer',U,I,U,I,L)
gl.vertexAttribPointer=(n,m,t,b,s,o)=>vp(n,m,t,+b,s,o);gl.vertexAttribIPointer=vip
gl.drawElements=v('DrawElements',U,I,U,L);gl.drawElementsInstanced=v('DrawElementsInstanced',U,I,U,L,I)
for(let i=1;i<=4;i++){
 for(let [type,ty,arr] of [['i',I,Int32Array],['f',F,Float32Array],['ui',U,Uint32Array]]){
  let k=i+type,f=v('Uniform'+k,I,...Array(i).fill(ty)),fv=v('Uniform'+k+'v',I,I,P)
  gl['uniform'+k]=(l,...a)=>f(l,...a.map(Number));gl['uniform'+k+'v']=(l,a)=>fv(l,a.length/i,a instanceof arr?a:new arr(a))
 }
 if(i>1){let m=v('UniformMatrix'+i+'fv',I,I,B,P);gl['uniformMatrix'+i+'fv']=(l,b,a)=>m(l,a.length/(i*i),+b,a instanceof Float32Array?a:new Float32Array(a))}
}
let flip=false,prem=false,ps=v('PixelStorei',U,I)
gl.pixelStorei=(t,a)=>{if(t===0x9240)flip=a;else if(t===0x9241)prem=a;else if(t<0x9240)ps(t,+a)}
const tex=v('TexImage2D',U,I,I,I,I,I,U,U,P),sub=v('TexSubImage2D',U,I,I,I,I,I,U,U,P)
gl.texImage2D=(...a)=>{
 if(a.length===6){let o=a.pop();let c=o._canvas||o;let {width:w,height:h}=c;let img=c.getContext?c.getContext('2d').getImageData(0,0,w,h).data:c.data;if(!img)throw Error('image source '+c)
 let bytes=Buffer.from(img.buffer,img.byteOffset,img.byteLength)
 if(flip){let n=Buffer.allocUnsafe(bytes.length);for(let j=0;j<h;j++)bytes.copy(n,(h-j-1)*w*4,j*w*4,(j+1)*w*4);bytes=n}
 if(prem)for(let j=0;j<bytes.length;j+=4){const l=bytes[j+3]/255;bytes[j]*=l;bytes[j+1]*=l;bytes[j+2]*=l}
 a.splice(3,0,w,h,0);a.push(bytes)}
 tex(...a)
}
gl.texSubImage2D=sub;gl.readBuffer=v('ReadBuffer',U)
gl.getSupportedExtensions=()=>['EXT_color_buffer_float'];gl.getContextAttributes=()=>({alpha:true,antialias:false,depth:true,stencil:true})
gl.pixels=()=>{let p=Buffer.alloc(W*H*4);gl.readPixels(0,0,W,H,GL.RGBA,GL.UNSIGNED_BYTE,p);let b=Buffer.alloc(p.length);for(let y=0;y<H;y++)p.copy(b,(H-y-1)*W*4,y*W*4,(y+1)*W*4);return b}
if(process.env.ERR){let seen=0;for(let [k,f] of Object.entries(gl))if(typeof f==="function"&&k!=="getError")gl[k]=(...a)=>{let x=f(...a),e=gl.getError();if(e&&seen++<14) console.log(k,e.toString(16),a.map(y=>typeof y==="number"?y.toString(16):typeof y));return x}}
return gl
}
module.exports=context
