import {
  app,
  BrowserWindow,
  net,
  protocol,
  session,
  shell
} from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerIpc } from './ipc'
import { ensureThumb, pruneThumbs, type EnsureOptions } from './thumbnails'
import type { ThumbBucket } from '../shared/types'

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'])

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'photo',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true
    }
  },
  {
    scheme: 'thumb',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true
    }
  }
])

const WINDOW_STATE_FILE = () => join(app.getPath('userData'), 'window-state.json')

interface WindowState {
  width: number
  height: number
  x?: number
  y?: number
  maximized?: boolean
}

async function loadWindowState(): Promise<WindowState> {
  try {
    const raw = await fs.readFile(WINDOW_STATE_FILE(), 'utf8')
    const parsed = JSON.parse(raw) as WindowState
    if (typeof parsed.width === 'number' && typeof parsed.height === 'number') return parsed
  } catch {
    // Pakai ukuran default kalau belum ada state.
  }
  return { width: 1320, height: 860 }
}

async function saveWindowState(window: BrowserWindow): Promise<void> {
  if (window.isDestroyed()) return
  const bounds = window.getNormalBounds()
  const state: WindowState = {
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    maximized: window.isMaximized()
  }
  try {
    await fs.writeFile(WINDOW_STATE_FILE(), JSON.stringify(state), 'utf8')
  } catch {
    // Tidak fatal.
  }
}

function decodeBase64Path(encoded: string): string | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = Buffer.from(base64, 'base64').toString('utf8')
    return decoded || null
  } catch {
    return null
  }
}

function decodePhotoUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl)
    if (url.host !== 'img') return null
    return decodeBase64Path(url.pathname.replace(/^\//, ''))
  } catch {
    return null
  }
}

function decodeThumbUrl(rawUrl: string): { bucket: ThumbBucket; path: string } | null {
  try {
    const url = new URL(rawUrl)
    if (url.host !== 'img') return null
    const segments = url.pathname.replace(/^\//, '').split('/')
    if (segments.length !== 2) return null
    const bucket = segments[0]
    if (bucket !== 'strip' && bucket !== 'grid' && bucket !== 'preview') return null
    const path = decodeBase64Path(segments[1])
    if (!path) return null
    return { bucket, path }
  } catch {
    return null
  }
}

function isAllowedImagePath(filePath: string): boolean {
  const lower = filePath.toLowerCase()
  for (const extension of IMAGE_EXTENSIONS) {
    if (lower.endsWith(extension)) return true
  }
  return false
}

function contentTypeFor(filePath: string): string {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.bmp')) return 'image/bmp'
  if (lower.endsWith('.avif')) return 'image/avif'
  return 'image/jpeg'
}

function withCacheHeaders(response: Response, contentType: string): Response {
  const headers = new Headers(response.headers)
  headers.set('Content-Type', contentType)
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

async function serveFile(filePath: string, contentType: string): Promise<Response> {
  try {
    const response = await net.fetch(pathToFileURL(filePath).toString())
    if (!response.ok) return new Response('Not found', { status: 404 })
    return withCacheHeaders(response, contentType)
  } catch {
    return new Response('Not found', { status: 404 })
  }
}

async function handlePhotoRequest(request: Request): Promise<Response> {
  const filePath = decodePhotoUrl(request.url)
  if (!filePath || !isAllowedImagePath(filePath)) {
    return new Response('Not found', { status: 404 })
  }
  return serveFile(filePath, contentTypeFor(filePath))
}

async function handleThumbRequest(request: Request): Promise<Response> {
  const parsed = decodeThumbUrl(request.url)
  if (!parsed || !isAllowedImagePath(parsed.path)) {
    return new Response('Not found', { status: 404 })
  }
  const options: EnsureOptions = { touch: true }
  const file = await ensureThumb(parsed.path, parsed.bucket, options)
  if (!file) return new Response('Not found', { status: 404 })
  return serveFile(file, 'image/jpeg')
}

async function createWindow(): Promise<void> {
  const state = await loadWindowState()
  const window = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#0e0f11',
    autoHideMenuBar: true,
    title: 'Photo Sorter',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  if (state.maximized) window.maximize()

  window.once('ready-to-show', () => window.show())
  window.on('close', () => {
    void saveWindowState(window)
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    await window.loadURL(devUrl)
  } else {
    await window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  app.setAppUserModelId('com.photosorter.app')
  registerIpc()

  if (!process.env['ELECTRON_RENDERER_URL']) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; img-src 'self' photo: thumb: data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'"
          ]
        }
      })
    })
  }

  protocol.handle('photo', handlePhotoRequest)
  protocol.handle('thumb', handleThumbRequest)

  await createWindow()

  void pruneThumbs()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
