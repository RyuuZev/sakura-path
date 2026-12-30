import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { TARGET_COLORS, type AppConfig, type TargetConfig } from '../shared/types'

const CONFIG_FILE = () => join(app.getPath('userData'), 'photo-sorter.json')

export function defaultTargets(): TargetConfig[] {
  return [0, 1, 2, 3].map((index) => ({
    id: index + 1,
    name: String(index + 1),
    path: '',
    color: TARGET_COLORS[index]
  }))
}

function defaultConfig(): AppConfig {
  return {
    sourceFolder: null,
    targets: defaultTargets(),
    infoOpen: true,
    gridView: false,
    detectDuplicates: true
  }
}

let cache: AppConfig | null = null

function sanitize(input: unknown): AppConfig {
  const base = defaultConfig()
  if (!input || typeof input !== 'object') return base
  const raw = input as Partial<AppConfig>
  const targets = Array.isArray(raw.targets) ? raw.targets : []
  return {
    sourceFolder: typeof raw.sourceFolder === 'string' && raw.sourceFolder ? raw.sourceFolder : null,
    targets: base.targets.map((fallback) => {
      const found = targets.find((target) => target && target.id === fallback.id)
      if (!found) return fallback
      return {
        id: fallback.id,
        name:
          typeof found.name === 'string' && found.name.trim().length
            ? found.name.trim().slice(0, 60)
            : fallback.name,
        path: typeof found.path === 'string' ? found.path : '',
        color: typeof found.color === 'string' ? found.color : fallback.color
      }
    }),
    infoOpen: typeof raw.infoOpen === 'boolean' ? raw.infoOpen : base.infoOpen,
    gridView: typeof raw.gridView === 'boolean' ? raw.gridView : base.gridView,
    detectDuplicates:
      typeof raw.detectDuplicates === 'boolean' ? raw.detectDuplicates : base.detectDuplicates
  }
}

export async function loadConfig(): Promise<AppConfig> {
  if (cache) return cache
  try {
    const raw = await fs.readFile(CONFIG_FILE(), 'utf8')
    cache = sanitize(JSON.parse(raw.replace(/^\uFEFF/, '')))
  } catch {
    cache = defaultConfig()
  }
  return cache
}

export async function saveConfig(next: AppConfig): Promise<AppConfig> {
  cache = sanitize(next)
  try {
    await fs.mkdir(app.getPath('userData'), { recursive: true })
    await fs.writeFile(CONFIG_FILE(), JSON.stringify(cache, null, 2), 'utf8')
  } catch (error) {
    console.error('Gagal menyimpan config:', error)
  }
  return cache
}

export async function updateConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  const current = await loadConfig()
  return saveConfig({ ...current, ...patch, targets: patch.targets ?? current.targets })
}
