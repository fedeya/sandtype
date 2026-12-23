const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

// The game reads these banks on the first keystroke without an asynchronous
// decoder. Reject incompatible exports before they can turn into static.
test('mono PCM16 banks use 44-byte WAV headers and equal-length takes', () => {
  const banks = {
    spill:1, drops:8, thunder:1, abyss:1, steps:12, scuffs:8, 'loose-sand':1, swallow:1, horn:1, call:1, pulse:1, resonance:1,
    burrow:1, bellows:3, landslides:3, seal:1, interior:1, teeth:2, pressure:1, suction:1
  }
  for (const [name, count] of Object.entries(banks)) {
    const wav = readFileSync(join(__dirname, '..', 'assets', 'audio', name + '.wav'))
    assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ', name)
    assert.equal(wav.readUInt16LE(20), 1, name)
    assert.equal(wav.readUInt16LE(22), 1, name)
    assert.ok(wav.readUInt32LE(24) >= 8000, name)
    assert.equal(wav.readUInt16LE(34), 16, name)
    assert.equal(wav.toString('ascii', 36, 40), 'data', name)
    const size = wav.readUInt32LE(40)
    assert.equal(size, wav.length - 44, name)
    assert.equal(size % (2 * count), 0, name)
    const takes = new Set()
    for (let i = 0; i < count; i++) {
      const start = 44 + i * size / count
      if (count > 1) {
        const end = start + size / count
        assert.equal(wav.readInt16LE(start), 0, name)
        assert.equal(wav.readInt16LE(end - 2), 0, name)
        takes.add(wav.toString('base64', start, end))
      }
      let peak = 0
      for (let j = start; j < start + size / count; j += 2) {
        peak = Math.max(peak, Math.abs(wav.readInt16LE(j)))
      }
      assert.ok(peak > 0 && peak < 32767, name)
    }
    if (count > 1) assert.equal(takes.size, count, name)
  }
})
