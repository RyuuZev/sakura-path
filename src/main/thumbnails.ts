import { app, nativeImage, type NativeImage } from 'electron'
import { promises as fs } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { THUMB_SIZES, type ThumbBucket, type ThumbStats } from '../shared/types'

const JPEG_QUALITY = 82
const LIGHT_PARALLEL = 3
const HEAVY_PARALLEL = 1
const CACHE_LIMIT_BYTES = 1.5 * 1024 * 1024 * 1024
const CACHE_TARGET_BYTES = 1.2 * 1024 * 1024 * 1024
const PREPARE_CHUNK = 4

class Semaphore {
  private active = 0
  private readonly queue: Array<() => void> = []

  constructor(private readonly limit: number) {}

  private acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active += 1
      return Promise.resolve()
    }
    return new Promise((resolve) => this.queue.push(resolve))
  }

  private release(): void {
    this.active -= 1
    const next = this.queue.shift()
    if (next) {
      this.active += 1
      next()
    }
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire()
    try {
      return await task()
    } finally {
      this.release()
    }
  }
}

const lightQueue = new Semaphore(LIGHT_PARALLEL)
const heavyQueue = new Semaphore(HEAVY_PARALLEL)
const inFlight = new Map<string, Promise<string | null>>()

let resolvedDir: string | null = null

export function thumbsDir(): string {
  if (!resolvedDir) resolvedDir = join(app.getPath('userData'), 'thumbs')
  return resolvedDir
}

export function thumbFileName(
  photoPath: string,
  mtimeMs: number,
  size: number,
  bucket: ThumbBucket
): string {
  const key = createHash('sha1')
    .update(`${photoPath}|${Math.round(mtimeMs)}|${size}`)
    .digest('hex')
    .slice(0, 20)
  return `${key}-${bucket}.jpg`
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target)
    return true
  } catch {
    return false
  }
}

async function renderImage(
  photoPath: string,
  bucket: ThumbBucket
): Promise<NativeImage | null> {
  const maxSize = THUMB_SIZES[bucket]

  // Thumbnail dari shell OS (Windows/macOS) sangat cepat dan sudah menghormati orientasi EXIF.
  // Untuk `preview` kita butuh resolusi lebih tinggi dari yang biasanya disediakan shell,
  // jadi langsung dekode + resize.
  if (bucket !== 'preview') {
    try {
      const shellThumb = await nativeImage.createThumbnailFromPath(photoPath, {
        width: maxSize,
        height: maxSize
      })
      if (!shellThumb.isEmpty()) return shellThumb
    } catch {
      // jatuh ke fallback di bawah
    }
  }

  const original = nativeImage.createFromPath(photoPath)
  if (original.isEmpty()) return null
  const { width, height } = original.getSize()
  if (width <= 0 || height <= 0) return null
  if (width <= maxSize && height <= maxSize) return original
  const scale = maxSize / Math.max(width, height)
  return original.resize({
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality: 'good'
  })
}

async function generateThumb(
  photoPath: string,
  bucket: ThumbBucket,
  file: string
): Promise<string | null> {
  try {
    const image = await renderImage(photoPath, bucket)
    if (!image) return null
    const buffer = image.toJPEG(JPEG_QUALITY)
    await fs.mkdir(thumbsDir(), { recursive: true })
    const temp = `${file}.tmp`
    await fs.writeFile(temp, buffer)
    await fs.rename(temp, file)
    return file
  } catch {
    return null
  }
}

export interface EnsureOptions {
  touch?: boolean
}

export async function ensureThumb(
  photoPath: string,
  bucket: ThumbBucket,
  options: EnsureOptions = {}
): Promise<string | null> {
  let stats
  try {
    stats = await fs.stat(photoPath)
  } catch {
    return null
  }

  const file = join(thumbsDir(), thumbFileName(photoPath, stats.mtimeMs, stats.size, bucket))
  if (await pathExists(file)) {
    if (options.touch) {
      const now = new Date()
      void fs.utimes(file, now, now).catch(() => undefined)
    }
    return file
  }

  const existing = inFlight.get(file)
  if (existing) return existing

  const queue = bucket === 'preview' ? heavyQueue : lightQueue
  const task = queue.run(() => generateThumb(photoPath, bucket, file))
  inFlight.set(file, task)
  try {
    return await task
  } finally {
    inFlight.delete(file)
  }
}

let prepareToken = 0

export function startPrepare(
  paths: string[],
  buckets: ThumbBucket[],
  emit: (progress: { done: number; total: number }) => void,
  onDone: () => void
): void {
  const token = (prepareToken += 1)
  const total = paths.length
  if (total === 0 || buckets.length === 0) {
    onDone()
    return
  }

  let done = 0
  const run = async (): Promise<void> => {
    for (let index = 0; index < paths.length; index += PREPARE_CHUNK) {
      if (token !== prepareToken) return
      const chunk = paths.slice(index, index + PREPARE_CHUNK)
      await Promise.all(
        chunk.map((path) => Promise.all(buckets.map((bucket) => ensureThumb(path, bucket))))
      )
      done += chunk.length
      if (token !== prepareToken) return
      emit({ done: Math.min(done, total), total })
    }
    if (token === prepareToken) {
      emit({ done: total, total })
      onDone()
    }
  }

  void run()
}

export async function pruneThumbs(): Promise<void> {
  const dir = thumbsDir()
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch {
    return
  }

  const files: Array<{ path: string; size: number; mtime: number }> = []
  let total = 0
  for (const name of names) {
    if (!name.endsWith('.jpg')) continue
    const full = join(dir, name)
    try {
      const stats = await fs.stat(full)
      total += stats.size
      files.push({ path: full, size: stats.size, mtime: stats.mtimeMs })
    } catch {
      // file hilang saat dipindai, lewati
    }
  }

  if (total <= CACHE_LIMIT_BYTES) return

  files.sort((a, b) => a.mtime - b.mtime)
  let removed = 0
  for (const file of files) {
    if (total <= CACHE_TARGET_BYTES) break
    try {
      await fs.unlink(file.path)
      total -= file.size
      removed += 1
    } catch {
      // abaikan
    }
  }
  console.log(`[thumbs] prune: ${removed} file dihapus, sisa ${(total / 1024 / 1024).toFixed(0)} MB`)
}

export async function clearThumbs(): Promise<ThumbStats> {
  const dir = thumbsDir()
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch {
    return { files: 0, bytes: 0 }
  }
  let files = 0
  let bytes = 0
  for (const name of names) {
    const full = join(dir, name)
    try {
      const stats = await fs.stat(full)
      await fs.unlink(full)
      files += 1
      bytes += stats.size
    } catch {
      // abaikan
    }
  }
  inFlight.clear()
  prepareToken += 1
  return { files, bytes }
}

export async function thumbsStats(): Promise<ThumbStats> {
  const dir = thumbsDir()
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch {
    return { files: 0, bytes: 0 }
  }
  let files = 0
  let bytes = 0
  for (const name of names) {
    if (!name.endsWith('.jpg')) continue
    try {
      const stats = await fs.stat(join(dir, name))
      files += 1
      bytes += stats.size
    } catch {
      // abaikan
    }
  }
  return { files, bytes }
}
