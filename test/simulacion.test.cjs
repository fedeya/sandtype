const test = require('node:test')
const assert = require('node:assert/strict')
const {instantiate} = require('../blood.cjs')
const SandRun = require('../motor.js')
const physics = import('../escena/movimiento.mjs')

test('las vistas de partidas anteriores sobreviven al reservar nuevas páginas', async () => {
  const {Passage,DeathRotation}=await physics
  const p=new Passage()
  const deck=new DeathRotation(null,()=>0)
  p.update(.5,.7,'hunt')
  const z=p.position
  const games=Array.from({length:32},(_,i)=>{
    const r=new SandRun('stealth',30)
    r.press(i,'x','ñ')
    return r
  })
  for(const [i,r] of games.entries()){
    assert.equal(r.time,i)
    assert.equal(r.danger,20)
    r.press(i+100,'ñ','ñ')
    assert.equal(r.score,1)
  }
  assert.equal(p.position,z)
  assert.notEqual(deck.next().id,deck.next().id)
})

test('el sismógrafo registra pisadas, respeta el movimiento reducido y se reinicia',()=>{
  const r=new SandRun('stealth',30)
  const baseline=r.meter(400,0,true,true).slice()
  assert.equal(baseline.length,100)
  assert.deepEqual(r.meter(400,900,true,true),baseline)
  r.press(0,true)
  const bars=r.meter(400,0,true,true)
  assert.ok(bars.at(-1)>baseline.at(-1)+6)
  assert.ok(bars.every(v=>v>=0&&v<=21))
  assert.deepEqual(r.chart(),Float64Array.of(0,3,5,0))
  r.reset('call',30)
  assert.equal(r.time,0)
  const dots=r.meter(400,400,true,true)
  assert.equal(dots.length,5)
  assert.equal(dots[0],dots[2])
  assert.equal(dots[4],2)
  assert.equal(r.chart().length,4)
  assert.equal(r.chart()[2],0)
})

test('el gráfico acota el historial y descarta las teclas de hace más de seis segundos',()=>{
  const r=new SandRun('call',60)
  for(let i=0;i<650;i++)r.press(i*10,false)
  const count=()=>Array.from(r.chart()).filter((h,i)=>i%3===2&&h>0).length
  assert.equal(count(),512)
  r.tick(13000)
  assert.equal(count(),0)
})

test('la proyección por cuadro coincide con la marcha paso a paso, incluso al girar el historial',async()=>{
  const {Tracks,footfall,travelAt,footprint}=await physics
  const tracks=new Tracks()
  tracks.reset()
  const u={screen:{value:{x:900,y:650}},sky:{value:210},bank:{value:530},band:{value:130},zoom:{value:1}}
  const steps=[]
  for(let i=0;i<35;i++){
    const key='a ñx'[i%4], t=i*93
    const args=[key,t,i%5!==3,false,true]
    const s=footfall(steps[0],...args)
    assert.deepEqual(tracks.strike(...args),s)
    steps.unshift(s)
    steps.length=Math.min(steps.length,12)
    for(const reduced of [true,false]){
      const buf=tracks.project(u,t+40,reduced)
      const travel=travelAt(steps,t+40,reduced)
      const horizon=.448*210/650, depth=1/Math.max(.3,(530-.23*130)/650-horizon)
      const unit=depth/650
      assert.equal(buf[2],s.side)
      for(const [j,mark] of steps.entries()){
        const pos=footprint(mark,travel)
        const z=Math.max(.08,depth+pos.z*unit), k=3+5*j
        assert.ok(Math.abs(buf[k]-(450+(.115*900*depth+pos.x*unit*650)/z))<1e-8)
        assert.ok(Math.abs(buf[k+1]-650*(horizon+1/z))<1e-8)
        assert.equal(buf[k+4],mark.gait?.drag??0)
      }
    }
  }
  tracks.reset()
  const stream=tracks.project(u,0,false)
  assert.equal(stream[0],0)
  for(let i=5;i<stream.length;i+=5)assert.equal(stream[i],-1)
})

test('las tres escenas sincronizan sonido, oscuridad y fin de la cámara',async()=>{
  const {deaths}=await physics
  for(const d of deaths){
    assert.equal(d.sound.hit,d.contact/1000)
    assert.equal(d.sound.silence,d.sound.hit-.5)
    assert.equal(d.sequence(d.contact).blackout,0)
    assert.equal(d.sequence(d.black).draw,false)
    assert.equal(d.sequence(d.black).blackout,1)
    assert.equal(d.sequence(d.end).done,true)
    assert.equal(d.sequence(379,true).done,false)
    assert.equal(d.sequence(380,true).done,true)
    assert.equal(d.sequence(380,true,true).done,false)
    assert.equal(d.sequence(1140,true,true).done,true)
  }
})

test('la síntesis mantiene la fase y los filtros entre bloques a 44,1 y 48 kHz',()=>{
  const w=instantiate()
  const state=w.blood_alloc(w.st_synth_size(),16)
  const ptr=w.blood_alloc(4096,16)
  const data=new Float32Array(w.memory.buffer,ptr,1024)
  for(const rate of [44100,48000]){
    w.st_synth_start(state)
    w.st_synth(state,ptr,1024,rate,.11,40,3,0)
    const expected=data.slice()
    assert.ok(expected.some(v=>v>.01))
    assert.ok(expected.every(v=>Math.abs(v)<.3))
    w.st_synth_start(state)
    for(let i=0;i<1024;i+=128){
      w.st_synth(state,ptr+i*4,128,rate,.11,40,3,i*1000/rate)
    }
    assert.deepEqual(data,expected)
  }
})
