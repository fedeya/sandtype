import {relic} from './relic.js'
import bridge from '../blood.cjs'
import relief from '../../assets/textures/Ground097_Displacement.jpg'
import lunarColor from '../../assets/textures/lroc_color_poles_1k.jpg'
import lunarHeight from '../../assets/textures/ldem_3_8bit.jpg'
import {quad, sunset} from './atmosphere.js'
import {throat, bristles, dust} from './worm.js'
import {ground, grains, cascade, CAPACITY} from './terrain.js'

// Named components are also used by the 2D fallback.
export function vector(x=0,y=0,z=0,w=0){
  return {x,y,z,w,set(x,y,z=0,w=0){
    this.x=x; this.y=y; this.z=z; this.w=w
    return this
  }}
}

export function uniforms(){
  const values={
    airFlow:vector(),bodyWave:vector(),muscle:vector(),pressure:vector(),
    relicPos:vector(),relicPose:vector(),storm:vector(),leader:0,solar:vector(0,0,1),heartbeat:0,pixelScale:1,climate:0,screen:vector(1,1),time:0,sky:1,
    lunarReady:0,relief:0,viewRig:vector(0,1,1,.14),path:vector(18),slide:vector(),transit:vector(0,-1),
    attack:vector(),walk:vector(),seek:vector(),openView:0,rush:0,
    roll:0,motion:1,flash:0,danger:0,focusBand:vector(),
    bank:1,band:1,zoom:1,stride:vector(),framing:vector(1,.5),
    blows:Array.from({length:CAPACITY},()=>vector(0,0,-1)),drags:new Float32Array(CAPACITY),
    track:Array.from({length:32},()=>vector(18))
  }
  return Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]))
}

// Shared camera and worm uniforms for the typing and walking views.
export function applyView(u,loss,trail,now,foot=null){
  const {down=0,open=0,pitch=0,height=1,radius=0,rush=0,roll=0,breach=0,
    elapsed=0,dx=0,dz=0,age=-1,seal=0,advance=0,pull=0,close=0}=loss||{}
  const {position,force,bearing,activity}=trail
  const {x:w,y:h}=u.screen.value
  const scale=foot?1:Math.min(1,w/h*1.16)
  bridge.wasm.st_camera(bridge.output,pitch,height,.448*u.sky.value/h,down,roll,
    u.danger.value,activity,u.motion.value,!!foot,now,foot?.age??0,foot?.side??1)
  const [sine,cosine,eye,horizon,sway,tremor,lean,step]=bridge.result
  const {wasm,output,result:v}=bridge
  wasm.st_desert(output,v.length,u.climate.value,u.time.value,position,force,activity,
    loss?age:-3,seal,pull,loss?.scene??0,u.motion.value)
  u.airFlow.value.set(v[0],v[1],v[2],v[3])
  u.bodyWave.value.set(v[4]*scale,v[5],v[6],v[7])
  u.muscle.value.set(v[8],v[9],v[10],v[11])
  u.pressure.value.set(v[12],v[13],v[14],v[15])
  u.viewRig.value.set(sine,cosine,eye,horizon+v[13]*u.motion.value)
  u.roll.value=sway+v[12]*u.motion.value
  u.seek.value.set(bearing*scale*position,bearing*scale,tremor,activity)
  u.path.value.set(position,force,radius,open)
  u.attack.value.set(down,open,seal)
  u.transit.value.set(advance,age,pull,close)
  u.slide.value.set(dx*scale,dz,breach,elapsed)
  if(u.climate.value===5) {
    wasm.st_eclipse(output,v.length,u.time.value,u.danger.value,u.heartbeat.value)
    u.solar.value.set(v[0],v[1],v[2],v[3])
  }
  if(u.climate.value===5 && loss && age>-.15) {
    wasm.st_relic(output,v.length,age,pull,close,loss.scene)
    u.relicPos.value.set(v[0],v[1],v[2])
    u.relicPose.value.set(v[3],v[4],v[5],v[6])
  } else u.relicPose.value.w=0
  u.rush.value=rush
  if(foot)return {down,lean,step,horizon}
}

const units={randomMap:0,bed:1,lunarColor:2,lunarHeight:3,soilField:4,dustField:5}

