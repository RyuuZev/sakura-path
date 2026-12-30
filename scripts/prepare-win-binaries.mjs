// Menyiapkan cache winCodeSign untuk electron-builder.
//
// Di Windows tanpa Developer Mode, ekstraksi resmi gagal karena arsip winCodeSign
// memuat symlink macOS (libcrypto.dylib, libssl.dylib) yang butuh privilege symlink.
// Skrip ini mengunduh arsip, mengekstraknya (symlink yang gagal diabaikan, karena
// tidak dipakai untuk build Windows), lalu menaruhnya di lokasi cache yang dicari
// electron-builder: <Cache>/winCodeSign/winCodeSign-2.6.0

import { spawnSync } from 'node:child_process'
import { createWriteStream, existsSync } from 'node:fs'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const NAME = 'winCodeSign-2.6.0'
const URL = `https://github.com/electron-userland/electron-builder-binaries/releases/download/${NAME}/${NAME}.7z`

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const sevenZip = join(projectRoot, 'node_modules', '7zip-bin', 'win', 'x64', '7za.exe')
const cacheBase =
  process.env.ELECTRON_BUILDER_CACHE ??
  join(process.env.LOCALAPPDATA ?? join(process.env.USERPROFILE ?? '.', 'AppData', 'Local'), 'electron-builder', 'Cache')
const cacheDir = join(cacheBase, 'winCodeSign')
const finalDir = join(cacheDir, NAME)

function log(message) {
  process.stdout.write(`[prepare-binaries] ${message}\n`)
}

async function download(url, output) {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok || !response.body) {
    throw new Error(`gagal mengunduh ${url}: HTTP ${response.status}`)
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(output))
}

async function main() {
  if (existsSync(join(finalDir, 'rcedit-x64.exe'))) {
    log(`cache sudah siap: ${finalDir}`)
    return
  }

  if (!existsSync(sevenZip)) {
    throw new Error(`7za.exe tidak ditemukan di ${sevenZip}. Jalankan "npm install" dulu.`)
  }

  await mkdir(cacheDir, { recursive: true })
  const archive = join(cacheDir, `${NAME}.7z`)
  const tempDir = join(cacheDir, `tmp-${Date.now()}`)

  log(`mengunduh ${NAME} (5.6 MB)...`)
  await download(URL, archive)

  log('mengekstrak (symlink macOS yang gagal diabaikan)...')
  const result = spawnSync(sevenZip, ['x', '-bd', archive, `-o${tempDir}`], { stdio: 'pipe' })
  if (!existsSync(join(tempDir, 'rcedit-x64.exe'))) {
    await rm(tempDir, { recursive: true, force: true })
    const detail = result.stderr?.toString().trim() || result.stdout?.toString().trim()
    throw new Error(`ekstraksi gagal, rcedit-x64.exe tidak ada.\n${detail}`)
  }

  await rm(finalDir, { recursive: true, force: true })
  await rename(tempDir, finalDir)
  await rm(archive, { force: true })

  const size = (await stat(join(finalDir, 'rcedit-x64.exe'))).size
  log(`selesai: ${finalDir} (rcedit-x64.exe ${size} bytes)`)
}

main().catch((error) => {
  process.stderr.write(`[prepare-binaries] ERROR: ${error.message}\n`)
  process.exit(1)
})
