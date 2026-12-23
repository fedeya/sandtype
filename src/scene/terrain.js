import { noise } from './atmosphere.js'

export const CAPACITY=12
const projection=noise+`
uniform float bank, zoom, band, openView;
uniform vec3 focusBand;
uniform vec4 blows[${CAPACITY}];
uniform float drags[${CAPACITY}];
uniform sampler2D bed;
uniform float relief;

// Coordinates are on the dune, in world units. The same height field
// displaces the mesh, breaks up the shading and casts short lee shadows.
const mat2 wind=mat2(.951,.309,-.309,.951);

vec2 groundOffset(){
  if(slide.w<=0.)return vec2(0.);
  return vec2(-.235*min(1.,aspect()*1.16),1.36)-slide.xy;
}
vec2 sandUV(vec2 p){
  p+=groundOffset()+walk.xy;
  vec2 w=wind*p;
  w+=vec2(.19*n(p*.78),.095*n(.84*p+8.)+.023*n(p*2.8));
  return w*vec2(.54,.61)+vec2(.41,.17);
}
float sandWeight(vec2 p){
  
  float smoothPatch=.42+.58*smoothstep(.21,.72,n(.89*(p+groundOffset()+walk.xy)+5.));
  if(slide.z>0.)smoothPatch*=1.-.91*slide.z*(1.-smoothstep(.46,1.27,length(p-slide.xy)));
  float swept=path.y*exp(-sq((p.x-seek.x)*.67)-sq((p.y-path.x)*.72));
  return relief*smoothPatch*(1.-.84*swept)*(1.-smoothstep(3.8,11.,p.y));
}

// Long crescent dunes deform the grid itself. The steeper slip face breaks
// at the crest and the other side falls away gradually.
float dune(vec2 p){
  float z=max(0.,p.y);
  float u=p.x*.61+.17*z;
  float a=n(p*.24+10.);
  float b=n(p*.71+.52*a);
  float d=z*1.30+.69*sin(u+.7)+.64*sin(p.x*.34-z*.19)+a*1.47+.13*p.x;
  float face=sin(d+.44*sin(d-1.36));
  float crest=1.-sqrt(max(.001,(1.-face)*.5));
  float shape=.54*(crest-.35)+.61*(a-.45)+.032*(b-.5);
  float channel=.43+.57*smoothstep(.13,2.24,abs(p.x));
  return shape*channel*smoothstep(1.82,4.65,z)*min(2.32,.61+.052*z)*(1.-smoothstep(19.,44.,z));
}

float push(vec2 p) {
  if(path.y<.001)return 0.;
  float z=p.y-path.x;
  float along=p.x-seek.x-clamp(z,0.,3.)*seek.y-.087*sin(p.y*1.12);
  float behind=max(0.,z);
  float side=abs(along);
  float spine=bodyWave.x+.23*sin(.64*bodyWave.z-1.54*behind)*smoothstep(.1,1.78,behind)*seek.w;
  side=abs(along-spine);
  float segment=cos(4.9*behind-bodyWave.z);
  float width=1.08+.21*behind+.092*segment;
  float head=exp(-sq(min(z,0.)/.86)-behind*.46);
  float ridge=exp(-sq(side/width)*1.14);
  float flank=exp(-sq((side-1.17-.31*behind)/.41));
  float grit=n(p*13.+vec2(0.,time*.42))-.5;
  float pumping=.96+.038*sin(z*6.+time*4.)*seek.w+.076*grit;
  float fracture=n(vec2(along*6.,z*9.)+grit*.38)-.5;
  float slump=n(vec2(side*4.-time*2.1,z*5.)+.33*fracture);
  float rise=path.y*head*(.623*ridge*pumping+(.128+.079*slump)*flank+.065*fracture*exp(-side));
  // The buried head lifts a bow wave. A smaller hump travels down each
  // side of the animal, followed by a trough as loose sand drains in.
  float bow=exp(-sq((z+.52+.13*bodyWave.y+.28*side*side)/.275)-sq(side*.73));
  float trough=exp(-sq((side-1.16-.21*behind)/.26)-sq((z-.21)/1.68));
  float ribs=segment*smoothstep(.15,.94,behind);
  rise+=path.y*(head*ridge*(.21*ribs+.185*bodyWave.y)+bow*(.105+.096*bodyWave.y)-.09*trough);
  if(rush>.5 && path.w>0.){
    // The sand piles up at the shoulders. Leave a trough in front of
    // the mouth and a continuous ridge covering the back of the animal.
    float q=side/(.44+.56*path.w);
    float shoulder=exp(-sq((q-.94)/.32)-sq((z-.43)/.75));
    float wake=exp(-sq(q*.78)-sq((z-1.31)/1.57))*smoothstep(.20,1.17,z);
    float bank=(.58*shoulder+.83*wake)*(.95+.10*grit+.12*fracture);
    // The sand under the camera pours over the lower lip at contact.
    bank-=attack.z*.84*(1.-smoothstep(.34,.94,q))*smoothstep(-.34,.13,z);
    rise=mix(rise,bank,smoothstep(0.,.86,path.w));
  }
  return rise;
}

// Different portions of the ledge lose support at different times.
// All the falling sand and the cut in the ground share this boundary.
float exposedRadius(vec2 d){
  float a=atan(d.y,d.x);
  if(slide.z<=0.)return aperture(a);
  d/=max(length(d),.0001);
  float ledge=n(d*4.9+.22*slide.w);
  float chunks=n(d*18.6+2.7*ledge+slide.w*.58);
  return path.z*(.76+.19*ledge+.046*chunks+.014*(n(d*72.)-.5));
}
float heightAt(vec2 p){
  float h=dune(p+groundOffset())+push(p);
  if(slide.z>0.){
    vec2 q=p-slide.xy;
    float r=max(.001,length(q));
    float sector=n(q*2.17+13.);
    float line=length(q*vec2(.87,1.14))-.19*sector-.036*n(q*7.);
    float fail=smoothstep(.58,1.27,slide.w-.38*sector);
    float basin=1.-smoothstep(.18,1.36,line);
    float scarp=smoothstep(.71,.85,line)*(1.-smoothstep(.85,1.34,line));
    float fractured=.038*n(q*6.3)+.011*n(q*15.)+.006*n(q*31.);
    h+=slide.z*(.046*scarp-basin*(.16+.19*fail)
      +fractured*smoothstep(.24,.58,r)*(1.-smoothstep(.75,1.48,r)));
  }
  if(path.w>0. && rush<.5){
    vec2 q=p-slide.xy;
    float a=length(q)-exposedRadius(q);
    float crumbling=.019*(n(27.*p)-.5);
    float lip=.043*exp(-sq((a-.125)/.14))-.13*exp(-sq(a/.094));
    h+=path.w*(crumbling*exp(-sq(a/.17))+mix(lip,-.016*exp(-sq(a/.077)),slide.z));
  }
  return h;
}
`