// Resolve the active subset of each shader's uniforms once, at link time.
function binding(gl,program,info,params){
  const name=info.name.replace(/\[0\]$/,'')
  const loc=gl.getUniformLocation(program,info.name)
  const param=params[name]
  if(info.type===gl.SAMPLER_2D || info.type===gl.SAMPLER_3D){
    gl.uniform1i(loc,units[name])
    return null
  }
  if(!param) throw new Error('Missing uniform '+name)
  if(info.type===gl.FLOAT_VEC4 && info.size>1){
    const packed=new Float32Array(4*info.size)
    return ()=>{
      for(let i=0;i<info.size;i++){
        const v=param.value[i], j=i*4
        packed[j]=v.x; packed[j+1]=v.y; packed[j+2]=v.z; packed[j+3]=v.w
      }
      gl.uniform4fv(loc,packed)
    }
  }
  switch(info.type){
    case gl.INT: return ()=>gl.uniform1i(loc,param.value)
    case gl.FLOAT: return info.size>1 ? ()=>gl.uniform1fv(loc,param.value) : ()=>gl.uniform1f(loc,param.value)
    case gl.FLOAT_VEC2: return ()=>{const v=param.value; gl.uniform2f(loc,v.x,v.y)}
    case gl.FLOAT_VEC3: return ()=>{const v=param.value; gl.uniform3f(loc,v.x,v.y,v.z)}
    case gl.FLOAT_VEC4: return ()=>{const v=param.value; gl.uniform4f(loc,v.x,v.y,v.z,v.w)}
    default: throw new Error('Unknown uniform type for '+name)
  }
}

function pass(gl,label,[vertex,fragment],mesh,params){
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    const output=type===gl.FRAGMENT_SHADER?'out vec4 fragColor;':''
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n'+output+'\n'+source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(label+' · '+gl.getShaderInfoLog(shader))
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(label+' · '+gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const upload=[]
  const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS)
  for(let i=0;i<count;i++){
    const send=binding(gl,program,gl.getActiveUniform(program,i),params)
    if(send)upload.push(send)
  }
  return ()=>{
    gl.useProgram(program)
    for(const send of upload)send()
    gl.bindVertexArray(mesh.vao)
    if(mesh.indexed)gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0)
    else gl.drawArrays(mesh.mode,0,mesh.count)
  }
}

// Use a short-lived instance of the same compiled module for large mesh
// uploads. Growing its memory cannot invalidate the live game's typed views.
function geometry(gl,walking){
  const w=bridge.instantiate()
  const rng=w.blood_alloc(16,16)
  const capacity=452*308*6
  const ptr=w.blood_alloc(4*capacity,16)
  if(!ptr || !rng)throw new Error('Could not allocate geometry buffers')
  const floats=new Float32Array(w.memory.buffer,ptr,capacity)
  const indices=new Uint32Array(w.memory.buffer,ptr,capacity)
  const pixels=new Uint8Array(w.memory.buffer,ptr,65536)
  w.st_noise(rng,ptr,pixels.length,walking?177:911,walking?255:256)
  const tile=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0+units.randomMap)
  gl.bindTexture(gl.TEXTURE_2D,tile)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,pixels)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)

  function volume(name,width,height,depth,channels,generate){
    const bytes=new Uint8Array(w.memory.buffer,ptr,width*height*depth*channels)
    generate(ptr,bytes.length)
    const tex=gl.TEXTURE_3D
    gl.activeTexture(gl.TEXTURE0+units[name])
    gl.bindTexture(tex,gl.createTexture())
    gl.texImage3D(tex,0,channels===4?gl.RGBA8:gl.RG8,width,height,depth,0,
      channels===4?gl.RGBA:gl.RG,gl.UNSIGNED_BYTE,bytes)
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    if(name==='soilField'){
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R]){
        gl.texParameteri(tex,axis,gl.CLAMP_TO_EDGE)
      }
    }
  }
  volume('soilField',64,40,16,4,w.st_soil)
  volume('dustField',64,32,64,2,w.st_haze)

  function upload(size,length,mode){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,floats,gl.STATIC_DRAW,0,length)
    gl.vertexAttribPointer(0,size,gl.FLOAT,false,0,0)
    gl.enableVertexAttribArray(0)
    return {vao,count:length/size,mode}
  }
  function grid(x,y,dune=false){
    const length=(x+1)*(y+1)*2, count=x*y*6
    if(Math.max(length,count)>capacity)throw new Error('Mesh exceeds buffer capacity')
    w.st_grid_uv(ptr,length,x,y,dune)
    const {vao}=upload(2,length,gl.TRIANGLES)
    w.st_grid_indices(ptr,count,x,y)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW,0,count)
    return {vao,indexed:true,count}
  }
  const meshes={quad:grid(1,1),floor:grid(452,308,true),wall:grid(400,340),fall:grid(640,24)}
  const fibers=w.st_tooth_stream_size()
  w.st_teeth(rng,ptr,fibers)
  meshes.teeth=upload(4,fibers,gl.TRIANGLES)
  w.st_dust(rng,ptr,560*3)
  meshes.dust=upload(3,560*3,gl.POINTS)
  const count=w.st_grain_count(CAPACITY)*4
  if(count>capacity)throw new Error('Too many sand particles')
  w.st_grains(rng,ptr,count,CAPACITY)
  meshes.sand=upload(4,count,gl.POINTS)
  if(walking)meshes.rocks=upload(3,w.st_refuge(rng,ptr,capacity),gl.TRIANGLES)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,null)
  return meshes
}

