import { useEffect, useState } from 'react'
import { photoUrl, thumbUrl, type DuplicateInfo } from '@shared/types'
import type { SessionPhoto } from '../state'
import { formatBytes } from '../utils'
import { useZoomPan } from '../hooks/useZoomPan'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
  DuplicateIcon,
  MinusIcon,
  PlusIcon,
  ResetIcon,
  UndoIcon
} from './Icons'

interface ViewerProps {
  photo: SessionPhoto | null
  index: number
  total: number
  duplicate?: DuplicateInfo
  movedTargetName?: string
  canUndo: boolean
  onUndo: () => void
  onPrev: () => void
  onSkip: () => void
}

export function Viewer({
  photo,
  index,
  total,
  duplicate,
  movedTargetName,
  canUndo,
  onUndo,
  onPrev,
  onSkip
}: ViewerProps): JSX.Element {
  const displayPath =
    photo?.status === 'moved' && photo.movedPath ? photo.movedPath : photo?.path ?? ''
  const { containerRef, transform, dragging, reset, zoomBy, pointerHandlers } =
    useZoomPan(displayPath || 'empty')
  const [highRes, setHighRes] = useState(false)

  useEffect(() => {
    setHighRes(false)
  }, [displayPath])

  useEffect(() => {
    if (transform.scale > 1 && !highRes) setHighRes(true)
  }, [transform.scale, highRes])

  if (!photo) {
    return (
      <section className="viewer viewer-empty">
        <div className="empty-card">
          <h2>Semua foto sudah diproses</h2>
          <p>Tidak ada foto tersisa di folder sumber ini.</p>
          <div className="empty-actions">
            <button className="primary-button" onClick={onUndo} disabled={!canUndo}>
              <UndoIcon size={16} />
              Undo pemindahan terakhir
            </button>
          </div>
        </div>
      </section>
    )
  }

  const isMoved = photo.status === 'moved'

  return (
    <section className="viewer">
      <div className="viewer-topbar">
        <div className="viewer-file">
          <span className="viewer-index">
            {index + 1} / {total}
          </span>
          <span className="viewer-name" title={displayPath}>
            {photo.name}
          </span>
          <span className="viewer-size">{formatBytes(photo.size)}</span>
        </div>
        <div className="viewer-badges">
          {duplicate && (
            <span
              className={`badge ${duplicate.kind === 'exact' ? 'badge-danger' : 'badge-warn'}`}
              title={
                duplicate.kind === 'exact'
                  ? `Duplikat identik dari ${duplicate.of}`
                  : `Mirip dengan ${duplicate.of} (jarak ${duplicate.distance})`
              }
            >
              <DuplicateIcon size={13} />
              {duplicate.kind === 'exact' ? 'Duplikat' : 'Mirip'}
            </span>
          )}
          {isMoved && (
            <span className="badge badge-moved">
              <CloseIcon size={12} />
              Dipindah ke {movedTargetName ?? 'folder tujuan'}
            </span>
          )}
          {transform.scale > 1 && (
            <span className="badge badge-muted">{Math.round(transform.scale * 100)}%</span>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className={`viewer-canvas ${dragging ? 'is-dragging' : ''} ${
          transform.scale > 1 ? 'is-zoomed' : ''
        }`}
        {...pointerHandlers}
      >
        <div
          className="viewer-image-wrap"
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`
          }}
        >
          <img
            key={`${displayPath}:${highRes ? 'full' : 'preview'}`}
            className="viewer-image"
            src={highRes ? photoUrl(displayPath) : thumbUrl(displayPath, 'preview')}
            alt={photo.name}
            decoding="async"
            draggable={!isMoved && transform.scale <= 1}
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', photo.path)
              event.dataTransfer.effectAllowed = 'move'
            }}
          />
        </div>
      </div>

      <div className="viewer-hints">
        <span>
          <kbd>1</kbd>–<kbd>4</kbd> pindah
        </span>
        <span>
          <kbd>→</kbd> lewati
        </span>
        <span>
          <kbd>←</kbd> kembali
        </span>
        <span>
          <kbd>Ctrl+Z</kbd> undo
        </span>
        <span>
          <kbd>scroll</kbd> zoom
        </span>
      </div>

      <div className="nav-controls">
        <button className="icon-button" onClick={onPrev} title="Foto sebelumnya (←)">
          <ArrowLeftIcon size={16} />
        </button>
        <button className="icon-button" onClick={onSkip} title="Lewati foto (→)">
          <ArrowRightIcon size={16} />
        </button>
      </div>

      <div className="zoom-controls">
        <button className="icon-button" onClick={() => zoomBy(1 / 1.35)} title="Perkecil">
          <MinusIcon size={16} />
        </button>
        <button className="icon-button" onClick={reset} title="Reset zoom">
          <ResetIcon size={15} />
        </button>
        <button className="icon-button" onClick={() => zoomBy(1.35)} title="Perbesar">
          <PlusIcon size={16} />
        </button>
      </div>
    </section>
  )
}
