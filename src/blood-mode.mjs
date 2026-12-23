import { liquid } from './scene/transitions.mjs'
import bridge from './blood.cjs'

// Blood uses a single programming vocabulary for all UI languages.
export const codeWords = `
blood anomaly dax bald opencode compiler memory safe wasm effects ownership
arena runtime thread stack heap type
borrow check build scope value panic release zero unsafe source array pointer
slice trait struct enum match result error test package module sandbox syntax
compile run language async await future join spawn handle request prompt context
token agent tool model code terminal shell commit branch merge review push pull
clone debug lint format trace file buffer string input output loop break continue
return integer float number bool stream network server client cache key version
native binary target feature flag library vector map filter reduce sort bound
limit index queue task state signal update event render frame shader pixel mesh
noise random seed physics sample sound audio mix echo silence danger crash
sand worm dune dust storm pulse rhythm escape count byte bit leak race mutex
atomic lock free copy move data size null void assert fix patch ship deploy
`.trim().split(/\s+/)

// The shortest run ends after 30 steps. Keep the joke in reach even
// when the rest of the round has been shuffled by the engine.
export function placeBald(list) {
  const index = list.indexOf('bald')
  if (index > 1 && list.slice(0,index+1).join(' ').length > 30) {
    list.splice(1,0,list.splice(index,1)[0])
  }
}

export class BloodPulse {
  due = 0
  last = -Infinity

  reset() {
    this.due = 0
    this.last = -Infinity
  }

  tick(ms, danger, calling, audio) {
    const {wasm, output, result} = bridge
    wasm.st_heart(output, result.length, ms, this.due, danger, calling)
    const [next, volume, rate] = result
    this.due = next
    if (volume) {
      this.last = ms
      audio.heartbeat(volume, rate)
    }
    return Math.max(0, 1 - (ms - this.last) / 248)
  }
}

export class Storm {
  reset(now, revealing) {
    this.next = now + (revealing ? 1730 : 540)
    this.last = -Infinity
    this.seed = Math.floor(Math.random() * 65536)
    this.pressure = 0
  }

  tick(now, threat, desert, audio) {
    const {wasm, output, result} = bridge
    const params = desert.params
    if (desert.reduced.matches) {
      params.storm.value.set(0,0,0,0)
      params.leader.value = 0
      return
    }
    const strike = now >= this.next
    if (strike) {
      this.seed++
      this.last = now
      this.pressure = threat
    }
    wasm.st_storm(output, result.length, now - this.last, this.pressure, this.seed)
    const [flash, x, shape, delay, volume, speed, wait, reach, intensity] = result
    params.storm.value.set(flash, x, shape, intensity)
    params.leader.value = reach
    if (strike) {
      this.next = now + wait
      audio?.lightning(x*2, delay, volume, speed)
    }
  }
}

const columns = 680
const drops = 42
const surface = bridge.state(0, 3 + columns * 3 + drops * 4)

