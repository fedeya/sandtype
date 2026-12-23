// Resolve local toolchains without changing the user's shell or installing anything.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, delimiter } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const env = { ...process.env }
const command = (name) => (env.PATH || '').split(delimiter)
  .map(dir => join(dir, name)).find(path => existsSync(path))
const blood = env.BLOOD || command('blood') || join(homedir(), '.blood/bin/blood')
const cwd = join(root, 'blood')
const output = join(root, 'dist/sandtype.wasm')

function run(...args) {
  execFileSync(blood, args, { cwd, env, stdio:'inherit' })
}

// rustup distributes LLVM's wasm-ld as well. On macOS it needs the
// toolchain's libLLVM next to the driver on the dynamic library path.
function linker() {
  if (env.BLOOD_WASM_LD || command('wasm-ld')) return
  const rust = (...args) => spawnSync('rustc', args, { encoding:'utf8' }).stdout?.trim()
  const sysroot = rust('--print', 'sysroot')
  const host = rust('-vV')?.match(/^host: (.+)$/m)?.[1]
  if (host && sysroot) {
    const lld = join(sysroot, 'lib/rustlib', host, 'bin/gcc-ld/wasm-ld')
    if (existsSync(lld)) {
      env.BLOOD_WASM_LD = lld
      const key = process.platform === 'darwin' ? 'DYLD_LIBRARY_PATH' : 'LD_LIBRARY_PATH'
      env[key] = [join(sysroot, 'lib'), env[key]].filter(Boolean).join(delimiter)
      return
    }
  }
  throw new Error('Could not find wasm-ld. Install lld or set BLOOD_WASM_LD to the linker path.')
}

if (process.argv[2] === 'test') {
  run('check')
  run('lint')
  run('test')
} else {
  linker()
  mkdirSync(join(root, 'dist'), {recursive:true})
  run('build', 'sandtype', '--release', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', output)
  const mod = new WebAssembly.Module(readFileSync(output))
  if (WebAssembly.Module.imports(mod).length) throw new Error('The game engine must run without external imports.')
}
