import lunar from '../assets/textures/lroc_color_poles_1k.jpg'
import { GOAL } from './crossing.mjs'

// A separate, low-cost landscape for browsers without WebGL 2.
export function flat(canvas){
  canvas.dataset.renderer='canvas'
  const ctx=canvas.getContext('2d')
  const atlas=new Image()
  atlas.src=lunar
  const turn=Math.PI*2
  const {sin,cos,exp}=Math
  let last=-Infinity
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color)
    g.addColorStop(1,'transparent')
    ctx.fillStyle=g
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  function moon(x,y,r){
    glow(x,y,2.4*r,'#accde65c')
    ctx.save()
    ctx.beginPath()
    ctx.arc(x,y,r,0,turn)
    ctx.clip()
    const g=ctx.createRadialGradient(x-.42*r,y-.52*r,0,x-.23*r,y-.19*r,1.27*r)
    g.addColorStop(0,'#fcf5dc')
    g.addColorStop(.68,'#9bb0c8')
    g.addColorStop(1,'#295380')
    ctx.fillStyle=g
    ctx.fillRect(x-r,y-r,2*r,2*r)
    if(atlas.naturalWidth){
      ctx.globalCompositeOperation='soft-light'
      ctx.drawImage(atlas,240,64,410,410,x-r,y-r,r*2,r*2)
    }
    ctx.restore()
  }
  return ({run,trail,now,loss,reduced})=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(w!==canvas.width||h!==canvas.height){
      canvas.width=w
      canvas.height=h
    }else if(now-last<32)return
    last=now
    const s=Math.min(w*1.27,h)
    const d=run.distance/GOAL
    const foot=run.strikes[0]
    const bob=foot&&!reduced?sin(Math.min(1,(run.time-foot.start)/430)*Math.PI):0
    const x=w/2-bob*(foot?.side||0)*s*.022
    const y=h*.427+s*.009*bob
    const g=ctx.createLinearGradient(0,0,0,h)
    for(const [v,c] of [[0,'#020819'],[.31,'#223f66'],[.436,'#7197c5'],[.48,'#294c74'],[1,'#050c19']]) g.addColorStop(v,c)
    ctx.fillStyle=g
    ctx.fillRect(0,0,w,h)
    for(let i=0;i<300;i++){
      ctx.fillStyle=i%4?'#d7e3ff60':'#f0edde9e'
      ctx.fillRect(w*(i*.618034%1),h*(i*i*.516321%1)*.39,i%4?.75:1.4,1)
    }
    moon(w*.37,y-s*.153,s*.132)
    moon(w*.63,y-s*.257,s*.048)
    for(let i=0;i<7;i++){
      ctx.beginPath()
      const top=y+h*(i*.022-.025)
      for(let j=0;j<=w+2;j+=2){
        ctx.lineTo(j,top+s*(sin(j/s*5+i*5)*.017+.013*cos(j/s*12+i*8)+.005*sin(j/s*31+i*5)))
      }
      ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath()
      ctx.fillStyle='hsl(215 43% '+(39-3*i)+'%)'
      ctx.fill()
    }
    const scale=s/(1-.83*d)
    for(const side of [-1,1]){
      for(let i=0;i<13;i++){
        const rx=x+side*(.061+i*.023)*scale
        const ry=y+scale*.077
        const size=scale*(.055+.15/(1+(i-3)**2*.037))*(1+.12*sin(i*46+side))
        ctx.fillStyle='hsl(216 40% '+(11+5*sin(i*2)+4*(1-d))+'%)'
        ctx.beginPath()
        for(let k=0;k<26;k++){
          const a=k*turn/26
          ctx.lineTo(rx+scale*.055*cos(a)*(1+.15*sin(i*31+k)),ry+size*sin(a)*(.85+.11*sin(i*8+k*73)))
        }
        ctx.fill()
      }
    }
    ctx.fillStyle='#efa75a'
    ctx.fillRect(x-1,y-.014*scale,2,.085*scale)
    glow(x,y-.014*scale,s*.12,'#f99541c9')
    glow(x,y-.014*scale,s*.019,'#ffebae')
    ctx.fillStyle='#fffce4'
    ctx.beginPath();ctx.arc(x,y-.014*scale,.005*s,0,turn);ctx.fill()
    const offset=run.distance*.64
    for(let i=145;i>=0;i--){
      const z=.092*(i+1-offset%1)+1.45
      const yy=y+h/z
      const amp=s*.036/z
      ctx.beginPath()
      for(let j=0;j<=w+5;j+=5){
        const k=j/h*z
        const ridge=sin(k*3+z+.09*offset)+.34*sin(13*k+2*z)
        const over=trail.force*exp(-(((j-x)/h-trail.bearing)**2)*15-((z-trail.position)/1.53)**2)
        ctx.lineTo(j,yy+amp*ridge-h*.134*over)
      }
      ctx.lineTo(w,h);ctx.lineTo(0,h)
      ctx.fillStyle='hsl(215 48% '+(17+z*1.04+3*sin(1.98*(i+Math.floor(offset))))+'%)'
      ctx.fill();ctx.strokeStyle='#7593b34c';ctx.stroke()
    }
    if(!loss?.open)return
    const r=h*loss.radius/Math.max(.27,trail.position)
    ctx.save()
    ctx.translate(w/2,h*.55)
    ctx.fillStyle='#080504'
    ctx.beginPath();ctx.arc(0,0,r,0,turn);ctx.fill()
    ctx.strokeStyle='#a89074b0'
    for(let i=0;i<412;i++){
      const a=i*2.39996,l=.38+.41*Math.abs(sin(i*74))
      ctx.beginPath();ctx.moveTo(r*cos(a),r*sin(a));ctx.lineTo(l*r*cos(a+.042),l*r*sin(a+.042));ctx.stroke()
    }
    if(loss.age>0){
      ctx.globalAlpha=Math.min(1,loss.age*4)
      for(let i=26;i>0;i--){
        const t=(i+loss.advance*7)%26
        ctx.beginPath()
        for(let j=0;j<100;j++){
          const a=j*turn/100
          const d=s*t*.047*(1+.11*sin(4*a+t*.49)+.04*cos(13*a-t*.32))
          ctx.lineTo(cos(a)*d,sin(a)*d*(1-.45*loss.close))
        }
        ctx.closePath()
        ctx.fillStyle='hsl(15 63% '+t*.7+'%)'
        ctx.fill();ctx.strokeStyle='#efab7a21';ctx.stroke()
      }
    }
    ctx.restore()
  }
}
