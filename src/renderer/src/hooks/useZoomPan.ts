import { useCallback, useEffect, useRef, useState } from 'react'

export interface ZoomTransform {
  scale: number
  x: number
  y: number
}

const MIN_SCALE = 1
const MAX_SCALE = 8

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function useZoomPan(resetKey: string): {
  containerRef: React.RefObject<HTMLDivElement>
  transform: ZoomTransform
  dragging: boolean
  reset: () => void
  zoomBy: (factor: number) => void
  pointerHandlers: {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void
    onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void
    onDoubleClick: () => void
  }
} {
  const containerRef = useRef<HTMLDivElement>(null)
  const [transform, setTransform] = useState<ZoomTransform>({ scale: 1, x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const transformRef = useRef(transform)
  transformRef.current = transform
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null
  )

  const reset = useCallback(() => {
    setTransform({ scale: 1, x: 0, y: 0 })
  }, [])

  useEffect(() => {
    reset()
  }, [resetKey, reset])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault()
      const current = transformRef.current
      const rect = element.getBoundingClientRect()
      const cursorX = event.clientX - rect.left - rect.width / 2
      const cursorY = event.clientY - rect.top - rect.height / 2
      const factor = Math.exp(-event.deltaY * 0.0015)
      const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
      if (Math.abs(nextScale - current.scale) < 0.0005) return
      if (nextScale === MIN_SCALE) {
        setTransform({ scale: 1, x: 0, y: 0 })
        return
      }
      const ratio = nextScale / current.scale
      setTransform({
        scale: nextScale,
        x: cursorX - (cursorX - current.x) * ratio,
        y: cursorY - (cursorY - current.y) * ratio
      })
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [])

  const zoomBy = useCallback((factor: number) => {
    setTransform((current) => {
      const nextScale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE)
      if (nextScale === MIN_SCALE) return { scale: 1, x: 0, y: 0 }
      const ratio = nextScale / current.scale
      return { scale: nextScale, x: current.x * ratio, y: current.y * ratio }
    })
  }, [])

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (transformRef.current.scale <= 1) return
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: transformRef.current.x,
      originY: transformRef.current.y
    }
    setDragging(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }, [])

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    setTransform((current) => ({
      ...current,
      x: drag.originX + (event.clientX - drag.startX),
      y: drag.originY + (event.clientY - drag.startY)
    }))
  }, [])

  const endDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }, [])

  return {
    containerRef,
    transform,
    dragging,
    reset,
    zoomBy,
    pointerHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onDoubleClick: reset
    }
  }
}
