import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { AppConfig, PhotoFile } from '@shared/types'
import { countByTarget, initialSession, sessionReducer } from './state'
import { basename, dirname } from './utils'
import { detectDuplicates } from './duplicates'
import { useKeyboard } from './hooks/useKeyboard'
import { Header } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { Viewer } from './components/Viewer'
import { Filmstrip } from './components/Filmstrip'
import { Grid } from './components/Grid'
import { InfoPanel } from './components/InfoPanel'
import { SettingsDialog } from './components/SettingsDialog'
import { EmptyState } from './components/EmptyState'
import { Toasts, type ToastItem } from './components/Toasts'

export function App(): JSX.Element {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [session, dispatch] = useReducer(sessionReducer, initialSession)
  const [sessionKey, setSessionKey] = useState(0)
  const [scanning, setScanning] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [thumbProgress, setThumbProgress] = useState<{ done: number; total: number } | null>(null)
  const [thumbsReady, setThumbsReady] = useState(false)

  const toastId = useRef(0)
  const scanSnapshot = useRef<PhotoFile[]>([])
  const busy = useRef(false)

  const addToast = useCallback((kind: ToastItem['kind'], message: string) => {
    const id = (toastId.current += 1)
    setToasts((previous) => [...previous.slice(-3), { id, kind, message }])
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id))
    }, 3800)
  }, [])

  const loadPhotos = useCallback(
    async (folder: string) => {
      setScanning(true)
      try {
        const files = await window.photoSorter.scan(folder)
        scanSnapshot.current = files
        setThumbsReady(false)
        setThumbProgress(files.length > 0 ? { done: 0, total: files.length } : null)
        dispatch({ type: 'load', files })
        setSessionKey((key) => key + 1)
        if (files.length > 0) {
          void window.photoSorter.prepareThumbs(
            files.map((file) => file.path),
            ['strip', 'grid']
          )
        } else {
          setThumbsReady(true)
        }
      } catch (error) {
        addToast('error', `Gagal membaca folder: ${(error as Error).message}`)
      } finally {
        setScanning(false)
      }
    },
    [addToast]
  )

  useEffect(() => {
    let cancelled = false
    window.photoSorter
      .getConfig()
      .then(async (loaded) => {
        if (cancelled) return
        setConfig(loaded)
        if (loaded.sourceFolder) await loadPhotos(loaded.sourceFolder)
      })
      .catch((error) => {
        addToast('error', `Gagal memuat pengaturan: ${(error as Error).message}`)
      })
    return () => {
      cancelled = true
    }
  }, [addToast, loadPhotos])

  useEffect(() => {
    const offProgress = window.photoSorter.onThumbProgress((progress) => setThumbProgress(progress))
    const offDone = window.photoSorter.onThumbDone(() => {
      setThumbProgress(null)
      setThumbsReady(true)
    })
    return () => {
      offProgress()
      offDone()
    }
  }, [])

  useEffect(() => {
    const targets: string[] = []
    for (const offset of [0, 1, 2, -1]) {
      const neighbor = session.photos[session.cursor + offset]
      if (!neighbor) continue
      const path = neighbor.status === 'moved' && neighbor.movedPath ? neighbor.movedPath : neighbor.path
      if (path && !targets.includes(path)) targets.push(path)
    }
    if (targets.length > 0) void window.photoSorter.prepareThumbs(targets, ['preview'])
  }, [session.cursor, session.photos])

  useEffect(() => {
    if (!config?.detectDuplicates || sessionKey === 0 || !thumbsReady) return
    const photos = scanSnapshot.current
    if (photos.length < 2) return
    let cancelled = false
    dispatch({ type: 'dupProgress', progress: { done: 0, total: photos.length } })
    detectDuplicates(photos, {
      onProgress: (done, total) => {
        if (!cancelled) dispatch({ type: 'dupProgress', progress: { done, total } })
      },
      isCancelled: () => cancelled
    })
      .then((duplicates) => {
        if (cancelled) return
        dispatch({ type: 'duplicates', duplicates })
        dispatch({ type: 'dupProgress', progress: null })
      })
      .catch(() => {
        if (!cancelled) dispatch({ type: 'dupProgress', progress: null })
      })
    return () => {
      cancelled = true
    }
  }, [sessionKey, config?.detectDuplicates, thumbsReady])

  const chooseSource = useCallback(async () => {
    const folder = await window.photoSorter.pickFolder()
    if (!folder) return
    try {
      const next = await window.photoSorter.setSource(folder)
      setConfig(next)
      await loadPhotos(folder)
    } catch (error) {
      addToast('error', `Gagal membuka folder: ${(error as Error).message}`)
    }
  }, [addToast, loadPhotos])

  const movePhotoTo = useCallback(
    async (index: number, targetId: number) => {
      if (busy.current) return
      const photo = session.photos[index]
      const target = config?.targets.find((item) => item.id === targetId)
      if (!photo) return
      if (!target) return
      if (!target.path) {
        addToast('error', 'Folder tujuan belum diatur. Buka pengaturan untuk memilih lokasi.')
        setSettingsOpen(true)
        return
      }
      if (photo.status === 'moved') {
        addToast('info', 'Foto ini sudah dipindahkan. Gunakan Ctrl+Z untuk membatalkan.')
        return
      }
      busy.current = true
      try {
        const result = await window.photoSorter.move(photo.path, target.path)
        if (result.ok && result.path) {
          dispatch({ type: 'move', index, targetId, movedPath: result.path })
          addToast('success', `${photo.name} → ${basename(target.path)}`)
        } else {
          addToast('error', result.reason ?? 'Gagal memindahkan foto.')
        }
      } catch (error) {
        addToast('error', `Gagal memindahkan foto: ${(error as Error).message}`)
      } finally {
        busy.current = false
      }
    },
    [session.photos, config, addToast]
  )

  const undo = useCallback(async () => {
    const entry = session.undo[session.undo.length - 1]
    if (!entry || busy.current) return
    busy.current = true
    try {
      const result = await window.photoSorter.move(entry.movedPath, dirname(entry.originalPath))
      if (result.ok) {
        dispatch({ type: 'undo', entry })
        addToast('success', 'Pemindahan terakhir dibatalkan.')
      } else {
        addToast('error', result.reason ?? 'Gagal membatalkan pemindahan.')
      }
    } catch (error) {
      addToast('error', `Gagal membatalkan: ${(error as Error).message}`)
    } finally {
      busy.current = false
    }
  }, [session.undo, addToast])

  const skip = useCallback(() => {
    dispatch({ type: 'skip', index: session.cursor })
  }, [session.cursor])

  const goBack = useCallback(() => {
    dispatch({ type: 'cursor', index: session.cursor - 1 })
  }, [session.cursor])

  const selectIndex = useCallback((index: number) => {
    dispatch({ type: 'cursor', index })
  }, [])

  const openFromGrid = useCallback(
    (index: number) => {
      dispatch({ type: 'cursor', index })
      if (config?.gridView) {
        const next = { ...config, gridView: false }
        setConfig(next)
        void window.photoSorter.updateConfig({ gridView: false })
      }
    },
    [config]
  )

  const toggleGrid = useCallback(() => {
    if (!config) return
    const gridView = !config.gridView
    setConfig({ ...config, gridView })
    void window.photoSorter.updateConfig({ gridView })
  }, [config])

  const toggleInfo = useCallback(() => {
    if (!config) return
    const infoOpen = !config.infoOpen
    setConfig({ ...config, infoOpen })
    void window.photoSorter.updateConfig({ infoOpen })
  }, [config])

  const toggleDuplicates = useCallback(
    async (enabled: boolean) => {
      if (!config) return
      const next = await window.photoSorter.updateConfig({ detectDuplicates: enabled })
      setConfig(next)
      if (!enabled) {
        dispatch({ type: 'duplicates', duplicates: {} })
        dispatch({ type: 'dupProgress', progress: null })
      }
    },
    [config]
  )

  const renameTarget = useCallback(
    async (id: number, name: string) => {
      const result = await window.photoSorter.renameTarget(id, name)
      if (!result.ok) {
        addToast('error', result.reason ?? 'Gagal mengganti nama folder.')
        return
      }
      const next = await window.photoSorter.getConfig()
      setConfig(next)
      addToast('success', `Folder tujuan diganti menjadi "${name}".`)
    },
    [addToast]
  )

  const changeTargetPath = useCallback(
    async (id: number) => {
      const folder = await window.photoSorter.pickTargetPath()
      if (!folder) return
      const result = await window.photoSorter.setTargetPath(id, folder)
      if (!result.ok) {
        addToast('error', result.reason ?? 'Gagal mengubah lokasi folder.')
        return
      }
      const next = await window.photoSorter.getConfig()
      setConfig(next)
      addToast('success', 'Lokasi folder tujuan diperbarui.')
    },
    [addToast]
  )

  const resetTargets = useCallback(async () => {
    if (!config?.sourceFolder) {
      addToast('error', 'Pilih folder sumber terlebih dahulu.')
      return
    }
    const next = await window.photoSorter.resetTargetsInsideSource(config.sourceFolder)
    setConfig(next)
    setSettingsOpen(false)
    addToast('success', 'Folder 1–4 dibuat di dalam folder sumber.')
  }, [config, addToast])

  const dropPhoto = useCallback(
    (targetId: number, path: string) => {
      const index = session.photos.findIndex((photo) => photo.path === path)
      if (index === -1) return
      void movePhotoTo(index, targetId)
    },
    [session.photos, movePhotoTo]
  )

  useKeyboard({
    '1': () => {
      const target = config?.targets[0]
      if (target) void movePhotoTo(session.cursor, target.id)
    },
    '2': () => {
      const target = config?.targets[1]
      if (target) void movePhotoTo(session.cursor, target.id)
    },
    '3': () => {
      const target = config?.targets[2]
      if (target) void movePhotoTo(session.cursor, target.id)
    },
    '4': () => {
      const target = config?.targets[3]
      if (target) void movePhotoTo(session.cursor, target.id)
    },
    ArrowRight: skip,
    ' ': skip,
    ArrowLeft: goBack,
    'ctrl+z': () => void undo(),
    g: toggleGrid,
    G: toggleGrid,
    i: toggleInfo,
    I: toggleInfo,
    Escape: () => setSettingsOpen(false)
  })

  if (!config) {
    return (
      <div className="splash">
        <div className="splash-mark">PS</div>
        <span>Memuat Photo Sorter…</span>
      </div>
    )
  }

  const hasPhotos = session.photos.length > 0
  const currentPhoto = hasPhotos ? session.photos[session.cursor] ?? null : null
  const counts = countByTarget(session.photos)
  const movedCount = Object.values(counts).reduce((sum, value) => sum + value, 0)
  const skippedCount = session.photos.filter((photo) => photo.status === 'skipped').length
  const processed = movedCount + skippedCount
  const remaining = session.photos.length - processed
  const duplicateCount = Object.keys(session.duplicates).length
  const currentTarget = currentPhoto
    ? config.targets.find((target) => target.id === currentPhoto.movedTo)
    : undefined

  return (
    <div className="app">
      <Header
        sourceFolder={config.sourceFolder}
        total={session.photos.length}
        processed={processed}
        remaining={remaining}
        duplicateCount={duplicateCount}
        dupProgress={session.dupProgress}
        thumbProgress={thumbProgress}
        gridView={config.gridView}
        infoOpen={config.infoOpen}
        canUndo={session.undo.length > 0}
        onPickSource={chooseSource}
        onToggleGrid={toggleGrid}
        onToggleInfo={toggleInfo}
        onOpenSettings={() => setSettingsOpen(true)}
        onUndo={() => void undo()}
      />

      <div className={`app-body ${config.infoOpen ? '' : 'no-info'}`}>
        <Sidebar
          targets={config.targets}
          counts={counts}
          total={session.photos.length}
          moved={movedCount}
          skipped={skippedCount}
          remaining={remaining}
          duplicateCount={duplicateCount}
          hasCurrent={!!currentPhoto && currentPhoto.status !== 'moved'}
          onMoveCurrent={(targetId) => void movePhotoTo(session.cursor, targetId)}
          onRename={renameTarget}
          onChangePath={changeTargetPath}
          onResetTargets={resetTargets}
          onDropPhoto={dropPhoto}
        />

        {!hasPhotos ? (
          <EmptyState hasSource={!!config.sourceFolder} onPickSource={chooseSource} />
        ) : config.gridView ? (
          <Grid
            photos={session.photos}
            cursor={session.cursor}
            targets={config.targets}
            duplicates={session.duplicates}
            onOpen={openFromGrid}
          />
        ) : (
          <Viewer
            photo={currentPhoto}
            index={session.cursor}
            total={session.photos.length}
            duplicate={currentPhoto ? session.duplicates[currentPhoto.originPath] : undefined}
            movedTargetName={currentTarget?.name}
            canUndo={session.undo.length > 0}
            onUndo={() => void undo()}
            onPrev={goBack}
            onSkip={skip}
          />
        )}

        {config.infoOpen && (
          <InfoPanel
            photo={currentPhoto}
            duplicate={currentPhoto ? session.duplicates[currentPhoto.originPath] : undefined}
            targetName={currentTarget?.name}
          />
        )}
      </div>

      {hasPhotos && (
        <Filmstrip
          photos={session.photos}
          cursor={session.cursor}
          targets={config.targets}
          duplicates={session.duplicates}
          onSelect={selectIndex}
        />
      )}

      {settingsOpen && (
        <SettingsDialog
          config={config}
          onClose={() => setSettingsOpen(false)}
          onRename={renameTarget}
          onChangePath={changeTargetPath}
          onResetTargets={resetTargets}
          onToggleDuplicates={toggleDuplicates}
          onNotify={addToast}
        />
      )}

      <Toasts
        toasts={toasts}
        onDismiss={(id) => setToasts((previous) => previous.filter((toast) => toast.id !== id))}
      />

      {scanning && (
        <div className="scan-overlay">
          <span>Memindai folder…</span>
        </div>
      )}
    </div>
  )
}
