import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PID_WORKSPACE_HELP_SECTIONS } from '../data/pidWorkspaceHelp'

const POPOVER_W = 260
const Z = 9999

/**
 * Very small info control; opens a short help panel (portal, so sidebar overflow does not clip it).
 */
export function PidWorkspaceMicroHelp({
  ariaLabel = 'About P&ID navigation and the repository table',
  buttonClassName = '',
}: {
  ariaLabel?: string
  /** Extra classes for the trigger (e.g. match sidebar vs overview). */
  buttonClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null)

  const measure = () => {
    const el = btnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const left = Math.max(8, Math.min(r.left, window.innerWidth - POPOVER_W - 8))
    setBox({ top: r.bottom + 6, left, width: POPOVER_W })
  }

  useLayoutEffect(() => {
    if (!open) {
      setBox(null)
      return
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (btnRef.current?.contains(t)) return
      if (panelRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={buttonClassName}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Brief help: P&ID sidebar and repository"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((v) => !v)
        }}
      >
        <span className="material-symbols-outlined text-[15px] leading-none" aria-hidden style={{ fontVariationSettings: '"FILL" 0, "wght" 400, "opsz" 20' }}>
          info
        </span>
      </button>
      {open && box
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="P&ID help"
              className="rounded-lg border border-white/[0.09] bg-[#252932] p-3 shadow-2xl text-[10px] leading-snug text-[#b4bcc8]"
              style={{
                position: 'fixed',
                top: box.top,
                left: box.left,
                width: box.width,
                zIndex: Z,
                maxHeight: 'min(320px, calc(100vh - 24px))',
                overflowY: 'auto',
              }}
            >
              {PID_WORKSPACE_HELP_SECTIONS.map((sec) => (
                <div key={sec.title} className="mb-3 last:mb-0">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mb-1.5">{sec.title}</p>
                  <ul className="list-disc space-y-1 pl-3.5 m-0 text-gray-400">
                    {sec.bullets.map((b, i) => (
                      <li key={`${sec.title}-${i}`}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  )
}
