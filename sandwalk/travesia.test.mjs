import test from 'node:test'
import assert from 'node:assert/strict'
import {Crossing,GOAL} from './travesia.mjs'

function stride(run,side,time,held=50){
  run.down(side)
  run.tick(held)
  run.up(side)
  run.tick(time-held)
}

test('arrastrar alarga un solo paso y soltar corta el arrastre',()=>{
  const tap=new Crossing(), drag=new Crossing()
  stride(tap,-1,900)
  drag.down(-1)
  drag.tick(800)
  assert.ok(drag.distance>tap.distance)
  const landed=drag.distance
  drag.tick(4200)
  assert.equal(drag.steps,1)
  assert.equal(drag.distance,landed)
  assert.equal(tap.strikes[0].drag,0)
  assert.equal(drag.held.drag,1)
})

test('repetir el pie patina sin avanzar, incluso después de una pausa',()=>{
  const run=new Crossing()
  stride(run,1,1800)
  const before=run.distance
  stride(run,1,430)
  assert.equal(run.distance,before)
  assert.ok(run.strikes[0].slip)
  assert.ok(run.heat>.2)
  stride(run,-1,400)
  assert.ok(run.distance>before)
})

test('el gusano reconoce tanto un pulso regular como pares de intervalos',()=>{
  for(const pattern of [[425],[280,610]]){
    const run=new Crossing()
    for(let i=0;i<13&&!run.outcome;i++)stride(run,i%2?1:-1,pattern[i%pattern.length])
    assert.equal(run.outcome,'caught')
    assert.ok(run.distance<GOAL)
    const at=run.distance
    run.tick(3000)
    assert.equal(run.distance,at)
  }
})

test('un silencio deja enfriar el rastro y limpia la memoria del ritmo',()=>{
  const run=new Crossing()
  for(let i=0;i<4;i++)stride(run,i%2?1:-1,330)
  assert.equal(run.reaction,'hunt')
  run.tick(440)
  assert.equal(run.reaction,'listen')
  run.tick(2000)
  assert.equal(run.danger,0)
  run.down(-1)
  assert.ok(run.heat<.05)
  assert.deepEqual(run.intervals,[])
})

test('la travesía se puede ganar dejando pasar al gusano',()=>{
  const run=new Crossing()
  const gaps=[260,620,330,790,490]
  let waited=false
  for(let i=0;i<50&&!run.outcome;i++){
    stride(run,i%2?-1:1,gaps[i%5],i%5===3?613:50)
    if(run.crossing!==null&&!waited){
      const d=run.distance
      run.tick(910)
      assert.ok(run.passing>.65)
      run.tick(3400)
      assert.equal(run.distance,d)
      assert.equal(run.passing,0)
      waited=true
    }
  }
  assert.ok(waited)
  assert.equal(run.outcome,'safe')
  assert.equal(run.distance,GOAL)
})

test('seguir caminando durante el cruce del gusano puede delatarte',()=>{
  const run=new Crossing()
  run.crossing=0
  run.tick(980)
  for(const [i,t] of [298,412,261,475,340].entries())stride(run,i%2?1:-1,t)
  assert.equal(run.outcome,'caught')
  assert.match(run.cause,/pasaba/)
})
