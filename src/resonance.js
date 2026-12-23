import source from './resonance.worklet'
import bridge from './blood.cjs'

// Data URLs work from file:// without fetching a module. Browsers blocking worklets keep the
// recorded mix and its Blood-controlled automation independently of this node.
export class Resonance {
  constructor(ctx) {
    this.ctx = ctx
    this.ready = this.load()
  }

  async load() {
    const ctx = this.ctx
    if (!ctx.audioWorklet || !window.AudioWorkletNode) return false
    try {
      const url = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(source)
      await ctx.audioWorklet.addModule(url)
      this.loaded = true
      if (this.master) this.connect(this.master)
      return this.loaded
    } catch (error) {
      this.error = error
      this.loaded = false
      return false
    }
  }

  connect(master) {
    this.master = master
    if (!this.loaded || this.node) return
    try {
      const node = new AudioWorkletNode(this.ctx, 'sand-resonance', {
        numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[1],
        processorOptions:{module:bridge.moduleWasm}
      })
      this.node = node
      this.pan = this.ctx.createStereoPanner()
      node.connect(this.pan).connect(master)
      node.onprocessorerror = () => {
        if (this.node !== node) return
        this.loaded = false
        this.stop()
      }
      if (this.mix) this.update(this.mix.gain, this.mix.pitch, this.mix.pan)
      if (this.cue) this.attack(this.cue)
    } catch (error) {
      this.error = error
      this.loaded = false
      this.stop()
    }
  }

  update(gain, pitch, pan) {
    this.mix = {gain, pitch, pan}
    if (!this.node) return
    this.pan.pan.setTargetAtTime(pan, this.ctx.currentTime, .11)
    this.node.port.postMessage(this.mix)
  }

  attack(cue) {
    this.cue = cue
    if (!this.node) return
    this.pan.pan.setTargetAtTime(0, cue.start, .25)
    this.node.port.postMessage(cue)
  }

  stop() {
    if (this.node) {
      this.node.port.postMessage({stop:true})
      this.node.disconnect()
      this.pan.disconnect()
    }
    this.node = this.pan = this.master = this.mix = this.cue = null
  }
}
