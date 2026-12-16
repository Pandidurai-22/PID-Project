import { useState, useId } from 'react'
import type { ReactNode } from 'react'
import styles from './CollapsiblePanel.module.css'

type CollapsiblePanelProps = {
  title: string
  icon?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
}

export function CollapsiblePanel({
  title,
  icon,
  children,
  defaultOpen = false,
}: CollapsiblePanelProps) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()

  return (
    <div className={styles.panel} data-expanded={open}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={contentId}
      >
        {icon && <span className={styles.icon} aria-hidden>{icon}</span>}
        <span className={styles.title}>{title}</span>
        <span className={styles.chevron} aria-hidden>
          {open ? '▲' : '▼'}
        </span>
      </button>
      {open && (
        <div id={contentId} className={styles.content} role="region" aria-label={title}>
          {children}
        </div>
      )}
    </div>
  )
}
