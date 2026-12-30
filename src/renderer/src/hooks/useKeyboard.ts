import { useEffect, useRef } from 'react'

export type KeyHandler = (event: KeyboardEvent) => void

export function useKeyboard(handlers: Record<string, KeyHandler>): void {
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const normalized = event.ctrlKey || event.metaKey ? `ctrl+${event.key.toLowerCase()}` : event.key
      const handler = handlersRef.current[normalized]
      if (handler) {
        event.preventDefault()
        handler(event)
      }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}
