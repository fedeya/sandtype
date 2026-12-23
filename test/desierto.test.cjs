const test = require('node:test')
const assert = require('node:assert/strict')
const SandRun = require('../motor.js')
const physics = import('../escena/movimiento.mjs')

test('la primera equivocación deja un rastro y no suma distancia', () => {
  const run = new SandRun('stealth', 30)
  run.press(0, false)
  assert.equal(run.danger, 20)
  assert.equal(run.score, 0)
  run.tick(1050)
  assert.equal(run.danger, 0)
})

test('las equivocaciones repetidas provocan la derrota en Sigilo', () => {
  const run = new SandRun('stealth', 30)
  for (let i = 0; i < 5; i++) run.press(i*195, false)
  assert.equal(run.outcome, 'caught')
  assert.equal(run.score, 0)
})

test('las letras se ubican en filas y el espacio golpea en el centro', async () => {
  const {keyboard} = await physics
  assert.ok(keyboard('A')[0] < 0 && keyboard('l')[0] > 0)
  assert.ok(keyboard('q')[1] < keyboard('a')[1])
  assert.ok(keyboard('Ñ')[0] > keyboard('l')[0])
  assert.equal(keyboard(' ')[0], 0)
  assert.ok(keyboard(' ')[1] > keyboard('n')[1])
})

test('la cresta crece desde lejos y se asienta sin retroceder', async () => {
  const { Passage } = await physics
  const passage = new Passage()
  for (let i = 0; i < 120; i++) passage.update(1/60, 0)
  assert.equal(passage.force, 0)
  const far = passage.position
  for (let i = 0; i < 40; i++) passage.update(1/60, .2)
  assert.ok(passage.position < far)
  const first = passage.position
  for (let i = 0; i < 40; i++) passage.update(1/60, .85)
  assert.ok(passage.position < first)
  const near = passage.position
  for (let i = 0; i < 60; i++) passage.update(1/60, 0)
  assert.equal(passage.position, near)
  assert.ok(passage.force < .03)
  for (let i = 0; i < 90; i++) passage.update(1/60, 0)
  assert.equal(passage.force, 0)
})

test('la cámara mira al suelo antes de caer y no hay salto', async () => {
  const { Passage } = await physics
  const passage = new Passage()
  for (let i = 0; i <= 140; i++){
    const z = passage.position
    const frame = passage.collapse(i/60)
    assert.ok(passage.position <= z && passage.position >= 0)
    assert.ok(frame.height <= 1)
    if(frame.radius > 0) assert.ok(frame.pitch > 1.05)
  }
  assert.equal(passage.position, 0)
  assert.ok(passage.collapse(2.3).height < 0)
})

test('cada tanda incluye todas las muertes, sin repetir entre tandas ni al recargar', async () => {
  const { DeathRotation, deaths } = await physics
  const ids = deaths.map(scene => scene.id)
  assert.ok(ids.length >= 3)
  for (const random of [() => 0, () => .999, () => .52]) {
    for (let last of [null, ...ids]) {
      const rotation = new DeathRotation(last, random)
      for (let round = 0; round < 8; round++) {
        const seen = new Set()
        for (let i = 0; i < ids.length; i++) {
          const scene = rotation.next()
          assert.notEqual(scene.id, last)
          seen.add(scene.id)
          last = scene.id
        }
        assert.deepEqual(seen, new Set(ids))
      }
    }
  }
})

test('cada desenlace continúa la estela de la partida y cubre la pantalla antes del resultado', async () => {
  const { Passage, deaths } = await physics
  for (const scene of deaths) {
    assert.ok(scene.fade < scene.black && scene.black < scene.end)
    for (const danger of [0, .8, 1]) {
      const passage = new Passage()
      passage.update(.8, danger)
      const {position, force} = passage
      const start = passage.collapse(0, scene.id)
      assert.equal(passage.position, position)
      assert.equal(passage.force, force)
      assert.equal(start.radius, 0)
      assert.equal(start.height, 1)
      assert.equal(start.pitch, 0)
      for (let ms = 0; ms < scene.end; ms += 16) {
        const z = passage.position
        const frame = passage.collapse(ms / 1000, scene.id)
        assert.ok(Object.values(frame).every(Number.isFinite))
        assert.ok(passage.position <= z)
        assert.ok(frame.height <= 1)
        assert.ok(frame.open >= 0 && frame.open <= 1)
      }
      const hit = passage.collapse(scene.black / 1000, scene.id)
      assert.ok(hit.open === 1)
      if (scene.id === 'rush') assert.ok(passage.position < 0)
      else assert.ok(hit.height < hit.radius)
    }
  }
})

