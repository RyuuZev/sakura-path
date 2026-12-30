import { thumbUrl, type DuplicateInfo, type TargetConfig } from '@shared/types'
import type { SessionPhoto } from '../state'
import { DuplicateIcon } from './Icons'

interface GridProps {
  photos: SessionPhoto[]
  cursor: number
  targets: TargetConfig[]
  duplicates: Record<string, DuplicateInfo>
  onOpen: (index: number) => void
}

export function Grid({
  photos,
  cursor,
  targets,
  duplicates,
  onOpen
}: GridProps): JSX.Element {
  return (
    <section className="grid-view">
      <div className="grid-track">
        {photos.map((photo, index) => {
          const duplicate = duplicates[photo.originPath]
          const target = targets.find((item) => item.id === photo.movedTo)
          const path =
            photo.status === 'moved' && photo.movedPath ? photo.movedPath : photo.path
          return (
            <button
              key={photo.originPath}
              className={`grid-card ${index === cursor ? 'is-current' : ''} ${
                photo.status !== 'pending' ? 'is-done' : ''
              }`}
              onClick={() => onOpen(index)}
              title={photo.name}
            >
              <div className="grid-thumb">
                <img
                  src={thumbUrl(path, 'grid')}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                {duplicate && (
                  <span className={`grid-badge ${duplicate.kind}`}>
                    <DuplicateIcon size={11} />
                    {duplicate.kind === 'exact' ? 'Duplikat' : 'Mirip'}
                  </span>
                )}
                {target && (
                  <span
                    className="grid-target"
                    style={{ ['--target-color' as string]: target.color }}
                  >
                    {target.name}
                  </span>
                )}
                {photo.status === 'skipped' && <span className="grid-skipped">Dilewati</span>}
              </div>
              <div className="grid-meta">
                <span className="grid-name">{photo.name}</span>
                <span className="grid-number">{index + 1}</span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
