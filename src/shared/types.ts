export const IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.avif'
] as const

export const TARGET_COLORS = ['#5b8def', '#f0a35e', '#59c187', '#c07de0'] as const

export interface TargetConfig {
  id: number
  name: string
  path: string
  color: string
}

export interface AppConfig {
  sourceFolder: string | null
  targets: TargetConfig[]
  infoOpen: boolean
  gridView: boolean
  detectDuplicates: boolean
}

export interface PhotoFile {
  path: string
  name: string
  size: number
  mtime: number
  ext: string
}

export type PhotoStatus = 'pending' | 'moved' | 'skipped'

export interface MoveResult {
  ok: boolean
  path?: string
  reason?: string
}

export interface ExifInfo {
  dateTaken?: number
  camera?: string
  lens?: string
  orientation?: number
  width?: number
  height?: number
}

export interface HashProgress {
  done: number
  total: number
  path: string
}

export type DuplicateKind = 'exact' | 'near'

export interface DuplicateInfo {
  kind: DuplicateKind
  of: string
  distance: number
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

export type ThumbBucket = 'strip' | 'grid' | 'preview'

export const THUMB_SIZES: Record<ThumbBucket, number> = {
  strip: 256,
  grid: 512,
  preview: 2560
}

function encodePathSegment(path: string): string {
  const bytes = new TextEncoder().encode(path)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function photoUrl(path: string): string {
  return `photo://img/${encodePathSegment(path)}`
}

export function thumbUrl(path: string, bucket: ThumbBucket): string {
  return `thumb://img/${bucket}/${encodePathSegment(path)}`
}

export interface Dimensions {
  width: number
  height: number
}

export interface ThumbStats {
  files: number
  bytes: number
}

export function isImageFile(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  return IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext))
}
