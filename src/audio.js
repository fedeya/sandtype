import bridge from './blood.cjs'
import { Resonance } from './resonance.js'
import SandRun from './game.js'
import steps from '../assets/audio/steps.wav'
import scuffs from '../assets/audio/scuffs.wav'
import looseSand from '../assets/audio/loose-sand.wav'
import swallow from '../assets/audio/swallow.wav'
import resonance from '../assets/audio/resonance.wav'
import pulse from '../assets/audio/pulse.wav'
import voice from '../assets/audio/call.wav'
import horn from '../assets/audio/horn.wav'
import burrow from '../assets/audio/burrow.wav'
import bellows from '../assets/audio/bellows.wav'
import slides from '../assets/audio/landslides.wav'
import seal from '../assets/audio/seal.wav'
import interior from '../assets/audio/interior.wav'
import rows from '../assets/audio/teeth.wav'
import pressure from '../assets/audio/pressure.wav'
import suction from '../assets/audio/suction.wav'

// Our WAVs are banks of equal-length mono PCM16 takes. Unpack synchronously
// on the first gesture so even the very first letter has a footstep on file://.
function clips(ctx, wav, count = 1) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength)
  const rate = view.getUint32(24, true)
  const frames = view.getUint32(40, true) / (2 * count)
  return Array.from({ length: count }, (_, take) => {
    const buffer = ctx.createBuffer(1, frames, rate)
    const pcm = buffer.getChannelData(0)
    const start = 44 + take * frames * 2
    for (let i = 0; i < frames; i++) pcm[i] = view.getInt16(start + i * 2, true) / 32768
    return buffer
  })
}

// Keep the realtime thread free for the moving pressure front. Short
// impacts use a bank of Blood-generated grains, panned with the foot.
function grainBank(ctx) {
  const scratch = bridge.state(0, 3840)
  const {engine,output,result} = scratch
  const pcm = new Float32Array(result.buffer,output,7680)
  return Array.from({length:8}, (_, i) => {
    const clip = ctx.createBuffer(1,pcm.length,24000)
    engine.st_foley(output,pcm.length,971 + i*1437,i>=4)
    clip.copyToChannel(pcm,0)
    return clip
  })
}

