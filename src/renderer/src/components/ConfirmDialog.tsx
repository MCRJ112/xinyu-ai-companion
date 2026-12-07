import { TriangleAlert } from 'lucide-react'
import { Modal } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = '取消',
  danger = false,
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      className="confirm-panel"
      ariaLabel={title}
      hideClose
    >
      <div className={danger ? 'confirm-icon danger' : 'confirm-icon'}>
        <TriangleAlert size={22} />
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="confirm-actions">
        <button className="ghost-button small" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button
          className={danger ? 'danger-button small' : 'primary-button small'}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
