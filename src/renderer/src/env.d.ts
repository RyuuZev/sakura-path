import type { PhotoSorterApi } from '../../shared/api'

declare global {
  interface Window {
    photoSorter: PhotoSorterApi
  }
}

export {}