const floorVertex=projection+`
layout(location=0) in vec2 uv;
out vec3 terrain;
out vec3 slopeNormal;
out vec3 printSlope;
out float imprint,wave,shadow;
out vec2 air;
uniform highp sampler3D soilField;
void main(){
  float farLine=viewRig.w+(viewRig.y>.002?(.005-viewRig.x)/viewRig.y:-1.);
  float pad=.05+.49*attack.x;
  float gridY=mix(uv.y,uv.y*uv.y,rush*attack.x);
  vec2 coord=vec2(mix(-pad,1.+pad,uv.x),mix(max(-pad,farLine),1.+pad+.22*attack.x,gridY));
  // The approaching crest can lift the nearest strip above the frame.
  // Extend just the last rows towards the eye while the camera tips down.
  float nearFront=(1.-smoothstep(1.7,3.1,path.x))*path.y*(1.-rush);
  coord.y+=2.5*nearFront*pow(gridY,18.)*(1.-smoothstep(.47,.86,attack.x));
  vec2 p=plane(coord);
  float h=heightAt(p);
  if(seek.z>0.)h+=.0043*seek.z*sin(time*58.+p.y*28.+n(p*23.)*3.);
  slopeNormal=vec3(0.,1.,0.);
  if(slide.z>0. || rush*path.w>0. || (p.y>2.6 && p.y<37.)){
    // Interpolate the slope across triangles on the sharply curved banks.
    vec2 e=vec2(max(.009,.003*p.y),0.);
    slopeNormal=vec3(heightAt(p-e.xy)-heightAt(p+e.xy),2.*e.x,
      heightAt(p-e.yx)-heightAt(p+e.yx));
  }
  float edge=0.;
  printSlope=vec3(0.);
  wave=0.; imprint=0.;
  if(coord.y*screen.y>bank-zoom*310. && attack.x<.42){
    for(int i=0;i<${CAPACITY};++i){
      vec4 k=blows[i];
      float age=k.z;
      if(age<0.||age>3.4)continue;
      vec2 c=plane(k.xy/screen);
      float units=c.y*zoom/screen.y;
      vec2 delta=(p-c)/units;
      float d=length(delta);
      if(d>175.)continue;
      float amp=abs(k.w), size=27.*sqrt(amp);
      vec2 material=p+walk.xy;
      float side=mod(float(i),2.)<.5?walk.z:-walk.z;
      float fault=n(material*35.)-.5;
      float yaw=.42-side*.11+.27*(n((c+walk.xy)*14.)-.5);
      vec2 sole=turn(-yaw)*delta/size;
      // The heel leaves a shallow furrow behind the toe. Grow it on the
      // same time scale as the sweep of grains in the stereo field.
      float drag=max(drags[i],step(k.w,0.)*.43)*(.24+.76*smoothstep(.0,.24,age));
      float trail=drag*smoothstep(-.05,1.25,-sole.x);
      sole.y+=side*.19*trail;
      sole.x/=1.+1.52*trail;
      // Read pressure, height and derivatives from the settling boot.
      float slip=step(k.w,0.);
      sole.y+=side*.125*slip*smoothstep(.0,.17,age);
      float wear=age*(climate==3?1.65:1.)+.34*fault;
      float fade=1.-smoothstep(.61,3.4,wear);
      float tick=motion<.5?15.:min(15.,age*40.);
      vec2 sampleAt=sole*vec2(1.,side)+.128*vec2(fault,n(material*75.)-.5);
      vec4 bedSample=textureLod(soilField,vec3(sampleAt/vec2(3.2,2.)+.5,(tick+.5)/16.),0.);
      vec3 profile=(bedSample.rgb*255.-128.)/127.;
      float contact=fade*(.85+.31*fault)*(1.-.49*trail);
      float hollow=max(0.,-profile.x)*contact;
      float banked=max(0.,profile.x)*contact*(.73+.41*fault);
      float weight=max(max(hollow,banked),.54*length(profile.yz)*contact);
      if(weight>printSlope.z){
        vec2 normal=turn(yaw)*(profile.yz*vec2(1./(1.+1.52*trail),side));
        printSlope=vec3(normal*.93*contact,weight);
      }
      imprint=max(imprint,hollow*(.89+.29*bedSample.a));
      edge=max(edge,banked);
      if(age<.56){
        float phase=(length(sole*vec2(.78,1.32))-.66-1.32*sqrt(age))/(.27+age);
        wave+=motion*exp(-phase*phase)*amp*sq(1.-age/.56)*(.55+fault);
      }
    }
    float strength=1.-smoothstep(.015,.36,attack.x);
    h+=clamp(edge*4.9-imprint*7.3+wave*2.1,-14.,13.)*strength*p.y*zoom/screen.y;
    imprint*=strength;
    printSlope*=strength;
  }
  // March toward the low sun in terrain space. The moving sand ridge
  // both casts and receives the same shadows as the quiet dunes.
  shadow=0.;
  if ((p.y>1.5 || rush>.5) && p.y<28.){
    vec2 lightDir=vec2(-.49,.87);
    for(int i=0;i<6;i++){
      float travel=.16*pow(1.76,float(i));
      vec2 q=p+travel*lightDir;
      float obstruction=dune(q+groundOffset())+push(q)-h-.128*travel;
      shadow=max(shadow,smoothstep(-.036,.106,obstruction));
    }
  }
  terrain=vec3(p.x,h,p.y);
  air=scattering(terrain);
  float ripple=(texture(bed,sandUV(p)).r-.5)*.022*sandWeight(p)*(1.-imprint);
  gl_Position=camera(terrain+vec3(0.,ripple,0.));
}
`

