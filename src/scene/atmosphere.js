// Shared world space. Y points up, Z extends across the dunes away from us.
// The ground, grains, buried mouth and sky all use the same camera.
export const noise = `
uniform vec2 screen;
uniform vec3 attack; // tilt, opening, closing wave
uniform vec4 transit; // motion along the throat, seconds from contact, pull, contraction
uniform float sky,time,danger,flash,motion,pixelScale,heartbeat;
uniform vec4 viewRig; // sine / cosine of downward pitch, height, optical centre
uniform vec4 path; // distance of the pressure front, energy, sinkhole radius, collapse
uniform vec4 slide; // distance to the break on X/Z, extent of collapse, seconds
uniform float rush, roll;
uniform int climate;
uniform vec4 storm; // cloud flash, strike position, channel seed, visible arc
uniform float leader;
uniform vec4 solar; // drift, luminosity and angle of the eclipse
uniform vec4 seek; // lateral position, heading, ground vibration, activity
uniform vec3 walk; // ground travelled in XZ and side of the last foot
uniform sampler2D randomMap;
uniform highp sampler3D dustField;
uniform vec4 airFlow; // wind displacement, gust, extinction, direct light
uniform vec4 bodyWave; // spine offset, stroke strength, phase, airborne sand
uniform vec4 muscle; // torque, lip deformation, contraction location and force
uniform vec4 pressure; // roll, vertical jolt, bite and intake

// Integrate dust along the line of sight. Stop at the visible surface so
// the foreground can occlude the lit wake. RG comes from Blood's 3D field.
vec2 scattering(vec3 endPoint){
  vec3 eye=vec3(0.,viewRig.z,0.);
  vec3 ray=endPoint-eye;
  float span=min(26.,length(ray));
  vec3 dir=normalize(ray);
  vec3 light=normalize(vec3((climate==1?.114:-.07)*(screen.x/screen.y),.098*sky/screen.y,1.));
  float alignment=max(0.,dot(dir,light));
  float forward=.26+1.55*pow(alignment,32.);
  float through=1., incoming=0.;
  float ds=span/7.;
  for(int i=0;i<7;i++){
    vec3 p=eye+dir*((float(i)+.5)*ds);
    vec3 uv=p*vec3(.056,.29,.069)+vec3(.075*airFlow.x,.01*airFlow.x,.35);
    vec2 mist=textureLod(dustField,uv,0.).rg;
    float density=(.14+.95*mist.x)*exp(-max(0.,p.y)*1.28);
    float dust=0.;
    if(bodyWave.w>.001){
      vec3 d=(p-vec3(seek.x,.57,path.x+.32))*vec3(.71,1.95,.84);
      dust=bodyWave.w*exp(-dot(d,d))*(.76+1.56*mist.x);
    }
    float pass=exp(-ds*airFlow.z*(density+2.4*dust));
    incoming+=through*(1.-pass)*(.24+.95*mist.y)*forward;
    through*=pass;
  }
  return vec2(through,incoming*airFlow.w);
}

float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float n(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return texture(randomMap,(i+f+.5)/256.).r;
}
float fbm(vec2 p) {
  mat2 r = mat2(1.67,1.21,-1.21,1.67);
  float v = .51*n(p);
  p=r*p+7.3; v+=.26*n(p);
  p=r*p+2.5; v+=.136*n(p);
  p=r*p+3.8; v+=.067*n(p);
  p=r*p+1.1; v+=.027*n(p);
  return v;
}
float sq(float t){return t*t;}
float aspect(){return screen.x/screen.y;}
float skyline(){return sky*.448/screen.y;}
vec3 sandLight(vec3 c){
  float l=dot(c,vec3(.31,.58,.11));
  if(climate==1)return c*vec3(1.02,.58,.54)+l*vec3(.07,.014,.055);
  if(climate==2)return l*vec3(.44,.66,.94)+vec3(.004,.009,.033);
  if(climate==3)return mix(c,vec3(.63,.37,.164)*(.32+l),.42);
  if(climate==5){
    float ember=smoothstep(.26,.89,l);
    return vec3(.49,.35,.40)*l+vec3(.49,-.14,-.19)*ember+vec3(.015,.006,.012);
  }
  if(climate==4)return l*vec3(.54,.47,.51)+c*vec3(.21,.097,.018)*smoothstep(.44,.83,l);
  return c;
}
mat2 turn(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
vec2 unroll(vec2 uv){
  vec2 origin=vec2(.5,viewRig.w);
  vec2 size=vec2(aspect(),1.);
  return origin+turn(-roll)*((uv-origin)*size)/size;
}
vec4 camera(vec3 p) {
  float down=viewRig.z-p.y;
  float d=p.z*viewRig.y+down*viewRig.x;
  float y=down*viewRig.y-p.z*viewRig.x;
  vec2 xy=turn(roll)*vec2(p.x,y);
  return vec4(2.*xy.x/aspect(),(1.-2.*viewRig.w)*d-2.*xy.y,d-.012,d);
}
vec2 plane(vec2 uv){
  float v=uv.y-viewRig.w;
  // Project onto the collapsed floor as the camera descends below the
  // original surface. Otherwise the grid shrinks to a point at y = 0.
  float t=(viewRig.z+.31*slide.z)/max(.004,viewRig.x+v*viewRig.y);
  return vec2((uv.x-.5)*aspect(),viewRig.y-v*viewRig.x)*t;
}
float aperture(float angle){
  float flex=angle+muscle.x;
  float valve=.68*cos(flex*3.)+.32*sin(flex*5.-.72);
  return path.z*(1.+muscle.y*valve+.022*sin(7.*angle+time)+.013*cos(angle*13.)+.008*sin(angle*31.));
}
// The same local coordinates drive the lining, the teeth and the sand
// falling from the rim. The front-facing jaw is half buried in the dune.
vec3 jaw(vec2 radial,float depth){
  // The lip stays attached to the ground. Its bristles bend inward and
  // slide past the lens. Farther in, a ridge follows the camera down.
  float squeeze=smoothstep(.01,.72,attack.z-.27*depth)*smoothstep(.10,.29,depth);
  squeeze*=1.-smoothstep(.46,.93,depth);
  radial*=1.-vec2(.29,.4)*squeeze;
  float inner=smoothstep(.49,1.14,depth);
  float t=max(0.,transit.y);
  // A fold ahead draws shut, sweeps over the lens and seals behind it.
  float wave=exp(-sq((depth-(1.82+.87*transit.w))/.27));
  radial*=1.-inner*vec2(.39,.81)*wave*smoothstep(.0,.59,transit.w);
  float contraction=muscle.w*exp(-sq((depth-muscle.z)/.32));
  radial*=1.-contraction*vec2(.69,.86);
  radial=turn(muscle.x*inner*.78)*radial;
  radial+=inner*vec2(.067*sin(depth*4.3),.043*cos(depth*5.7));
  vec2 drift=vec2(.052*sin(6.*t),.038*sin(8.*t))*(1.-transit.z);
  drift+=vec2(-.078,.078)*sin(3.14159*transit.z);
  radial-=attack.z*drift;
  float z=depth-transit.x;
  if(rush>.5)return vec3(radial.x,.025+radial.y*.89,path.x+z+radial.y*.23*(1.-inner));
  return vec3(radial.x+slide.x,-z-.31*slide.z,radial.y+slide.y);
}
`

