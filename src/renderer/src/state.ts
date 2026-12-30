import type { DuplicateInfo, PhotoFile, PhotoStatus } from '@shared/types'

export interface SessionPhoto extends PhotoFile {
  originPath: string
  status: PhotoStatus
  movedTo?: number
  movedPath?: string
}

export interface UndoEntry {
  index: number
  targetId: number
  originalPath: string
  movedPath: string
}

export interface SessionState {
  photos: SessionPhoto[]
  cursor: number
  undo: UndoEntry[]
  duplicates: Record<string, DuplicateInfo>
  dupProgress: { done: number; total: number } | null
}

export type SessionAction =
  | { type: 'load'; files: PhotoFile[] }
  | { type: 'move'; index: number; targetId: number; movedPath: string }
  | { type: 'undo'; entry: UndoEntry }
  | { type: 'skip'; index: number }
  | { type: 'cursor'; index: number }
  | { type: 'duplicates'; duplicates: Record<string, DuplicateInfo> }
  | { type: 'dupProgress'; progress: SessionState['dupProgress'] | undefined }
  | { type: 'reset' }

export const initialSession: SessionState = {
  photos: [],
  cursor: 0,
  undo: [],
  duplicates: {},
  dupProgress: null
}

export function nextPendingIndex(photos: SessionPhoto[], from: number): number {
  for (let index = from + 1; index < photos.length; index += 1) {
    if (photos[index].status === 'pending') return index
  }
  for (let index = 0; index < from; index += 1) {
    if (photos[index].status === 'pending') return index
  }
  return Math.min(from, Math.max(photos.length - 1, 0))
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'load': {
      return {
        photos: action.files.map((file) => ({
          ...file,
          originPath: file.path,
          status: 'pending'
        })),
        cursor: 0,
        undo: [],
        duplicates: {},
        dupProgress: null
      }
    }
    case 'move': {
      const current = state.photos[action.index]
      if (!current) return state
      const photos = state.photos.map((photo, index) =>
        index === action.index
          ? {
              ...photo,
              status: 'moved' as PhotoStatus,
              movedTo: action.targetId,
              movedPath: action.movedPath
            }
          : photo
      )
      return {
        ...state,
        photos,
        cursor: nextPendingIndex(photos, action.index),
        undo: [
          ...state.undo,
          {
            index: action.index,
            targetId: action.targetId,
            originalPath: current.path,
            movedPath: action.movedPath
          }
        ]
      }
    }
    case 'undo': {
      const photos = state.photos.map((photo, index) =>
        index === action.entry.index
          ? {
              ...photo,
              path: action.entry.originalPath,
              status: 'pending' as PhotoStatus,
              movedTo: undefined,
              movedPath: undefined
            }
          : photo
      )
      const undo = state.undo.filter((entry) => entry !== action.entry)
      return { ...state, photos, undo, cursor: action.entry.index }
    }
    case 'skip': {
      const current = state.photos[action.index]
      if (!current || current.status === 'moved') return state
      const photos = state.photos.map((photo, index) =>
        index === action.index ? { ...photo, status: 'skipped' as PhotoStatus } : photo
      )
      return { ...state, photos, cursor: nextPendingIndex(photos, action.index) }
    }
    case 'cursor': {
      const max = Math.max(state.photos.length - 1, 0)
      return { ...state, cursor: Math.min(Math.max(action.index, 0), max) }
    }
    case 'duplicates':
      return { ...state, duplicates: { ...state.duplicates, ...action.duplicates } }
    case 'dupProgress':
      return { ...state, dupProgress: action.progress ?? null }
    case 'reset':
      return initialSession
    default:
      return state
  }
}

export function countByTarget(photos: SessionPhoto[]): Record<number, number> {
  const counts: Record<number, number> = {}
  for (const photo of photos) {
    if (photo.status === 'moved' && typeof photo.movedTo === 'number') {
      counts[photo.movedTo] = (counts[photo.movedTo] ?? 0) + 1
    }
  }
  return counts
}