const floorFragment=projection+`
in vec3 terrain;
in vec3 slopeNormal;
in vec3 printSlope;
in float imprint,wave,shadow;
in vec2 air;
void main(){
  vec2 p=terrain.xz;
  vec2 q=p-slide.xy;
  if(path.z>0. && rush<.5 && length(q)<exposedRadius(q))discard;
  if(rush>.5 && attack.z>.01 && p.y>path.x+.36-.64*attack.z)discard;
  float grain=hash(gl_FragCoord.xy), g=hash(gl_FragCoord.xy*.783+14.);
  float grit=grain+g-1.;
  float y=1.-gl_FragCoord.y/(screen.y*pixelScale);
  float x=gl_FragCoord.x/(screen.x*pixelScale);
  float distance=max(0.,p.y);
  vec3 N=normalize(cross(dFdx(terrain),dFdy(terrain)));
  N*=sign(N.y);
  N=normalize(mix(N,normalize(slopeNormal),max(max(slide.z,rush*path.w),smoothstep(2.61,3.5,p.y))));
  N=normalize(mix(N,vec3(printSlope.x,1.,printSlope.y),.84*smoothstep(.001,.24,printSlope.z)));
  float shade=n(p*4.1);
  float land=n(p*1.53);

  vec2 uv=sandUV(p);
  float strength=sandWeight(p)*(1.-imprint);
  float trough=texture(bed,uv).r;
  vec2 e=vec2(.0032,0.);
  vec2 grad=vec2(texture(bed,uv-e.xy).r-texture(bed,uv+e.xy).r,
                 texture(bed,uv-e.yx).r-texture(bed,uv+e.yx).r);
  vec2 bump=(grad*vec2(1.95,2.17))*wind;
  float close=1.-smoothstep(.004,.014,length(fwidth(p)));
  vec2 fleck=vec2(n(p*233.)-.5,n(p*295.+.325)-.5);
  N=normalize(N+vec3(bump.x,0.,bump.y)*strength
    +vec3(fleck.x,0.,fleck.y)*(.085*close)+vec3(.016*g,0.,.021*grit));
  vec3 sun=normalize(vec3(-.46,.202,.88));
  float slope=dot(N,sun);
  float lit=smoothstep(-.23,.48,slope);
  vec2 toSun=wind*sun.xz;
  float ridge=texture(bed,uv+toSun*.014).r;
  float second=texture(bed,uv+toSun*.028).r;
  float lee=smoothstep(.09,.43,max(ridge,second-.17)-trough)*strength;
  float ambient=.60+.40*N.y;
  vec3 cool=vec3(.297,.171,.103);
  vec3 gold=vec3(.952,.66,.388);
  vec3 col=mix(cool,gold,lit*(1.-lee*.68));
  col*=ambient*(.944+.084*land+.068*shade+.031*grit+.19*slope);
  col*=1.+strength*.17*(trough-.48);
  float chips=pow(max(0.,fleck.x+fleck.y),6.)*close;
  col+=vec3(.40,.313,.195)*chips*lit;
  col+=vec3(.12,.091,.064)*pow(grain,23.)*lit*close;
  col*=mix(vec3(1.),vec3(.48,.42,.39),shadow*.86);
  float haze=1.-exp(-max(0.,distance-6.)*.063);
  float glint=exp(-abs(x-.43)*6.);
  vec3 dust=mix(vec3(.92,.64,.37),vec3(1.16,.858,.562),glint);
  col=mix(col,dust,haze);
  float cover=smoothstep(1.5,6.2,distance)*(1.-smoothstep(.18,.87,attack.x));
  vec3 lightMist=mix(vec3(.63,.39,.19),dust,glint);
  col=mix(col,col*air.x+lightMist*((1.-air.x)*.32+air.y*.91),cover);
  col+=lightMist*air.y*.19*(1.-cover)*(1.-attack.x);
  col+=vec3(.10,.075,.054)*glint*lit*smoothstep(4.,10.,distance)*(1.-smoothstep(11.,22.,distance));
  // The text sits in the lee of the foreground dune. As the camera pitches
  // down in the collapse, the ground catches the full raking light.
  float edge=sky/screen.y;
  float curve=(.802+.055*sin(x*8.+.6)+.035*land)*edge;
  float back=1.-smoothstep(curve-.12*edge,curve+.238*edge,y);
  float front=smoothstep(-1.13,-.18,(y*screen.y-bank)/band+.27*sin(x*4.7-.81));
  float illum=mix(.124,1.,max(front*.84,back));
  float reading=smoothstep(focusBand.x-.16,focusBand.x-.01,y)*
    (1.-smoothstep(focusBand.y,focusBand.y+.096,y));
  illum=max(illum,.91*focusBand.z*(1.-reading));
  illum=mix(illum,.78+.22*back,openView);
  illum=mix(illum,1.,smoothstep(.04,.55,attack.x));
  float center=1.-smoothstep(.12,.61,abs(x-.5));
  col*=illum;
  float plume=path.y*exp(-sq((p.x-seek.x)/1.28)-sq((distance-path.x)/1.61));
  col+=vec3(.276,.173,.085)*plume*(1.-attack.x)*(.52+lit);
  // A thin drift of airborne sand catches the light along exposed slopes.
  vec2 windward=wind*(p+groundOffset());
  vec2 drift=vec2(windward.x+time*.23,windward.y);
  float gust=n(drift*vec2(1.43,6.7)+land*.34);
  float spindrift=n(drift*vec2(4.2,61.)+vec2(time*.38,3.2*gust));
  float skim=smoothstep(.57,.96,gust)*(.39+.63*spindrift);
  col+=vec3(.155,.108,.064)*skim*illum*(.45+.55*lit)*(1.-attack.y)*(1.-haze);

  col+=vec3(.038,.026,.019)*(1.-illum);
  col*=1.-center*.21*(1.-illum);
  col=mix(col,col*vec3(.49,.41,.34),imprint);
  col+=vec3(.09,.057,.031)*max(0.,wave)*(.49+grain);
  col*=1.-.79*sq(x-.5)-.63*smoothstep(.887,1.02,y)*(1.-attack.x);
  if(rush>.5){
    float shadow=exp(-sq(p.x*.84)-sq((distance-path.x+.07)*1.64));
    col*=1.-.95*shadow*path.w;
    float inside=smoothstep(-.17,.24,distance-path.x)*smoothstep(.0,.22,attack.z);
    col=mix(col,vec3(.012,.006,.003),inside);
  }else if(path.w>0.){
    float slopeIn=length(q)-exposedRadius(q);
    col*=1.-path.w*.88*(1.-smoothstep(.005,.114,slopeIn));
  }
  if(slide.z>0.){
    vec2 dir=q/max(.001,length(q));
    float rim=length(q)-exposedRadius(q);
    float fall=slide.w*3.5+rim*9.;
    float chute=n(dir*11.+rim*.37);
    float grit=n(dir*111.+fall*.79+2.*n(q*9.));
    float transport=(1.-smoothstep(.0,.52,rim))*slide.z;
    float light=.54+.36*dot(dir,vec2(.46,-.88))+.21*chute;
    vec3 stream=vec3(.95,.666,.395)*light*(.71+.29*grit+.19*grain);
    col=mix(col,stream,transport*(.23+.41*chute));
    col*=1.-slide.z*(1.-smoothstep(.09,.65,rim))*.39;
  }
  col+=.016*grit;
  col=sandLight(col);
  if(climate==5){
    float stormGlow=exp(-sq((x-.5-storm.y)*4.5));
    float backlight=exp(-sq((x-.5-solar.x*sky/screen.x)*3.2));
    float drift=n(vec2(p.x*.77+time*.19,p.y*.16+.08*time));
    float exposure=(solar.z-1.)*.65+.38*(drift-.5);
    col*=1.+backlight*exposure*(.28+.72*lit);
    col+=vec3(.091,.013,.008)*solar.z*backlight*lit*smoothstep(1.6,9.,distance);
    col+=vec3(.51,.17,.19)*storm.x*stormGlow*(.21+.79*lit)*(.27+.73*(1.-smoothstep(.0,.94,y)));
    // The porous edge dries first. Keep liquid highlights inside the sole.
    float wet=smoothstep(.024,.34,imprint*(.76+.47*grain));
    float glint=pow(clamp(dot(N,normalize(vec3(-.27,1.,.28))),0.,1.),27.);
    vec3 stain=vec3(.35,.001,.014)+vec3(.52,.017,.019)*(.24+.76*grain);
    stain+=vec3(.86,.28,.26)*glint*(.32+.68*grain);
    col=mix(col,stain,wet);
    col+=vec3(.12,.012,.003)*smoothstep(.01,.26,printSlope.z);
  }
  if(climate==3){
    float silt=fbm(vec2(x*3.4+time*.37,y*13.+gust*.19));
    float depth=smoothstep(1.2,13.,distance);
    col=mix(col,vec3(.91,.57,.274)*illum*(.81+.32*silt),min(.91,depth*.84+skim*.17));
  }
  fragColor=vec4(col,1.);
}
`