export const quad=`
layout(location=0) in vec2 uv;
uniform vec2 framing;
out vec2 at;
void main(){
  at = vec2((uv.x-.5)*framing.x+framing.y,1.-uv.y);
  gl_Position=vec4(uv*2.-1.,.99999,1.);
}
`

export const sunset = noise + `
in vec2 at;

// Project a branching discharge on the cloud bank behind the dunes.
// Screen-space widths preserve the narrow hot core on high-DPI displays.
float filament(float d,float branch){
  float width=max(.00098,.94/(sky*pixelScale));
  float a=abs(d);
  return (1.-smoothstep(.12*width,1.7*width,a))*(1.-branch*.28)
    + .36*exp(-a*92.)+.17*exp(-a*21.);
}
float fracture(float h,float seed){
  float bend=n(vec2(h*19.,seed));
  return (bend-.5)*.093+.042*(n(vec2(h*47.,seed+3.))-.5)
    +.016*(n(vec2(h*127.,seed))-.5)+.009*(n(vec2(h*344.,seed))-.5);
}
vec3 bolt(vec2 p,float seed,float flash,float direction){
  if(abs(p.x)>.58 || p.y>leader*.52)return vec3(0.);
  float t=p.y;
  float lean=direction*(.24+.82*fract(seed));
  float d=p.x-lean*(t-.21)-fracture(t,seed);
  float arcs=filament(d,0.);
  for(int j=0;j<5;j++){
    float f=float(j), birth=.064+f*.069;
    float age=t-birth;
    if(age<=0. || age>.19)continue;
    float anchor=fracture(birth,seed);
    float branch=anchor+lean*(birth-.21)+(mod(f,2.)==0.?1.:-1.)*age*(.75+f*.13);
    float deviation=fracture(age,seed+7.+f)-fracture(0.,seed+7.+f);
    arcs+=filament(p.x-branch-deviation*smoothstep(0.,.04,age),1.)*.71*(1.-smoothstep(.01,.19,age));
  }
  vec3 core=vec3(1.,.31,.29)+flash*vec3(.53,.54,.64);
  float cloud=exp(-abs(d)*6.6);
  return core*arcs*(.86+flash*.91)+vec3(1.,.21,.23)*cloud*(.042+flash*.32);
}
uniform sampler2D lunarColor, lunarHeight;
uniform float lunarReady;
float stars(vec2 p){
  vec2 tile=floor(p);
  vec2 uv=fract(p)-.5;
  float bright=hash(tile+35.8);
  uv+=vec2(hash(tile),hash(tile+27.66))*.58-.29;
  return smoothstep(.88,1.,bright)*exp(-dot(uv,uv)*215.)*.86;
}
// Orthographic projection of a distant sphere. Rotate the surface and
// the illumination together, so both bodies share the same solar direction.
vec3 moon(vec3 skyColor,vec2 offset,float radius,float companion,float air){
  vec2 q=offset/radius;
  float d=length(q);
  float aa=clamp(1./(screen.y*pixelScale*radius),.004,.26);
  float bloom=exp(-max(0.,d-1.)*2.4)+.46*exp(-d*.49);
  skyColor+=vec3(.097,.13,.155)*bloom*mix(1.,.47,companion)*lunarReady;
  if(d>1.+aa)return skyColor;

  vec3 face=normalize(vec3(q,sqrt(max(.0001,1.-d*d))));
  vec3 light=normalize(vec3(-.39-.35*companion,-.22,.9-.51*companion));
  mat2 tilt=turn(mix(-.31,1.72,companion));
  face.xy=tilt*face.xy;
  light.xy=tilt*light.xy;
  vec2 uv=vec2(.5+atan(face.x,face.z)/6.2831853+.224*companion,
    .5-asin(clamp(face.y,-1.,1.))/3.14159265);
  vec3 basalt=texture(lunarColor,uv,-1.02).rgb;
  // Estimate slopes from neighbouring laser altimeter samples in the
  // local east/north frame. Grazing light catches the inner crater walls.
  vec2 e=vec2(1./1024.,0.);
  float east=texture(lunarHeight,uv+e.xy,-.84).r-texture(lunarHeight,uv-e.xy,-.84).r;
  float north=texture(lunarHeight,uv+2.*e.yx,-.84).r-texture(lunarHeight,uv-2.*e.yx,-.84).r;
  vec3 tangent=normalize(vec3(face.z,0.,-face.x));
  vec3 up=cross(tangent,face);
  vec3 N=normalize(face-1.28*(tangent*east+up*north));
  float incidence=max(0.,dot(N,light));
  // A lunar surface backscatters light, with very little darkening
  // around the limb compared to a smoothly shaded sphere.
  float scatter=2.*incidence/(incidence+max(.08,N.z));
  float lit=mix(min(1.16,scatter),incidence,.14)*smoothstep(-.026,.074,dot(face,light));
  vec3 stone=clamp(.016+basalt*1.52,0.,1.12);
  vec3 reflected=stone*vec3(1.095,.966,.809)*lit*mix(.96,.84,companion);
  // Most of the blue at twilight is scattered between observer and
  // satellite. The unlit limb fades into that same column of air.
  vec3 disk=skyColor+reflected*(1.-.92*air)+stone*vec3(.006,.011,.018);
  return mix(skyColor,disk,(1.-smoothstep(1.-aa*.7,1.+aa*.7,d))*lunarReady);
}
void main(){
  vec2 uv=unroll(at);
  float v=uv.y-viewRig.w;
  float y=(v*viewRig.y+viewRig.x)/max(.05,viewRig.y-v*viewRig.x);
  if(y>.075) { fragColor=vec4(.018,.011,.007,1.);return; }
  float x=(uv.x-.43)*aspect();
  vec2 p=vec2(x,y);
  float h=max(.001,sky/screen.y);
  float narrow=1.-smoothstep(580.,976.,screen.x);
  float r=h*(climate==4?.106-narrow*.014:climate==1?.126:.086);
  vec2 disk=p-vec2((climate==1?.184:climate==4?.07*narrow:0.)*aspect(),
    -(climate==4?.233-narrow*.068:climate==1?.074:.098)*h);
  if(climate==5){
    r=h*mix(.126,.084,narrow);
    disk=p-vec2(.07*aspect(),-h*mix(.208,.147,narrow))
      -solar.xy*h*mix(1.,.53,narrow);
  }
  float dist=length(disk);
  float cloud=fbm(p*vec2(5.,12.)+vec2(time*.008,13.1));
  float haze=fbm(p*vec2(8.,40.)+vec2(time*.008,cloud+11.));
  float streak=fbm(p*vec2(18.,171.)+vec2(time*.016,haze*1.9));
  float falloff=exp(-abs(y+.003)*8.6);
  vec3 color=mix(vec3(.124,.092,.077),vec3(1.08,.735,.438),falloff);
  color+=vec3(.82,.68,.51)*(.19*cloud+.11*haze+.042*streak-.167);
  color+=vec3(.41,.335,.234)*exp(-dist*5.8);
  color+=vec3(.25,.24,.20)*exp(-dist*24.);
  color+=vec3(.21,.207,.158)*exp(-abs(dist-r)*82.)*.25;
  color=mix(color,vec3(1.34,1.12,.872),1.-smoothstep(r*.96,r*1.05,dist));
  if(climate==1){
    color=mix(vec3(.151,.049,.106),vec3(1.13,.289,.086),pow(falloff,1.19));
    color+=vec3(.58,.213,.155)*(.55*cloud+.36*haze+.16*streak-.45);
    color+=vec3(.48,.36,.12)*exp(-dist*8.);
    color=mix(color,vec3(1.38,.853,.454),1.-smoothstep(r*.97,r*1.03,dist));
    color*=1.-.24*smoothstep(.56,.84,streak);
  }else if(climate==2){
    color=mix(vec3(.009,.019,.068),vec3(.257,.44,.663),pow(falloff,1.74));
    float nebula=fbm(p*vec2(6.,27.)+vec2(14.,x*11.));
    color+=vec3(.094,.13,.2)*max(0.,nebula+cloud-.88);
    float phone=1.-smoothstep(535.,858.,screen.x);
    float air=.105+.76*exp(min(0.,y/h)*7.3);
    vec2 major=vec2((-.033+.056*phone)*aspect(),(-.145+.024*phone)*h);
    vec2 minor=vec2((.113+.129*phone)*aspect(),(-.278+.109*phone)*h);
    vec2 sizes=h*vec2(.164-.047*phone,.055-.012*phone);
    float background=step(sizes.x,length(p-major))*step(sizes.y,length(p-minor));
    color+=vec3(.76,.89,1.)*(stars(p*73.)+.42*stars(p*131.))*(1.-falloff)*background;
    color=moon(color,p-major,sizes.x,0.,air);
    color=moon(color,p-minor,sizes.y,1.,air);
    // A single moving veil crosses the sky and the lit portions of
    // both moons. Its opacity grows towards the distant ridgeline.
    float cirrus=fbm(vec2(x*12.+time*.022,y*92.+1.9*haze+cloud));
    float veil=smoothstep(.41,.76,.46*cirrus+.32*streak+.22*haze);
    float ribbon=exp(-sq((y/h+.105+.034*(cloud-.5)+.023*sin(9.*x+time*.22))/.028));
    float mist=clamp(.024+veil*(.17+.45*air)+.79*sq(air)+ribbon*(.16+.41*veil),0.,.86);
    vec3 lightHaze=mix(vec3(.149,.233,.36),vec3(.51,.65,.81),air);
    color=mix(color,lightHaze,mist);
  }else if(climate==3){
    vec2 stormUV=p*vec2(3.7,10.)+vec2(time*.084,2.5);
    float wall=fbm(stormUV+fbm(stormUV*1.54+time*.05)*1.56);
    float billow=fbm(stormUV*2.3+vec2(time*.43,wall*2.18));
    float density=smoothstep(.22,.84,wall*.74+billow*.39+.09*streak+.11*sin(x*5.+time*.1));
    color=mix(vec3(.301,.16,.091),vec3(1.04,.669,.316),falloff);
    color+=vec3(.69,.46,.24)*exp(-dist*15.);
    color=mix(color,vec3(.359,.206,.118)*(.58+billow),density*.88);
    color+=vec3(.125,.079,.041)*streak;
  }else if(climate==5){
    // Two wind layers move at different depths. The lower veil crosses
    // the dark disc as well as the corona, catching the local backlight.
    float height=y/h+.448;
    vec2 air=vec2(x/h,height);
    float wind=time*.079;
    float bank=fbm(air*vec2(1.35,5.7)+vec2(wind,12.4));
    float folds=fbm(air*vec2(2.7,13.6)+vec2(wind*2.8,3.+bank*1.7));
    float wisp=fbm(air*vec2(4.8,35.)+vec2(wind*6.4,2.3*folds+bank));
    float clouds=bank*.37+folds*.42+wisp*.21;
    float dawn=exp(-max(0.,-y/h)*5.9);
    color=mix(vec3(.049,.004,.023),vec3(.98,.103,.068),dawn);
    color+=vec3(.73,.101,.081)*(clouds-.47)*(.33+.67*dawn);
    color*=1.-.39*smoothstep(.48,.73,clouds);

    vec2 axis=disk/max(.0001,dist);
    float radius=dist/r;
    float phase=solar.w;
    float energy=solar.z;
    float limb=max(0.,radius-1.);
    float hot=dot(axis,vec2(cos(phase),sin(phase)));
    float knot=pow(max(hot,0.),16.)+.61*pow(max(-hot,0.),7.);
    // Radial flow along twisted field lines, with brighter plasma
    // erupting from short-lived active regions around the rim.
    vec2 spoke=turn(.16*phase-.19*limb)*axis;
    float plume=fbm(spoke*6.1+vec2(limb*1.9-time*.94,phase*.74));
    float ray=n(spoke*26.+vec2(2.8*limb-time*1.7,plume*2.));
    float filament=pow(max(0.,plume*.78+ray*.39),2.);
    float outer=exp(-limb*(2.94-1.23*plume));
    float lift=energy*(.44+filament*1.76+.8*knot);
    color+=vec3(.92,.091,.028)*outer*lift;
    color+=vec3(1.03,.29,.096)*exp(-limb*8.5)*lift;
    float arch=abs(limb-.32*max(0.,hot-.80)*5.*(.56+.73*plume));
    color+=vec3(1.,.25,.035)*exp(-arch*39.)*knot*filament*energy;
    color=mix(vec3(.027,.004,.013)+.018*bank,color,smoothstep(.976,1.008,radius));
    float ring=exp(-abs(radius-1.)*37.);
    color+=vec3(1.44,.68,.33)*ring*energy*(.64+.53*ray+.85*knot);
    color+=vec3(1.05,.82,.54)*exp(-length(disk/r-vec2(cos(phase),sin(phase)))*11.)*energy;

    float flash=storm.x;
    vec2 local=vec2((uv.x-.5-storm.y)*aspect()/h,height);
    if(flash>0.){
      float lightning=exp(-abs(local.x)*2.35)*(.24+1.12*clouds);
      color+=vec3(.87,.23,.29)*flash*lightning;
      color+=vec3(.37,.065,.064)*flash*lightning*exp(-sq((height-.4)*14.));
    }
    if(storm.w>0.){
      vec3 discharge=bolt(local,storm.z,flash,sign(storm.y));
      color+=discharge*storm.w*(1.-smoothstep(.36,.475,height))*(.56+.78*bank);
    }
    float sheet=smoothstep(.46,.72,clouds)*(.43+.57*smoothstep(.19,.43,height));
    float veil=.54*sheet+.19*smoothstep(.47,.74,wisp);
    vec3 vapor=vec3(.144,.012,.029)+vec3(.58,.062,.033)*(dawn+.36*outer*energy);
    color=mix(color,vapor,veil);
    color+=vec3(.32,.061,.034)*sheet*outer*energy;
  }else if(climate==4){
    color=mix(vec3(.021,.019,.043),vec3(.93,.509,.274),pow(falloff,2.3));
    vec2 axis=disk/max(.0001,dist);
    float rays=fbm(axis*13.+time*.017);
    float corona=exp(-max(0.,dist-r)*49.)*(.46+.6*rays);
    color+=vec3(1.,.716,.437)*(corona+exp(-abs(dist-r)*340.)*1.6);
    color+=vec3(.126,.105,.15)*cloud*.59;
    color=mix(vec3(.027,.021,.036),color,smoothstep(.93*r,r,dist));
    color+=vec3(1.15,.81,.61)*exp(-length(disk-vec2(.683,.714)*r)*139.);
  }
  // Perspective shafts and soft-edged shadows in the backlit dust.
  vec2 shafts=scattering(normalize(vec3(x+.07*aspect(),-y,1.))*23.);
  float veil=(1.-smoothstep(.0,.44,-y/h))*(1.-smoothstep(.0,.36,attack.x));
  float halo=exp(-dist*4.8);
  float streaks=atan(disk.x,max(.014,-disk.y+.004));
  float shaft=texture(dustField,vec3(.56*streaks+.013*airFlow.x,.44,.21)).r;
  vec3 beam=sandLight(vec3(1.,.77,.52));
  vec3 scatter=beam*shafts.y*(.17+.18*shaft)*(.53+halo);
  color=mix(color,color*(.82+.18*shafts.x)+scatter,veil*(.15+.85*smoothstep(.9*r,1.6*r,dist)));
  // The only silhouettes at infinity are wind-eroded rock and sand.
  for(int i=0;i<3;i++){
    float j=float(i);
    float t=x*(4.+j*1.3)+j*13.;
    float top=fbm(vec2(t,37.+j));
    float elevation=(.006+.053*top*top*(1.+.45*cos(7.*x)))*(.5+smoothstep(.08,.63,abs(x)));
    float cut=y+elevation-.007*j;
    vec3 rock=mix(vec3(.81,.55,.336),vec3(.52,.337,.21),j*.27);
    rock+=vec3(.20,.128,.077)*n(vec2(t*10.+y*70.,4.));
    rock+=vec3(.29,.23,.145)*exp(-abs(x)*3.);
    float opacity=climate==2?1.:.48+j*.115;
    if(climate==5)rock*=.61+.38*solar.z+.53*storm.x*exp(-sq((uv.x-.5-storm.y)*5.));
    color=mix(color,sandLight(rock),opacity*smoothstep(-.001,.001,cut));
    color=mix(color,sandLight(vec3(1.05,.765,.472)),smoothstep(.001,.044,cut)*.35);
  }
  color*=1.-.99*sq(at.x-.5)-.26*pow(max(1.-at.y/h*3.,0.),2.);
  fragColor=vec4(color+.016*(hash(gl_FragCoord.xy)-.5),1.);
}
`