// Rasterize the button's lettering once. Its alpha is a height field for
// the liquid shader, with a small soft shoulder around each stroke.
function stamp() {
  const mark = document.createElement('canvas')
  mark.width = 1280
  mark.height = 384
  const ctx = mark.getContext('2d')
  ctx.font = '320px Anton, Impact, sans-serif'
  const m = ctx.measureText('BLOOD')
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const tint = ctx.createLinearGradient(0,40,0,344)
  tint.addColorStop(0,'#ff8067')
  tint.addColorStop(.21,'#fa293a')
  tint.addColorStop(.74,'#d40722')
  tint.addColorStop(1,'#ff4755')
  ctx.fillStyle = tint
  ctx.shadowBlur = 12
  ctx.shadowColor = '#fb1627'
  ctx.save()
  ctx.translate(292,192)
  ctx.scale(944/m.width,290/height)
  ctx.fillText('BLOOD',0,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
  ctx.restore()
  ctx.save()
  ctx.translate(12,36)
  ctx.scale(13,13)
  ctx.fill(new Path2D(document.querySelector('#drop path').getAttribute('d')))
  ctx.restore()
  ctx.shadowBlur = 0
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillRect(0,0,mark.width,mark.height)
  return mark
}

function sand(ctx,w,h,t,front,tail,light) {
  const plume = ctx.createLinearGradient(0,0,0,h)
  plume.addColorStop(0,'rgb('+(135+61*light)+','+(65+64*light)+','+(47+32*light)+')')
  plume.addColorStop(.62,'#e2a363')
  plume.addColorStop(1,'#874123')
  ctx.fillStyle = plume
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle = '#ffe6b473'
  for (let i=0;i<1400;i++) {
    const speed = .68 + .42*Math.sin(i*35)
    const x = (i*.618 + t*speed)%1
    const y = (i*.3517 + .04*Math.sin(i+t*3)+.04)%1
    ctx.fillRect(x*w,y*h,1+speed*w*.005,1.1)
  }
  ctx.globalCompositeOperation = 'destination-out'
  for (let y=0;y<h;y+=3) {
    const k = y/h
    const bend = .16*(k-.5)+.041*Math.sin(k*14+t*5)+.012*Math.sin(k*54-t*9)
    const edge = ctx.createLinearGradient((tail+bend-.24)*w,0,(front+bend+.24)*w,0)
    const fade = Math.min(.5,.48/(front-tail+.48))
    edge.addColorStop(0,'black')
    edge.addColorStop(fade,'transparent')
    edge.addColorStop(1-fade,'transparent')
    edge.addColorStop(1,'black')
    ctx.fillStyle = edge
    ctx.fillRect(0,y,w,3)
  }
  ctx.globalCompositeOperation = 'source-over'
}

// Keep the liquid in a separate layer above the HTML controls. Both
// rendering paths use the same Blood simulation and the same timing.
let lettering
const painters = new WeakMap()
export class Spill {
  constructor(layer, button, entering, swap) {
    this.entering = entering
    this.layer = layer
    this.canvas = layer.querySelector('canvas')
    if (!painters.has(this.canvas)) {
      const canvas = this.canvas
      painters.set(canvas, liquid(canvas,columns))
      canvas.addEventListener('webglcontextlost', event => event.preventDefault())
      canvas.addEventListener('webglcontextrestored', () => painters.set(canvas,liquid(canvas,columns)))
    }
    if (!painters.get(this.canvas)) this.ctx = this.canvas.getContext('2d')
    this.caption = layer.querySelector('span')
    if (entering) {
      this.mark = lettering ?? stamp()
      if (document.fonts.check('320px Anton')) lettering = this.mark
    }
    this.swap = swap
    const rect = button.getBoundingClientRect()
    this.x = (rect.x + rect.width / 2) / innerWidth
    this.y = (rect.y + rect.height / 2) / innerHeight
    this.start = performance.now()
    layer.hidden = false
    this.caption.style.opacity = '0'
  }

  frame(now, skip = false) {
    const {engine, output, result:v} = surface
    const elapsed = skip ? 4000 : now - this.start
    if (this.entering) engine.st_spill(output, v.length, elapsed, this.x, this.y, innerWidth/innerHeight, columns)
    else engine.st_gust(output, v.length, elapsed)
    if (v[0] && this.swap) {
      this.swap()
      this.swap = null
    }
    if (v[2]) {
      this.layer.hidden = true
      this.ctx?.clearRect(0,0,this.canvas.width,this.canvas.height)
      return true
    }
    this.caption.style.opacity = v[1] ** 3
    const {canvas,ctx} = this
    const scale = Math.min(1.5, devicePixelRatio, 1920/innerWidth)
    const w = Math.ceil(innerWidth*scale), h = Math.ceil(innerHeight*scale)
    const width = Math.round(Math.min(.85*w, .69*h, 660*scale))
    const paint = painters.get(canvas)
    if (paint) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      paint(elapsed,v,this.mark,width)
      return false
    }
    if (!this.ink || canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      const ink = ctx.createRadialGradient(.5*w,.45*h,0,.5*w,.44*h,.66*Math.hypot(w,h))
      ink.addColorStop(0,'#c31324')
      ink.addColorStop(.46,'#880416')
      ink.addColorStop(.83,'#4c0311')
      ink.addColorStop(1,'#23010b')
      this.ink = ink
      const bead=ctx.createRadialGradient(-.48,-.56,.03,0,0,1.04)
      bead.addColorStop(0,'#ff9784')
      bead.addColorStop(.17,'#da2732')
      bead.addColorStop(.52,'#9e061b')
      bead.addColorStop(1,'#4a000e')
      this.bead = bead
    }
    ctx.clearRect(0,0,w,h)
    if (!this.entering) {
      sand(ctx,w,h,elapsed*.001,v[3],v[4],v[5])
      return false
    }
    const sheet = new Path2D()
    const lower = i => v[3+3*i]*h
    for (let i=0;i<columns;i++) sheet.lineTo(i*w/(columns-1),lower(i))
    // Close offscreen to avoid vertical seams along the viewport sides.
    const upper = i => Math.min(lower(i),v[4+3*i]*h)
    sheet.lineTo(w+50,lower(columns-1))
    sheet.lineTo(w+50,upper(columns-1))
    for (let i=columns-1;i>=0;i--) sheet.lineTo(i*w/(columns-1),upper(i))
    sheet.lineTo(-50,upper(0))
    sheet.lineTo(-50,lower(0))
    sheet.closePath()
    // A rounded, reflective meniscus softens capillary tips and joins
    // neighbouring streams. Thicker channels absorb more light.
    ctx.save()
    ctx.lineJoin = 'round'
    const radius = Math.min(w,h)*.011
    for (const [width,color] of [[2.2,'#480012'],[2,'#dd343e'],[1.82,'#670612'],[1.34,this.ink]]) {
      ctx.lineWidth = width*radius
      ctx.strokeStyle = color
      ctx.stroke(sheet)
    }
    ctx.fillStyle = this.ink
    ctx.fill(sheet)
    ctx.clip(sheet)
    const streams=ctx.createLinearGradient(0,0,w,0)
    for(let i=0;i<columns;i+=2) {
      const film=v[5+3*i]
      streams.addColorStop(i/(columns-1), film<0 ? 'rgba(27,0,9,'+(-film)+')' : 'rgba(255,76,60,'+film+')')
    }
    ctx.fillStyle=streams
    ctx.fillRect(0,0,w,h)
    if (v[1] > 0) {
      ctx.fillStyle = 'rgba(16,0,6,' + (.66*v[1]) + ')'
      ctx.fillRect(0,0,w,h)
      ctx.globalAlpha = v[1]*v[1]
      // Keep strips pixel-aligned so adjacent strokes never double in opacity.
      const release = elapsed > 2240
      const x = Math.round((w-width)*.5)
      for (let i=0;i<width;i+=2) {
        const u = i/width
        const drift = (1-v[1])*(.48+.29*Math.sin(u*24)+.07*Math.sin(u*82))
        const y = h*.47-width*.15 + (release ? .23 : -.055)*drift*width
        ctx.drawImage(this.mark,u*1280,0,2560/width,384,x+i,y,2,.3*width)
      }
    }
    ctx.restore()
    for (let i=3+3*columns;i<v.length;i+=4) {
      const x=v[i]*w, y=v[i+1]*h, r=v[i+2]*Math.min(w,h)
      if (!r || y>h+6*r || y<0) continue
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(r,r*v[i+3])
      ctx.beginPath()
      ctx.arc(0,0,1,0,Math.PI*2)
      ctx.fillStyle=this.bead
      ctx.fill()
      ctx.restore()
    }
    return false
  }
}
