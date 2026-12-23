// A thin film on the lens. Blood supplies the evolving free surfaces. The
// fragment stage resolves small ripples, absorption and reflected highlights.
import bridge from '../blood.cjs'

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 xy=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  uv=vec2(xy.x,1.-xy.y);
  gl_Position=vec4(xy*2.-1.,0.,1.);
}`

const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 size;
uniform float time;
uniform sampler2D flow, grain, lettering;
uniform vec3 gust;
uniform vec2 typeSize;
uniform float formation;
in vec2 uv;
out vec4 color;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float n(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return texture(grain,(i+f+.5)/256.).r;
}
float fbm(vec2 p){
  mat2 r=mat2(1.75,1.11,-1.11,1.75);
  float k=n(p)*.53;
  p=r*p+9.51;k+=n(p)*.253;
  p=r*p+31.9;k+=n(p)*.14;
  p=r*p+18.9;k+=n(p)*.077;
  return k;
}
vec3 sampleFlow(float x) {
  float u=clamp(x,.001,.999)*float(textureSize(flow,0).x-1);
  ivec2 cell=ivec2(int(u),0);
  return mix(texelFetch(flow,cell,0).rgb,texelFetch(flow,cell+ivec2(1,0),0).rgb,fract(u));
}
// Falling beads accelerate and stretch with size. The trail narrows behind
// each drop until its neck breaks into much smaller satellite droplets.
float drops(vec2 p,float seed,float t){
  float col=floor(p.x);
  float rnd=n(vec2(col,seed));
  p.y-=t*(.63+1.86*rnd)+rnd*29.;
  vec2 cell=floor(p);
  vec2 q=fract(p)-.5;
  float k=n(cell+seed);
  q.x+=(n(cell-17.)-.5)*.62;
  q.x+=.016*sin((p.y+t)*8.+k*21.);
  float bead=.012+.096*pow(k,3.);
  float stretch=1.+.92*k;
  float d=bead-length(vec2(q.x,q.y/stretch));
  float tail=.19*bead-length(vec2(q.x*1.4,(q.y+.18)*.108));
  return max(d,tail*(.46+.54*k));
}
// Wind moves in sheets at different depths. At the midpoint the nearest
// layer fully obscures both horizons, even across the troughs of the noise.
vec4 sand(vec2 p,float t){
  vec2 drift=vec2(p.x-t*1.47,p.y+.11*t);
  vec2 warp=vec2(fbm(drift*vec2(2.8,4.7)),fbm(drift*vec2(3.1,6.3)+35.))-.5;
  vec2 cell=drift*vec2(4.9,9.3)+warp*2.;
  float roll=fbm(cell+vec2(.48*t,-.74*t));
  float mist=fbm(cell*2.1+vec2(-t*2.2,t)+1.6*roll);
  float streak=fbm(drift*vec2(11.,206.)+vec2(-t*4.,warp.y*15.+2.*roll));
  float grit=n((p-vec2(t*2.5,-.14*t))*vec2(190.,610.));
  float edge=uv.x-.21*(uv.y-.5)+.29*warp.x+.18*(roll-.5)+.08*(mist-.5)+.036*(streak-.5);
  float depth=min(gust.x-edge,edge-gust.y);
  float alpha=smoothstep(-.21,.21,depth);
  alpha=mix(alpha,1.,smoothstep(.14,.23,min(gust.x-1.,-gust.y)));
  float sun=sat(.78-uv.y*.58+.34*warp.y+.75*(roll-.5)+.53*(mist-.5));
  vec3 dark=mix(vec3(.20,.035,.042),vec3(.42,.195,.076),gust.z);
  vec3 lit=mix(vec3(.86,.39,.20),vec3(1.,.85,.59),gust.z);
  vec3 dust=mix(dark,lit,sun);
  dust+=vec3(1.,.70,.38)*(.24*(streak-.5)+.095*(grit-.5)+.34*smoothstep(.82,.99,grit));
  dust+=.12*vec3(1.,.81,.6)*exp(-sq((depth+.034)/.17));
  return vec4(dust,alpha);
}
void main(){
  float ar=size.x/size.y;
  vec2 p=uv*vec2(ar,1.);
  float t=time;
  if(formation<0.){color=sand(p,t);return;}
  float reveal=smoothstep(2.32,3.5,t);
  float opacity=smoothstep(.0,.12,t)*(1.-smoothstep(3.31,3.58,t));
  vec2 drift=vec2(.008*sin(t),-.36*t-.4*reveal);
  vec2 q=p+drift;
  vec2 v=vec2(fbm(q*vec2(6.,3.)),fbm(q*vec2(5.,4.)+18.))-.5;
  q+=.091*v;
  float eddy=fbm(q*vec2(11.,6.)+.52*v)-.5;
  float detail=fbm(q*vec2(43.,26.)+v*3.1)-.5;
  float bend=(v.x*.048+eddy*.022+detail*.002);
  float column=uv.x+bend/ar;
  vec3 f=sampleFlow(column);
  // Roll a meniscus across adjacent columns. A stream retains a round
  // bulb even when the layer behind it has narrowed into a thin neck.
  float radius=mix(.009,.018,.5+v.y);
  float surface=-2.;
  float shade=0.;
  for(int i=-7;i<=7;i++){
    float delta=radius*float(i)/7.;
    vec3 s=sampleFlow(column+delta/ar);
    float dist=min(s.x-uv.y,uv.y-s.y);
    surface=max(surface,dist<0.?radius-length(vec2(delta,dist)):dist+radius-abs(delta));
    shade+=s.z/15.;
  }
  // Break up the leading edge into a turbulent sheet with ragged holes.
  float front=f.x-uv.y+.137*eddy+.07*v.y+.045*detail;
  float back=uv.y-f.y+.22*v.x+.12*eddy+.056*detail;
  float sheet=mix(surface,min(front,back),.12)+.046*eddy+.026*v.y+.015*detail;
  float breaking=smoothstep(.0,.17,t)*(1.-smoothstep(.86,1.18,t))+smoothstep(2.21,2.9,t);
  float hole=fbm(q*vec2(16.,9.)+v*3.);
  sheet=min(sheet,.9-hole*breaking+.21*abs(sheet));
  float scatter=drops(p*9.,17.,t*3.1)/9.;
  float spatter=drops(p*23.,41.,t*5.4)/23.;
  float speck=drops(p*61.,19.,t*3.9)/61.;
  float bead=max(max(scatter,spatter),speck);
  float gate=smoothstep(-.64,-.05,sheet)+reveal;
  bead-=.08*(1.-sat(gate))+.08*(1.-smoothstep(.07,.37,t));
  float d=max(sheet,bead);
  float edge=max(.00035,min(.007,.65*fwidth(d)));
  float alpha=smoothstep(-edge,edge,d)*opacity;
  // Surface normals from the film thickness. All lengths use screen height.
  float lip=sqrt(sat(d*66.));
  float wet=smoothstep(.001,.046,d);
  float slab=.48+.46*v.y+.21*eddy+.046*detail+.22*shade;
  // While the film pools, vertical rivulets converge into the strokes.
  // They share the sheet's normals, then pull down into long threads.
  vec2 glyph=(uv-vec2(.5,.47))/typeSize+.5;
  float loosen=1.-formation;
  float channel=n(vec2(glyph.x*18.+v.x,.36*t))*.79+n(vec2(glyph.x*39.,2.))*.21;
  float fall=step(2.24,t);
  glyph.x+=(.004+.044*loosen)*(v.x+.43*eddy);
  glyph.y-=mix(-.11,.64,fall)*loosen*(.12+.83*channel)+.016*eddy;
  // Gradually sharpen a broad meniscus. Keep the pigment in the film
  // until the raised strokes have joined, then let them catch the light.
  float soft=textureLod(lettering,glyph,4.4).a;
  float mark=textureLod(lettering,glyph,2.45).a;
  float level=mix(soft,mark,.69*formation);
  float rise=smoothstep(.0,.98,formation+loosen*(channel-.5)*.38);
  float relief=wet*formation*level*(.48+.52*rise);
  float pigment=formation*formation;
  float fill=pigment*smoothstep(.17,.92,level);
  float height=.0062*lip+wet*.038*slab+.32*max(0.,bead)*(1.-wet);
  height+=typeSize.y*.023*relief;
  vec2 slope=vec2(dFdx(height),dFdy(height))*size.y;
  vec3 normal=normalize(vec3(-slope,1.));
  if(alpha<.002){color=vec4(0.);return;}
  vec3 ray=reflect(vec3(0.,0.,-1.),normal);
  float F=pow(1.-normal.z,3.);
  float thin=1.-smoothstep(0.,.034,d);
  // Deep red transmission and black pooled shadows, with small air bubbles.
  float density=mix(.22,1.32,wet)*(.59+slab)+.39*lip;
  vec3 base=vec3(.92,.086,.048)*exp(-density*vec3(.87,2.1,2.5));
  base+=vec3(.145,.003,.012)*(.5+v.x+eddy)+vec3(.14,.002,.007)*thin*lip;
  base*=.62+.64*sat(.68+3.*eddy+detail);
  base*=.65+.35*lip;
  base*=1.-.57*formation*wet;
  base+=vec3(.18,.007,.012)*relief;
  float tint=.89+.29*eddy+.31*v.y-.27*glyph.y+.12*sin(5.*glyph.y-1.7*t);
  base=mix(base,vec3(.94,.042,.085)*tint,fill*wet);
  base+=vec3(.46,.031,.025)*pigment*wet*soft*(1.-mark);
  vec2 ref=ray.xy+vec2((uv.x-.5)*.45,(uv.y-.5)*.34);
  float band=exp(-sq((ref.y-.42-.19*ref.x)/.102))*exp(-sq((ref.x+.29)/.57));
  float hot=exp(-sq((ref.x+.59)/.092)-sq((ref.y-.04)/.37));
  float red=exp(-sq((ref.y+.59)/.15)-sq((ref.x-.28)/.66));
  float sky=smoothstep(.14,.95,ray.y)*.12;
  vec3 spec=vec3(1.,.78,.68)*(.69*band+.85*hot+sky)+vec3(.77,.051,.031)*red;
  vec3 rgb=base+spec*(.43+.5*F+.48*thin+.5*relief)+vec3(.12,.018,.026)*F;
  rgb*=.68+.32*exp(-dot(uv-.5,uv-.5)*4.);
  color=vec4(rgb,alpha);
}`

