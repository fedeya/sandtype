const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const SandRun = require('../motor.js')
const {wasm} = require('../blood.cjs')

test('los dos HTML contienen el mismo módulo autónomo que se prueba en Node', () => {
  const bytes = readFileSync(join(__dirname, '../dist/sandtype.wasm'))
  const module = new WebAssembly.Module(bytes)
  assert.deepEqual(WebAssembly.Module.imports(module), [])
  assert.ok(wasm.memory instanceof WebAssembly.Memory)
  const encoded = bytes.toString('base64')
  for (const file of ['dist/desierto.js', 'Sandtype.html', 'Sandwalk.html']) {
    assert.ok(readFileSync(join(__dirname, '..', file), 'utf8').includes(encoded), file)
  }
})

test('las partidas y las cámaras comparten el módulo sin mezclar su estado', async () => {
  const {Passage, footfall, DeathRotation} = await import('../escena/movimiento.mjs')
  const game = new SandRun('stealth', 30)
  const rhythm = new SandRun('call', 15)
  const trail = new Passage()
  const rotation = new DeathRotation('rush', () => 0)
  assert.equal(game.press(0,'x','ñ').correct, false)
  assert.equal(rhythm.press(0,'A','a').timing, 'hit')
  trail.update(0.1,game.threat,game.reaction)
  const pos = trail.position
  assert.equal(footfall(null,'ñ',0,true,true,true).side,-1)
  assert.equal(rotation.next().id,'slide')
  assert.equal(game.press(310,'Ñ','ñ').correct,true)
  assert.equal(game.danger,20)
  assert.equal(rhythm.press(400,'b','b').hit,true)
  assert.equal(rhythm.danger,0)
  assert.equal(game.typed,1)
  assert.equal(rhythm.typed,2)
  assert.equal(trail.position,pos)
  assert.ok(trail.collapse(0.3,rotation.next().id).pitch>=0)
  assert.equal(game.accuracy,50)
})

test('la semilla permite reproducir cuatro tandas sin repetir palabras dentro de cada una', () => {
  const pool=Array.from({length:97},(_,i)=>String(i))
  for(const first of [true,false]){
    const list=SandRun.words(pool,first,181)
    assert.deepEqual(list,SandRun.words(pool,first,181))
    const start=first?16:0
    const round=pool.slice(start)
    assert.deepEqual(list.slice(0,start),pool.slice(0,start))
    assert.equal(list.length,start+4*round.length)
    for(let i=start;i<list.length;i+=round.length){
      assert.deepEqual(new Set(list.slice(i,i+round.length)),new Set(round))
    }
  }
})

test('el pulso se programa una sola vez y se sincroniza con el cursor', () => {
  const r=new SandRun('call',30)
  r.tick(350)
  assert.ok(Math.abs(r.pulse-(1-50/105))<1e-10)
  const next=SandRun.click(r.time,1)
  assert.deepEqual(next,{next:2,delay:0.05,accent:false})
  assert.equal(SandRun.click(380,next.next).delay,-1)
  assert.deepEqual(SandRun.click(1600,next.next),{next:5,delay:0,accent:true})
})

test('una carga de arena se puede repetir sin invalidar la memoria de la partida', () => {
  const {instantiate, result} = require('../blood.cjs')
  const w = instantiate()
  const rng = w.blood_alloc(16, 16)
  const capacity = 12
  const count = w.st_grain_count(capacity)
  const ptr = w.blood_alloc(count * 16, 16)
  const stream = new Float32Array(w.memory.buffer, ptr, count * 4)
  function scatter() {
    w.st_noise(rng, ptr, 65536, 911, 256)
    w.st_grains(rng, ptr, stream.length, capacity)
  }
  scatter()
  const first = stream.slice()
  assert.equal(first[3], -2)
  assert.equal(first.at(-1), capacity - 1)
  for (let i=0; i<capacity; i++) {
    const start = count - (capacity - i) * 360
    assert.equal(first[start * 4 + 3], i)
    assert.equal(first[(start + 360) * 4 - 1], i)
  }
  stream.fill(NaN)
  scatter()
  assert.deepEqual(stream, first)
  assert.equal(result.buffer, wasm.memory.buffer)
  assert.ok(result.length > 0)
})

test('la cámara alterna de lado y respeta la reducción de movimiento', () => {
  const {output, result} = require('../blood.cjs')
  function view(side, motion) {
    wasm.st_camera(output, 0, 1, 0.4, 0, 0, 1, 1, motion, 1, 0, 220, side)
    return Array.from(result.subarray(0, 8))
  }
  const left = view(-1, 1)
  const right = view(1, 1)
  assert.ok(left[6] < 0 && right[6] > 0)
  assert.equal(left[6], -right[6])
  assert.ok(left[5] > 0 && left[7] < 0)
  assert.deepEqual(view(1, 0), [0, 1, 1, 0.4, 0, 0, 0, 0])
})
