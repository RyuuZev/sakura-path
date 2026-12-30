import { useEffect, useState } from 'react'
import type { TargetConfig } from '@shared/types'
import { basename } from '../utils'
import { FolderIcon, PlusIcon } from './Icons'

interface SidebarProps {
  targets: TargetConfig[]
  counts: Record<number, number>
  total: number
  moved: number
  skipped: number
  remaining: number
  duplicateCount: number
  hasCurrent: boolean
  onMoveCurrent: (targetId: number) => void
  onRename: (id: number, name: string) => void
  onChangePath: (id: number) => void
  onResetTargets: () => void
  onDropPhoto: (targetId: number, path: string) => void
}

interface TargetCardProps {
  target: TargetConfig
  index: number
  count: number
  onMove: () => void
  onRename: (name: string) => void
  onChangePath: () => void
  onDropPhoto: (path: string) => void
}

function TargetCard({
  target,
  index,
  count,
  onMove,
  onRename,
  onChangePath,
  onDropPhoto
}: TargetCardProps): JSX.Element {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(basename(target.path) || target.name)
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    if (!editing) setValue(basename(target.path) || target.name)
  }, [target.path, target.name, editing])

  const commit = (): void => {
    setEditing(false)
    const next = value.trim()
    if (next && next !== (basename(target.path) || target.name)) onRename(next)
  }

  return (
    <div
      className={`target-card ${dragOver ? 'is-drag-over' : ''} ${!target.path ? 'is-empty' : ''}`}
      style={{ ['--target-color' as string]: target.color }}
      onClick={() => {
        if (editing) return
        if (target.path) onMove()
        else onChangePath()
      }}
      onDragOver={(event) => {
        if (!target.path) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragOver(false)
        const path = event.dataTransfer.getData('text/plain')
        if (path && target.path) onDropPhoto(path)
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && target.path) onMove()
      }}
    >
      <div className="target-key">{index + 1}</div>
      <div className="target-main">
        {editing ? (
          <input
            className="target-name-input"
            value={value}
            autoFocus
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => setValue(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.key === 'Enter') commit()
              if (event.key === 'Escape') {
                setEditing(false)
                setValue(basename(target.path) || target.name)
              }
            }}
          />
        ) : (
          <span
            className="target-name"
            title="Klik dua kali untuk mengganti nama folder"
            onDoubleClick={(event) => {
              event.stopPropagation()
              if (target.path) setEditing(true)
            }}
          >
            {target.path ? basename(target.path) : target.name}
          </span>
        )}
        <span className="target-meta">
          {target.path ? `${count} foto` : 'Belum diatur'}
        </span>
      </div>
      <button
        className="target-path-button"
        title="Ubah lokasi folder"
        onClick={(event) => {
          event.stopPropagation()
          onChangePath()
        }}
      >
        <FolderIcon size={15} />
      </button>
      {!target.path && (
        <span className="target-warning" title="Folder belum diatur">
          <PlusIcon size={12} />
        </span>
      )}
    </div>
  )
}

export function Sidebar({
  targets,
  counts,
  total,
  moved,
  skipped,
  remaining,
  duplicateCount,
  hasCurrent,
  onMoveCurrent,
  onRename,
  onChangePath,
  onResetTargets,
  onDropPhoto
}: SidebarProps): JSX.Element {
  return (
    <aside className="sidebar">
      <div className="sidebar-section">
        <div className="section-title">
          <span>Folder Tujuan</span>
          <span className="section-hint">tekan 1–4</span>
        </div>
        <div className={`target-list ${hasCurrent ? '' : 'is-disabled'}`}>
          {targets.map((target, index) => (
            <TargetCard
              key={target.id}
              target={target}
              index={index}
              count={counts[target.id] ?? 0}
              onMove={() => onMoveCurrent(target.id)}
              onRename={(name) => onRename(target.id, name)}
              onChangePath={() => onChangePath(target.id)}
              onDropPhoto={(path) => onDropPhoto(target.id, path)}
            />
          ))}
        </div>
        <button className="ghost-button" onClick={onResetTargets}>
          <PlusIcon size={14} />
          Buat folder 1–4 di folder sumber
        </button>
      </div>

      <div className="sidebar-section">
        <div className="section-title">
          <span>Sesi</span>
        </div>
        <div className="stats-grid">
          <div className="stat">
            <span className="stat-value">{total}</span>
            <span className="stat-label">Total</span>
          </div>
          <div className="stat">
            <span className="stat-value">{moved}</span>
            <span className="stat-label">Dipindah</span>
          </div>
          <div className="stat">
            <span className="stat-value">{skipped}</span>
            <span className="stat-label">Dilewati</span>
          </div>
          <div className="stat">
            <span className="stat-value">{remaining}</span>
            <span className="stat-label">Sisa</span>
          </div>
        </div>
        {duplicateCount > 0 && (
          <div className="sidebar-note">
            {duplicateCount} foto terindikasi duplikat, ditandai dengan badge.
          </div>
        )}
      </div>

      <div className="sidebar-section sidebar-help">
        <div className="section-title">
          <span>Pintasan</span>
        </div>
        <ul className="shortcut-list">
          <li>
            <kbd>1</kbd>–<kbd>4</kbd> pindahkan foto
          </li>
          <li>
            <kbd>→</kbd> lewati · <kbd>←</kbd> kembali
          </li>
          <li>
            <kbd>Ctrl</kbd>+<kbd>Z</kbd> batalkan
          </li>
          <li>
            <kbd>G</kbd> grid · <kbd>I</kbd> info
          </li>
        </ul>
      </div>
    </aside>
  )
}
