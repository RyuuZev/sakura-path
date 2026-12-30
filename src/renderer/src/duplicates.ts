import { thumbUrl, type DuplicateInfo, type PhotoFile } from '@shared/types'

interface DetectOptions {
  onProgress: (done: number, total: number) => void
  isCancelled: () => boolean
}

const NEAR_THRESHOLD = 6

function popcount(value: bigint): number {
  let count = 0
  let current = value
  while (current !== 0n) {
    current &= current - 1n
    count += 1
  }
  return count
}

async function computeHash(path: string): Promise<bigint | null> {
  try {
    const response = await fetch(thumbUrl(path, 'grid'))
    if (!response.ok) return null
    const blob = await response.blob()
    const bitmap = await createImageBitmap(blob, {
      resizeWidth: 9,
      resizeHeight: 8,
      resizeQuality: 'low'
    })
    const canvas = new OffscreenCanvas(9, 8)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) {
      bitmap.close()
      return null
    }
    context.drawImage(bitmap, 0, 0, 9, 8)
    bitmap.close()
    const { data } = context.getImageData(0, 0, 9, 8)
    const gray = new Float32Array(72)
    for (let index = 0; index < 72; index += 1) {
      const offset = index * 4
      gray[index] = 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]
    }
    let hash = 0n
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) {
        const left = gray[y * 9 + x]
        const right = gray[y * 9 + x + 1]
        hash = (hash << 1n) | (left > right ? 1n : 0n)
      }
    }
    return hash
  } catch {
    return null
  }
}

function groupExact(
  hashes: Record<string, string>,
  result: Record<string, DuplicateInfo>
): void {
  const groups = new Map<string, string[]>()
  for (const [path, hash] of Object.entries(hashes)) {
    if (!hash) continue
    const bucket = groups.get(hash)
    if (bucket) bucket.push(path)
    else groups.set(hash, [path])
  }
  for (const paths of groups.values()) {
    if (paths.length < 2) continue
    const first = paths[0]
    for (let index = 1; index < paths.length; index += 1) {
      if (result[paths[index]]) continue
      result[paths[index]] = { kind: 'exact', of: first, distance: 0 }
    }
  }
}

export async function detectDuplicates(
  photos: PhotoFile[],
  { onProgress, isCancelled }: DetectOptions
): Promise<Record<string, DuplicateInfo>> {
  const result: Record<string, DuplicateInfo> = {}
  if (photos.length < 2) return result

  const bySize = new Map<number, string[]>()
  for (const photo of photos) {
    const bucket = bySize.get(photo.size)
    if (bucket) bucket.push(photo.path)
    else bySize.set(photo.size, [photo.path])
  }
  const exactCandidates: string[] = []
  for (const bucket of bySize.values()) {
    if (bucket.length > 1) exactCandidates.push(...bucket)
  }

  const total = exactCandidates.length + photos.length
  let done = 0

  if (exactCandidates.length > 0) {
    const unsubscribe = window.photoSorter.onHashProgress(({ done: current }) => {
      onProgress(current, total)
    })
    try {
      const hashes = await window.photoSorter.hashFiles(exactCandidates)
      groupExact(hashes, result)
    } finally {
      unsubscribe()
    }
    done = exactCandidates.length
    onProgress(done, total)
  }

  if (isCancelled()) return result

  const hashes = new Array<bigint | null>(photos.length).fill(null)
  let cursor = 0
  const worker = async (): Promise<void> => {
    while (cursor < photos.length) {
      if (isCancelled()) return
      const index = cursor
      cursor += 1
      hashes[index] = await computeHash(photos[index].path)
      done += 1
      if (done % 4 === 0 || done === total) onProgress(done, total)
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, photos.length) }, () => worker()))
  if (isCancelled()) return result
  onProgress(total, total)

  const bands = new Map<string, number[]>()
  for (let index = 0; index < hashes.length; index += 1) {
    const hash = hashes[index]
    if (hash === null) continue
    for (let band = 0; band < 4; band += 1) {
      const key = `${band}:${(hash >> BigInt(band * 16)) & 0xffffn}`
      const bucket = bands.get(key)
      if (bucket) bucket.push(index)
      else bands.set(key, [index])
    }
  }

  for (let index = 0; index < hashes.length; index += 1) {
    const hash = hashes[index]
    if (hash === null) continue
    if (result[photos[index].path]?.kind === 'exact') continue
    const candidates = new Set<number>()
    for (let band = 0; band < 4; band += 1) {
      const key = `${band}:${(hash >> BigInt(band * 16)) & 0xffffn}`
      for (const other of bands.get(key) ?? []) {
        if (other < index) candidates.add(other)
      }
    }
    let best: { index: number; distance: number } | null = null
    for (const other of candidates) {
      const otherHash = hashes[other]
      if (otherHash === null) continue
      const distance = popcount(hash ^ otherHash)
      if (distance <= NEAR_THRESHOLD && (!best || distance < best.distance)) {
        best = { index: other, distance }
      }
    }
    if (best) {
      result[photos[index].path] = {
        kind: 'near',
        of: photos[best.index].path,
        distance: best.distance
      }
    }
  }

  return result
}
