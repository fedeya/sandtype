// Browser builds resolve this import to embedded bytes, including on file://.
const moduleWasm = new WebAssembly.Module(require('#sandtype-wasm'))
function instantiate() {
  const instance = new WebAssembly.Instance(moduleWasm).exports
  instance.__wasm_call_ctors?.()
  return instance
}
const wasm = instantiate()

// Reserve before exposing views. Never grow a live memory. When a page fills,
// use another instance of the compiled module. Old pages follow their owners
// through GC. A restart resets the existing state in place.
function page(engine) {
  const capacity = 256 * 1024
  const next = engine.blood_alloc(capacity, 16)
  if (!next) throw new Error('Could not allocate memory for Sandtype')
  return {engine, next, end:next + capacity}
}
let current = page(wasm)
function state(bytes, outputs = 0) {
  const offset = Math.ceil(bytes / 16) * 16
  const length = offset + Math.ceil(outputs / 2) * 16
  if (current.next + length > current.end) current = page(instantiate())
  if (current.next + length > current.end) throw new RangeError('State exceeds the WebAssembly page allocation')
  const {engine, next:ptr} = current
  current.next += length
  const values = new Float64Array(engine.memory.buffer, ptr, offset / 8)
  const result = new Float64Array(engine.memory.buffer, ptr + offset, outputs)
  return {engine, ptr, values, output:ptr + offset, result}
}

// Short synchronous operations share scratch space, never a game's state.
const {ptr:input, output, values:data, result} = state(4096, 512)
const reactions = ['calm', 'probe', 'hunt', 'listen', 'withdraw', 'summon']

module.exports = { moduleWasm, instantiate, state, wasm, input, output, data, result, reactions }
