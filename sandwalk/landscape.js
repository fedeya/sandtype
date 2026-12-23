import { webgl, uniforms, smooth, applyView } from '../src/scene/webgl.js'
import { applyPrints } from '../src/scene/motion.mjs'
import { refuge } from './refuge.js'
import { flat } from './simple.js'

export function landscape(canvas){
  const u=uniforms()
  u.climate.value=2
  u.openView.value=1
  let dirty=true
  const renderer=webgl(canvas,u,()=>{dirty=true},refuge)
  if(!renderer)return flat(canvas)
  const {sky:skyU,slow}=renderer
  let width,height,last=-Infinity,tracked=-Infinity,latest=null,lastFoot=null
  function resize(){
    width=canvas.clientWidth
    height=canvas.clientHeight
    if(!width||!height) return
    u.screen.value.set(width,height)
    renderer.resize()
    u.sky.value=height*.95
    const view=Math.max(1.55*height,width)
    const crop=1-smooth(width/height,.5,1.55)
    skyU.screen.value.set(view*3,height*3)
    skyU.sky.value=height*3*(.95-.18*crop)
    skyU.framing.value.set(width/view,.5-.054*crop)
    u.bank.value=.855*height
    u.band.value=.23*height
    u.zoom.value=Math.max(.54,Math.min(1.8,height/586))
    dirty=true
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  return function draw({now,run,trail,loss,reduced,idle}){
    const {position,force,bearing,activity}=trail
    const foot=run.strikes[0]
    const fresh=run!==latest || foot!==lastFoot
    if(!dirty && !fresh && now-last<(loss?13:idle||reduced?75:slow?40:13)) return
    latest=run
    lastFoot=foot
    last=now
    dirty=false
    u.time.value=reduced?0:now*.001
    u.danger.value=run.danger
    u.motion.value=reduced?0:1
    const side=foot?.side||1
    const view=applyView(u,loss,trail,now,{
      age:foot?run.time-foot.start:2000,side
    })
    const marks=run.project(width,height,view)
    u.stride.value.set(marks[0],marks[1])
    applyPrints(u,marks)
    if(fresh&&run.steps===0) for(const a of u.track.value)a.set(18,0,0,0)
    if(now-tracked>1200) tracked=now
    while(tracked<=now){
      u.track.value.unshift(u.track.value.pop().set(position,force,bearing*position,activity))
      tracked+=31.25
    }
    renderer.paint()
  }
}
