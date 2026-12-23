const test = require('node:test')
const assert = require('node:assert/strict')
const SandRun = require('../motor.js')

function simulate(run, intervals, count) {
  run.press(0, true)
  for (let i = 0; i < count && !run.outcome; i++) run.press(run.time + intervals[i % intervals.length], true)
  return run
}
test('un pulso parejo o un corto-largo repetido atraen al gusano', () => {
  for (const pattern of [[200], [260, 270, 245, 250], [90, 380]]) {
    const run = simulate(new SandRun('stealth', 30), pattern, 22)
    assert.equal(run.outcome, 'caught')
    assert.equal(run.danger, 100)
  }
})
test('una pausa reduce la señal sin depender del número de cuadros', () => {
  const a = simulate(new SandRun('stealth', 15), [200], 9)
  const b = simulate(new SandRun('stealth', 15), [200], 9)
  const risk = a.danger
  assert.ok(risk > 50)
  a.tick(3000)
  for (let t = 1800; t <= 3000; t += 10) b.tick(t)
  assert.ok(a.danger < risk)
  assert.ok(Math.abs(a.danger - b.danger) < 1e-8)
})
for (const duration of [15, 30, 60]) {
  test('se puede cruzar en ráfagas dentro del límite de ' + duration + ' s', () => {
    const run = simulate(new SandRun('stealth', duration), [105, 120, 320, 142, 510, 103, 175, 700], 150)
    assert.equal(run.outcome, 'win')
    assert.equal(run.score, duration * 2)
    assert.ok(run.time < run.limit)
  })
  test('una tecla por pulso gana en ' + duration + ' s', () => {
    const run = simulate(new SandRun('call', duration), [420, 380], 140)
    assert.equal(run.outcome, 'win')
    assert.equal(run.score, run.goal)
    assert.equal(run.accuracy, 100)
  })
}
test('los errores no avanzan y cada pulso suma como máximo una vez', () => {
  const run = new SandRun('call', 15)
  run.press(0, true)
  run.press(45, true)
  run.press(400, false)
  run.press(610, true)
  assert.equal(run.score, 1)
  assert.equal(run.accuracy, 75)
  assert.equal(run.press(800, true).hit, true)
  assert.equal(run.press(1000, true).hit, false)
})
test('después de un final queda congelado el resultado', () => {
  const run = new SandRun('stealth', 15)
  run.press(0, false)
  run.press(15000, true)
  run.press(15001, true)
  assert.equal(run.remaining, 0)
  assert.equal(run.score, 0)
  assert.equal(run.outcome, 'timeout')
  assert.equal(run.attempts, 1)
})

test('el gusano investiga, gira tras dos errores, escucha y se aleja al hacer silencio', () => {
  const run = new SandRun('stealth', 30)
  assert.equal(run.reaction, 'calm')
  run.press(0, false)
  assert.equal(run.reaction, 'probe')
  run.press(200, false)
  assert.equal(run.reaction, 'hunt')
  run.tick(640)
  assert.equal(run.reaction, 'listen')
  run.tick(1040)
  assert.equal(run.reaction, 'withdraw')
  run.tick(1680)
  assert.equal(run.reaction, 'calm')
  run.press(1800, false)
  assert.equal(run.reaction, 'probe')
  assert.equal(run.misses, 1)
})

test('romper el patrón desorienta al gusano sin cambiar el objetivo', () => {
  const run = simulate(new SandRun('stealth', 30), [200], 7)
  assert.equal(run.reaction, 'probe')
  const before = run.danger
  run.press(run.time + 480, true)
  assert.ok(run.danger < before)
  assert.equal(run.reaction, 'withdraw')
  assert.equal(run.score, 9)
  assert.equal(run.goal, 60)
})

test('en Invocar el gusano responde a los pulsos y no persigue los errores', () => {
  const run = new SandRun('call', 15)
  run.press(0,false)
  run.press(200,false)
  assert.equal(run.reaction,'calm')
  run.press(400,true)
  assert.equal(run.reaction,'summon')
  run.tick(3000)
  assert.equal(run.reaction,'summon')
  assert.equal(run.danger,0)
})
