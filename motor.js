// Browser-facing view of the Blood Run.
const { wasm, state, output, result, reactions } = require('./blood.cjs')
const outcomes = [null, 'win', 'caught', 'timeout']
const timing = ['', '', '', 'hit', 'extra', 'early', 'late']


class SandRun {
  static BEAT = wasm.st_beat()
  static WINDOW = wasm.st_window()
  static words(pool, first, seed = Math.floor(Math.random() * 2 ** 32)) {
    const order = new Uint32Array(result.buffer, output, result.byteLength / 4)
    const count = wasm.st_words(output, order.length, pool.length, first, seed)
    if (!count) throw new RangeError('Cantidad de palabras fuera de rango')
    return Array.from(order.subarray(0, count), index => pool[index])
  }

  static click(time, next) {
    wasm.st_click(output, time, next)
    return {next:result[0], delay:result[1], accent:!!result[2]}
  }

  #state = state(wasm.st_run_size(), 4096)
  #values = this.#state.values

  constructor(mode, duration) { this.reset(mode, duration) }

  reset(mode, duration) {
    this.mode = mode
    this.duration = duration
    const {engine, ptr} = this.#state
    engine.st_start(ptr, mode === 'call', duration)
  }

  // Views expire at the next meter/chart call, never on a game update.
  meter(width, time, active, reduced) {
    const {engine, ptr, output, result} = this.#state
    const count = this.mode === 'call'
      ? engine.st_rhythm(output, result.length, width, time, active, reduced)
      : engine.st_wave(ptr, output, result.length, width, time, reduced)
    return result.subarray(0, count)
  }

  chart() {
    const {engine, ptr, output, result} = this.#state
    return result.subarray(0, engine.st_chart(ptr, output, result.length))
  }

  get limit() { return this.#values[0] }
  get goal() { return this.#values[1] }
  get time() { return this.#values[2] }
  get score() { return this.#values[3] }
  get attempts() { return this.#values[4] }
  get typed() { return this.#values[5] }
  get danger() { return this.#values[6] }
  get misses() { return this.#values[7] }
  get lastKey() { return this.#values[8] < 0 ? null : this.#values[8] }
  get lastBeat() { return this.#values[9] }
  get shedding() { return !!this.#state.engine.st_shedding(this.#state.ptr) }
  get outcome() { return outcomes[this.#state.engine.st_outcome(this.#state.ptr)] }
  get remaining() { return this.#state.engine.st_remaining(this.#state.ptr) }
  get accuracy() { return this.#state.engine.st_accuracy(this.#state.ptr) }
  get wpm() { return this.#state.engine.st_wpm(this.#state.ptr) }
  get reaction() { return reactions[this.#state.engine.st_reaction(this.#state.ptr)] }
  get threat() { return this.#state.engine.st_threat(this.#state.ptr) }
  get pulse() { return this.#state.engine.st_pulse(this.#state.ptr) }

  tick(elapsed) {
    this.#state.engine.st_tick(this.#state.ptr, elapsed)
  }

  // Tests can also supply a pre-checked key as a boolean.
  press(elapsed, char, expected) {
    const previous = this.typed
    const checked = typeof char === 'boolean'
    const actual = checked ? Number(char) : char.normalize('NFC').toLowerCase().codePointAt(0)
    const target = checked ? 1 : expected.codePointAt(0)
    const verdict = this.#state.engine.st_press(this.#state.ptr, elapsed, actual, target)
    if (!verdict) return
    const hit = verdict === 1 || verdict === 3
    return { correct:this.typed > previous, hit, timing:timing[verdict] }
  }
}

module.exports = SandRun