// All exterior sounds, including echoes, share one gate. The throat
// feeds the master directly after that gate has closed.
window.DesertAudio = class DesertAudio {
  constructor(enabled) {
    this.enabled = enabled
    this.next = 0
    this.takes = []
    this.lastKey = -1
    this.lastCall = -Infinity
    this.lastPulse = -Infinity
  }

  unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!this.enabled || !Audio) return
    try {
      if (!this.ctx) {
        this.ctx = new Audio({ latencyHint: 'interactive' })
        this.resonance = new Resonance(this.ctx)
        this.grit = grainBank(this.ctx)
        this.steps = clips(this.ctx, steps, 12)
        this.scuffs = clips(this.ctx, scuffs, 8)
        this.grains = clips(this.ctx, looseSand)[0]
        this.swallow = clips(this.ctx, swallow)[0]
        this.drone = clips(this.ctx, resonance)[0]
        this.pulse = clips(this.ctx, pulse)[0]
        this.voice = clips(this.ctx, voice)[0]
        this.horn = clips(this.ctx, horn)[0]
        this.burrow = clips(this.ctx, burrow)[0]
        this.bellows = clips(this.ctx, bellows, 3)
        this.slides = clips(this.ctx, slides, 3)
        this.seal = clips(this.ctx, seal)[0]
        this.interior = clips(this.ctx, interior)[0]
        this.rows = clips(this.ctx, rows, 2)
        this.pressure = clips(this.ctx, pressure)[0]
        this.suction = clips(this.ctx, suction)[0]
        this.air = this.ctx.createBuffer(1, this.ctx.sampleRate * 6, this.ctx.sampleRate)
        const air = this.air.getChannelData(0)
        for (let i = 0; i < air.length; i++) air[i] = Math.random() * 2 - 1
        // Two different, delayed reflections with a diffuse tail. Only
        // distant sounds go through this space. Steps stay close and dry.
        const rate = this.ctx.sampleRate
        this.echo = this.ctx.createBuffer(2, 2.6 * rate, rate)
        for (let ear = 0; ear < 2; ear++) {
          const ir = this.echo.getChannelData(ear)
          const offset = ear * 3 * rate
          const scale = 2.8 / Math.sqrt(rate)
          for (let i = Math.floor(rate * .094); i < ir.length; i++) {
            const t = i / rate - .094
            ir[i] = air[offset + i] * scale * Math.min(1, t * 9) * Math.exp(-2.1 * t)
          }
          ir[Math.round(rate * (.086 + ear * .035))] = .27
          ir[Math.round(rate * (.226 - ear * .031))] = -.16
        }
      }
      if (!this.master) this.connect()
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch { this.enabled = false }
  }

  connect() {
    const ctx = this.ctx
    this.master = ctx.createGain()
    this.master.gain.value = .65
    this.master.connect(ctx.destination)
    this.resonance.connect(this.master)
    this.bus = ctx.createGain()
    this.bus.connect(this.master)
    this.distant = ctx.createGain()
    const reverb = ctx.createConvolver()
    reverb.normalize = false
    reverb.buffer = this.echo
    const shade = ctx.createBiquadFilter()
    shade.type = 'bandpass'
    shade.frequency.value = 670
    shade.Q.value = .32
    this.distant.connect(this.bus)
    this.distant.connect(shade).connect(reverb).connect(this.bus)
  }

  stop() {
    this.next = 0
    this.lastKey = -1
    this.lastCall = this.lastPulse = -Infinity
    this.stopAmbience()
    this.resonance?.stop()
    this.master?.disconnect()
    this.master = null
  }

  stopAmbience() {
    if (this.depth) {
      const now = this.ctx.currentTime
      this.depth.level.gain.setTargetAtTime(0, now, .045)
      this.depth.source.stop(now + .26)
      this.depth = null
    }
    if (this.flow) {
      const now = this.ctx.currentTime
      this.flow.gain.cancelScheduledValues(now)
      this.flow.gain.setTargetAtTime(0, now, .028)
      this.flow.source.stop(now + .18)
      this.flow = null
    }
    if (!this.layers) return
    const now = this.ctx.currentTime
    for (const {level, source} of this.layers) {
      level.gain.setTargetAtTime(0, now, .024)
      source.stop(now + .15)
    }
    this.layers = null
  }

  ambience(ms, threat, reaction, bearing, world, distance = 18) {
    if (!this.enabled || !this.master) return
    const ctx = this.ctx
    if (!this.layers) {
      // Wind, the moving ridge, then the harmonic bed. Keep the two
      // depths of the same scrape out of phase as the animal travels.
      const layers = [
        [this.air, -.81, .77, .69], [this.air, .81, .94, .81],
        [this.burrow, 0, .84, -3], [this.burrow, 0, .61, -2],
        [this.drone, -.66, 1, -3], [this.drone, .66, .996, -3]
      ]
      this.layers = layers.map(([buffer, position, speed, q], i) => {
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.playbackRate.value = speed
        const filter = ctx.createBiquadFilter()
        filter.type = i < 2 ? 'bandpass' : 'lowpass'
        filter.Q.value = q
        const level = ctx.createGain()
        level.gain.value = 0
        const pan = ctx.createStereoPanner()
        pan.pan.value = position
        source.connect(filter).connect(level).connect(pan).connect(this.bus)
        source.start(0, i * 1.371)
        return { source, filter, level, pan }
      })
    }
    const now = ctx.currentTime
    const {wasm, output, result:mix, reactions} = bridge
    const climate = world === 'blood' ? 5 : world === 'night' ? 2 : world === 'storm' ? 3 : 0
    wasm.st_mix(output, mix.length, ms, threat, reactions.indexOf(reaction), bearing, climate, distance)
    if (climate === 5) this.chasm(threat)
    const rumble = mix[24]
    this.resonance.update(mix[25], mix[26], mix[27])
    // Let the call carry across the dunes, even if the player stops to hide.
    if (rumble > .35 && now - this.lastCall > 12) {
      this.sample(this.voice, reaction === 'summon' ? 1 : .997, .29, bearing * 1.6, 0, this.distant)
      this.lastCall = now
    }
    this.layers.forEach(({source,filter,level,pan}, i) => {
      const k = i * 4
      filter.frequency.setTargetAtTime(mix[k], now, i < 2 ? .11 : i < 4 ? .15 : .46)
      level.gain.setTargetAtTime(mix[k+1], now, i < 2 ? .33 : i < 4 ? .09 : .32)
      if (i === 2 || i === 3) {
        source.playbackRate.setTargetAtTime(mix[k+2], now, .21)
        pan.pan.setTargetAtTime(mix[k+3], now, .11)
      }
    })
  }

  // The edition loads only when enabled, with the same PCM decoder as the footsteps.
  loadBlood() {
    if (!this.enabled || !this.master) return false
    if (!this.flood) {
      const {flood, drops, abyss, thunder} = this.bloodBanks
      this.flood = clips(this.ctx, flood)[0]
      this.drops = clips(this.ctx, drops, 8)
      this.abyss = clips(this.ctx, abyss)[0]
      this.thunder = clips(this.ctx, thunder)[0]
    }
    return true
  }

  gust() {
    if (!this.enabled || !this.master) return
    const ctx = this.ctx, now = ctx.currentTime
    const wind = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const level = ctx.createGain()
    const pan = ctx.createStereoPanner()
    wind.buffer = this.air
    filter.type = 'bandpass'
    filter.Q.value = .57
    filter.frequency.setValueAtTime(155, now)
    filter.frequency.exponentialRampToValueAtTime(1060, now + .75)
    filter.frequency.exponentialRampToValueAtTime(225, now + 1.72)
    pan.pan.setValueAtTime(-.86, now)
    pan.pan.linearRampToValueAtTime(.91, now + 1.6)
    level.gain.setValueAtTime(0, now)
    level.gain.linearRampToValueAtTime(.49, now + .61)
    level.gain.linearRampToValueAtTime(0, now + 1.72)
    wind.connect(filter).connect(level).connect(pan).connect(this.bus)
    wind.start(now)
    wind.stop(now + 1.74)
    this.sample(this.scuffs[1], .67, .28, [-.83, .04], .24)
    this.sample(this.scuffs[3], .81, .21, [.06, .87], .87)
  }

  spill() {
    if (!this.loadBlood()) return
    this.sample(this.flood, 1.02, .92, [.32, -.27])
    this.sample(this.flood, .68, .54, [-.53,.35], .16)
    this.sample(this.pressure, .58, .83, 0, .39)
    this.sample(this.suction, .71, .65, [.13, -.39], 2.44)
    this.sample(this.drops[7], .74, .7, .48, 3.24)
    this.sample(this.abyss, .92, .36, 0, .3)
  }

  lightning(pan, delay, level, speed) {
    if (this.loadBlood()) this.sample(this.thunder, speed, level, [pan,pan*.18], delay)
  }

  chasm(threat) {
    if (!this.loadBlood()) return
    const now = this.ctx.currentTime
    if (!this.depth) {
      const source = this.ctx.createBufferSource()
      const level = this.ctx.createGain()
      source.buffer = this.abyss
      source.loop = true
      level.gain.value = 0
      source.connect(level).connect(this.bus)
      source.start(0, Math.random()*source.buffer.duration)
      this.depth = {source, level}
    }
    this.depth.level.gain.setTargetAtTime(.52 + threat*.36, now, .29)
    this.depth.source.playbackRate.setTargetAtTime(.88 - threat*.21, now, .34)
  }

  heartbeat(volume, rate) {
    if (!this.enabled || !this.master) return
    if (!this.heart) {
      const {engine, output, result} = bridge.state(0, 3840)
      const samples = new Float32Array(result.buffer, output, 7680)
      engine.st_heart_pcm(output, samples.length)
      this.heart = this.ctx.createBuffer(1, samples.length, 24000)
      this.heart.copyToChannel(samples, 0)
    }
    this.sample(this.heart, rate, volume, 0)
  }

  testSound() {
    if (!this.enabled || !this.master) return
    this.sample(this.steps[3], .89, .68, 0)
    this.sample(this.scuffs[0], .87, .39, .08, .012)
  }

  sample(buffer, rate, volume, pan, delay = 0, output = this.bus, origin = this.ctx.currentTime) {
    const source = this.ctx.createBufferSource()
    const gain = this.ctx.createGain()
    const stereo = this.ctx.createStereoPanner()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = volume
    const start = origin + delay
    if (Array.isArray(pan)) {
      stereo.pan.setValueAtTime(pan[0], start)
      stereo.pan.linearRampToValueAtTime(pan[1], start + buffer.duration / rate)
    } else stereo.pan.value = pan
    source.connect(gain).connect(stereo).connect(output)
    source.start(start)
  }

  // One stream of falling grains follows the foot across the keyboard.
  // Repeated keys sustain it instead of stacking identical noisy tails.
  displace(now, pan, amount, long) {
    if (!this.flow) {
      const source = this.ctx.createBufferSource()
      const stereo = this.ctx.createStereoPanner()
      const level = this.ctx.createGain()
      level.gain.value = 0
      source.buffer = this.grains
      source.loop = true
      source.connect(level).connect(stereo).connect(this.bus)
      source.start(now, Math.random() * source.buffer.duration)
      this.flow = { source, gain:level.gain, pan:stereo.pan }
    }
    const flow = this.flow
    flow.pan.setTargetAtTime(pan * .72, now, .06)
    flow.source.playbackRate.setTargetAtTime(long ? .72 : .93, now, .09)
    flow.gain.cancelScheduledValues(now)
    flow.gain.setTargetAtTime(amount, now, .042)
    flow.gain.setTargetAtTime(0, now + (long ? .15 : .07), long ? .126 : .095)
  }

  key(correct, hit, run, char, {pan,side,gait}) {
    if (!this.enabled || !this.master) return
    const now = this.ctx.currentTime
    const spacing = Math.min(1, (now - this.lastKey) / .19)
    this.lastKey = now
    const heavy = char === ' '
    const power = (heavy ? 1.14 : 1) * (run.mode === 'call' ? .72 : 1) * (.53 + .47 * spacing)
    const color = ((char.toLowerCase().codePointAt(0) * 17) % 31) / 30
    const rate = (heavy ? .76 : .87 + .16 * color) * (.97 + .06 * Math.random())
    // Draw without replacement. The two halves alternate with the footprints.
    if (!this.takes.length) {
      const pairs = Array.from({length:this.steps.length / 2}, (_, i) => i)
      while (pairs.length) {
        const [pair] = pairs.splice(Math.floor(Math.random() * pairs.length), 1)
        this.takes.push(pair * 2 + 1, pair * 2)
      }
    }
    // The visible foot also determines the ear, even after mute or pause.
    const take = (this.takes.pop() & ~1) + (side > 0 ? 1 : 0)
    const scuff = this.scuffs[Math.floor(Math.random() * this.scuffs.length)]
    const sweep = gait ? gait.drag : heavy || !correct ? 1 : 0
    const layer = this.grit[(take>>1)%4 + (sweep>.4 ? 4 : 0)]
    const balance = side*.26 + pan*.42
    if (this.blood && this.loadBlood()) {
      const wet = this.drops[(take + (heavy ? 3 : 0)) % this.drops.length]
      this.sample(wet, rate*(heavy ? .64 : .86), power*(correct ? .39 : .73), balance, .018)
    }
    const weight = gait ? gait.weight : power
    this.sample(layer, rate*(1.05-.21*sweep), weight * (correct ? .46 : .64),
      [balance,balance+side*(.08+.28*sweep)], .004)
    if (gait) {
      const {quick,rest,drag,weight} = gait
      const ear = .4 * pan + side * .25
      const pitch = rate * (1 + .22 * quick - .12 * rest)
      // A shuffle brushes outwards from the foot in one continuous sweep.
      // The foot itself always lands at the instant the key goes down.
      this.sample(this.steps[take], pitch, (.78 - .57 * drag - .19 * rest) * weight, ear)
      this.sample(scuff, 1.18 + .31 * quick - .53 * drag - .21 * rest,
        (.19 + .46 * drag + .14 * rest) * weight,
        [ear, ear + side * (.08 + .31 * drag)], .008 + .046 * drag)
      this.displace(now, ear, (.4 + .43 * drag - .14 * quick) * weight, drag > .55)
      return
    }
    const drag = !correct ? .49 : heavy ? .37 : .07 + .13 * spacing
    const long = heavy || !correct
    this.sample(this.steps[take], rate, .82 * power, pan)
    this.sample(scuff, rate * (correct ? 1.08 : .8), drag * power, pan * .72 + side * .14, .011)
    this.displace(now, pan + side * .14, (long ? .48 : .36) * power, long)
    if (run.mode === 'call') {
      if (correct && hit) this.sample(this.scuffs[2], 1.54, .17, pan, .016, this.distant)
    } else if (long && now - this.lastPulse > .42) {
      this.sample(this.pulse, correct ? .74 : .67, (correct ? .14 : .28) * power, pan * .4, .025, this.distant)
      this.lastPulse = now
    }
  }

  beat(time) {
    if (!this.enabled || !this.master) return
    const {next, delay, accent} = SandRun.click(time, this.next)
    this.next = next
    if (delay >= 0) this.sample(this.pulse, accent ? .87 : 1, accent ? .86 : .65, 0, delay, this.distant)
  }

  engulf({sound}, now) {
    const {hit,filterTimes,row,brush,seal,shut,intake,draw,second,tail,speed,pressure,rate,side} = sound
    const inside = this.ctx.createBiquadFilter()
    inside.type = 'lowpass'
    inside.Q.value = -3
    const cutoff = inside.frequency
    cutoff.setValueAtTime(10200, now + hit)
    const frequencies = [6600,950,390,2680,1340,196]
    frequencies.forEach((hz,i) => cutoff.exponentialRampToValueAtTime(hz, now + filterTimes[i]))
    // Keep the two rows of teeth wide, then fold the signal toward mono
    // as the entrance closes. The intake crosses the listener once.
    const spatial = this.ctx.createStereoPanner()
    spatial.pan.setValueAtTime(0, now + shut)
    spatial.pan.linearRampToValueAtTime(-.16*side, now + intake)
    spatial.pan.linearRampToValueAtTime(.19*side, now + draw)
    spatial.pan.linearRampToValueAtTime(0, now + tail + .26)
    const wide = this.ctx.createGain()
    const center = this.ctx.createGain()
    center.channelCountMode = 'explicit'
    center.channelCount = 1
    wide.gain.setValueAtTime(1, now + seal)
    wide.gain.linearRampToValueAtTime(.21, now + shut + .055)
    center.gain.setValueAtTime(0, now + seal)
    center.gain.linearRampToValueAtTime(.79, now + shut + .055)
    inside.connect(wide).connect(spatial)
    inside.connect(center).connect(spatial)
    spatial.connect(this.master)

    // The sample bank and filter envelopes share one AudioContext origin.
    const play = (buffer, pitch, gain, pan, delay) =>
      this.sample(buffer, pitch, gain, pan, delay, inside, now)
    play(this.rows[0], speed, .78, [-.32*side, -side], hit)
    play(this.rows[1], speed*.94, .76, [.41*side, side], row)
    play(this.scuffs[1], .97, .35, [-.94, -.22], hit)
    play(this.scuffs[3], .88, .32, [.94, .22], brush)
    play(this.seal, speed, 1.07, 0, seal)
    play(this.pressure, pressure, .73, [.18*side, -.13*side], shut)
    play(this.grit[4], .49, .65, [-.85*side,-.12*side], seal)
    play(this.grit[6], .42, .58, [.89*side,.09*side], shut)
    play(this.suction, 1, 1.1, [-.24*side, .18*side], intake)
    play(this.seal, .63*speed, .37, [.48*side,0], draw)
    play(this.swallow, rate, 1.04, 0, draw)
    play(this.swallow, rate * 1.39, .48, [.1*side, -.17*side], second)
    play(this.interior, 1 + (rate - .37)*1.2, .92, 0, tail)
  }

  attack(scene) {
    if (!this.enabled || !this.master) return
    const {id, sound} = scene
    this.stopAmbience()
    const now = this.ctx.currentTime
    const bus = this.bus.gain
    bus.setValueAtTime(1, now + sound.fadeStart)
    bus.linearRampToValueAtTime(0, now + sound.silence)
    this.resonance.attack({scene:scene.index, start:now, end:now+scene.end/1000})
    this.engulf(scene, now)
    if (this.blood && this.loadBlood()) {
      this.sample(this.thunder, .63, .31, [-.48,.1], .04)
      this.sample(this.flood, 1.38, .63, [.56,-.47], sound.hit+.27, this.master)
      this.sample(this.drops[7], .43, .71, -.31, sound.draw, this.master)
    }
    this.sample(this.horn, {rush:1.08, slide:.86, sink:.97}[id], .13, 0, 0, this.distant)
    if (now - this.lastCall > 5) this.sample(this.voice, 1, .17, -.3, .04, this.distant)
    if (id === 'rush') {
      // The head bears down on the listener. Sand splits around it.
      this.sample(this.bellows[0], 1.05, 1.04, [-.17, .04], 0, this.distant)
      this.sample(this.slides[2], 1.12, .43, [.08, -.92], .04)
      this.sample(this.slides[0], 1.28, .47, [-.14, .93], .33)
      this.sample(this.scuffs[1], .56, .51, .48, .73)
    } else if (id === 'slide') {
      // Uneven breaks travel from the left bank across the slope.
      this.sample(this.slides[0], 1.12, .62, [-.94, .38])
      this.sample(this.slides[1], .78, .71, [-.26, .96], .31)
      this.sample(this.slides[2], 1.27, .45, [.76, -.08], .92)
      this.sample(this.bellows[1], .94, .85, [.43, -.12], .14, this.distant)
    } else {
      // The floor crumples inward. The deepest call comes from below.
      this.sample(this.slides[1], .77, .59, [.65, 0])
      this.sample(this.slides[0], .94, .48, [-.85, .05], .33)
      this.sample(this.bellows[2], .82, .98, 0, 0, this.distant)
      this.sample(this.scuffs[3], .63, .46, -.35, .71)
    }
  }

  finish(won) {
    this.resonance?.stop()
    this.stopAmbience()
    // Let the final impact and grains finish under the end cue.
    this.next = 0
    if (!this.enabled || !this.master) return
    if (won) {
      this.sample(this.pulse, .82, .61, 0, 0, this.distant)
      this.sample(this.voice, 1, .32, .12, .04, this.distant)
    } else {
      this.bus.gain.setTargetAtTime(0, this.ctx.currentTime, .079)
      // Reduced motion has no travelling camera or second plunge.
      this.sample(this.seal, 1, .59, 0, .04, this.master)
      this.sample(this.swallow, .49, .48, 0, .15, this.master)
      this.sample(this.interior, 1.16, .47, 0, .17, this.master)
    }
  }
}

