import '../arena.js'
import { Passage, deaths } from '../escena/movimiento.mjs'
import { Crossing, GOAL } from './travesia.mjs'
import { landscape } from './paisaje.js'

const $=id=>document.getElementById(id)
const root=$('walk')
const draw=landscape(root.querySelector('canvas'))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const audio=new window.DesertAudio(true)
const death=deaths.find(s=>s.id==='rush')
const touch=matchMedia('(pointer:coarse)')
let run,trail,phase,clock,previous,loss,drawTime=0,lastNoise=0,heldPointer
let record=Infinity
try{ record=Number(localStorage.getItem('sandwalk.best24'))||Infinity }catch{}

function setPhase(next){
  root.dataset.phase=phase=next
  $('panel').hidden=!['pause','help','caught','safe'].includes(next)
  for(const button of root.querySelectorAll('[data-foot]')) button.disabled=next!=='ready'
  $('sound').disabled=$('help').disabled=$('pause').disabled=!['ready','play'].includes(next)
}
function reset(){
  audio.stop()
  if(trail)trail.reset()
  else trail=new Passage()
  if(run)run.reset()
  else run=new Crossing()
  clock=lastNoise=0
  loss=null
  heldPointer=null
  $('shadow').style.opacity=0
  $('live').textContent=''
  setPhase('ready')
  previous=performance.now()
}
function panel(next){
  const done=next==='caught'||next==='safe'
  const seconds=(run.time/1000).toFixed(1).replace('.',',')+' s'
  let best=false
  if(next==='safe' && run.time<record){
    best=true
    record=run.time
    try{localStorage.setItem('sandwalk.best24',String(record))}catch{}
  }
  const controls=touch.matches?'Tocá a izquierda y derecha para alternar los pies.':'Alterná A y D para caminar.'
  $('heading').textContent={caught:'Te oyó',safe:'A salvo',pause:'En pausa',help:'Cómo cruzar'}[next]
  $('detail').textContent=done ? next==='safe'?'Llegaste a la roca. El gusano perdió tu rastro.':run.cause:
    controls+' Mantené para arrastrar el pie.\nVariá las pausas entre pasos. Si la arena se levanta, quedate quieto hasta que pase.'
  $('stats').textContent=next==='help'?'La luz marca el refugio a '+GOAL+' m':
    [Math.floor(run.distance)+' / '+GOAL+' m',run.steps+' pasos',seconds,best?'Mejor tiempo':''].filter(Boolean).join('  ·  ')
  $('continue').textContent=done?'Otra vez':next==='help'?'Entendido':'Seguir'
  $('reset').hidden=next!=='pause'
  run.up()
  heldPointer=null
  audio.stop()
  setPhase(next)
  $('continue').focus({preventScroll:true})
  $('live').textContent=$('heading').textContent+'. '+$('detail').textContent
}
function resume(){
  if(phase!=='pause')return reset()
  audio.unlock()
  previous=performance.now()
  setPhase('play')
}
function togglePause(){
  if(phase==='play')panel('pause')
  else if(phase==='ready')panel('help')
  else if(phase==='attack')panel('caught')
  else resume()
}
function toggleSound(){
  audio.enabled=!audio.enabled
  if(!audio.enabled)audio.stop()
  else{
    audio.unlock()
    if(phase==='ready')audio.testSound()
  }
  $('sound').classList.toggle('off',!audio.enabled)
  $('sound').setAttribute('aria-label',audio.enabled?'Silenciar':'Activar sonido')
}
function startAttack(){
  setPhase('attack')
  clock=0
  run.up()
  if(reduced.matches)audio.finish(false)
  else audio.attack(death)
}
function step(side){
  if(phase!=='ready' && phase!=='play')return
  const now=performance.now()
  if(phase==='ready'){
    audio.unlock()
    previous=now
    setPhase('play')
  }
  advance(now)
  if(phase!=='play')return
  const mark=run.down(side)
  if(!mark)return
  const {quick,rest,slip}=mark
  const pan=side*.32
  const gait={quick,rest,weight:slip?1.15:1-.21*quick,drag:slip?.71:.06}
  audio.key(!slip,false,{mode:'stealth'},side<0?'a':'d',{side,pan,gait})
  if(run.outcome==='caught') startAttack()
}
function release(side){
  if(phase!=='play')return
  advance(performance.now())
  run.up(side)
}
function sound(){
  if(!audio.enabled||!audio.master)return
  const {held,time}=run
  const pan=Math.max(-.35,Math.min(.35,trail.bearing))
  audio.ambience(time,run.danger,run.reaction,pan,'night',trail.position)
  if(held && held.drag>.002 && held.drag<1){
    const t=held.drag
    audio.displace(audio.ctx.currentTime,held.side*(.26+.43*t),.66*Math.sin(t*Math.PI),true)
    if(!held.swept){
      held.swept=true
      audio.sample(audio.scuffs[held.side<0?3:6],.79,.43,[held.side*.19,held.side*.72])
    }
  }
  if(run.passing>.16 && !run.passed){
    run.passed=true
    audio.sample(audio.bellows[2],.76,.58,[-.88,.95],0,audio.distant)
    audio.sample(audio.slides[0],.71,.44,[-.89,.98],.44)
    $('live').textContent='El gusano cruza. Quedate quieto.'
  }
  if(run.heat>.49 && time-lastNoise>1550){
    lastNoise=time
    audio.sample(audio.slides[2],.85,.47,pan)
  }
}
function advance(now){
  const elapsed=Math.max(0,now-previous)
  previous=now
  if(phase==='play'){
    let left=elapsed
    while(left>0 && !run.outcome){
      const dt=Math.min(left,40)
      run.tick(dt)
      trail.cross(dt,run)
      left-=dt
    }
    if(run.outcome==='safe'){
      panel('safe')
      audio.unlock()
      audio.finish(true)
    }
  }else if(phase==='attack'){
    clock+=elapsed
    const cue=death.sequence(clock,reduced.matches,true)
    if(cue.draw)loss=trail.collapse(clock/1000,death.id)
    $('shadow').style.opacity=cue.blackout
    if(cue.done)panel('caught')
  }
  if(['play','ready','attack'].includes(phase))drawTime+=elapsed
}

