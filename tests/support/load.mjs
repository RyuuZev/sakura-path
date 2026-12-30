// Membundel modul src/main/<name>.ts dengan esbuild + stub Electron,
// lalu memuatnya sebagai CommonJS. Tidak butuh Electron terpasang/berjalan.
import { build } from 'esbuild'
import { mkdtemp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')
const stub = join(here, 'electron-stub.cjs')
const require = createRequire(import.meta.url)

async function loadTs(entry, name) {
  const outDir = await mkdtemp(join(tmpdir(), 'photo-sorter-build-'))
  const outfile = join(outDir, `${name}.cjs`)
  await build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile,
    alias: { electron: stub },
    logLevel: 'silent'
  })
  return require(outfile)
}

export function loadMainModule(name) {
  return loadTs(join(root, 'src', 'main', `${name}.ts`), name)
}

export function loadSharedModule(name) {
  return loadTs(join(root, 'src', 'shared', `${name}.ts`), name)
}

export async function makeTempDir(prefix = 'photo-sorter-test-') {
  return mkdtemp(join(tmpdir(), prefix))
}
