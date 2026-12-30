import { useEffect, useState } from 'react'
import type { Dimensions, DuplicateInfo, ExifInfo } from '@shared/types'
import type { SessionPhoto } from '../state'
import { formatBytes, formatDate, formatDimensions } from '../utils'
import { ExternalIcon } from './Icons'

interface InfoPanelProps {
  photo: SessionPhoto | null
  duplicate?: DuplicateInfo
  targetName?: string
}

function Row({ label, value, title }: { label: string; value: string; title?: string }): JSX.Element {
  return (
    <div className="info-row">
      <span className="info-label">{label}</span>
      <span className="info-value" title={title ?? value}>
        {value}
      </span>
    </div>
  )
}

export function InfoPanel({ photo, duplicate, targetName }: InfoPanelProps): JSX.Element {
  const [exif, setExif] = useState<ExifInfo>({})
  const [dimensions, setDimensions] = useState<Dimensions | undefined>(undefined)
  const displayPath = photo
    ? photo.status === 'moved' && photo.movedPath
      ? photo.movedPath
      : photo.path
    : ''
  const fileName = displayPath.split(/[\\/]/).pop() ?? ''

  useEffect(() => {
    let cancelled = false
    setExif({})
    setDimensions(undefined)
    if (!displayPath) return
    window.photoSorter
      .exif(displayPath)
      .then((info) => {
        if (!cancelled) setExif(info)
      })
      .catch(() => undefined)
    window.photoSorter
      .dimensions(displayPath)
      .then((size) => {
        if (!cancelled && size) setDimensions(size)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [displayPath])

  if (!photo) {
    return (
      <aside className="info-panel">
        <div className="info-empty">Pilih foto untuk melihat detailnya.</div>
      </aside>
    )
  }

  const width = dimensions?.width ?? exif.width
  const height = dimensions?.height ?? exif.height

  return (
    <aside className="info-panel">
      <div className="info-head">
        <span className="section-title">Info Foto</span>
        <button
          className="icon-button icon-button-sm"
          title="Buka di Explorer"
          onClick={() => window.photoSorter.reveal(displayPath)}
        >
          <ExternalIcon size={15} />
        </button>
      </div>

      <div className="info-group">
        <Row label="Nama" value={fileName} title={fileName} />
        <Row label="Ukuran" value={formatBytes(photo.size)} />
        <Row label="Dimensi" value={formatDimensions(width, height)} />
        <Row label="Tipe" value={photo.ext.replace('.', '').toUpperCase()} />
      </div>

      <div className="info-group">
        <Row label="Diambil" value={formatDate(exif.dateTaken)} />
        <Row label="Diubah" value={formatDate(photo.mtime)} />
      </div>

      {(exif.camera || exif.lens) && (
        <div className="info-group">
          <Row label="Kamera" value={exif.camera ?? '—'} />
          <Row label="Lensa" value={exif.lens ?? '—'} />
        </div>
      )}

      <div className="info-group">
        <Row label="Status" value={
          photo.status === 'moved'
            ? `Dipindah ke ${targetName ?? 'folder tujuan'}`
            : photo.status === 'skipped'
              ? 'Dilewati'
              : 'Belum diproses'
        } />
        {duplicate && (
          <Row
            label="Duplikat"
            value={duplicate.kind === 'exact' ? 'Identik' : `Mirip (jarak ${duplicate.distance})`}
            title={duplicate.of}
          />
        )}
      </div>

      <div className="info-group">
        <span className="info-label">Lokasi</span>
        <span className="info-path" title={displayPath}>
          {displayPath}
        </span>
      </div>
    </aside>
  )
}
