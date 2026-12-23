const test = require('node:test')
const assert = require('node:assert/strict')
const {instantiate} = require('../blood.cjs')

test('la arena desplazada forma un borde, se asienta y conserva volumen',()=>{
  const w=instantiate()
  const cells=64*40
  const bytes=cells*16*4
  const ptr=w.blood_alloc(bytes,16)
  w.st_soil(ptr,bytes)
  const field=new Uint8Array(w.memory.buffer,ptr,bytes)
  const frames=[]
  for(let i=0;i<16;i++){
    let sum=0, relief=0, raised=0, hollow=0
    for(let j=0;j<cells;j++){
      const k=4*(cells*i+j)
      const h=field[k]-128
      sum+=h
      raised=Math.max(raised,h)
      hollow=Math.min(hollow,h)
      relief+=Math.abs(h)
    }
    // Quantization introduces small errors in the signed heights.
    assert.ok(Math.abs(sum)<cells*.10)
    frames.push({relief,raised,hollow})
  }
  assert.ok(frames[4].relief>frames[0].relief)
  assert.ok(frames.at(-1).relief<frames[4].relief)
  assert.ok(frames.at(-1).raised>20 && frames.at(-1).hollow< -30)
})

test('las dos capas del polvo se regeneran idénticas al restaurar WebGL',()=>{
  const w=instantiate(), bytes=64*32*64*2
  const ptr=w.blood_alloc(bytes,16)
  w.st_haze(ptr,bytes)
  const volume=new Uint8Array(w.memory.buffer,ptr,bytes)
  const first=volume.slice()
  volume.fill(0)
  w.st_haze(ptr,bytes)
  assert.deepEqual(volume,first)
  for(let i=0;i<2;i++){
    const layer=volume.filter((_,n)=>n%2===i)
    assert.ok(layer.some(v=>v<70))
    assert.ok(layer.some(v=>v>185))
  }
})

test('la boca se contrae al contacto y al segundo tirón de cada escena',async()=>{
  const {deaths,Passage}=await import('../escena/movimiento.mjs')
  const w=instantiate(),ptr=w.blood_alloc(128,16)
  const profile=new Float64Array(w.memory.buffer,ptr,16)
  for(const scene of deaths){
    const p=new Passage()
    function at(ms){
      const frame=p.collapse(ms/1000,scene.id)
      assert.equal(frame.scene,scene.index)
      w.st_desert(ptr,16,0,ms/1000,p.position,p.force,p.activity,frame.age,frame.seal,frame.pull,frame.scene,1)
      assert.ok(profile.every(Number.isFinite))
    }
    at(scene.contact-50)
    assert.equal(profile[11],0)
    at(scene.contact+25)
    assert.ok(profile[14]>.9)
    const first=profile[10]
    at(scene.pull+110)
    assert.ok(profile[15]>.9 && profile[10]>first)
    at(scene.end)
    assert.equal(profile[11],0)
  }
})

test('el arrastre deja granos audibles después del paso corto y termina en silencio',()=>{
  const w=instantiate(),ptr=w.blood_alloc(7680*4,16)
  const sample=new Float32Array(w.memory.buffer,ptr,7680)
  w.st_foley(ptr,sample.length,775,0)
  assert.ok(sample.some(v=>Math.abs(v)>.1))
  assert.ok(sample.subarray(4000).every(v=>v===0))
  w.st_foley(ptr,sample.length,775,1)
  assert.ok(sample.subarray(4000).some(v=>Math.abs(v)>.03))
  assert.ok(sample.every(v=>Math.abs(v)<1))
  assert.equal(Math.abs(sample.at(-1)),0)
})
