export interface ToastItem {
  id: number
  kind: 'info' | 'success' | 'error'
  message: string
}

interface ToastsProps {
  toasts: ToastItem[]
  onDismiss: (id: number) => void
}

export function Toasts({ toasts, onDismiss }: ToastsProps): JSX.Element {
  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className={`toast toast-${toast.kind}`}
          onClick={() => onDismiss(toast.id)}
          title="Klik untuk menutup"
        >
          {toast.message}
        </button>
      ))}
    </div>
  )
}
