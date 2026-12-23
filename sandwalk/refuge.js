import {noise} from '../src/scene/atmosphere.js'

// Rock ledges are built as stacks of eroded, leaning strata. They share
// the desert's projection, so even a tiny sidestep shifts the near rubble.
const vert=noise+`
layout(location=0) in vec3 position;
uniform vec2 stride;
out vec3 stone;
out float distanceZ;
void main(){
  stone=position;
  vec3 p=position-vec3(stride.x,0.,stride.y);
  distanceZ=p.z;
  gl_Position=camera(p);
}`
const frag=noise+`
in vec3 stone;
in float distanceZ;
void main(){
  vec3 N=normalize(cross(dFdx(stone),dFdy(stone)));
  vec2 uv=vec2(stone.x-.61*stone.z,stone.y+.046*stone.x);
  float flint=fbm(uv*vec2(6.,7.));
  float split=fbm(vec2(uv.x*34.,uv.y*3.5)+flint*.6);
  float bands=fbm(uv*vec2(4.,71.)+split*.8);
  float cracks=smoothstep(.26,.52,split);
  float edge=abs(fract(uv.y*9.+.25*flint)-.5);
  vec3 L=normalize(vec3(-.68,.82,.31));
  float light=max(.0,dot(N,L))*(.28+.74*split);
  vec3 col=vec3(.023,.035,.064)+vec3(.22,.32,.43)*(.14+.86*light)*(.45+bands*.7);
  col*=(.48+flint*.65+.6*bands)*(.61+.39*cracks)*(.56+.44*smoothstep(0.,.085,edge));
  col+=vec3(.18,.265,.36)*pow(max(0.,N.y),4.)*bands;
  float fire=length(stone-vec3(0.,1.05,15.45));
  col+=vec3(1.,.43,.085)*(.59+.4*bands)*exp(-1.4*fire);
  col=mix(col,vec3(.24,.37,.55),.53*(1.-exp(-.034*max(distanceZ-2.,0.))));
  fragColor=vec4(col+(hash(gl_FragCoord.xy)-.5)*.022,1.);
}`
const lightVertex=noise+`
layout(location=0) in vec2 uv;
uniform vec2 stride;
out vec2 point;
void main(){
  point=uv*2.-1.;
  vec3 p=vec3(-stride.x,1.25,15.47-stride.y);
  p.xy+=point*min(1.64,max(.57,p.z*.084));
  gl_Position=camera(p);
}`
const lightFrag=noise+`
in vec2 point;
void main(){
  float r=length(point), flame=.9+.07*sin(6.*time)+.03*sin(12.1*time);
  float wick=length(point*vec2(1.6,.82));
  float glow=exp(-r*5.7)*.47+exp(-r*14.)*.6;
  float flare=exp(-abs(point.y)*111.)*exp(-abs(point.x)*4.9)*.28;
  float core=1.-smoothstep(.021,.062,wick/flame);
  vec3 col=vec3(1.,.51,.14)*(glow+flare)*flame+vec3(1.,.89,.66)*core;
  fragColor=vec4(col,1.-smoothstep(.65,1.,r));
}`

export const refuge = { rocks:[vert,frag], beacon:[lightVertex,lightFrag] }
