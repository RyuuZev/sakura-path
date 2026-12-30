import { useEffect, useState } from 'react'
import type { AppConfig, TargetConfig, ThumbStats } from '@shared/types'
import { basename, formatBytes } from '../utils'
import { CloseIcon, FolderIcon } from './Icons'

interface SettingsDialogProps {
  config: AppConfig
  onClose: () => void
  onRename: (id: number, name: string) => void
  onChangePath: (id: number) => void
  onResetTargets: () => void
  onToggleDuplicates: (enabled: boolean) => void
  onNotify: (kind: 'info' | 'success' | 'error', message: string) => void
}

function TargetRow({
  target,
  index,
  onRename,
  onChangePath
}: {
  target: TargetConfig
  index: number
  onRename: (name: string) => void
  onChangePath: () => void
}): JSX.Element {
  const [value, setValue] = useState(target.path ? basename(target.path) : target.name)

  useEffect(() => {
    setValue(target.path ? basename(target.path) : target.name)
  }, [target.path, target.name])

  const commit = (): void => {
    const next = value.trim()
    if (next && next !== (target.path ? basename(target.path) : target.name)) onRename(next)
  }

  return (
    <div className="settings-row" style={{ ['--target-color' as string]: target.color }}>
      <span className="settings-key">{index + 1}</span>
      <div className="settings-fields">
        <input
          className="text-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
          placeholder={`Nama folder ${index + 1}`}
        />
        <span className="settings-path" title={target.path}>
          {target.path || 'Belum ada lokasi folder'}
        </span>
      </div>
      <button className="ghost-button small" onClick={onChangePath}>
        <FolderIcon size={14} />
        Ubah
      </button>
    </div>
  )
}

export function SettingsDialog({
  config,
  onClose,
  onRename,
  onChangePath,
  onResetTargets,
  onToggleDuplicates,
  onNotify
}: SettingsDialogProps): JSX.Element {
  const [thumbStats, setThumbStats] = useState<ThumbStats | null>(null)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    let cancelled = false
    window.photoSorter
      .thumbsStats()
      .then((stats) => {
        if (!cancelled) setThumbStats(stats)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const clearCache = async (): Promise<void> => {
    setClearing(true)
    try {
      const cleared = await window.photoSorter.clearThumbs()
      setThumbStats({ files: 0, bytes: 0 })
      onNotify('success', `Cache pratinjau dibersihkan (${formatBytes(cleared.bytes)}).`)
    } catch {
      onNotify('error', 'Gagal membersihkan cache pratinjau.')
    } finally {
      setClearing(false)
    }
  }

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [onClose])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2>Pengaturan</h2>
            <p className="modal-sub">
              Ubah nama folder tujuan (klik nama lalu Enter) atau arahkan ke lokasi lain.
            </p>
          </div>
          <button className="icon-button" onClick={onClose} title="Tutup">
            <CloseIcon size={17} />
          </button>
        </div>

        <div className="settings-source">
          <span className="info-label">Folder sumber</span>
          <span className="settings-path" title={config.sourceFolder ?? ''}>
            {config.sourceFolder ?? 'Belum dipilih'}
          </span>
        </div>

        <div className="settings-list">
          {config.targets.map((target, index) => (
            <TargetRow
              key={target.id}
              target={target}
              index={index}
              onRename={(name) => onRename(target.id, name)}
              onChangePath={() => onChangePath(target.id)}
            />
          ))}
        </div>

        <div className="settings-cache">
          <div className="settings-cache-info">
            <span className="info-label">Cache pratinjau</span>
            <span className="settings-path">
              {thumbStats
                ? `${thumbStats.files} file · ${formatBytes(thumbStats.bytes)} (maks 1,5 GB)`
                : 'Menghitung…'}
            </span>
          </div>
          <button
            className="ghost-button small"
            onClick={() => void clearCache()}
            disabled={clearing || (thumbStats?.files ?? 0) === 0}
          >
            {clearing ? 'Membersihkan…' : 'Bersihkan'}
          </button>
        </div>

        <div className="modal-actions">
          <button className="ghost-button" onClick={onResetTargets}>
            Buat folder 1–4 di folder sumber
          </button>
          <label className="switch">
            <input
              type="checkbox"
              checked={config.detectDuplicates}
              onChange={(event) => onToggleDuplicates(event.target.checked)}
            />
            <span className="switch-track">
              <span className="switch-thumb" />
            </span>
            Deteksi duplikat
          </label>
        </div>

        <p className="modal-foot">
          Memindahkan foto memindahkan file asli. Gunakan Ctrl+Z jika salah pindah.
        </p>
      </div>
    </div>
  )
}