function frame(now){
  advance(Math.max(performance.now(),now))
  if(phase==='play')sound()
  if(phase!=='attack'||clock<death.black) draw({
    now:drawTime,run,trail,loss,reduced:reduced.matches,idle:phase!=='play'&&phase!=='attack'
  })
  requestAnimationFrame(frame)
}

$('sound').onclick=toggleSound
$('pause').onclick=$('help').onclick=togglePause
$('continue').onclick=resume
$('reset').onclick=reset
const keys={KeyA:-1,KeyD:1,ArrowLeft:-1,ArrowRight:1}
window.addEventListener('keydown',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey)return
  const side=keys[event.code]
  if(side){
    event.preventDefault()
    if(!event.repeat)step(side)
    return
  }
  if(event.repeat)return
  if(event.key==='Escape'){event.preventDefault();togglePause()}
  else if(event.code==='KeyM' && (phase==='play'||phase==='ready')) toggleSound()
  else if(event.key==='Enter'&&phase==='attack')panel('caught')
  else if(event.code==='Space' && (phase==='caught'||phase==='safe')){
    event.preventDefault();reset()
  }
})
window.addEventListener('keyup',e=>{if(keys[e.code])release(keys[e.code])})
root.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('nav,#panel'))return
  if(phase==='attack'){panel('caught');return}
  if(phase!=='play'&&phase!=='ready')return
  const rect=root.getBoundingClientRect()
  const side=Number(e.target.closest('[data-foot]')?.dataset.foot) || (e.clientX<rect.x+rect.width/2?-1:1)
  e.preventDefault()
  root.setPointerCapture(e.pointerId)
  heldPointer={id:e.pointerId,side}
  step(side)
})
function lift(e){
  if(e.pointerId===heldPointer?.id){
    release(heldPointer.side)
    heldPointer=null
  }
}
root.addEventListener('pointerup',lift)
root.addEventListener('pointercancel',lift)
root.addEventListener('lostpointercapture',lift)
for(const button of root.querySelectorAll('[data-foot]')){
  button.onclick=e=>{if(!e.detail){const side=Number(button.dataset.foot);step(side);release(side)}}
}
function suspend(){
  if(phase==='play')panel('pause')
  else if(phase==='attack')panel('caught')
  else audio.stop()
}
window.addEventListener('blur',suspend)
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
reset()
requestAnimationFrame(frame)
