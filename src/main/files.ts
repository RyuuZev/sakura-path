import { nativeImage } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { isImageFile, type Dimensions, type ExifInfo, type PhotoFile } from '../shared/types'

const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' })

export async function scanFolder(folder: string): Promise<PhotoFile[]> {
  const entries = await fs.readdir(folder, { withFileTypes: true })
  const files: PhotoFile[] = []
  for (const entry of entries) {
    if (!entry.isFile()) continue
    if (!isImageFile(entry.name)) continue
    const fullPath = join(folder, entry.name)
    try {
      const stat = await fs.stat(fullPath)
      files.push({
        path: fullPath,
        name: entry.name,
        size: stat.size,
        mtime: stat.mtimeMs,
        ext: extname(entry.name).toLowerCase()
      })
    } catch {
      // File bisa saja dihapus saat scan berjalan, lewati saja.
    }
  }
  files.sort((a, b) => collator.compare(a.name, b.name))
  return files
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target)
    return true
  } catch {
    return false
  }
}

async function uniqueDestination(dir: string, fileName: string): Promise<string> {
  const ext = extname(fileName)
  const stem = basename(fileName, ext)
  let candidate = join(dir, fileName)
  let counter = 1
  while (await pathExists(candidate)) {
    candidate = join(dir, `${stem} (${counter})${ext}`)
    counter += 1
  }
  return candidate
}

export interface MoveOutcome {
  ok: boolean
  path?: string
  reason?: string
}

export async function movePhoto(from: string, toDir: string): Promise<MoveOutcome> {
  const source = resolve(from)
  const destinationDir = resolve(toDir)
  if (!(await pathExists(source))) {
    return { ok: false, reason: 'File sumber tidak ditemukan.' }
  }
  if (resolve(dirname(source)).toLowerCase() === destinationDir.toLowerCase()) {
    return { ok: false, reason: 'Foto sudah berada di folder tujuan ini.' }
  }
  try {
    await fs.mkdir(destinationDir, { recursive: true })
  } catch {
    return { ok: false, reason: 'Folder tujuan tidak bisa dibuat.' }
  }
  const target = await uniqueDestination(destinationDir, basename(source))
  if (target.toLowerCase() === source.toLowerCase()) {
    return { ok: false, reason: 'Tujuan sama dengan sumber.' }
  }
  try {
    await fs.rename(source, target)
    return { ok: true, path: target }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'EXDEV' || code === 'EPERM' || code === 'EACCES') {
      try {
        await fs.copyFile(source, target)
        await fs.unlink(source)
        return { ok: true, path: target }
      } catch (copyError) {
        return {
          ok: false,
          reason: `Gagal memindahkan file: ${(copyError as Error).message}`
        }
      }
    }
    return { ok: false, reason: `Gagal memindahkan file: ${(error as Error).message}` }
  }
}

export async function renameTargetFolder(
  targetPath: string,
  newName: string
): Promise<{ ok: boolean; path?: string; reason?: string }> {
  const input = newName.trim()
  const cleaned = input.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
  if (!cleaned) return { ok: false, reason: 'Nama folder tidak valid.' }
  if (cleaned !== input) {
    return {
      ok: false,
      reason: 'Nama folder mengandung karakter yang tidak diperbolehkan (contoh: < > : " / \\ | ? *).'
    }
  }
  if (/[. ]$/.test(cleaned) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(cleaned)) {
    return { ok: false, reason: 'Nama folder tersebut tidak diperbolehkan oleh sistem.' }
  }
  const parent = dirname(targetPath)
  const nextPath = join(parent, cleaned)
  if (nextPath.toLowerCase() === targetPath.toLowerCase()) {
    return { ok: true, path: targetPath }
  }
  if (await pathExists(nextPath)) {
    return { ok: false, reason: `Sudah ada folder bernama "${cleaned}" di lokasi ini.` }
  }
  try {
    await fs.rename(targetPath, nextPath)
    return { ok: true, path: nextPath }
  } catch (error) {
    return { ok: false, reason: `Gagal mengganti nama folder: ${(error as Error).message}` }
  }
}

const exifCache = new Map<string, ExifInfo>()

export async function readExif(path: string): Promise<ExifInfo> {
  const cached = exifCache.get(path)
  if (cached) return cached
  try {
    const exifr = await import('exifr')
    const raw = (await exifr.parse(path, {
      pick: [
        'DateTimeOriginal',
        'CreateDate',
        'Make',
        'Model',
        'LensModel',
        'Orientation',
        'ExifImageWidth',
        'ExifImageHeight'
      ]
    })) as Record<string, unknown> | undefined
    if (!raw) return {}
    const date = raw.DateTimeOriginal ?? raw.CreateDate
    const make = typeof raw.Make === 'string' ? raw.Make.trim() : ''
    const model = typeof raw.Model === 'string' ? raw.Model.trim() : ''
    const info: ExifInfo = {
      dateTaken: date instanceof Date ? date.getTime() : undefined,
      camera: [make, model].filter(Boolean).join(' ') || undefined,
      lens: typeof raw.LensModel === 'string' ? raw.LensModel : undefined,
      orientation: typeof raw.Orientation === 'number' ? raw.Orientation : undefined,
      width: typeof raw.ExifImageWidth === 'number' ? raw.ExifImageWidth : undefined,
      height: typeof raw.ExifImageHeight === 'number' ? raw.ExifImageHeight : undefined
    }
    exifCache.set(path, info)
    return info
  } catch {
    return {}
  }
}

