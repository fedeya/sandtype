// The layouts below mirror the @repr(C) outputs in blood/walk.blood and
// blood/worm.blood. Copy the results before the next synchronous call.
import bridge from '../blood.cjs'
const { wasm, input, output, data, result, reactions } = bridge

export const deaths = [
  {id:'rush'},
  {id:'slide'},
  {id:'sink'}
].map((scene,index)=>{
  wasm.st_cues(output,index)
  const [contact,entry,pull,fade,black,end]=result
  wasm.st_sound_times(output,result.length,index)
  const [fadeStart,silence,hit]=result
  const [row,brush,seal,shut,intake,draw,second,tail,speed,pressure,rate,side]=result.subarray(9)
  const sound={fadeStart,silence,hit,filterTimes:result.slice(3,9),row,brush,seal,shut,
    intake,draw,second,tail,speed,pressure,rate,side}
  return {...scene,index,sound,contact,entry,pull,fade,black,end,darkness:ms=>wasm.st_darkness(index,ms),
    sequence(ms,reduced=false,walking=false){
      wasm.st_sequence(output,result.length,index,ms,reduced,walking)
      return {blackout:result[0],hud:result[1],draw:!!result[2],done:!!result[3]}
    }
  }
})

export class DeathRotation {
  constructor(lastId,random=Math.random){
    this.random=random
    this.slot=bridge.state(wasm.st_deck_size())
    this.slot.engine.st_deck(this.slot.ptr,deaths.findIndex(d=>d.id===lastId))
  }

  next(){
    const {engine,ptr}=this.slot
    return deaths[engine.st_next(ptr,this.random())]
  }
}

export class Passage {
  constructor(){
    this.slot=bridge.state(wasm.st_passage_size(),17)
    this.state=this.slot.values
    this.reset()
  }

  reset(){ this.slot.engine.st_reset(this.slot.ptr) }

  get position(){ return this.state[0] }
  set position(v){ this.state[0]=v }
  get force(){ return this.state[1] }
  set force(v){ this.state[1]=v }
  get peak(){ return this.state[2] }
  get bearing(){ return this.state[3] }
  set bearing(v){ this.state[3]=v }
  get activity(){ return this.state[4] }
  set activity(v){ this.state[4]=v }

  update(dt,threat,reaction=threat?'probe':'calm'){
    this.slot.engine.st_follow(this.slot.ptr,dt,threat,reactions.indexOf(reaction))
  }

  cross(ms,run){
    this.slot.engine.st_cross_follow(this.slot.ptr,ms,run.passing,run.sweep,run.heat,reactions.indexOf(run.reaction))
  }

  collapse(t,id='sink'){
    const {engine,ptr,output,result}=this.slot
    const scene=deaths.findIndex(d=>d.id===id)
    engine.st_collapse(ptr,output,t,scene)
    const [down,open,plunge,pitch,height,radius,seal,roll,rush,breach,elapsed,dx,dz,advance,age,pull,close]=result
    return {scene,down,open,plunge,pitch,height,radius,seal,roll,rush,breach,elapsed,dx,dz,advance,age,pull,close}
  }
}

function readGait(offset,result=bridge.result){
  const [drag,quick,rest,stride,weight,duration]=result.subarray(offset)
  return {drag,quick,rest,stride,weight,duration}
}

export function sandStep(gap,space){
  wasm.st_gait(output,gap,space)
  return readGait(0)
}

export function footfall(previous,key,clock,correct,hit,stealth){
  wasm.st_step(output,key.toLowerCase().codePointAt(0),clock,correct,hit,stealth,
    previous?previous.index+1:0,previous?.stamp??0,previous?.distance??0)
  return readStep(result)
}

function readStep(result){
  const [x,y,stamp,strength,index,stride,distance,duration,pan,side,sliding]=result
  return {x,y,stamp,strength,index,stride,distance,duration,pan,side,gait:sliding?readGait(11,result):null}
}

export function travelAt(steps,clock,reduced){
  if(!steps.length)return 0
  if(steps.length*3>data.length)throw new RangeError('Demasiadas huellas activas')
  let n=0
  for(const step of steps){
    data[n++]=step.stamp
    data[n++]=step.duration
    data[n++]=step.stride
  }
  return wasm.st_travel(input,n,steps[0].distance,clock,reduced)
}

export function footprint(step,travel){
  wasm.st_print(output,step.distance,step.side,step.x,step.y,travel)
  return {x:result[0],z:result[1],side:result[2]}
}

export function keyboard(key){
  wasm.st_keyboard(output,key.toLowerCase().codePointAt(0))
  return [result[0],result[1]]
}

export class Tracks {
  slot=bridge.state(wasm.st_tracks_size(),63)
  reset(){
    this.slot.engine.st_clear_tracks(this.slot.ptr)
    this.last=-5000
  }
  strike(key,clock,correct,hit,stealth){
    const {engine,ptr,output,result}=this.slot
    engine.st_strike(ptr,output,key.toLowerCase().codePointAt(0),clock,correct,hit,stealth)
    this.last=clock
    return readStep(result)
  }
  project(u,clock,reduced){
    const {engine,ptr,output,result}=this.slot
    const {x:w,y:h}=u.screen.value
    engine.st_project(ptr,output,result.length,clock,reduced,w,h,u.sky.value,u.bank.value,u.band.value,u.zoom.value)
    return result
  }
}

export function applyPrints(u,stream){
  u.walk.value.set(stream[0],stream[1],stream[2])
  for(let i=0;i<u.blows.value.length;i++){
    const j=3+i*5, point=u.blows.value[i]
    if(stream[j+2]<0){
      point.z=-1
      u.drags.value[i]=0
      continue
    }
    point.set(stream[j],stream[j+1],stream[j+2],stream[j+3])
    u.drags.value[i]=stream[j+4]
  }
}
