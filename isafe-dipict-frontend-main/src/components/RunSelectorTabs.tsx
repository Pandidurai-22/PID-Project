import { useRef, useCallback, useState, useEffect } from 'react'
import styles from './RunSelectorTabs.module.css'

export type RunItem = { id: string; label: string }

type RunSelectorTabsProps = {
  runs: RunItem[]
  selectedRunId: string | null
  onSelectRun: (id: string) => void
  onNewRun?: () => void
  onRenameRun?: (runId: string) => void
  onDeleteRun?: (runId: string) => void
  onHideRun?: (runId: string) => void
  /** Accessible label for the tab list (e.g. "Venting runs") */
  ariaLabel?: string
}

export function RunSelectorTabs({
  runs,
  selectedRunId,
  onSelectRun,
  onNewRun,
  onRenameRun,
  onDeleteRun,
  onHideRun,
  ariaLabel = 'Run selection',
}: RunSelectorTabsProps) {
  const runIds = runs.map((r) => r.id)
  const containerRef = useRef<HTMLDivElement>(null)
  const [openMenuRunId, setOpenMenuRunId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (openMenuRunId === null) return
    const close = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node)) return
      setOpenMenuRunId(null)
    }
    const t = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(t)
      document.removeEventListener('click', close)
    }
  }, [openMenuRunId])

  const focusTab = useCallback(
    (index: number) => {
      if (index < 0 || index >= runIds.length) return
      onSelectRun(runIds[index])
      const el = containerRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[index]
      el?.focus()
    },
    [runIds, onSelectRun]
  )

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        focusTab(index + 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault()
        focusTab(index - 1)
      } else if (e.key === 'Home') {
        e.preventDefault()
        focusTab(0)
      } else if (e.key === 'End') {
        e.preventDefault()
        focusTab(runIds.length - 1)
      }
    },
    [focusTab, runIds.length]
  )

  const hasMenuActions = onRenameRun ?? onDeleteRun ?? onHideRun

  if (runs.length === 0 && !onNewRun) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyText}>No runs yet</span>
      </div>
    )
  }

  return (
    <div ref={containerRef} className={styles.tabs} role="tablist" aria-label={ariaLabel}>
      {runs.map((run, index) => (
        <div key={run.id} className={styles.tabRow}>
          <div
            role="tab"
            aria-selected={selectedRunId === run.id}
            tabIndex={selectedRunId === run.id ? 0 : -1}
            className={`${styles.tab} ${selectedRunId === run.id ? styles.tabActive : ''}`}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            <span className={styles.tabLabel} onClick={() => onSelectRun(run.id)}>
              {run.label}
            </span>
            {hasMenuActions && (
              <div className={styles.menuWrap} ref={openMenuRunId === run.id ? menuRef : undefined}>
                <button
                  type="button"
                  className={styles.menuBtn}
                  onClick={(e) => {
                    e.stopPropagation()
                    setOpenMenuRunId((id) => (id === run.id ? null : run.id))
                  }}
                  aria-label="Run options"
                  aria-expanded={openMenuRunId === run.id}
                  aria-haspopup="true"
                >
                  ⋮
                </button>
                {openMenuRunId === run.id && (
                  <div className={styles.dropdown} role="menu">
                    {onRenameRun && (
                      <button type="button" className={styles.dropdownItem} role="menuitem" onClick={() => { onRenameRun(run.id); setOpenMenuRunId(null) }}>
                        Rename
                      </button>
                    )}
                    {onDeleteRun && (
                      <button type="button" className={styles.dropdownItem} role="menuitem" onClick={() => { onDeleteRun(run.id); setOpenMenuRunId(null) }}>
                        Delete
                      </button>
                    )}
                    {onHideRun && (
                      <button type="button" className={styles.dropdownItem} role="menuitem" onClick={() => { onHideRun(run.id); setOpenMenuRunId(null) }}>
                        Hide
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
      {onNewRun && (
        <button type="button" className={styles.newTab} onClick={onNewRun} aria-label="Create new run">
          + New Run
        </button>
      )}
    </div>
  )
}
