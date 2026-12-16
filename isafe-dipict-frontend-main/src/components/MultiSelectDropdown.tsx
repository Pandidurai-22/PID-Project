import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './MultiSelectDropdown.module.css'

type Option = { value: string; label: string }

type MultiSelectDropdownProps = {
  label: string
  options: Option[]
  selectedValues: string[]
  onChangeSelectedValues: (next: string[]) => void
  buttonTextAll: string
  ariaLabel: string
}

function ChevronDownIcon() {
  return (
    <svg className={styles.chev} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function MultiSelectDropdown({
  label,
  options,
  selectedValues,
  onChangeSelectedValues,
  buttonTextAll,
  ariaLabel,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (!wrapRef.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const optionValues = useMemo(() => options.map((o) => o.value), [options])
  const allSelected = selectedValues.length > 0 && selectedValues.length === optionValues.length

  const buttonText =
    selectedValues.length === 0
      ? buttonTextAll
      : selectedValues.length === 1
        ? options.find((o) => o.value === selectedValues[0])?.label ?? `${selectedValues[0]}`
        : `${selectedValues.length} selected`

  const toggle = (value: string) => {
    if (selectedValues.includes(value)) {
      onChangeSelectedValues(selectedValues.filter((v) => v !== value))
    } else {
      onChangeSelectedValues([...selectedValues, value])
    }
  }

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button type="button" className={styles.button} onClick={() => setOpen((x) => !x)} aria-label={ariaLabel} aria-expanded={open}>
        <span className={styles.buttonText}>
          <span className={styles.buttonLabel}>{label}:</span>
          <span className={styles.buttonValue}>{buttonText}</span>
        </span>
        <ChevronDownIcon />
      </button>
      {open && (
        <div className={styles.popover} role="dialog" aria-label={label}>
          <div className={styles.popoverHeader}>
            <p className={styles.popoverTitle}>{label}</p>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => onChangeSelectedValues(allSelected ? [] : optionValues)}
              >
                {allSelected ? 'Clear' : 'Select all'}
              </button>
            </div>
          </div>
          <div className={styles.list} role="listbox" aria-multiselectable="true">
            {options.map((o) => {
              const checked = selectedValues.includes(o.value)
              return (
                <label key={o.value} className={styles.item}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(o.value)}
                    aria-label={o.label}
                  />
                  <span className={styles.label}>{o.label}</span>
                </label>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

