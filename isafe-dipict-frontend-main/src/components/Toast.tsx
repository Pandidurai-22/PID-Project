import { useEffect } from 'react'
import styles from './Toast.module.css'

type ToastProps = {
  message: string
  variant?: 'success' | 'error'
  onDismiss: () => void
  autoHideMs?: number
}

export function Toast({
  message,
  variant = 'success',
  onDismiss,
  autoHideMs = 4000,
}: ToastProps) {
  useEffect(() => {
    const t = setTimeout(onDismiss, autoHideMs)
    return () => clearTimeout(t)
  }, [onDismiss, autoHideMs])

  return (
    <div
      className={`${styles.toast} ${styles[variant]}`}
      role="alert"
    >
      <span className={styles.message}>{message}</span>
      <button
        type="button"
        className={styles.close}
        onClick={onDismiss}
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  )
}
