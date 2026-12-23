import { noise } from './atmosphere.js'

// The vertical jaw is seen through a hole in the ground. For a head-on
// charge the upper lip cuts through the crest and sheds a sheet of sand.
// The root of every bristle uses the same moving surface as the wall.
const lining=`
float channel(float angle, float d){
  float a=angle+.09*sin(4.3*d);
  float t=max(0.,transit.y);
  float strain=.82*sin(a*3.+1.7*d)+.38*sin(5.*a+2.4*d);
  float phase=17.*d+strain-4.2*t;
  float ridge=.092*sin(phase)+.027*cos(phase*2.);
  float folds=.055*sin(5.*a+1.5*d)+.021*cos(11.*a+2.*d);
  float pinch=.145*exp(-sq((d-1.77-.065*sin(a*3.+.41))/.18));
  float lumen=.59+folds+ridge-.074*cos(3.*a+.8*d)-pinch;
  return max(.105,lumen)*(1.-smoothstep(3.26,3.93,d));
}
float wall(float a,float d){
  float folds=.034*sin(d*91.+2.*sin(a*13.))+.015*sin(a*124.+d*3.);
  float outer=1.19-.99*pow(max(0.,d),.69)+folds;
  return aperture(a)*mix(outer,channel(a,d),smoothstep(.46,.86,d));
}
`
const cavityVertex=noise+lining+`
layout(location=0) in vec2 uv;
out vec2 surface;
out vec3 world;
out vec3 normalVec;
vec3 surfaceAt(float a,float d){
  return jaw(vec2(cos(a),sin(a))*wall(a,d),.109+d*.945);
}
void main(){
  float angle=uv.x*6.2831853;
  float edge=mix(0.,-.205,rush);
  float d=uv.y<.39?mix(edge,.79,uv.y/.39):.79+3.15*(uv.y-.39)/.61;
  float radius=wall(angle,d);
  float inset=.109+d*.945;
  if(rush>.5){
    float shell=clamp(-d*4.88,0.,1.);
    radius*=1.+.092*sqrt(shell)-.055*shell;
    inset+=shell*1.07;
  }
  surface=vec2(angle,d);
  world=jaw(vec2(cos(angle),sin(angle))*radius,inset);
  normalVec=vec3(0.,0.,1.);
  if(d>.35){
    vec3 tangent=surfaceAt(angle+.006,d)-surfaceAt(angle-.006,d);
    vec3 slope=surfaceAt(angle,d+.003)-surfaceAt(angle,d-.003);
    normalVec=normalize(cross(tangent,slope));
  }
  gl_Position=camera(world);
}
`
const cavityFragment=noise+`
in vec2 surface;
in vec3 world;
in vec3 normalVec;
void main(){
  float a=surface.x, d=surface.y;
  vec3 norm=normalize(cross(dFdx(world),dFdy(world)));
  float flakes=fbm(surface*vec2(73.,58.));
  float rim=abs(dot(norm,normalize(vec3(-.48,.84,.50))))*(.23+flakes);
  float skin=pow(max(0.,1.-max(0.,d)),4.)*(.41+rim);
  vec3 col=mix(vec3(.023,.013,.008),vec3(.42,.233,.106),skin);
  col+=vec3(.064,.038,.018)*pow(max(0.,cos(a*152.+d*13.)),4.)*max(0.,1.-d);
  col+=(hash(gl_FragCoord.xy)-.5)*skin*.134;
  if(rush>.5 && d<.04){
    float grains=fbm(vec2(a*25.,d*10.)+flakes*1.2);
    float side=clamp(.46+.57*sin(a)-.33*cos(a),0.,1.);
    vec3 dust=mix(vec3(.28,.127,.042),vec3(1.17,.838,.513),side);
    float shell=1.-smoothstep(-.05,.031,d+(grains-.5)*.13);
    col=mix(col*.65,dust*(.39+.36*grains+rim*.5),shell);
    col+=vec3(.59,.4,.25)*exp(-abs(d+.025)*19.)*side*flakes;
  }
  col=sandLight(col);
  if(d>.39){
    // Daylight scattered back off the cuticle. The deepest fold stays
    // in shadow. Chromatic specks travel with the surface, not the screen.
    vec3 eye=vec3(0.,viewRig.z,0.);
    vec3 v=eye-world;
    float dist=length(v);
    vec3 view=v/max(.001,dist);
    vec3 lamp=normalize(view+mix(vec3(-.31,0.,.62),vec3(-.31,.62,0.),rush));
    float bend=.76*sin(d*5.+a*3.)+.31*sin(8.*a-6.*d);
    vec2 uv=vec2(a*17.+bend,d*12.);
    float stria=fbm(uv*vec2(1.32,3.)+.57*flakes);
    float film=n(vec2(uv.x*1.6,d*102.+4.*stria));
    norm=normalize(normalVec+.084*(vec3(film,stria,flakes)-.5));
    float diffuse=abs(dot(norm,lamp));
    float sheen=pow(clamp(abs(dot(norm,normalize(view+lamp)))+.12*(film-.55),0.,1.),8.);
    float rake=pow(.5+.5*cos(a-2.16+d*.72+.87*transit.z),3.);
    float light=(.51+1.1*rake)*exp(-1.31*dist);
    float incoming=smoothstep(-.19,.24,transit.y);
    light*=incoming*(1.-.84*smoothstep(.59,1.,transit.w));
    light*=1.-.34*smoothstep(.41,.94,transit.y)+.40*sin(transit.z*3.14159);
    float fold=exp(-sq((.109+d*.945-muscle.z)/.27));
    light*=1.+muscle.w*(.86*fold-.28)+.31*pressure.z-.18*pressure.w;
    float ridges=.53+.56*stria+.24*film+.48*(flakes-.5);
    vec3 lining=vec3(.023,.009,.006);
    lining+=vec3(.73,.245,.107)*light*ridges*(.15+.58*diffuse);
    lining+=vec3(.93,.82,.63)*light*sheen*(.33+1.1*film)*stria;
    lining+=vec3(.61,.26,.08)*smoothstep(.73,.85,flakes)*light;
    lining+=(hash(gl_FragCoord.xy)-.5)*(.019+light*.058);
    col=mix(col,lining,smoothstep(.39,.72,d)*incoming);
  }
  if(climate==5){
    float veins=.55+.45*flakes+.19*sin(a*63.+d*33.);
    float heat=smoothstep(.015,.32,d)*(1.-smoothstep(.62,1.7,d));
    col*=vec3(1.6,.36,.52);
    col+=vec3(.94,.017,.039)*veins*heat*(.51+.14*sin(time*5.))*(1.-transit.w);
  }
  fragColor=vec4(col,1.);
}
`
const filterVertex=noise+lining+`
layout(location=0) in vec4 filament;
out vec3 albedo;
void main(){
  float a=filament.x;
  float base=filament.y;
  float span=filament.z;
  float t=filament.w;
  float f=abs(t);
  float grain=fract(sin(a*79.1+base)*518.1);
  float sep=sign(t)*(.0043+.0042*grain)*pow(1.-f,.91);
  float flex=sin(3.*a+base*5.+muscle.x)*muscle.y;
  float ripple=exp(-sq((base+.11-muscle.z)/.23))*muscle.w;
  float radius=wall(a,base)-aperture(a)*(.065+span*(.72*f+.28*f*f));
  radius*=1.-(.24*attack.z+.31*ripple-.33*flex)*f*f;
  float angle=a+sep+f*(.029*sin(a*147.)+.06*muscle.x)
    +f*f*(.083*sin(a*7.+time*3.4)+.22*flex+.073*ripple);
  float y=-.11-base*.945+span*(.17*sin(f*3.14159)-(.15+.21*attack.z+.56*ripple)*f*f);
  vec3 pos=jaw(vec2(cos(angle),sin(angle))*radius,-y);
  float light=(.81+.29*sin(a-1.6))*(.43+.57*fract(sin(a*356.)*137.));
  albedo=vec3(.997,.654,.315)*light*(pow(1.-base,2.5)+.16*attack.z)*(.48+.48*sin(f*3.14159));
  // A narrow highlight passes over each bundle as it flexes.
  float glint=pow(max(0.,cos(angle*5.+base*7.+f*2.1-muscle.x*3.)),14.);
  albedo*=.74+.49*grain+.31*sign(t)*(1.-f);
  albedo+=vec3(.79,.61,.37)*light*(.32+.65*pressure.z)*glint*sqrt(f);
  albedo+=vec3(.65,.46,.26)*light*attack.z*pow(f,4.);
  gl_Position=camera(pos);
}
`
const filterFragment=noise+`
in vec3 albedo;
void main(){fragColor=vec4(sandLight(albedo),1.);}
`

