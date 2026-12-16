import styles from './StatusBadge.module.css'

type StatusBadgeProps = {
  status: string
  variant?: 'default' | 'success' | 'error' | 'warning'
}

export function StatusBadge({ status, variant = 'default' }: StatusBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[variant]}`} title={status}>
      {status}
    </span>
  )
}
