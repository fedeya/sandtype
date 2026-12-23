import {noise} from './atmosphere.js'

// The head has its own local space inside jaw(). Project only the small
// bounding rectangle. The actual sculpted surface writes perspective depth.
const vertex=noise+`
layout(location=0) in vec2 uv;
uniform vec3 relicPos;
flat out vec3 center;
out vec2 planeXY;
void main(){
  vec4 clip=camera(jaw(relicPos.xy,relicPos.z));
  center=vec3(clip.x*aspect()*.5,clip.y*.5,clip.w);
  planeXY=(center.xy+(uv-.5)*.425)/max(.05,center.z);
  gl_Position=vec4(planeXY*2./vec2(aspect(),1.),0.,1.);
}
`

const fragment=noise+`
flat in vec3 center;
in vec2 planeXY;
uniform vec4 relicPose;
float oval(vec3 p,vec3 scale){
  vec3 q=p/scale;
  return (length(q)-1.)*min(scale.x,min(scale.y,scale.z));
}
float joinS(float a,float b,float k){
  float h=max(k-abs(a-b),0.)/k;
  return min(a,b)-h*h*.25*k;
}
float carve(float body,float tool,float k){return -joinS(-body,tool,k);}

// A hand-built caricature. All surfaces, including the features under
// the beard, live in the same coordinate system. No photograph or decal.
float beardField(vec3 p) {
  vec3 q=p-vec3(0.,-.584,.162);
  q.z+=.27*q.y;
  q.x*=1.-.16*q.y;
  float beard=oval(q,vec3(.591,.529,.572));
  beard=joinS(beard,oval(p-vec3(.436,-.365,.087),vec3(.199,.412,.414)),.14);
  beard=joinS(beard,oval(p-vec3(0.,-.849,.336),vec3(.401,.266,.377)),.11);
  // One continuous beard from the upper lip to the jaw.
  return joinS(beard,oval(p-vec3(0.,-.435,.458),vec3(.396,.265,.243)),.148);
}
float head(vec3 point){
  vec3 p=point;
  p.x=abs(p.x);
  float d=oval(p-vec3(0.,.353,-.058),vec3(.663,.714,.721));
  d=joinS(d,oval(p-vec3(0.,-.045,.098),vec3(.585,.692,.546)),.177);
  vec3 ear=p-vec3(.647,.068,-.043);
  ear.x-=ear.y*.166;
  d=joinS(d,oval(ear,vec3(.125,.224,.132)),.052);
  d=carve(d,oval(ear-vec3(.036,.006,.099),vec3(.069,.143,.064)),.024);
  d=joinS(d,beardField(p),.054);
  if(p.z<.22 || p.y<-.65)return d;
  d=joinS(d,oval(p-vec3(.319,-.018,.454),vec3(.24,.194,.146)),.09);
  vec3 brow=p-vec3(.244,.352,.549);
  brow.y+=1.15*sq(brow.x);
  d=joinS(d,oval(brow,vec3(.234,.084,.097)),.077);
  vec3 eye=p-vec3(.25,.212,.612);
  d=carve(d,oval(eye,vec3(.199,.122,.107)),.068);
  d=joinS(d,oval(eye+vec3(0.,.008,.097),vec3(.149,.098,.093)),.041);
  // Taper the bridge into a single soft tip with understated nostril wings.
  vec3 nose=p-vec3(0.,.054,.635);
  nose.z+=.26*nose.y;
  d=joinS(d,oval(nose,vec3(.103,.236,.105)),.10);
  d=joinS(d,oval(p-vec3(0.,-.105,.720),vec3(.122,.100,.109)),.073);
  d=joinS(d,oval(p-vec3(.084,-.127,.693),vec3(.077,.070,.079)),.052);
  return d;
}
vec3 rotateHead(vec3 p){
  p.xy=turn(relicPose.z+roll)*p.xy;
  p.yz=turn(relicPose.y)*p.yz;
  p.xz=turn(relicPose.x)*p.xz;
  return p;
}
void main(){
  float scale=.142*min(1.,.68+.55*aspect());
  vec3 ray=normalize(vec3(planeXY,-1.));
  vec3 origin=rotateHead(vec3(-center.xy,center.z)/scale);
  vec3 dir=rotateHead(ray);
  float projection=-dot(origin,dir);
  float h=1.61-dot(origin,origin)+projection*projection;
  if(h<=0.)discard;
  float distance=projection-sqrt(h);
  vec3 p;
  float d=1.;
  for(int i=0;i<62;i++){
    p=origin+dir*distance;
    d=head(p);
    if(d<.0018 || distance>projection+.98)break;
    distance+=d*.85;
  }
  if(d>.003)discard;
  gl_FragDepth=1.-.006/(-distance*scale*ray.z);
  vec2 e=vec2(.002,0.);
  vec3 N=normalize(vec3(head(p+e.xyy)-head(p-e.xyy),head(p+e.yxy)-head(p-e.yxy),head(p+e.yyx)-head(p-e.yyx)));
  float ao=clamp(.16+head(p+.17*N)*5.3,0.,1.);
  vec2 q=vec2(abs(p.x),p.y);
  float face=smoothstep(.20,.49,p.z);
  vec2 grainUV=vec2(atan(p.x,p.z),p.y);
  float wash=fbm(grainUV*9.);
  float grain=n(grainUV*178.);
  vec3 paint=vec3(.79,.493,.322)*(.928+.13*wash);
  float cheek=length((q-vec2(.361,-.038))*vec2(.83,1.38));
  paint=mix(paint,vec3(.83,.28,.171),face*.38*(1.-smoothstep(.03,.215,cheek)));

  // Closed eyelids with a soft crease and a still, level brow.
  float u=(q.x-.254)/.151;
  float arc=max(0.,1.-u*u);
  float dy=q.y-.205+.008*u;
  float eyeMask=face*(1.-smoothstep(.81,1.05,abs(u)));
  float lid=abs(dy+.025*arc);
  paint=mix(paint,vec3(.52,.25,.17),eyeMask*.49*(1.-smoothstep(.012,.079,lid)));
  paint=mix(paint,vec3(.12,.058,.045),eyeMask*(1.-smoothstep(.004,.015,lid)));
  paint=mix(paint,vec3(.39,.17,.12),eyeMask*.42*(1.-smoothstep(.002,.013,abs(dy-.043*arc))));
  float brow=q.y-.352+.041*u*u+.014*u;
  float stroke=1.-smoothstep(.025,.048,abs(brow)+.021*abs(u)+.012*(grain-.5));
  paint=mix(paint,vec3(.081,.043,.039),face*stroke*(1.-smoothstep(1.04,1.33,abs(u))));
  float nostril=length((q-vec2(.081,-.165))*vec2(.65,1.65));
  paint=mix(paint,vec3(.31,.103,.057),face*.67*(1.-smoothstep(.012,.029,nostril)));

  // Rounded beard volume with broken, brush-like locks and grey tips.
  vec2 curl=grainUV*vec2(34.,17.);
  curl.x+=2.4*sin(curl.y+wash*6.);
  float lock=n(curl+3.*wash)*.62+.38*n(curl*2.9);
  float boundary=-.183-.066*smoothstep(.065,.33,q.x)+.30*smoothstep(.29,.60,q.x);
  boundary-=.029*exp(-sq(q.x/.032));
  float hairs=(lock-.5)*.054+.036*(grain-.5);
  float beard=1.-smoothstep(boundary-.039+hairs,boundary+.012+hairs,p.y);
  beard*=1.-smoothstep(.57,.66,q.x)*smoothstep(-.23,-.062,p.y);
  beard=max(beard,1.-smoothstep(-.035,.029,p.y+.39-hairs));
  float whisker=smoothstep(.53,.86,lock)*(.26+.74*grain);
  vec3 hair=vec3(.053,.042,.052)+vec3(.072,.063,.059)*lock;
  hair+=vec3(.24,.21,.206)*whisker*(.42+.8*wash);
  paint=mix(paint,hair,beard);
  float mouth=face*(1.-smoothstep(.144,.202,q.x));
  float seam=p.y+.448-.009*smoothstep(.04,.21,q.x);
  paint=mix(paint,vec3(.55,.272,.186),mouth*(1.-smoothstep(.02,.05,abs(seam+.017))));
  paint=mix(paint,vec3(.117,.049,.043),mouth*(1.-smoothstep(.004,.017,abs(seam-.004))));

  vec3 light=rotateHead(normalize(vec3(-.46,.78,.7)));
  float key=dot(N,light);
  float band=.30+.16*smoothstep(-.44,-.24,key)+.29*smoothstep(-.06,.32,key)+.22*smoothstep(.48,.78,key);
  float rim=1.-clamp(dot(N,-dir),0.,1.);
  vec3 rgb=paint*mix(vec3(.97,.51,.47),vec3(1.04,1.,.99),band)*band;
  rgb+=vec3(.36,.199,.097)*smoothstep(.89,.97,dot(N,normalize(light-dir)))*(1.-beard)*smoothstep(.41,.74,p.y);
  rgb*=.71+.29*ao;
  rgb*=.94+.11*grain;
  rgb+=vec3(.91,.119,.045)*smoothstep(.28,.85,rim)*(.53+.38*max(0.,N.x))*(.6+.4*grain);
  rgb*=1.-.74*smoothstep(.79,.96,rim);
  fragColor=vec4(rgb*relicPose.w,1.);
}
`
export const relic=[vertex,fragment]