// The lens overtakes the sand that slid off the lip, then the second
// contraction pulls the remaining grains into the dark.
const grainVertex=noise+`
layout(location=0) in vec3 position;
out float glint;
void main(){
  float t=max(0.,transit.y);
  float a=position.x+.14*t;
  float r=position.y*path.z*(1.-.57*transit.w);
  float depth=position.z+.32*t+.31*transit.z+.15*pressure.w;
  vec2 offset=vec2(cos(a),sin(a))*r;
  offset.y-=.061*t*t*rush;
  gl_Position=camera(jaw(offset,depth));
  float size=hash(position.xy);
  float dist=max(.065,gl_Position.w);
  gl_PointSize=clamp(screen.y*pixelScale*(.00056+.00162*size)/dist,1.,7.);
  glint=(.31+.63*size)*smoothstep(.03,.31,t)*(1.-smoothstep(.44,.91,transit.w));
  glint*=smoothstep(.061,.23,dist)*(1.-smoothstep(.42,1.51,dist));
}
`
const grainFragment=`
uniform int climate;
in float glint;
void main(){
  float alpha=glint*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)));
  fragColor=vec4(climate==5?vec3(1.,.21,.12):vec3(1.,.72,.41),alpha);
}
`

export const throat = [cavityVertex,cavityFragment]
export const bristles = [filterVertex,filterFragment]
export const dust = [grainVertex,grainFragment]