export function liquid(canvas, columns) {
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false})
  if (!gl) return null
  const program=gl.createProgram()
  for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc=name=>gl.getUniformLocation(program,name)
  const size=loc('size'), time=loc('time')
  const formation=loc('formation'), typeSize=loc('typeSize'), gust=loc('gust')
  const tex=gl.TEXTURE_2D
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(tex,gl.createTexture())
  gl.texImage2D(tex,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.uniform1i(loc('lettering'),2)
  const state=bridge.state(16,8192)
  state.engine.st_noise(state.ptr,state.output,65536,73447,256)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(tex,gl.createTexture())
  gl.texImage2D(tex,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(state.result.buffer,state.output,65536))
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.uniform1i(loc('grain'),1)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(tex,gl.createTexture())
  gl.texImage2D(tex,0,gl.RGB32F,columns,1,0,gl.RGB,gl.FLOAT,null)
  gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  const flow=new Float32Array(columns*3)
  let current
  return (elapsed,v,mark,width)=>{
    if (mark) {
      if (mark !== current) {
        gl.activeTexture(gl.TEXTURE2)
        gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mark)
        gl.generateMipmap(tex)
        gl.activeTexture(gl.TEXTURE0)
        current=mark
      }
      flow.set(v.subarray(3,3+columns*3))
      gl.texSubImage2D(tex,0,0,0,columns,1,gl.RGB,gl.FLOAT,flow)
      gl.uniform2f(typeSize,width/canvas.width,.3*width/canvas.height)
    } else gl.uniform3f(gust,v[3],v[4],v[5])
    gl.uniform1f(formation,mark?v[1]:-1)
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform2f(size,canvas.width,canvas.height)
    gl.uniform1f(time,elapsed*.001)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