window.Seismograph = class Seismograph {
  constructor(wave) {
    this.wave = wave
    this.accent = '255,171,91'
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)')
    this.resize = new ResizeObserver(entries => {
      for (const { target, contentRect: rect } of entries) {
        const scale = Math.min(window.devicePixelRatio || 1, 2)
        target.width = Math.round(rect.width * scale)
        target.height = Math.round(rect.height * scale)
        target.getContext('2d').setTransform(scale, 0, 0, scale, 0, 0)
      }
    })
    this.resize.observe(wave)
  }

  trace(run, time) {
    const ctx = this.wave.getContext('2d')
    const w = this.wave.clientWidth
    ctx.clearRect(0, 0, w, 44)
    if (w <= 0) return
    const bars = run.meter(w, time, true, this.reduced.matches)
    const gradient = ctx.createLinearGradient(0,0,w,0)
    const rgb = run.danger < 60 ? this.accent : '255,116,91'
    for (const [x, a] of [[0,.12],[.1,.65],[.48,.95],[.9,.85],[1,.22]]) {
      gradient.addColorStop(x, 'rgba(' + rgb + ',' + a + ')')
    }
    ctx.fillStyle = gradient
    for (let i = 0; i < bars.length; i++) {
      ctx.fillRect(1 + 4*i, 22 - bars[i], 2, bars[i] * 2)
    }
  }

  rhythm(run, time, active) {
    const ctx = this.wave.getContext('2d')
    const w = this.wave.clientWidth
    ctx.clearRect(0, 0, w, 44)
    if (w <= 0) return
    const dots = run.meter(w, time, active, this.reduced.matches)
    const target = dots[0]
    const activeColor = 'rgb(' + this.accent + ')'
    ctx.fillStyle = 'rgba(' + this.accent + ',.31)'
    for (let i = 1; i < w; i += 5) ctx.fillRect(i, 21, 2, 2)
    ctx.beginPath()
    ctx.arc(target, 22, 10, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(' + this.accent + ',' + dots[1] + ')'
    ctx.fill()
    ctx.strokeStyle = activeColor
    ctx.lineWidth = 1.7
    ctx.stroke()
    const colors = [activeColor, 'rgba(' + this.accent + ',.5)', '#fff']
    for (let i = 2; i < dots.length; i += 3) {
      ctx.fillStyle = colors[dots[i+2]]
      ctx.beginPath()
      ctx.arc(dots[i], 22, dots[i+1], 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
