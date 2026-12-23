import '../audio.js'
import SandRun from "../game.js"
import lunarColor from '../../assets/textures/lroc_color_poles_1k.jpg'
import { webgl, uniforms, smooth, mix, applyView } from './webgl.js'

import { Passage, DeathRotation, deaths, footfall, Tracks, applyPrints } from './motion.mjs'

const landscapes=[
  {id:'dawn',sky:'#45251d',glow:'#ffd497',sand:'#bc773b'},
  {id:'dusk',sky:'#421724',glow:'#ff7340',sand:'#a53920'},
  {id:'night',sky:'#030920',glow:'#779eca',sand:'#30476f'},
  {id:'storm',sky:'#34271d',glow:'#d9924c',sand:'#905531'},
  {id:'eclipse',sky:'#090917',glow:'#f9bc85',sand:'#624041'},
  {id:'blood',sky:'#150413',glow:'#ff281c',sand:'#21151e'}
]

// Canvas fallback. Project the same albedo onto two hemispheres once,
// so software rendering doesn't have to trace every sample every frame.
function moonDisc(map,companion){
  const disk=document.createElement('canvas')
  const size=disk.width=disk.height=companion?96:224
  const context=disk.getContext('2d')
  const pixels=context.createImageData(size,size)
  const tilt=companion?1.72:-.31
  const c=Math.cos(tilt),s=Math.sin(tilt)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=(x+.5)*2/size-1,b=(y+.5)*2/size-1
    const z2=1-a*a-b*b
    if(z2<=0)continue
    const z=Math.sqrt(z2)
    const u=.5+Math.atan2(c*a-s*b,z)/(Math.PI*2)+(companion ? .224 : 0)
    const v=.5+Math.asin(s*a+c*b)/Math.PI
    const index=4*(Math.floor(v*map.height)*map.width+Math.floor(u*map.width))
    const light=Math.max(0,(companion?-.74*a+.39*z:-.39*a+.9*z)-.22*b)
    const glow=map.data[index+1]*Math.min(1,2*light/(light+z))*(.93-.28*b)
    const i=4*(y*size+x)
    pixels.data[i]=1.07*glow
    pixels.data[i+1]=glow
    pixels.data[i+2]=.87*glow
    pixels.data[i+3]=255
  }
  context.putImageData(pixels,0,0)
  return disk
}