test('la cámara pasa los dientes y recibe el segundo tirón antes de perder la luz', async () => {
  const { Passage, deaths } = await physics
  for (const scene of deaths) {
    const passage = new Passage()
    const at = ms => passage.collapse(ms / 1000, scene.id)
    assert.equal(at(scene.contact - 500).seal, 0)
    const contact = at(scene.contact)
    assert.ok(contact.seal > 0 && contact.seal < .1)
    assert.equal(contact.advance, 0)
    assert.equal(at(scene.entry).seal, 1)
    assert.ok(scene.pull - scene.entry >= 750)
    const before = at(scene.pull)
    assert.ok(before.advance > 0 && before.close > 0)
    assert.equal(before.pull, 0)
    const fading = at(scene.fade)
    assert.ok(fading.pull > .5 && fading.pull < 1)
    assert.ok(fading.advance - before.advance > .8)
    const dark = at(scene.black)
    assert.equal(dark.pull, 1)
    assert.equal(dark.close, 1)
    assert.ok(scene.end - scene.black >= 700)
  }
})

test('la embestida avanza a ras del suelo y el alud arrastra la cámara pendiente abajo', async () => {
  const { Passage } = await physics
  const rush = new Passage()
  const contact = rush.collapse(1.55, 'rush')
  assert.ok(contact.height < .22 && Math.abs(contact.pitch) < .1)
  assert.ok(contact.radius > .68 && rush.position > 0)
  const slide = new Passage()
  let previous = slide.collapse(1.35, 'slide')
  assert.ok(previous.dz > 1 && previous.dx < 0 && previous.breach > 0)
  for (let i = 136; i <= 266; i++) {
    const frame = slide.collapse(i/100, 'slide')
    assert.ok(frame.height <= previous.height)
    assert.ok(frame.dx >= previous.dx && frame.dz <= previous.dz)
    previous = frame
  }
  assert.ok(previous.height < 0)
  assert.equal(Math.hypot(previous.dx,previous.dz), 0)
})

test('la estela cambia de rumbo y se detiene mientras escucha', async () => {
  const { Passage } = await physics
  const p = new Passage()
  p.update(.3,.2,'probe')
  const offset = Math.abs(p.bearing)
  p.update(.3,.4,'hunt')
  const lock = Math.abs(p.bearing)
  assert.ok(lock < offset)
  const z = p.position
  const force = p.force
  p.update(.31,.27,'listen')
  assert.equal(p.position,z)
  assert.equal(p.force,force)
  p.update(.25,.21,'withdraw')
  assert.ok(Math.abs(p.bearing) > lock && p.force < force)
  assert.equal(p.position,z)
})

test('las huellas alternan y permanecen en su lugar sobre el suelo durante cada paso', async () => {
  const { footfall, footprint, travelAt } = await physics
  const steps=[]
  for(let i=0;i<3;i++) steps.unshift(footfall(steps[0],'a',i*136,true,true,false))
  const from=travelAt(steps,272,false), to=travelAt(steps,500,false)
  assert.equal(to,2)
  assert.ok(from<to)
  assert.equal(travelAt(steps,272,true),2)
  const left=footprint(steps[0],from), right=footprint(steps[1],from)
  const moved=footprint(steps[0],to)
  assert.equal(left.side,-right.side)
  assert.ok(left.x>right.x && left.z>right.z)
  assert.ok(Math.abs(left.x-moved.x-68*(to-from))<1e-7)
  assert.ok(Math.abs(left.z-moved.z-30*(to-from))<1e-7)
})

test('las ráfagas acortan el paso, el espacio arrastra y el silencio suaviza el apoyo', async () => {
  const { sandStep } = await physics
  const tap=sandStep(85,false), walk=sandStep(245,false)
  const slide=sandStep(245,true), afterRest=sandStep(890,false)
  assert.ok(tap.duration<walk.duration && tap.stride<walk.stride && tap.weight<walk.weight)
  assert.ok(slide.drag>walk.drag && slide.duration>walk.duration)
  assert.ok(afterRest.weight<walk.weight && afterRest.drag===0)
  assert.deepEqual(sandStep(Infinity,false),afterRest)
})

test('un paso corto puede terminar antes que el arrastre anterior sin mover las huellas viejas', async () => {
  const { footfall, travelAt } = await physics
  const first=footfall(null,'a',-330,true,true,true)
  const long=footfall(first,' ',0,true,true,true)
  const quick=footfall(long,'b',80,true,true,true)
  const steps=[quick,long]
  assert.equal(travelAt(steps,80,false),travelAt([long],80,false))
  assert.ok(travelAt(steps,195,false)<quick.distance)
  assert.equal(travelAt(steps,400,false),quick.distance)
  assert.equal(travelAt(steps,80,true),quick.distance)
})

test('un error deja un traspié y en Invocar se conserva la pisada regular', async () => {
  const { footfall } = await physics
  const first=footfall(null,'a',0,true,true,true)
  const error=footfall(first,'x',110,false,false,true)
  const beat=footfall(error,' ',400,true,true,false)
  assert.equal(first.distance,0)
  assert.equal(first.side,-error.side)
  assert.equal(beat.side,first.side)
  assert.equal(error.gait,null)
  assert.ok(error.strength<0)
  assert.equal(beat.gait,null)
  assert.equal(beat.stride,1)
})
