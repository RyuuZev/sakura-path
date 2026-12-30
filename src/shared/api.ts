import type {
  AppConfig,
  Dimensions,
  ExifInfo,
  HashProgress,
  MoveResult,
  PhotoFile,
  ThumbBucket,
  ThumbStats
} from './types'

export interface ThumbProgress {
  done: number
  total: number
}

export interface RenameResult {
  ok: boolean
  path?: string
  reason?: string
}

export interface PhotoSorterApi {
  getConfig: () => Promise<AppConfig>
  updateConfig: (patch: Partial<AppConfig>) => Promise<AppConfig>
  pickFolder: () => Promise<string | null>
  pickTargetPath: () => Promise<string | null>
  setSource: (folder: string) => Promise<AppConfig>
  resetTargetsInsideSource: (folder: string) => Promise<AppConfig>
  renameTarget: (id: number, name: string) => Promise<RenameResult>
  setTargetPath: (id: number, path: string) => Promise<RenameResult>
  scan: (folder: string) => Promise<PhotoFile[]>
  move: (from: string, toDir: string) => Promise<MoveResult>
  exif: (path: string) => Promise<ExifInfo>
  dimensions: (path: string) => Promise<Dimensions | null>
  hashFiles: (paths: string[]) => Promise<Record<string, string>>
  onHashProgress: (callback: (progress: HashProgress) => void) => () => void
  prepareThumbs: (paths: string[], buckets: ThumbBucket[]) => Promise<boolean>
  thumbsStats: () => Promise<ThumbStats>
  clearThumbs: () => Promise<ThumbStats>
  onThumbProgress: (callback: (progress: ThumbProgress) => void) => () => void
  onThumbDone: (callback: () => void) => () => void
  reveal: (path: string) => Promise<boolean>
}