const grainsVertex=projection+`
layout(location=0) in vec4 seed;
uniform vec4 track[32];
out float opacity, soft;
out vec3 color;
void main(){
  vec3 pos=vec3(0.);
  float diameter=0.;
  opacity=0.;
  soft=0.;
  color=vec3(1.,.797,.472);
  gl_Position=vec4(-3.,-3.,0.,1.);
  gl_PointSize=1.;
  if(motion<.5)return;
  if(seed.w>=0.){
    vec4 mark=blows[int(seed.w)];
    float drag=drags[int(seed.w)];
    float slip=step(mark.w,0.);
    drag=max(drag,.43*slip);
    float t=mark.z-.16*drag*seed.x;
    float end=.102+seed.y*.31;
    float first=end;
    end*=1.34;
    if(t<0.||t>end||attack.x>.12)return;
    float power=sqrt(abs(mark.w));
    float angle=6.2831853*seed.x;
    float bounce=max(0.,t-first);
    float flight=min(t,first)+bounce*.46;
    float r=(10.+seed.z*17.)*power+flight*(38.+162.*seed.z)*power;
    vec2 c=plane(mark.xy/screen);
    float unit=c.y*zoom/screen.y;
    vec2 p=c+unit*vec2(cos(angle)*r-t*t*(78.+156.*airFlow.y),sin(angle)*r);
    p.x+=unit*slip*walk.z*(mod(seed.w,2.)<.5?1.:-1.)*flight*88.;
    p-=unit*vec2(.91,.41)*drag*(51.*seed.x+t*94.);
    float h=1230.*(t<first?t*(first-t):bounce*(end-t))*power*unit*(1.-.52*drag);
    pos=vec3(p.x,h+heightAt(p),p.y);
    if(seed.z<.18){soft=1.; pos.y+=.017;}
    diameter=(.85+2.22*pow(seed.y,5.))*zoom;
    opacity=(.53+.46*seed.z)*(1.-smoothstep(.43,1.,t/end));
    color=mix(vec3(.56,.29,.097),vec3(1.,.84,.536),seed.z);
    if(soft>.5){
      pos.y+=unit*t*(52.+39.*seed.y);
      pos.x-=unit*t*(42.+125.*airFlow.y);
      diameter=zoom*(31.+t*162.);
      opacity*=.103;
      color=vec3(1.,.727,.429);
    }
    if(mark.w<0.)color*=vec3(1.,.82,.61);
  } else if(seed.w< -4.5){
    if(climate!=3||attack.x>.34)return;
    float z=.81+7.8*seed.y*seed.y;
    float gust=fract(seed.x-time*(.062+.025*seed.z));
    float h=seed.z*(.86+.49*sin(gust*8.+time*.74));
    pos=vec3((gust-.5)*z*4.,h,z);
    color=vec3(1.2,.84,.55);
    opacity=(.093+.44*smoothstep(2.,6.,z))*(1.-smoothstep(.05,.34,attack.x));
    diameter=clamp(3./z,.78,2.1);
    if(seed.y>.55 && seed.x<.42){
      soft=1.;
      diameter=120.;
      opacity*=.093;
    }
  } else if(seed.w< -3.5){
    // Short hops of windblown sand on the foreground ripple crests.
    if(attack.x>.01)return;
    float life=fract(seed.x+time*(.97+.93*seed.z));
    vec2 p=vec2((seed.y-.5)*3.9,1.04+seed.z*.96);
    p+=vec2(climate==3?-1.19:-.31,.11)*life;
    vec2 w=wind*p;
    float gust=n(vec2((w.x+time*.23)*1.43,w.y*6.7));
    float crest=texture(bed,sandUV(p)).r;
    float h=heightAt(p)+(crest-.5)*.022*sandWeight(p)+(.098+seek.z*.39)*life*(1.-life);
    pos=vec3(p.x,h,p.y);
    float gate=smoothstep(bank-band,bank-band*.5,(viewRig.w+(1.-h)/p.y)*screen.y);
    opacity=gate*life*(1.-life)*2.6*smoothstep(.42,.86,gust+seek.z*.57)*smoothstep(.14,.67,crest);
    diameter=.94+seed.z*.78;
  } else if(seed.w>=-2.){
    // Sample the front's actual past position. Ejected sand stays where it
    // was released instead of tracking a moving object like a billboard.
    float age=fract(seed.x+time*1.03);
    vec4 last=track[int(floor(age*31.))];
    if(last.y<.003)return;
    float signX=fract(seed.y*78.41)>.5?1.:-1.;
    float start=last.x+seed.y*.58-.18;
    float v=fract(seed.y*136.09);
    float gust=fract(seed.z*271.+18.);
    vec2 c=vec2(last.z+.087*sin(start*1.12)+signX*(.23+v*.65+.28*rush*path.w),start);
    float surge=pow(.5+.5*cos((18.-last.x)*2.32),3.);
    float duration=.36+seed.y*.61;
    float progress=age/duration;
    if(progress>1.)return;
    vec2 p=c+vec2(signX*age*(.34+v*1.68)-.82*age*age,age*(seed.z-.34)*1.86);
    float h=dune(c)+(.23+(.38+.27*surge)*progress*(1.-progress)*(1.78+gust*3.53))*last.y;
    if(v<.54 && rush<.5){
      // Loose sand peels off the shoulders, then follows the slip face.
      p=c+vec2(signX*(.22+progress*1.18),-.36-progress*.66);
      h=heightAt(p)+.012+progress*(1.-progress)*gust*.22;
    }
    pos=vec3(p.x,h,p.y);
    opacity=(1.-smoothstep(.51,1.,progress))*last.y*last.w;
    color=mix(vec3(.55,.28,.12),vec3(1.,.834,.527),v);
    diameter=clamp(6.7*(seed.y+.31)/max(1.,p.y),.86,3.2);
    if(seed.w< -1.){
      soft=1.;
      pos.y+=.09*age;
      diameter=clamp(screen.y*(.14+.64*progress)/max(1.,p.y),3.,110.);
      opacity*=(.10+.034*surge)*(1.-attack.y*(1.-rush*.66));
      color=mix(vec3(.329,.183,.09),vec3(1.03,.803,.56),sqrt(progress));
    }
  } else if(rush>.5){
    if(path.w<.015)return;
    // Grains carried over the lip separate in streams before falling.
    float t=fract(seed.z+time*(.89+seed.x*.46));
    float a=3.141593*seed.y;
    float grit=fract(87.*seed.x);
    float r=aperture(a)*(1.19+.27*t+.073*grit);
    pos=jaw(vec2(cos(a),sin(a))*r,.035-t*(.24+.44*seed.x));
    pos.y+=.52*grit*t-1.72*t*t;
    pos.x-=.29*t*t;
    opacity=path.w*(1.-t)*(.46+.54*sq(sin(a*35.)));
    diameter=(.94+2.23*grit)/max(.31,pos.z);
    color*=.46+.6*seed.x;
    if(grit<.26){
      soft=1.;
      diameter=clamp((49.+t*123.)/max(.26,pos.z),8.,129.);
      opacity*=.24;
      color=vec3(.87,.573,.318)*(.86+.22*sin(a));
    }
  } else if(slide.z>0.){
    float t=fract(seed.z+slide.w*(.93+seed.x*.68));
    float a=6.2831853*seed.y;
    vec2 dir=vec2(cos(a),sin(a));
    float ledge=exposedRadius(dir);
    float r=ledge+.56*(1.-t*t)-.26*t;
    vec2 p=dir*r+slide.xy;
    float drop=max(0.,ledge-r);
    float h=heightAt(slide.xy+dir*max(r,ledge))+.011+.04*seed.x-.24*drop-6.7*drop*drop;
    pos=vec3(p.x,h,p.y);
    float vein=n(dir*16.+slide.w*.49);
    opacity=slide.z*smoothstep(.03,.23,t)*(.5+.46*vein)*(1.-.45*t);
    diameter=(.82+2.1*seed.x)/max(.48,viewRig.z+.2);
    color*=.37+.54*seed.x;
    if(seed.x<.27){
      soft=1.;
      pos.y+=.114*seed.z;
      diameter=58.+seed.y*77.;
      opacity*=.146;
      color=vec3(.81,.539,.322)*(.53+.55*vein);
    }
  } else {
    if(path.w<.015)return;
    float t=fract(seed.z+time*(1.2+seed.x));
    float a=6.2831853*seed.y;
    float r=aperture(a)+.17-.36*t-.22*t*t;
    float h=.08+.16*seed.x*t-.64*t*t;
    pos=vec3(cos(a)*r,h,sin(a)*r);
    opacity=path.w*(1.-t*.54);
    diameter=(.57+1.75*seed.x)/max(.48,viewRig.z+.19);
    color*=.41+.64*seed.x;
  }
  gl_Position=camera(pos);
  gl_PointSize=clamp(diameter*pixelScale,.78,145.);
}
`
const grainsFragment=noise+`
in float opacity,soft;
in vec3 color;
void main(){
  float d=length(gl_PointCoord-.5);
  float falloff=mix(1.-smoothstep(.13,.51,d),exp(-18.*d*d),soft);
  if(soft>.5) {
    float billow=fbm(gl_PointCoord*4.8+time*.43);
    falloff*=clamp(billow*3.5-.76,0.,2.);
  }
  fragColor=vec4(sandLight(color),opacity*falloff);
}
`

