import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { loadConfig, saveConfig, updateConfig } from './config'
import {
  hashFiles,
  movePhoto,
  readDimensions,
  readExif,
  renameTargetFolder,
  scanFolder
} from './files'
import { clearThumbs, pruneThumbs, startPrepare, thumbsStats } from './thumbnails'
import type { AppConfig, TargetConfig, ThumbBucket } from '../shared/types'

function isInside(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child))
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

async function ensureTargets(targets: TargetConfig[]): Promise<void> {
  for (const target of targets) {
    if (!target.path) continue
    try {
      await fs.mkdir(target.path, { recursive: true })
    } catch {
      // Folder mungkin berada di drive yang tidak tersedia.
    }
  }
}

function remapTargets(
  targets: TargetConfig[],
  oldSource: string | null,
  newSource: string
): TargetConfig[] {
  return targets.map((target, index) => {
    if (!target.path) {
      return { ...target, path: join(newSource, String(index + 1)) }
    }
    if (oldSource && isInside(oldSource, target.path)) {
      const rel = relative(resolve(oldSource), resolve(target.path))
      return { ...target, path: join(newSource, rel) }
    }
    if (!isAbsolute(target.path)) {
      return { ...target, path: join(newSource, String(index + 1)) }
    }
    return target
  })
}

export function registerIpc(): void {
  ipcMain.handle('config:get', async () => loadConfig())

  ipcMain.handle('config:update', async (_event, patch: Partial<AppConfig>) => {
    const config = await updateConfig(patch)
    await ensureTargets(config.targets)
    return config
  })

  ipcMain.handle('folder:pick', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender) ?? undefined
    const result = window
      ? await dialog.showOpenDialog(window, { properties: ['openDirectory'] })
      : await dialog.showOpenDialog({ properties: ['openDirectory'] })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('config:setSource', async (_event, folder: string) => {
    const current = await loadConfig()
    const nextSource = resolve(folder)
    const targets = remapTargets(current.targets, current.sourceFolder, nextSource)
    const config = await saveConfig({ ...current, sourceFolder: nextSource, targets })
    await ensureTargets(config.targets)
    return config
  })

  ipcMain.handle('target:rename', async (_event, payload: { id: number; name: string }) => {
    const current = await loadConfig()
    const target = current.targets.find((item) => item.id === payload.id)
    if (!target) return { ok: false, reason: 'Folder tujuan tidak ditemukan.' }
    if (!target.path) return { ok: false, reason: 'Folder tujuan belum punya lokasi.' }
    const renamed = await renameTargetFolder(target.path, payload.name)
    if (!renamed.ok || !renamed.path) return renamed
    const targets = current.targets.map((item) =>
      item.id === payload.id
        ? { ...item, name: payload.name.trim().slice(0, 60), path: renamed.path as string }
        : item
    )
    await saveConfig({ ...current, targets })
    return { ok: true, path: renamed.path }
  })

  ipcMain.handle('target:setPath', async (_event, payload: { id: number; path: string }) => {
    const current = await loadConfig()
    if (!current.targets.some((item) => item.id === payload.id)) {
      return { ok: false, reason: 'Folder tujuan tidak ditemukan.' }
    }
    const nextPath = resolve(payload.path)
    try {
      await fs.mkdir(nextPath, { recursive: true })
    } catch {
      return { ok: false, reason: 'Folder tidak bisa dibuat di lokasi tersebut.' }
    }
    const targets = current.targets.map((item) =>
      item.id === payload.id ? { ...item, path: nextPath } : item
    )
    await saveConfig({ ...current, targets })
    return { ok: true, path: nextPath }
  })

  ipcMain.handle('target:pickPath', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender) ?? undefined
    const result = window
      ? await dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] })
      : await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('folder:ensureInsideSource', async (_event, folder: string) => {
    const current = await loadConfig()
    const source = current.sourceFolder ?? folder
    const targets = current.targets.map((target, index) => ({
      ...target,
      path: join(source, String(index + 1))
    }))
    const config = await saveConfig({ ...current, targets })
    await ensureTargets(config.targets)
    return config
  })

  ipcMain.handle('fs:scan', async (_event, folder: string) => scanFolder(resolve(folder)))

  ipcMain.handle('fs:move', async (_event, payload: { from: string; toDir: string }) =>
    movePhoto(payload.from, payload.toDir)
  )

  ipcMain.handle('fs:exif', async (_event, path: string) => readExif(resolve(path)))

  ipcMain.handle('fs:dimensions', async (_event, path: string) => readDimensions(resolve(path)))

  ipcMain.handle(
    'thumbs:prepare',
    (event, payload: { paths: string[]; buckets: ThumbBucket[] }) => {
      startPrepare(
        payload.paths.map((path) => resolve(path)),
        payload.buckets,
        (progress) => {
          if (!event.sender.isDestroyed()) event.sender.send('thumb:progress', progress)
        },
        () => {
          if (!event.sender.isDestroyed()) event.sender.send('thumb:done', {})
          void pruneThumbs()
        }
      )
      return true
    }
  )

  ipcMain.handle('thumbs:stats', async () => thumbsStats())

  ipcMain.handle('thumbs:clear', async () => clearThumbs())

  ipcMain.handle('fs:hash', async (event, paths: string[]) =>
    hashFiles(paths, (path, done, total) => {
      if (!event.sender.isDestroyed()) {
        event.sender.send('hash:progress', { path, done, total })
      }
    })
  )

  ipcMain.handle('fs:reveal', async (_event, path: string) => {
    shell.showItemInFolder(resolve(path))
    return true
  })
}