function textures(gl,params,redraw){
  const target=gl.TEXTURE_2D
  const ext=gl.getExtension('EXT_texture_filter_anisotropic')
  const sources={bed:relief,lunarColor,lunarHeight}
  const handles={}
  let moons=0, loading=false, live=true
  for(const name of Object.keys(sources)){
    const texture=gl.createTexture()
    handles[name]=texture
    gl.activeTexture(gl.TEXTURE0+units[name])
    gl.bindTexture(target,texture)
    gl.texImage2D(target,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    if(name!=='bed')gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    else if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }
  function load(name){
    const image=new Image()
    image.onload=()=>{
      if(!live || gl.isContextLost())return
      gl.activeTexture(gl.TEXTURE0+units[name])
      gl.bindTexture(target,handles[name])
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
      gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
      gl.generateMipmap(target)
      if(name==='bed')params.relief.value=1
      else if(++moons===2)params.lunarReady.value=1
      redraw()
    }
    image.src=sources[name]
  }
  params.relief.value=params.lunarReady.value=0
  load('bed')
  return {
    night(){
      if(loading)return
      loading=true
      load('lunarColor')
      load('lunarHeight')
    },
    cancel(){live=false}
  }
}

export function webgl(canvas,u,redraw,refuge=null){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
  if(!gl)return null
  canvas.dataset.renderer='webgl2'
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const slow=!!info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const sky=refuge?{...u,screen:{value:vector()},sky:{value:0}}:u
  let maps,draw
  function init(){
    const mesh=geometry(gl,!!refuge)
    maps=textures(gl,u,redraw)
    draw={
      sky:pass(gl,'Sky',[quad,sunset],mesh.quad,sky),
      throat:pass(gl,'Throat',throat,mesh.wall,u),
      teeth:pass(gl,'Teeth',bristles,mesh.teeth,u),
      dust:pass(gl,'Dust',dust,mesh.dust,u),
      ground:pass(gl,'Sand',ground,mesh.floor,u),
      grains:pass(gl,'Grains',grains,mesh.sand,u),
      fall:pass(gl,'Landslide',cascade,mesh.fall,u)
    }
    if(!refuge)draw.relic=pass(gl,'Relic',relic,mesh.quad,u)
    if(refuge){
      draw.rocks=pass(gl,'Shelter',refuge.rocks,mesh.rocks,u)
      draw.beacon=pass(gl,'Beacon',refuge.beacon,mesh.quad,u)
    }
    gl.depthFunc(gl.LEQUAL)
    gl.clearColor(0,0,0,1)
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    maps.cancel()
    draw=null
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    init()
    redraw()
  })
  init()
  return {
    slow,sky,
    resize(){
      const {x:w,y:h}=u.screen.value
      const budget=refuge?(slow?525000:2300000):(slow?450000:2600000)
      const ratio=Math.min(devicePixelRatio||1,refuge?1.8:1.75,Math.sqrt(budget/(w*h)))
      const width=Math.floor(w*ratio), height=Math.floor(h*ratio)
      if(canvas.width!==width)canvas.width=width
      if(canvas.height!==height)canvas.height=height
      u.pixelScale.value=ratio
    },
    paint(){
      if(!draw || gl.isContextLost())return
      if(u.climate.value===2)maps.night()
      const outside=u.transit.value.y<.3
      const mouth=u.path.value.z>.001
      const rocks=refuge && outside && u.attack.value.x<.92
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      if(outside){
        gl.disable(gl.DEPTH_TEST)
        gl.depthMask(false)
        draw.sky()
        gl.depthMask(true)
      }
      gl.enable(gl.DEPTH_TEST)
      if(mouth){draw.throat(); draw.teeth()}
      if(mouth && u.relicPose.value.w>0)draw.relic()
      if(outside)draw.ground()
      if(rocks)draw.rocks()

      // Transparent particles use the opaque surfaces for occlusion.
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      if(mouth)draw.dust()
      if(rocks){
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
        draw.beacon()
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
      }
      if(outside && mouth && u.slide.value.z>0){
        gl.enable(gl.CULL_FACE)
        gl.cullFace(gl.FRONT)
        draw.fall()
        gl.cullFace(gl.BACK)
        draw.fall()
        gl.disable(gl.CULL_FACE)
      }
      if(outside)draw.grains()
    }
  }
}

export function mix(a,b,t){return (1-t)*a+t*b}
export function smooth(x,a,b){
  const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
