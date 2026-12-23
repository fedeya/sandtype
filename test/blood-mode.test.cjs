const test = require('node:test')
const assert = require('node:assert/strict')
const bridge = require('../src/blood.cjs')
const SandRun = require('../src/game.js')
const codeWords = require('../assets/blood-words.json')

test('Blood Mode has a distinct programming vocabulary for each language', async () => {
  const {languages} = await import('../src/languages.mjs')
  assert.deepEqual(Object.keys(codeWords), languages)
  const samples = {
    en: ['compiler', 'memory', 'safe', 'signal'],
    es: ['compilador', 'memoria', 'segura', 'señal'],
    pt: ['compilador', 'memória', 'segura', 'sinal']
  }
  for (const lang of languages) {
    const pool = codeWords[lang]
    assert.equal(pool.length, 156)
    assert.equal(new Set(pool).size, pool.length)
    for (const word of pool) {
      assert.match(word, /^\p{Ll}+$/u)
      assert.equal(word, word.normalize('NFC'))
    }
    for (const word of samples[lang]) assert.ok(pool.includes(word), word)
  }
})

test('each Blood list keeps the localized joke in reach after shuffling', async () => {
  const {placeBald} = await import('../src/blood-mode.mjs')
  const opening = {en:'anomaly', es:'sangre', pt:'sangue'}
  const bald = {en:'bald', es:'pelado', pt:'careca'}
  for (const [lang, pool] of Object.entries(codeWords)) {
    assert.deepEqual(pool.filter(word => Object.values(bald).includes(word)), [bald[lang]])
    for (const first of [true, false]) {
      const round = SandRun.words(pool, first, 110).slice(0, pool.length)
      placeBald(round)
      const words = round.join(' ')
      assert.ok(words.slice(0,30).split(' ').includes(bald[lang]))
      assert.deepEqual(new Set(round), new Set(pool))
      if (first) assert.deepEqual(round.slice(0,5), ['blood', opening[lang], 'dax', bald[lang], 'opencode'])
      const run = new SandRun('call', 60)
      for (let i=0;i<run.goal;i++) run.press(i*SandRun.BEAT, words[i].normalize('NFD'), words[i])
      assert.equal(run.outcome, 'win')
    }
  }
})

test('the heartbeat has two distinct beats and decays without clipping', () => {
  const {engine,output,result} = bridge.state(0,3840)
  const samples = new Float32Array(result.buffer,output,7680)
  engine.st_heart_pcm(output, samples.length)
  assert.ok(samples.every(n => Number.isFinite(n) && Math.abs(n)<1))
  assert.equal(Math.abs(samples[0]), 0)
  assert.ok(samples.slice(0,3800).some(v=>v>.4))
  assert.ok(samples.slice(4152,4224).every(v=>v===0))
  assert.ok(samples.slice(4224,7300).some(v=>v>.26))
  assert.ok(samples.slice(-100).every(v=>v===0))
})

test('the visual and audio pulses share the game clock and reset together', async () => {
  const {BloodPulse} = await import('../src/blood-mode.mjs')
  const pulse = new BloodPulse()
  const beats = []
  const audio = {heartbeat:volume=>beats.push(volume)}
  assert.equal(pulse.tick(0, 0, false, audio),1)
  assert.equal(pulse.tick(800, 0, false, audio),0)
  assert.equal(beats.length,1)
  assert.equal(pulse.tick(1080, 1, false, audio),1)
  assert.ok(beats[1]>beats[0])
  pulse.reset()
  assert.equal(pulse.tick(0, 0, true, audio),1)
  assert.equal(pulse.tick(400, .25, true, audio),0)
  assert.equal(pulse.tick(800, .4, true, audio),1)
  assert.equal(beats.length,4)
})

test('lightning fades, strikes again and respects reduced motion', async () => {
  const {Storm} = await import('../src/blood-mode.mjs')
  const storm = new Storm()
  const desert = {params:{storm:{value:{set(...v){this.values=v}}},leader:{}},reduced:{matches:false}}
  const strikes = []
  const sound = {lightning(...args){strikes.push(args)}}
  const sample = now => {
    storm.tick(now, 0, desert, sound)
    return desert.params.storm.value.values
  }
  storm.reset(0,false)
  assert.equal(sample(0)[3],0)
  sample(540)
  const flash = sample(657)
  assert.equal(flash[3],1)
  assert.equal(sample(1100)[3],0)
  assert.equal(strikes.length,1)
  const next = storm.next
  sample(next)
  assert.notEqual(sample(next+117)[2],flash[2])
  assert.equal(strikes.length,2)
  desert.reduced.matches=true
  assert.deepEqual(sample(next+133),[0,0,0,0])
  assert.deepEqual(sample(next+5000),[0,0,0,0])
  assert.equal(strikes.length,2)
})
