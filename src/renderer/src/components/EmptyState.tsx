import { FolderOpenIcon, SearchIcon } from './Icons'

interface EmptyStateProps {
  hasSource: boolean
  onPickSource: () => void
}

export function EmptyState({ hasSource, onPickSource }: EmptyStateProps): JSX.Element {
  if (!hasSource) {
    return (
      <section className="viewer viewer-empty">
        <div className="empty-card">
          <div className="empty-icon">
            <FolderOpenIcon size={30} />
          </div>
          <h2>Mulai sortir foto</h2>
          <p>
            Pilih folder yang berisi foto. Foto akan ditampilkan satu per satu, lalu kamu bisa
            memindahkannya ke folder tujuan dengan tombol <kbd>1</kbd>–<kbd>4</kbd>.
          </p>
          <div className="empty-actions">
            <button className="primary-button" onClick={onPickSource}>
              <FolderOpenIcon size={16} />
              Pilih Folder Foto
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="viewer viewer-empty">
      <div className="empty-card">
        <div className="empty-icon">
          <SearchIcon size={28} />
        </div>
        <h2>Tidak ada foto di folder ini</h2>
        <p>
          Folder sumber tidak berisi file gambar yang didukung (JPG, PNG, WEBP, GIF, BMP, AVIF).
        </p>
        <div className="empty-actions">
          <button className="primary-button" onClick={onPickSource}>
            <FolderOpenIcon size={16} />
            Pilih Folder Lain
          </button>
        </div>
      </div>
    </section>
  )
}
