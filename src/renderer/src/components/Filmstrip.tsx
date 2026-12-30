import { useEffect, useRef } from 'react'
import { thumbUrl, type DuplicateInfo, type TargetConfig } from '@shared/types'
import type { SessionPhoto } from '../state'
import { DuplicateIcon } from './Icons'

interface FilmstripProps {
  photos: SessionPhoto[]
  cursor: number
  targets: TargetConfig[]
  duplicates: Record<string, DuplicateInfo>
  onSelect: (index: number) => void
}

export function Filmstrip({
  photos,
  cursor,
  targets,
  duplicates,
  onSelect
}: FilmstripProps): JSX.Element {
  const itemsRef = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const element = itemsRef.current[cursor]
    if (element) element.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [cursor])

  return (
    <footer className="filmstrip">
      <div className="filmstrip-track">
        {photos.map((photo, index) => {
          const duplicate = duplicates[photo.originPath]
          const target = targets.find((item) => item.id === photo.movedTo)
          const path =
            photo.status === 'moved' && photo.movedPath ? photo.movedPath : photo.path
          return (
            <button
              key={photo.originPath}
              ref={(element) => {
                itemsRef.current[index] = element
              }}
              className={`thumb ${index === cursor ? 'is-current' : ''} ${
                photo.status === 'moved' ? 'is-moved' : ''
              } ${photo.status === 'skipped' ? 'is-skipped' : ''}`}
              onClick={() => onSelect(index)}
              title={`${photo.name}${target ? ` → ${target.name}` : ''}`}
            >
              <img
                src={thumbUrl(path, 'strip')}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
              />
              {duplicate && (
                <span className={`thumb-dup ${duplicate.kind}`}>
                  <DuplicateIcon size={10} />
                </span>
              )}
              {target && (
                <span
                  className="thumb-target"
                  style={{ ['--target-color' as string]: target.color }}
                />
              )}
              <span className="thumb-number">{index + 1}</span>
            </button>
          )
        })}
      </div>
    </footer>
  )
}