export async function hashFiles(
  paths: string[],
  onProgress: (path: string, done: number, total: number) => void
): Promise<Record<string, string>> {
  const result: Record<string, string> = {}
  let done = 0
  let cursor = 0
  const total = paths.length
  const worker = async (): Promise<void> => {
    while (cursor < paths.length) {
      const index = cursor
      cursor += 1
      const target = paths[index]
      try {
        result[target] = await hashOne(target)
      } catch {
        result[target] = ''
      }
      done += 1
      onProgress(target, done, total)
    }
  }
  const workers = Array.from({ length: Math.min(4, total) }, () => worker())
  await Promise.all(workers)
  return result
}

function hashOne(path: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash('sha1')
    const stream = createReadStream(path)
    stream.on('error', reject)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolvePromise(hash.digest('hex')))
  })
}

const HEAD_BYTES = 256 * 1024

async function readHead(filePath: string, length: number): Promise<Buffer> {
  const handle = await fs.open(filePath, 'r')
  try {
    const buffer = Buffer.alloc(Math.min(length, HEAD_BYTES))
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

function pngSize(head: Buffer): Dimensions | null {
  if (head.length < 24) return null
  if (head.readUInt32BE(0) !== 0x89504e47) return null
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) }
}

function gifSize(head: Buffer): Dimensions | null {
  if (head.length < 10) return null
  const signature = head.toString('ascii', 0, 3)
  if (signature !== 'GIF') return null
  return { width: head.readUInt16LE(6), height: head.readUInt16LE(8) }
}

function bmpSize(head: Buffer): Dimensions | null {
  if (head.length < 26) return null
  if (head.toString('ascii', 0, 2) !== 'BM') return null
  const width = head.readInt32LE(18)
  const height = Math.abs(head.readInt32LE(22))
  if (width <= 0 || height <= 0) return null
  return { width, height }
}

function jpegSize(head: Buffer): Dimensions | null {
  if (head.length < 4 || head.readUInt16BE(0) !== 0xffd8) return null
  let offset = 2
  while (offset + 9 < head.length) {
    if (head[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = head[offset + 1]
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    const segmentLength = head.readUInt16BE(offset + 2)
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof) {
      if (offset + 9 >= head.length) return null
      return { height: head.readUInt16BE(offset + 5), width: head.readUInt16BE(offset + 7) }
    }
    if (segmentLength < 2) return null
    offset += 2 + segmentLength
  }
  return null
}

function webpSize(head: Buffer): Dimensions | null {
  if (head.length < 30) return null
  if (head.toString('ascii', 0, 4) !== 'RIFF' || head.toString('ascii', 8, 12) !== 'WEBP') {
    return null
  }
  const format = head.toString('ascii', 12, 16)
  if (format === 'VP8X') {
    const width = 1 + (head[24] | (head[25] << 8) | (head[26] << 16))
    const height = 1 + (head[27] | (head[28] << 8) | (head[29] << 16))
    return { width, height }
  }
  if (format === 'VP8 ') {
    if (head.length < 30) return null
    return {
      width: head.readUInt16LE(26) & 0x3fff,
      height: head.readUInt16LE(28) & 0x3fff
    }
  }
  if (format === 'VP8L') {
    const bits = head.readUInt32LE(21)
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1
    }
  }
  return null
}

const dimensionCache = new Map<string, Dimensions | null>()

export async function readDimensions(filePath: string): Promise<Dimensions | null> {
  const cached = dimensionCache.get(filePath)
  if (cached !== undefined) return cached

  const ext = extname(filePath).toLowerCase()
  let result: Dimensions | null = null
  try {
    if (ext === '.png' || ext === '.gif' || ext === '.bmp' || ext === '.webp' || ext === '.jpg' || ext === '.jpeg') {
      const head = await readHead(filePath, HEAD_BYTES)
      if (ext === '.png') result = pngSize(head)
      else if (ext === '.gif') result = gifSize(head)
      else if (ext === '.bmp') result = bmpSize(head)
      else if (ext === '.webp') result = webpSize(head)
      else result = jpegSize(head)
    }
  } catch {
    result = null
  }

  if (!result) {
    try {
      const image = nativeImage.createFromPath(filePath)
      if (!image.isEmpty()) {
        const size = image.getSize()
        if (size.width > 0 && size.height > 0) result = { width: size.width, height: size.height }
      }
    } catch {
      result = null
    }
  }

  dimensionCache.set(filePath, result)
  return result
}
