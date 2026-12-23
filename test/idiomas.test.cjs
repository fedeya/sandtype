const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const SandRun = require('../motor.js')
const vocabulary = require('../assets/words.json')

test('la interfaz empieza en inglés y cada idioma cubre todos los controles', async () => {
  const {languages, messages} = await import('../idiomas.mjs')
  const page = readFileSync(join(__dirname, '../index.html'), 'utf8')
  assert.match(page, /<html lang="en">/)
  assert.match(page, /data-lang="en"[^>]+aria-pressed="true"/)
  assert.deepEqual(Object.keys(vocabulary), languages)
  const keys = [...page.matchAll(/data-(?:text|label|title)="([^"]+)"/g)].map(m => m[1])
  for (const lang of languages) {
    for (const key of [...keys, ...Object.keys(messages.en)]) {
      assert.ok(messages[lang][key]?.trim(), lang + ' / ' + key)
    }
  }
})

test('Blood puede mezclar los tres vocabularios completos, incluso al reiniciar', () => {
  for (const pool of Object.values(vocabulary)) {
    assert.equal(new Set(pool).size, 256)
    assert.equal(pool.length, 256)
    for (const word of pool) {
      assert.match(word, /^\p{Ll}+$/u)
      assert.equal(word, word.normalize('NFC'))
    }
    for (const first of [true, false]) {
      const words = SandRun.words(pool, first, 42)
      assert.deepEqual(new Set(words.slice(0, pool.length)), new Set(pool))
    }
  }
  assert.equal(vocabulary.es[2], 'señal')
  assert.match(vocabulary.en.join(' '), /^[a-z ]+$/)
})

async function keyboard() {
  const {typingInput} = await import('../entrada.mjs')
  const field = new EventTarget()
  const typed = []
  const input = typingInput(field, () => {}, key => typed.push(key))
  const press = (key, options) => input.keydown({key, preventDefault(){}, ...options})
  const emit = (name, data, options) => field.dispatchEvent(Object.assign(new Event(name), {data}, options))
  return {typed, press, emit, reset:input.reset}
}
const tilde = {altKey:true, code:'KeyN'}

test('Option+N espera a la segunda N y genera una sola pisada', async () => {
  const {typed, press} = await keyboard()
  press('Dead', tilde)
  press('Alt')
  assert.deepEqual(typed, [])
  press('n')
  press('n', {repeat:true})
  press('n', tilde)
  press('Ñ')
  press('n')
  assert.deepEqual(typed, ['ñ','Ñ','n'])
  const run = new SandRun('stealth', 15)
  for (const key of typed.slice(0,2)) assert.ok(run.press(0, key, 'ñ').correct)
  assert.ok(run.press(250, 'n\u0303', 'ñ').correct)
  assert.equal(run.accuracy, 100)
})

test('cancelar un acento, perder el foco o reiniciar limpia la tecla pendiente', async () => {
  const {typed, press, emit, reset} = await keyboard()
  for (const cancel of [() => press('Escape'), () => press('Backspace'), () => emit('blur'), reset]) {
    press('Dead', tilde)
    cancel()
    press('n')
  }
  press('Dead', {code:'KeyE', altKey:true})
  press('i')
  press('Dead', tilde)
  press('a')
  assert.deepEqual(typed, ['n','n','n','n','í','ã'])
})

test('la composición nativa ignora la tilde provisional y el input duplicado', async () => {
  const {typed, press, emit} = await keyboard()
  press('Dead')
  emit('compositionstart','')
  emit('input','˜',{isComposing:true})
  press('n',{isComposing:true})
  assert.deepEqual(typed, [])
  emit('compositionend','n\u0303')
  emit('input','ñ')
  press('ñ')
  emit('input','a\u0301')
  emit('input','x',{inputType:'insertFromPaste'})
  emit('input','dos')
  emit('compositionstart','')
  emit('compositionend','')
  assert.deepEqual(typed, ['ñ','ñ','á'])
})
