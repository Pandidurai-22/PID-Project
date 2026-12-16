import { useState, useEffect, useRef } from 'react'
import styles from './NewVentingRunModal.module.css'

const UPLOAD_SDS_VALUE = '__upload_sds__'
const UPLOAD_DOC_VALUE = '__upload_doc__'

type DocOption = { value: string; label: string }

function DocDropdown({
  id,
  options,
  uploadValue,
  uploadLabel,
  value,
  onChange,
  placeholder,
  hasError,
  ariaRequired,
  ariaLabelledBy,
  ariaDescribedBy,
  listboxId,
  triggerRef,
}: {
  id: string
  options: DocOption[]
  uploadValue: string
  uploadLabel: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  hasError?: boolean
  ariaRequired?: boolean
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  listboxId: string
  triggerRef?: React.RefObject<HTMLButtonElement | null>
}) {
  const [open, setOpen] = useState(false)
  const [menuOption, setMenuOption] = useState<string | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (wrapRef.current?.contains(e.target as Node)) return
      setOpen(false)
      setMenuOption(null)
    }
    const t = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(t)
      document.removeEventListener('click', close)
    }
  }, [open])

  const displayLabel = value === '' ? placeholder : (value === uploadValue ? uploadLabel : options.find((o) => o.value === value)?.label ?? value)

  return (
    <div ref={wrapRef} className={styles.dropdownWrap}>
      <button
        ref={triggerRef as React.RefObject<HTMLButtonElement>}
        type="button"
        id={id}
        className={`${styles.select} ${styles.dropdownTrigger} ${hasError ? styles.selectError : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={ariaRequired}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
      >
        {displayLabel}
        <span className={styles.chevron} aria-hidden>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <ul id={listboxId} className={styles.dropdownList} role="listbox" aria-labelledby={ariaLabelledBy}>
          {options.map((opt) => (
            <li key={opt.value} className={styles.dropdownItemRow} role="option" aria-selected={value === opt.value}>
              <button
                type="button"
                className={styles.dropdownItemBtn}
                onClick={() => { onChange(opt.value); setOpen(false) }}
              >
                {opt.label}
              </button>
              <div className={styles.dropdownItemMenu}>
                <button
                  type="button"
                  className={styles.dropdownItemDots}
                  onClick={(e) => { e.stopPropagation(); setMenuOption((m) => m === opt.value ? null : opt.value) }}
                  aria-label={`Options for ${opt.label}`}
                  aria-expanded={menuOption === opt.value}
                >
                  ⋮
                </button>
                {menuOption === opt.value && (
                  <div className={styles.dropdownItemPopover} role="menu">
                    <button type="button" className={styles.dropdownPopoverBtn} role="menuitem" onClick={() => setMenuOption(null)}>Rename</button>
                    <button type="button" className={styles.dropdownPopoverBtn} role="menuitem" onClick={() => setMenuOption(null)}>Delete</button>
                  </div>
                )}
              </div>
            </li>
          ))}
          <li className={styles.dropdownItemRow} role="option" aria-selected={value === uploadValue}>
            <button
              type="button"
              className={styles.dropdownItemBtn}
              onClick={() => { onChange(uploadValue); setOpen(false) }}
            >
              {uploadLabel}
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}

export type NewVentingRunPayload = {
  sdsDocId: string
  complianceDocId: string | null
  sdsFile?: File | null
  complianceFile?: File | null
}

type NewVentingRunModalProps = {
  onClose: () => void
  onRun: (payload: NewVentingRunPayload) => void
  sdsOptions: { value: string; label: string }[]
  complianceOptions: { value: string; label: string }[]
}

export function NewVentingRunModal({
  onClose,
  onRun,
  sdsOptions,
  complianceOptions,
}: NewVentingRunModalProps) {
  const [sdsDocId, setSdsDocId] = useState<string>('')
  const [complianceDocId, setComplianceDocId] = useState<string>('')
  const [sdsFile, setSdsFile] = useState<File | null>(null)
  const [complianceFile, setComplianceFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const firstFocusRef = useRef<HTMLButtonElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  const sdsSatisfied = sdsDocId.trim() && (sdsDocId !== UPLOAD_SDS_VALUE || sdsFile !== null)

  useEffect(() => {
    firstFocusRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !modalRef.current?.contains(document.activeElement)) return
      const focusable = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], select:not([disabled]), input:not([disabled])'
      )
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!sdsSatisfied) {
      setError(sdsDocId === UPLOAD_SDS_VALUE && !sdsFile ? 'Please select a file to upload for SDS.' : 'Safety Data Sheet (SDS) is required.')
      return
    }
    setError(null)
    onRun({
      sdsDocId: sdsDocId === UPLOAD_SDS_VALUE && sdsFile ? `uploaded:${sdsFile.name}` : sdsDocId,
      complianceDocId: complianceDocId && complianceDocId !== UPLOAD_DOC_VALUE ? complianceDocId : complianceFile ? `uploaded:${complianceFile.name}` : null,
      sdsFile: sdsDocId === UPLOAD_SDS_VALUE ? sdsFile : null,
      complianceFile: complianceDocId === UPLOAD_DOC_VALUE ? complianceFile : null,
    })
    onClose()
  }

  const errorId = 'new-venting-run-error'

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="new-venting-run-title" aria-describedby={error && !sdsSatisfied ? errorId : undefined}>
      <div ref={modalRef} className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 id="new-venting-run-title" className={styles.title}>New Venting Compliance Run</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.label} id="sds-label">
            Safety Data Sheet (SDS) <span className={styles.required}>*</span>
          </label>
          <DocDropdown
            id="sds-dropdown"
            options={sdsOptions}
            uploadValue={UPLOAD_SDS_VALUE}
            uploadLabel="Upload new SDS..."
            value={sdsDocId}
            onChange={(v) => {
              setSdsDocId(v)
              if (v !== UPLOAD_SDS_VALUE) setSdsFile(null)
              setError(null)
            }}
            placeholder="Select SDS"
            hasError={!!error && !sdsSatisfied}
            ariaRequired
            ariaLabelledBy="sds-label"
            ariaDescribedBy={error && !sdsSatisfied ? errorId : undefined}
            listboxId="sds-listbox"
            triggerRef={firstFocusRef}
          />
          {sdsDocId === UPLOAD_SDS_VALUE && (
            <div className={styles.uploadRow}>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  setSdsFile(f ?? null)
                  setError(null)
                }}
                className={styles.fileInput}
                aria-label="Upload SDS file"
              />
              {sdsFile && (
                <div className={styles.fileChip}>
                  <span className={styles.fileName}>{sdsFile.name}</span>
                  <button type="button" className={styles.fileRemove} onClick={() => setSdsFile(null)} aria-label="Remove file">
                    ×
                  </button>
                </div>
              )}
            </div>
          )}
          {error && !sdsSatisfied && <span id={errorId} className={styles.requiredHint} role="alert">{error}</span>}

          <label className={styles.label} id="compliance-label">Compliance Standards Document (Optional)</label>
          <DocDropdown
            id="compliance-dropdown"
            options={complianceOptions}
            uploadValue={UPLOAD_DOC_VALUE}
            uploadLabel="Upload new document..."
            value={complianceDocId}
            onChange={(v) => {
              setComplianceDocId(v)
              if (v !== UPLOAD_DOC_VALUE) setComplianceFile(null)
            }}
            placeholder="Select document"
            ariaLabelledBy="compliance-label"
            listboxId="compliance-listbox"
          />
          {complianceDocId === UPLOAD_DOC_VALUE && (
            <div className={styles.uploadRow}>
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) => setComplianceFile(e.target.files?.[0] ?? null)}
                className={styles.fileInput}
                aria-label="Upload compliance document"
              />
              {complianceFile && (
                <div className={styles.fileChip}>
                  <span className={styles.fileName}>{complianceFile.name}</span>
                  <button type="button" className={styles.fileRemove} onClick={() => setComplianceFile(null)} aria-label="Remove file">
                    ×
                  </button>
                </div>
              )}
            </div>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.runBtn}>
              Run
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
