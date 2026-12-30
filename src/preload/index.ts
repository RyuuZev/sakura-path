import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppConfig,
  Dimensions,
  ExifInfo,
  HashProgress,
  MoveResult,
  PhotoFile,
  ThumbBucket,
  ThumbStats
} from '../shared/types'
import type { ThumbProgress } from '../shared/api'

const api = {
  getConfig: (): Promise<AppConfig> => ipcRenderer.invoke('config:get'),
  updateConfig: (patch: Partial<AppConfig>): Promise<AppConfig> =>
    ipcRenderer.invoke('config:update', patch),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('folder:pick'),
  pickTargetPath: (): Promise<string | null> => ipcRenderer.invoke('target:pickPath'),
  setSource: (folder: string): Promise<AppConfig> =>
    ipcRenderer.invoke('config:setSource', folder),
  resetTargetsInsideSource: (folder: string): Promise<AppConfig> =>
    ipcRenderer.invoke('folder:ensureInsideSource', folder),
  renameTarget: (id: number, name: string): Promise<{ ok: boolean; path?: string; reason?: string }> =>
    ipcRenderer.invoke('target:rename', { id, name }),
  setTargetPath: (
    id: number,
    path: string
  ): Promise<{ ok: boolean; path?: string; reason?: string }> =>
    ipcRenderer.invoke('target:setPath', { id, path }),
  scan: (folder: string): Promise<PhotoFile[]> => ipcRenderer.invoke('fs:scan', folder),
  move: (from: string, toDir: string): Promise<MoveResult> =>
    ipcRenderer.invoke('fs:move', { from, toDir }),
  exif: (path: string): Promise<ExifInfo> => ipcRenderer.invoke('fs:exif', path),
  dimensions: (path: string): Promise<Dimensions | null> =>
    ipcRenderer.invoke('fs:dimensions', path),
  prepareThumbs: (paths: string[], buckets: ThumbBucket[]): Promise<boolean> =>
    ipcRenderer.invoke('thumbs:prepare', { paths, buckets }),
  thumbsStats: (): Promise<ThumbStats> => ipcRenderer.invoke('thumbs:stats'),
  clearThumbs: (): Promise<ThumbStats> => ipcRenderer.invoke('thumbs:clear'),
  onThumbProgress: (callback: (progress: ThumbProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ThumbProgress): void =>
      callback(progress)
    ipcRenderer.on('thumb:progress', listener)
    return () => ipcRenderer.removeListener('thumb:progress', listener)
  },
  onThumbDone: (callback: () => void): (() => void) => {
    const listener = (): void => callback()
    ipcRenderer.on('thumb:done', listener)
    return () => ipcRenderer.removeListener('thumb:done', listener)
  },
  hashFiles: (paths: string[]): Promise<Record<string, string>> =>
    ipcRenderer.invoke('fs:hash', paths),
  onHashProgress: (callback: (progress: HashProgress) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: HashProgress): void =>
      callback(progress)
    ipcRenderer.on('hash:progress', listener)
    return () => ipcRenderer.removeListener('hash:progress', listener)
  },
  reveal: (path: string): Promise<boolean> => ipcRenderer.invoke('fs:reveal', path)
}

export type PhotoSorterApi = typeof api

contextBridge.exposeInMainWorld('photoSorter', api)