// Once a bank breaks, sand clears its edge with horizontal velocity and
// falls under gravity. The thin sheets cast a shadow over the buried jaw.
const cascadeVertex=projection+`
layout(location=0) in vec2 uv;
out vec3 stream;
void main(){
  float a=uv.x*6.2831853;
  vec2 dir=vec2(cos(a),sin(a));
  float ledge=exposedRadius(dir);
  float speed=.48+.34*n(dir*5.5+slide.w*.54)+.18*n(dir*23.);
  float t=uv.y;
  float r=ledge*(1.014-speed*t*.91);
  vec2 p=slide.xy+dir*r;
  float h=heightAt(slide.xy+dir*ledge)+.006-.125*t-.65*t*t;
  stream=vec3(dir,t);
  gl_Position=camera(vec3(p.x,h,p.y));
}
`
const cascadeFragment=noise+`
in vec3 stream;
void main(){
  float t=stream.z;
  vec2 d=stream.xy;
  float chute=n(d*7.+slide.w*.39);
  float streak=n(d*36.+slide.w*.64+chute*2.);
  float fine=n(d*137.+streak*1.54);
  float u=t-slide.w*1.37;
  float grit=n(d*291.+u*42.);
  float veil=n(d*17.+u*4.+fine*.23);
  float thickness=.43*chute+.28*streak+.19*fine+.10*grit;
  float fall=1.-smoothstep(.03,.22+.87*thickness,t);
  float light=.56+.37*dot(d,vec2(.46,-.88))+.21*chute;
  vec3 dust=vec3(.94,.636,.36)*light*(.41+.38*veil+.29*grit+.18*fine);
  dust*=1.-.78*t;
  float opacity=smoothstep(.29,.79,thickness+.14*(1.-t))*fall;
  fragColor=vec4(sandLight(dust),opacity*smoothstep(.04,.37,path.w));
}
`

export const ground = [floorVertex,floorFragment]
export const grains = [grainsVertex,grainsFragment]
export const cascade = [cascadeVertex,cascadeFragment]
