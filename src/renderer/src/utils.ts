export function dirname(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  if (index <= 0) return normalized
  return normalized.slice(0, index)
}

export function basename(path: string): string {
  const normalized = path.replace(/[\\/]+$/, '')
  const index = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'))
  return index === -1 ? normalized : normalized.slice(index + 1)
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const decimals = value >= 100 || unit === 0 ? 0 : 1
  return `${value.toFixed(decimals)} ${units[unit]}`
}

export function formatDate(value: number | undefined): string {
  if (!value) return '—'
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value))
  } catch {
    return '—'
  }
}

export function formatDimensions(width?: number, height?: number): string {
  if (!width || !height) return '—'
  return `${width} × ${height}`
}

export function shortenPath(path: string, max = 52): string {
  if (path.length <= max) return path
  const head = path.slice(0, Math.floor(max * 0.42))
  const tail = path.slice(path.length - Math.floor(max * 0.48))
  return `${head}…${tail}`
}
