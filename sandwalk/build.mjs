// Independent of Sandtype's build. Both editions use the same local assets.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const base=new URL('../',import.meta.url)
const read=path=>readFileSync(new URL(path,base),'utf8')
const result=await build({
  absWorkingDir:fileURLToPath(base),entryPoints:['sandwalk/juego.js'],
  bundle:true,format:'iife',minify:true,write:false,
  loader:{'.jpg':'dataurl','.wav':'binary','.wasm':'binary','.worklet':'text'}
})
const font=readFileSync(new URL('assets/dm-sans.woff2',base)).toString('base64')
const page=read('sandwalk/plantilla.html')
  .replace('/*STYLE*/',()=>read('sandwalk/estilo.css').replace('DM_FONT','data:font/woff2;base64,'+font))
  .replace('/*GAME*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  .replace('</head>',()=>'<!--\n'+read('assets/dm-sans-OFL.txt')+'\n-->\n</head>')
writeFileSync(new URL('Sandwalk.html',base),page)
