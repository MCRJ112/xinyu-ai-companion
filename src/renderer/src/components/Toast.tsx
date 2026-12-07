import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '../lib/utils'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastData {
  id: number
  message: string
  tone: ToastTone
}

export function Toast({
  toast,
  onClose
}: {
  toast: ToastData | null
  onClose: () => void
}) {
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(onClose, 3000)
    return () => window.clearTimeout(timer)
  }, [toast, onClose])

  if (!toast) return null

  return createPortal(
    <div className={cn('toast', `toast-${toast.tone}`)} role="status">
      {toast.tone === 'success' ? (
        <CheckCircle2 size={17} />
      ) : toast.tone === 'error' ? (
        <AlertCircle size={17} />
      ) : (
        <Info size={17} />
      )}
      <span>{toast.message}</span>
    </div>,
    document.body
  )
}
