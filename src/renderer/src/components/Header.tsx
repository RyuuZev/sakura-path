import { shortenPath } from '../utils'
import {
  DuplicateIcon,
  FolderOpenIcon,
  GridIcon,
  InfoIcon,
  SettingsIcon,
  UndoIcon
} from './Icons'

interface HeaderProps {
  sourceFolder: string | null
  total: number
  processed: number
  remaining: number
  duplicateCount: number
  dupProgress: { done: number; total: number } | null
  thumbProgress: { done: number; total: number } | null
  gridView: boolean
  infoOpen: boolean
  canUndo: boolean
  onPickSource: () => void
  onToggleGrid: () => void
  onToggleInfo: () => void
  onOpenSettings: () => void
  onUndo: () => void
}

export function Header({
  sourceFolder,
  total,
  processed,
  remaining,
  duplicateCount,
  dupProgress,
  thumbProgress,
  gridView,
  infoOpen,
  canUndo,
  onPickSource,
  onToggleGrid,
  onToggleInfo,
  onOpenSettings,
  onUndo
}: HeaderProps): JSX.Element {
  const percent = total === 0 ? 0 : Math.round((processed / total) * 100)

  return (
    <header className="header">
      <div className="header-brand">
        <div className="brand-mark">PS</div>
        <div className="brand-text">
          <span className="brand-title">Photo Sorter</span>
          <button className="source-button" onClick={onPickSource} title="Ganti folder sumber">
            <FolderOpenIcon size={14} />
            <span>{sourceFolder ? shortenPath(sourceFolder, 46) : 'Pilih folder foto'}</span>
          </button>
        </div>
      </div>

      <div className="header-progress">
        {total > 0 ? (
          <>
            <div className="progress-meta">
              <strong>
                {processed}
                <span className="dim"> / {total}</span>
              </strong>
              <span className="dim">{remaining} tersisa</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
          </>
        ) : (
          <span className="dim">Belum ada foto yang dimuat</span>
        )}
      </div>

      <div className="header-actions">
        {thumbProgress ? (
          <span className="chip chip-muted" title="Sedang menyiapkan pratinjau">
            Menyiapkan pratinjau {thumbProgress.done}/{thumbProgress.total}
          </span>
        ) : null}

        {dupProgress ? (
          <span className="chip chip-muted" title="Sedang memeriksa duplikat">
            <DuplicateIcon size={14} />
            Memeriksa {dupProgress.done}/{dupProgress.total}
          </span>
        ) : duplicateCount > 0 ? (
          <span className="chip chip-warn" title="Foto duplikat terdeteksi">
            <DuplicateIcon size={14} />
            {duplicateCount} duplikat
          </span>
        ) : null}

        <button
          className="icon-button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo pemindahan terakhir (Ctrl+Z)"
        >
          <UndoIcon size={17} />
        </button>
        <button
          className={`icon-button ${gridView ? 'is-active' : ''}`}
          onClick={onToggleGrid}
          title="Tampilan grid (G)"
        >
          <GridIcon size={17} />
        </button>
        <button
          className={`icon-button ${infoOpen ? 'is-active' : ''}`}
          onClick={onToggleInfo}
          title="Panel info (I)"
        >
          <InfoIcon size={17} />
        </button>
        <button className="icon-button" onClick={onOpenSettings} title="Pengaturan folder tujuan">
          <SettingsIcon size={17} />
        </button>
      </div>
    </header>
  )
}
