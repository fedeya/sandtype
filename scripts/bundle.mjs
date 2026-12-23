// Bundle the offline renderer and sound for both editions.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const data = (file, mime) => 'data:' + mime + ';base64,' + readFileSync(new URL(file, root)).toString('base64')
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: { sandtype:'src/sandtype.js' },
  loader: { '.jpg':'dataurl', '.wav':'binary','.wasm':'binary','.worklet':'text' },
  bundle: true,
  format: 'iife',
  outdir: 'dist',
  minify: true
})
let page = read('index.html')
  .replace('<link rel="stylesheet" href="src/sandtype.css">', () => '<style>\n' + read('src/sandtype.css') + '</style>')
  .replace(/  <script defer src=".*?"><\/script>\n/g, '')
  .replace('</body>', () => '<script>\n' + read('dist/sandtype.js').replace(/<\/script/gi, '<\\/script') + '\n</script>\n</body>')
for (const font of ['dm-sans', 'jetbrains-mono', 'anton', 'openmono']) {
  const path = 'assets/fonts/' + font + '.woff2'
  page = page.replace('../' + path, data(path, 'font/woff2'))
  page = page.replace('</head>', () => '<!--\n' + read('assets/fonts/' + font + '-OFL.txt') + '\n-->\n</head>')
}
page = page.replaceAll('assets/logo.svg', data('assets/logo.svg', 'image/svg+xml'))
const out = new URL('Sandtype.html', root)
writeFileSync(out, page)
console.log(fileURLToPath(out))