// Project a sequence of overlapping folds when 3D shaders are unavailable.
function paintThroat(ctx,w,h,params){
  const {x:advance,y:age,z:pull,w:close}=params.transit.value
  const blood=params.climate.value===5
  const alpha=smooth(age,.12,.32)
  const depth=advance-(params.rush.value?params.path.value.x:params.viewRig.value.z+.31*params.slide.value.z)
  ctx.save()
  ctx.globalAlpha=alpha
  ctx.fillStyle='#0f0704'
  ctx.fillRect(0,0,w,h)
  ctx.translate(w/2,h/2)
  ctx.rotate(params.roll.value)
  const sway=Math.sin(pull*Math.PI)
  for(let i=0;i<23;i++){
    const z=.37+i*.17+.17*age
    const d=z-depth
    if(d<.09) continue
    const r=h*.32/d
    const wave=Math.exp(-(((z-1.82-.87*close)/.28)**2))*Math.min(1,close*2)
    const x=r*.16*(Math.sin(z*4.3)-Math.sin(6*age)+sway)
    const y=r*.11*(Math.cos(z*5.7)-Math.sin(8*age)-sway)
    const grad=ctx.createRadialGradient(x,y,r*.48,x,y,r*1.22)
    grad.addColorStop(0,'#080403')
    grad.addColorStop(.45,'#27110a')
    grad.addColorStop(.79,blood?'#a30922':'#572a15')
    grad.addColorStop(.89,blood?'#ee2631':'#834623')
    grad.addColorStop(1,'#200d06')
    ctx.globalAlpha=alpha*(1-close*.93)
    ctx.fillStyle=grad
    ctx.beginPath()
    for(let j=0;j<150;j++){
      const a=j*Math.PI/75
      const radius=r*(1+.12*Math.sin(3*a+z*2)+.035*Math.sin(9*a+z)+.016*Math.cos(28*a-z*4))
      ctx.lineTo(x+radius*Math.cos(a)*(1-.34*wave),y+radius*Math.sin(a)*(1-.8*wave))
    }
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha=alpha
  const shade=ctx.createRadialGradient(0,0,0,0,0,h*.85)
  shade.addColorStop(0,'#070301')
  shade.addColorStop(.36,'#13070549')
  shade.addColorStop(1,'#0b0402bc')
  ctx.fillStyle=shade
  ctx.fillRect(-w-h,-w-h,2*(w+h),2*(w+h))
  ctx.restore()
}

// Share the eclipse and discharge timing with the GPU renderer.
function paintEclipse(ctx,w,s,params) {
  const solar=params.solar.value
  const storm=params.storm.value
  const x=.5*w+solar.x*s, y=(.43+solar.y)*s
  const r=.115*s, phase=solar.w
  ctx.save()
  const halo=ctx.createRadialGradient(x,y,r*.92,x,y,r*3.5)
  halo.addColorStop(0,'#ffeca2')
  halo.addColorStop(.13,'#ff5329')
  halo.addColorStop(.52,'#ec0b2077')
  halo.addColorStop(1,'#a0080b00')
  ctx.globalAlpha=Math.min(1,.86*solar.z)
  ctx.fillStyle=halo
  ctx.fillRect(0,0,w,s)
  ctx.globalAlpha=1
  ctx.beginPath()
  ctx.arc(x,y,r,0,2*Math.PI)
  ctx.fillStyle='#150413'
  ctx.fill()
  const sx=x+r*Math.cos(phase), sy=y+r*Math.sin(phase)
  const spot=ctx.createRadialGradient(sx,sy,0,sx,sy,r*.64)
  spot.addColorStop(0,'#fffddb')
  spot.addColorStop(.25,'#ff8b42b0')
  spot.addColorStop(1,'#ff3d1600')
  ctx.fillStyle=spot
  ctx.fillRect(x-r*2,y-r*2,r*4,r*4)
  const hit=(.5+storm.y)*w
  if(storm.x>0){
    const light=ctx.createRadialGradient(hit,.46*s,0,hit,.46*s,s)
    light.addColorStop(0,'#ffb3b8')
    light.addColorStop(1,'#ff1c5100')
    ctx.globalAlpha=.58*storm.x
    ctx.fillStyle=light
    ctx.fillRect(0,0,w,s)
  }
  if(storm.w>0){
    ctx.beginPath()
    ctx.lineWidth=1.6
    ctx.shadowColor='#ff566c'
    ctx.shadowBlur=9
    ctx.strokeStyle='#fff0ec'
    ctx.globalAlpha=storm.w
    const segments=Math.ceil(42*params.leader.value)
    for(let i=0;i<=segments;i++){
      const jitter=Math.sin(i*48.24+storm.z)+Math.cos(i*1.41+storm.z*3.)
      const px=hit+s*(.021*jitter+.14*(i/42-.5)*Math.sign(storm.y))
      const py=s*i*.68/42
      ctx.lineTo(px,py)
      if(i%11===6){
        const side=i%2?1:-1
        ctx.lineTo(px+side*.082*s,py+.043*s)
        ctx.lineTo(px+side*.061*s,py+.056*s)
        ctx.lineTo(px+side*.132*s,py+.104*s)
        ctx.moveTo(px,py)
      }
    }
    ctx.stroke()
  }
  ctx.restore()
}

// A small, independent rendering path for browsers with WebGL disabled.
function simple(canvas, params, redraw){
  const ctx=canvas.getContext('2d')
  const { screen, sky, bank, blows, zoom }=params
  const atlas=new Image()
  let primary,secondary
  atlas.onload=()=>{
    const surface=document.createElement('canvas')
    surface.width=atlas.width
    surface.height=atlas.height
    const context=surface.getContext('2d')
    context.drawImage(atlas,0,0)
    const map=context.getImageData(0,0,surface.width,surface.height)
    primary=moonDisc(map,false)
    secondary=moonDisc(map,true)
    redraw()
  }
  return {
    resize(){
      canvas.width=screen.value.x
      canvas.height=screen.value.y
    },
    paint(){
      const w=canvas.width,h=canvas.height, s=Math.min(h,sky.value)
      const age=params.transit.value.y
      if(age>=.32) return paintThroat(ctx,w,h,params)
      const bg=ctx.createLinearGradient(0,0,0,h)
      const world=landscapes[params.climate.value]
      const blood=world.id==='blood'
      bg.addColorStop(0,world.sky)
      bg.addColorStop(s*.63/h,world.glow)
      bg.addColorStop(s/h,'#281710')
      bg.addColorStop(Math.min(1,bank.value/h),world.sand)
      bg.addColorStop(1,'#2c1810')
      ctx.fillStyle=bg
      ctx.fillRect(0,0,w,h)
      if(blood)paintEclipse(ctx,w,s,params)
      else if(world.id==='night'){
        if(!atlas.src)atlas.src=lunarColor
        if(primary){
          ctx.save()
          ctx.globalCompositeOperation='lighter'
          ctx.globalAlpha=.8
          const r=s*(w<600 ? .13 : .18)
          ctx.drawImage(primary,w*.43-r,s*.55-r,2*r,2*r)
          ctx.drawImage(secondary,w*.59-r*.35,s*.35-r*.35,.7*r,.7*r)
          ctx.restore()
        }
      }else{
        ctx.fillStyle='#ffe6ad'
        ctx.beginPath()
        ctx.arc(w*.43,s*.50,s*.14,0,Math.PI*2)
        ctx.fill()
      }
      if(world.id==='eclipse'){
        ctx.fillStyle=world.sky
        ctx.beginPath()
        ctx.arc(w*.43,s*.50,s*.127,0,Math.PI*2)
        ctx.fill()
      }
      if(world.id==='storm'){
        ctx.fillStyle=world.sand+'bb'
        ctx.fillRect(0,0,w,s)
      }
      for(let i=0;i<36;i++){
        ctx.fillStyle=world.sand
        ctx.globalAlpha=1
        ctx.beginPath()
        for(let x=0;x<=w+8;x+=8){
          const y=(i<4?s*(.64+i*.065):bank.value-155+(i-4)*10)+Math.sin(x*.009+i*.6)*(i<4?s*.05:4)
          ctx.lineTo(x,y)
        }
        if(i<4){
          ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill()
          ctx.fillStyle='#100c0a'
          ctx.globalAlpha=.28+i*.19
          ctx.fill()
        }
        else {ctx.lineWidth=2;ctx.strokeStyle=blood?'#ef3b5429':'#ee9d4b22';ctx.stroke()}
      }
      if(blood && params.storm.value.x>0){
        const strike=(.5+params.storm.value.y)*w
        const reflection=ctx.createRadialGradient(strike,s*.69,0,strike,s*.69,s*1.8)
        reflection.addColorStop(0,'#fa5250')
        reflection.addColorStop(1,'#ff747500')
        ctx.globalAlpha=params.storm.value.x*.44
        ctx.fillStyle=reflection
        ctx.fillRect(0,s*.55,w,h)
        ctx.globalAlpha=1
      }
      const threat=params.path.value.y
      const slide=params.slide.value
      const rush=params.rush.value
      if(threat>.012 || params.attack.value.y>0 || slide.z>0){
        const {x:down,y:open,z:seal}=params.attack.value
        const distance=rush?params.path.value.x:Math.hypot(slide.y,params.viewRig.value.z+.31*slide.z)
        const radius=Math.max(1,params.path.value.z*h*(1.2+.47*seal)/Math.max(.61,distance))
        const x=w*.5+slide.x*slide.z*Math.min(h,w)*.67+params.seek.value.x*h/Math.max(2,params.path.value.x)
        const y=mix(s*.62+h/Math.max(3.,params.path.value.x),h*(.5+.15*rush*(1-seal)),down)
        ctx.save()
        ctx.translate(x,y)
        if(slide.z){
          ctx.rotate(params.roll.value)
          ctx.scale(1,Math.max(.62,params.viewRig.value.x))
          for(let i=0;i<250;i++){
            ctx.strokeStyle=i%3?'#ffbc72':'#361904'
            ctx.lineWidth=1+i%4
            ctx.globalAlpha=(.23+.13*Math.sin(i*19))*slide.z
            const angle=i*2.39996
            const a=radius*.94+h*.42*(1-(i*.061+slide.w*.95)%1)
            const b=a+h*(.04+.027*Math.sin(i))
            ctx.beginPath()
            ctx.moveTo(a*Math.cos(angle),a*Math.sin(angle))
            ctx.lineTo(b*Math.cos(angle),b*Math.sin(angle))
            ctx.stroke()
          }
          ctx.globalAlpha=1
        }
        if(rush){
          ctx.rotate(params.roll.value)
          ctx.beginPath()
          ctx.rect(-w*2,-h*5,w*4,h*(5.16+.9*seal))
          ctx.clip()
        }
        if(open>0){
          const mouth=ctx.createRadialGradient(0,0,0,0,0,radius)
          mouth.addColorStop(0,'#020100')
          mouth.addColorStop(.6,blood?'#8c0613':'#0a0502')
          mouth.addColorStop(.94,blood?'#ea1527':'#552508')
          mouth.addColorStop(1,'#1a0b03')
          ctx.fillStyle=mouth
          ctx.beginPath()
          ctx.arc(0,0,radius,0,Math.PI*2)
          ctx.fill()
          ctx.strokeStyle='#d8944a90'
          ctx.lineWidth=1
          ctx.beginPath()
          for(let i=0;i<320;i++){
            const a=i*.019635, inner=(.55+.27*Math.sin(i*78.211))*(1-.28*seal)
            ctx.moveTo(Math.cos(a)*radius*.94,Math.sin(a)*radius*.94)
            ctx.lineTo(Math.cos(a)*radius*inner,Math.sin(a)*radius*inner)
          }
          ctx.stroke()
        }
        ctx.fillStyle='#cf86388a'
        for(let i=0;i<36 && threat>.01;i++){
          ctx.beginPath()
          const u=(i+.5)/18-1
          ctx.arc(u*threat*s*.56+Math.sign(u)*radius*rush,(Math.sin(i*8)-.36)*s*.04*threat,s*.08*threat,0,Math.PI*2)
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.globalAlpha=1-params.attack.value.z
      const light=ctx.createLinearGradient(0,bank.value-115,0,h)
      light.addColorStop(0,'#ffb85400');light.addColorStop(.6,blood?'#ac152a24':'#ef98444b');light.addColorStop(1,'#08030060')
      ctx.fillStyle=light
      ctx.fillRect(0,bank.value-115,w,h)
      for(const [i,b] of blows.value.entries()){
        if(b.z<0||b.z>4) continue
        ctx.lineWidth=3
        ctx.globalAlpha=(1-b.z/4)*(1-params.attack.value.z)
        ctx.strokeStyle=blood?'#ff4040':'#f2b371'
        ctx.fillStyle=blood?'#ae001e':'#2a130c'
        const r=zoom.value*27*Math.sqrt(Math.abs(b.w))
        ctx.beginPath()
        const drag=params.drags.value[i]*smooth(b.z,0,.24)
        ctx.ellipse(b.x-.6*r*drag,b.y+.18*r*drag,r*(1+.72*drag),r*.38,-.3,0,Math.PI*2)
        ctx.fill()
        ctx.stroke()
        if(b.z<.6 && params.motion.value){
          ctx.globalAlpha=.8-b.z
          ctx.fillStyle=world.glow
          for(let i=0;i<30;i++){
            const d=r*(1+b.z*3)*(1+.23*Math.sin(i*18))
            ctx.fillRect(b.x+Math.cos(i)*d-r*drag*i/20,b.y+Math.sin(i)*d*.45-30*b.z*(.6-b.z),1.5,1.5)
          }
        }
      }
      ctx.globalAlpha=1
      if(age>.12) paintThroat(ctx,w,h,params)
    }
  }
}

class SandWorld {
  static footfall=footfall
  static deaths=deaths
  static DeathRotation=DeathRotation
  static landscapes=landscapes.filter(world=>world.id!=='blood')

  constructor(canvas) {
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)')
    this.params=uniforms()
    const redraw=()=>this.draw(this.lastNow||0,this.clock,this.target,true)
    this.engine=webgl(canvas,this.params,redraw) || simple(canvas,this.params,redraw)
    if(this.engine.slow==null)canvas.dataset.renderer='canvas'
    this.baseSky=1
    this.reset()
    const height=document.getElementById('sky-height')
    const action=document.querySelector('.action-line')
    const field=document.getElementById('field')
    const foot=document.querySelector('footer')
    const resize=()=>{
      const bounds=canvas.getBoundingClientRect()
      const {width:w,height:h}=bounds
      if(w<1 || h<1) return
      const top=action.getBoundingClientRect().bottom-bounds.top
      const bottom=foot.getBoundingClientRect().top-bounds.top
      const u=this.params
      const text=field.getBoundingClientRect()
      u.focusBand.value.x=(text.top-bounds.top)/h
      u.focusBand.value.y=(text.bottom-bounds.top)/h
      u.screen.value.set(w,h)
      this.baseSky=Math.max(1,height.offsetHeight)
      u.sky.value=this.baseSky
      u.bank.value=(top+bottom)*.5
      u.band.value=Math.max(38,(bottom-top)*.66)
      u.zoom.value=Math.max(.48,Math.min(1.5,w/930,(bottom-top)/124))
      this.engine.resize()
      this.draw(this.lastNow||0,this.clock||0,this.target||0,true)
    }
    const ro=new ResizeObserver(resize)
    for(const el of [height,canvas,foot,field,document.querySelector('.course')])ro.observe(el)
    this.resizeObserver=ro
    this.reduced.addEventListener('change',resize)
  }

  setLandscape(id){
    const index=Math.max(0,landscapes.findIndex(item=>item.id===id))
    this.params.climate.value=index
    this.landscape=landscapes[index]
    this.fresh=true
    return this.landscape
  }

  reset(){
    this.tracks??=new Tracks()
    this.tracks.reset()
    this.reaction='calm'
    this.params.focusBand.value.z=0
    this.passage??=new Passage()
    this.passage.reset()
    this.nextSample=0
    this.loss=null
    for(const p of this.params.track.value)p.set(18,0,0,0)
    this.previous=-100
    this.clock=0
    this.target=0
    this.params.danger.value=0
    this.params.heartbeat.value=0
    this.params.attack.value.set(0,0,0)
    this.params.transit.value.set(0,-1,0,0)
    this.params.sky.value=this.baseSky
    this.fresh=true
  }

  strike(key,clock,correct,hit,stealth=false) {
    const step=this.tracks.strike(key,clock,correct,hit,stealth)
    this.fresh=true
    return step
  }

  collapse(now,elapsed,clock,id){
    this.loss=this.passage.collapse(elapsed/1000,id)
    this.draw(now,clock+elapsed,1,true)
  }

  draw(now,clock,target,forceRedraw=false){
    this.clock=clock
    this.lastNow=now
    this.target=target
    const u=this.params
    const dt=now-this.previous
    const moving=!this.reduced.matches
    const focus=u.focusBand.value
    const exposure=this.immersive?1:this.playing?.53:0
    const age=clock-this.tracks.last
    const interval=this.engine.slow?74:!moving?100:age<1400||target>.2?12:32
    if(!forceRedraw && !this.fresh && dt<interval) return
    if(!forceRedraw && !moving && age>4500 && this.previous>=0 && focus.z===exposure && Math.abs(u.danger.value-target)<.01) return
    this.fresh=false
    this.previous=now
    u.motion.value=moving?1:0
    focus.z=moving?mix(focus.z,exposure,1-Math.exp(-7*Math.max(0,dt/1000))):exposure
    if(moving) u.time.value+=Math.min(.08,Math.max(0,dt/1000))
    u.danger.value+=(target-u.danger.value)*(1-Math.exp(-Math.max(0,dt)/(target>u.danger.value?134:330)))
    u.flash.value=age<260&&moving?Math.exp(-age*.018):0
    applyPrints(u,this.tracks.project(u,clock,!moving))
    const seconds=Math.min(.1,Math.max(0,dt/1000))
    if(!this.loss) this.passage.update(seconds,target,this.reaction)
    applyView(u,this.loss,this.passage,now)
    const {position,force,activity}=this.passage
    const track=u.track.value
    if(now-this.nextSample>1000) this.nextSample=now
    while(now>=this.nextSample){
      track.unshift(track.pop().set(position,force,u.seek.value.x,activity))
      this.nextSample+=31.25
    }
    this.engine.paint()
  }
}

window.SandRun=SandRun
window.SandWorld=SandWorld
