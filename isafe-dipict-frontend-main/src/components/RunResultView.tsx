import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { dummyTagVerificationRun, dummyVentingComplianceRun } from '../data/dummyData'
import type { BoundingBox, ComponentSummaryRow } from '../api/mappers/pnids'
import type { ComponentCreate } from '../api/types/pnids'
import rawClassData from '../../data/class.json'
import { useWorkspacePanel } from '../context/WorkspacePanelContext'
import styles from './RunResultView.module.css'

const NEW_VIEW_PID_PATH = /^\/project\/new-view\/[^/]+\/pid\/[^/]+$/

type LegendClassNode = {
  class: string
  types: {
    type: string
    subTypes: string[]
  }[]
}

const classData = rawClassData as LegendClassNode[]

/** Short format: "2025-03-06 14:32" → "03/06 14:32" */
function formatShortRun(timestamp: string): string {
  const m = timestamp.match(/^(\d{4})-(\d{2})-(\d{2})\s+(.+)$/)
  return m ? `${m[2]}/${m[3]} ${m[4]}` : timestamp
}

/** Match filter dropdown labels to row data when API text differs (e.g. & vs "and", dash variants, case). */
function normalizeTaxonomyString(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s*&\s*/g, ' and ')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
}

/**
 * Maps component row status from the API to filter / UI canonical values.
 * Blank or missing status is treated as system-generated (same as ProjectAnalysis openEditModal).
 */
function normalizeComponentRowStatusForFilter(row: ComponentSummaryRow): string {
  const raw = (row.status ?? '').trim()
  if (!raw) return 'system-generated'

  const compact = raw.toLowerCase().replace(/[\s_-]+/g, '')
  if (compact === 'humanverified') return 'human-verified'
  if (compact === 'humanedited') return 'human-edited'
  if (compact === 'useradded') return 'user_added'
  if (compact === 'systemgenerated') return 'system-generated'

  return 'system-generated'
}

const FilterIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
)
const SortAscIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3 8 4-4 4 4" />
    <path d="M7 4v16" />
    <path d="M11 12h10" />
    <path d="M11 16h7" />
  </svg>
)
const SortDescIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3 16 4 4 4-4" />
    <path d="M7 20V4" />
    <path d="M11 12h10" />
    <path d="M11 16h7" />
  </svg>
)
type VentingDocSelection = { sdsDocId: string | null; complianceDocId: string | null }

type ComponentSummaryViewProps = {
  panelName: string
  runId: string
  timestamp: string
  status: string
  components: ComponentSummaryRow[]
  highlightedComponentId?: string | null
  onTableSelectionChange?: (componentIds: string[]) => void
  onHighlightComponent?: (componentId: string) => void
  onUpdateComponent?: (
    componentId: string,
    updates: {
      tagId: string
      class: string
      type: string
      subType: string
      description: string
      status: string
      comment: string
    },
  ) => void
  onAddComponent?: (component: ComponentCreate) => void
  onDeleteSelected?: (componentIds: string[]) => void
  pendingCreateBoundingBox?: BoundingBox | null
  onConsumePendingCreateBoundingBox?: () => void
  selectedComponentIdsFromCanvas?: string[] | null
}

function confidenceColor(conf: number): string {
  if (conf >= 0.9) return 'var(--color-success)'
  if (conf >= 0.75) return 'var(--color-warning)'
  return 'var(--color-error)'
}

function canVerifyComponentRow(row: ComponentSummaryRow): boolean {
  if (row.component_id.startsWith('__new__')) return false
  if (normalizeComponentRowStatusForFilter(row) === 'user_added') return false
  return true
}

function canUnverifyComponentRow(row: ComponentSummaryRow): boolean {
  if (row.component_id.startsWith('__new__')) return false
  return normalizeComponentRowStatusForFilter(row) === 'human-verified'
}

function canVerifyComponentRowNotYetVerified(row: ComponentSummaryRow): boolean {
  if (!canVerifyComponentRow(row)) return false
  return normalizeComponentRowStatusForFilter(row) !== 'human-verified'
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

type FilterMultiOption = { value: string; label: string }

const COMPONENT_STATUS_FILTER_OPTIONS: FilterMultiOption[] = [
  { value: 'system-generated', label: 'System' },
  { value: 'human-edited', label: 'Edited' },
  { value: 'human-verified', label: 'Verified' },
  { value: 'user_added', label: 'User added' },
]

const CONFIDENCE_FILTER_OPTIONS: FilterMultiOption[] = [
  { value: 'high', label: 'High (≥ 90%)' },
  { value: 'medium', label: 'Medium (75–90%)' },
  { value: 'low', label: 'Low (< 75%)' },
]

function FilterMultiSelect({
  buttonId,
  labelId,
  options,
  values,
  onChange,
  emptySummary,
  countNoun,
  ariaLabel,
  buttonClassName,
}: {
  buttonId: string
  labelId: string
  options: FilterMultiOption[]
  values: string[]
  onChange: (next: string[]) => void
  emptySummary: string
  countNoun: string
  ariaLabel: string
  buttonClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [popoverBox, setPopoverBox] = useState<{
    top: number
    left: number
    width: number
    maxH: number
  } | null>(null)

  const disabled = options.length === 0

  const measurePopover = useCallback(() => {
    const el = buttonRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const gap = 4
    const below = window.innerHeight - r.bottom - gap - 12
    const maxH = Math.max(120, Math.min(280, below))
    setPopoverBox({
      top: r.bottom + gap,
      left: r.left,
      width: Math.max(r.width, 160),
      maxH,
    })
  }, [])

  useLayoutEffect(() => {
    if (!open || disabled) {
      setPopoverBox(null)
      return
    }
    measurePopover()
    window.addEventListener('scroll', measurePopover, true)
    window.addEventListener('resize', measurePopover)
    return () => {
      window.removeEventListener('scroll', measurePopover, true)
      window.removeEventListener('resize', measurePopover)
    }
  }, [open, disabled, measurePopover])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: PointerEvent) => {
      const t = e.target as Node
      const wrap = wrapRef.current
      const pop = popoverRef.current
      if (wrap?.contains(t) || pop?.contains(t)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDoc, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDoc, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const summary = useMemo(() => {
    if (values.length === 0) return emptySummary
    if (values.length === 1) {
      const v = values[0]
      return v.length > 24 ? `${v.slice(0, 23)}…` : v
    }
    return `${values.length} ${countNoun}`
  }, [values, emptySummary, countNoun])

  const toggle = (val: string) => {
    if (values.includes(val)) onChange(values.filter((x) => x !== val))
    else onChange([...values, val])
  }

  return (
    <div ref={wrapRef} className={styles.filterMulti}>
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        className={[
          styles.filterMultiButton,
          open ? styles.filterMultiButtonOpen : '',
          buttonClassName ?? '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-labelledby={labelId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        title={disabled ? 'No options for current selection' : `${ariaLabel}: ${summary}`}
        onClick={() => {
          if (!disabled) setOpen((o) => !o)
        }}
      >
        <span className={styles.filterMultiButtonText}>{disabled ? '—' : summary}</span>
      </button>
      {open && !disabled && popoverBox ? (
        <div
          ref={popoverRef}
          className={styles.filterMultiPopover}
          style={{
            position: 'fixed',
            top: popoverBox.top,
            left: popoverBox.left,
            width: popoverBox.width,
            maxHeight: popoverBox.maxH,
            zIndex: 3000,
          }}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
        >
          {options.map((opt, i) => {
            const checked = values.includes(opt.value)
            const optId = `${buttonId}-opt-${i}`
            return (
              <label key={`${opt.value}\0${i}`} className={styles.filterMultiOption} htmlFor={optId}>
                <input
                  id={optId}
                  type="checkbox"
                  role="option"
                  aria-selected={checked}
                  checked={checked}
                  onChange={() => toggle(opt.value)}
                />
                <span className={styles.filterMultiOptionLabel}>{opt.label}</span>
              </label>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function ComponentSummaryView({
  panelName,
  runId,
  timestamp,
  status,
  components,
  highlightedComponentId = null,
  onTableSelectionChange,
  onHighlightComponent,
  onUpdateComponent,
  onAddComponent,
  onDeleteSelected,
  pendingCreateBoundingBox = null,
  onConsumePendingCreateBoundingBox,
  selectedComponentIdsFromCanvas = null,
}: ComponentSummaryViewProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedClasses, setSelectedClasses] = useState<string[]>([])
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [selectedSubTypes, setSelectedSubTypes] = useState<string[]>([])
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [selectedConfidences, setSelectedConfidences] = useState<string[]>([])
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [filtersExpanded, setFiltersExpanded] = useState(false)
  const [selectedRow, setSelectedRow] = useState<ComponentSummaryRow | null>(null)
  const [editClass, setEditClass] = useState('')
  const [editType, setEditType] = useState('')
  const [editSubType, setEditSubType] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editStatus, setEditStatus] = useState('system-generated')
  const [editVerified, setEditVerified] = useState<'yes' | 'no'>('no')
  const [editComment, setEditComment] = useState('')
  const [editTag, setEditTag] = useState('')
  const highlightedRowRef = useRef<HTMLTableRowElement>(null)
  const tableWrapperRef = useRef<HTMLDivElement>(null)
  const runInfoRef = useRef<HTMLDivElement>(null)
  const [runInfoOpen, setRunInfoOpen] = useState(false)
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set())
  const selectAllCheckboxRef = useRef<HTMLInputElement>(null)
  const [rowContextMenu, setRowContextMenu] = useState<null | {
    x: number
    y: number
    multi: boolean
    targetRows: ComponentSummaryRow[]
  }>(null)
  const location = useLocation()
  const workspacePanel = useWorkspacePanel()
  const panelTitleInShell =
    NEW_VIEW_PID_PATH.test(location.pathname) &&
    workspacePanel?.shellNavSubtitle === panelName

  const modalClassOptions = useMemo(() => {
    const base = classData
      .map((c) => c.class)
      .filter((v) => Boolean(v && v.trim()))
    if (editClass && !base.includes(editClass)) base.push(editClass)
    return Array.from(new Set(base)).sort()
  }, [editClass])

  const modalTypeOptions = useMemo(() => {
    const base = classData
      .filter((c) => !editClass || c.class === editClass)
      .flatMap((c) => c.types)
      .map((t) => t.type)
      .filter((v) => Boolean(v && v.trim()))
    if (editType && !base.includes(editType)) base.push(editType)
    return Array.from(new Set(base)).sort()
  }, [editClass, editType])

  const modalSubTypeOptions = useMemo(() => {
    const base = classData
      .filter((c) => !editClass || c.class === editClass)
      .flatMap((c) => c.types)
      .filter((t) => !editType || t.type === editType)
      .flatMap((t) => t.subTypes)
      .filter((v) => Boolean(v && v.trim()))
    if (editSubType && !base.includes(editSubType)) base.push(editSubType)
    return Array.from(new Set(base)).sort()
  }, [editClass, editType, editSubType])

  const classOptions = useMemo(
    () => classData.map((c: LegendClassNode) => ({ value: c.class, label: c.class })),
    []
  )

  const typeOptions = useMemo(() => {
    const seen = new Set<string>()
    const relevantClasses =
      selectedClasses.length === 0
        ? classData
        : classData.filter((c: LegendClassNode) => selectedClasses.includes(c.class))

    relevantClasses.forEach((c: LegendClassNode) => {
      c.types.forEach((t) => {
        seen.add(t.type)
      })
    })

    return Array.from(seen)
      .sort()
      .map((t) => ({ value: t, label: t }))
  }, [selectedClasses])

  const subTypeOptions = useMemo(() => {
    const seen = new Set<string>()
    const relevantClasses =
      selectedClasses.length === 0
        ? classData
        : classData.filter((c: LegendClassNode) => selectedClasses.includes(c.class))

    const classNodes =
      selectedTypes.length === 0
        ? relevantClasses
        : relevantClasses.map((c: LegendClassNode) => ({
            ...c,
            types: c.types.filter((t) => selectedTypes.includes(t.type)),
          }))

    classNodes.forEach((c: LegendClassNode) => {
      c.types.forEach((t) => {
        t.subTypes.forEach((s) => {
          seen.add(s)
        })
      })
    })

    return Array.from(seen)
      .sort()
      .map((s) => ({ value: s, label: s }))
  }, [selectedClasses, selectedTypes])

  const typeOptionValues = useMemo(() => new Set(typeOptions.map((o) => o.value)), [typeOptions])

  useEffect(() => {
    setSelectedTypes((prev) => prev.filter((v) => typeOptionValues.has(v)))
  }, [typeOptionValues])

  const subTypeOptionValues = useMemo(
    () => new Set(subTypeOptions.map((o) => o.value)),
    [subTypeOptions]
  )

  useEffect(() => {
    setSelectedSubTypes((prev) => prev.filter((v) => subTypeOptionValues.has(v)))
  }, [subTypeOptionValues])

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    let rows: ComponentSummaryRow[] = components

    if (q) {
      rows = rows.filter(
        (c) =>
          c.component_id.toLowerCase().includes(q) ||
          c.tag.toLowerCase().includes(q) ||
          c.type.toLowerCase().includes(q) ||
          c.class.toLowerCase().includes(q) ||
          c.subType.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      )
    }
    if (selectedClasses.length > 0) {
      const wants = new Set(selectedClasses.map((s) => normalizeTaxonomyString(s)))
      rows = rows.filter((c) => wants.has(normalizeTaxonomyString(c.class)))
    }
    if (selectedTypes.length > 0) {
      const wants = new Set(selectedTypes.map((s) => normalizeTaxonomyString(s)))
      rows = rows.filter((c) => wants.has(normalizeTaxonomyString(c.type)))
    }
    if (selectedSubTypes.length > 0) {
      const wants = new Set(selectedSubTypes.map((s) => normalizeTaxonomyString(s)))
      rows = rows.filter((c) => wants.has(normalizeTaxonomyString(c.subType)))
    }
    if (selectedStatuses.length > 0) {
      const wants = new Set(selectedStatuses)
      rows = rows.filter((c) => wants.has(normalizeComponentRowStatusForFilter(c)))
    }
    if (selectedConfidences.length > 0) {
      rows = rows.filter((c) =>
        selectedConfidences.some((bucket) => {
          if (bucket === 'high') return c.confidence >= 0.9
          if (bucket === 'medium') return c.confidence >= 0.75 && c.confidence < 0.9
          if (bucket === 'low') return c.confidence < 0.75
          return false
        })
      )
    }

    /** If the canvas/table highlighted row is filtered out, it would not render and would look “not highlighted”. */
    if (highlightedComponentId) {
      const stillHave = rows.some((c) => c.component_id === highlightedComponentId)
      if (!stillHave) {
        const pinned = components.find((c) => c.component_id === highlightedComponentId)
        if (pinned) rows = [...rows, pinned]
      }
    }

    const sorted = [...rows].sort((a, b) => {
      const aSelected = selectedRowIds.has(a.component_id)
      const bSelected = selectedRowIds.has(b.component_id)
      if (aSelected !== bSelected) return aSelected ? -1 : 1
      const cmp = a.tag.localeCompare(b.tag, undefined, { numeric: true })
      return sortOrder === 'asc' ? cmp : -cmp
    })
    return sorted
  }, [
    components,
    searchQuery,
    selectedClasses,
    selectedTypes,
    selectedSubTypes,
    selectedStatuses,
    selectedConfidences,
    sortOrder,
    selectedRowIds,
    highlightedComponentId,
  ])

  const visibleRowIds = useMemo(
    () => filteredAndSortedRows.map((r) => r.component_id),
    [filteredAndSortedRows]
  )

  const allVisibleRowsSelected =
    visibleRowIds.length > 0 && visibleRowIds.every((id) => selectedRowIds.has(id))
  const someVisibleRowsSelected = visibleRowIds.some((id) => selectedRowIds.has(id))

  useEffect(() => {
    const el = selectAllCheckboxRef.current
    if (el) {
      el.indeterminate = someVisibleRowsSelected && !allVisibleRowsSelected
    }
  }, [someVisibleRowsSelected, allVisibleRowsSelected])

  const toggleSelectAllVisible = useCallback(() => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev)
      if (allVisibleRowsSelected) {
        visibleRowIds.forEach((id) => next.delete(id))
      } else {
        visibleRowIds.forEach((id) => next.add(id))
      }
      return next
    })
  }, [allVisibleRowsSelected, visibleRowIds])

  const toggleRowSelected = useCallback((componentId: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev)
      if (next.has(componentId)) next.delete(componentId)
      else next.add(componentId)
      return next
    })
  }, [])

  const fillEditStateFromRow = useCallback((c: ComponentSummaryRow) => {
    const initialClass = c.class || c.originalResponse.class || ''
    const initialType = c.type || c.originalResponse.type || ''
    const initialSubType = c.subType || c.originalResponse.subType || ''
    setSelectedRow(c)
    setEditTag(c.tag || '')
    setEditClass(initialClass)
    setEditType(initialType)
    setEditSubType(initialSubType)
    setEditDescription(c.description)
    const rowStatus = normalizeComponentRowStatusForFilter(c)
    setEditStatus(rowStatus)
    setEditVerified(rowStatus === 'human-verified' ? 'yes' : 'no')
    setEditComment(c.comment || '')
  }, [])

  useEffect(() => {
    setSelectedRowIds(new Set())
  }, [runId])

  useEffect(() => {
    setRowContextMenu(null)
  }, [runId])

  useEffect(() => {
    if (!rowContextMenu) return
    const close = () => setRowContextMenu(null)
    const onPointerDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null
      if (el?.closest?.(`.${styles.rowContextMenu}`)) return
      close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    const t = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown, true)
      document.addEventListener('keydown', onKeyDown)
    }, 0)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [rowContextMenu])

  useEffect(() => {
    onTableSelectionChange?.([...selectedRowIds])
  }, [selectedRowIds, onTableSelectionChange])

  useEffect(() => {
    if (!selectedComponentIdsFromCanvas) return
    setSelectedRowIds(new Set(selectedComponentIdsFromCanvas))
  }, [selectedComponentIdsFromCanvas])

  const hasActiveFilters = useMemo(
    () =>
      searchQuery.trim() !== '' ||
      selectedClasses.length > 0 ||
      selectedTypes.length > 0 ||
      selectedSubTypes.length > 0 ||
      selectedStatuses.length > 0 ||
      selectedConfidences.length > 0,
    [
      searchQuery,
      selectedClasses,
      selectedTypes,
      selectedSubTypes,
      selectedStatuses,
      selectedConfidences,
    ]
  )

  const clearAllFilters = useCallback(() => {
    setSearchQuery('')
    setSelectedClasses([])
    setSelectedTypes([])
    setSelectedSubTypes([])
    setSelectedStatuses([])
    setSelectedConfidences([])
  }, [])

  // Scroll the highlighted row to the vertical center of the table viewport (panel scroll only).
  useEffect(() => {
    if (!highlightedComponentId) return
    const t = window.setTimeout(() => {
      const wrap = tableWrapperRef.current
      const row = highlightedRowRef.current
      if (!wrap || !row) return
      const rowRect = row.getBoundingClientRect()
      const wrapRect = wrap.getBoundingClientRect()
      const rowCenterY = rowRect.top + rowRect.height / 2
      const wrapCenterY = wrapRect.top + wrap.clientHeight / 2
      const delta = rowCenterY - wrapCenterY
      if (Math.abs(delta) >= 2) {
        wrap.scrollBy({ top: delta, behavior: 'smooth' })
      }
    }, 0)
    return () => window.clearTimeout(t)
  }, [highlightedComponentId, filteredAndSortedRows])

  useEffect(() => {
    if (!runInfoOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (runInfoRef.current && !runInfoRef.current.contains(e.target as Node)) {
        setRunInfoOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRunInfoOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [runInfoOpen])

  const shortRun = formatShortRun(timestamp)

  useEffect(() => {
    if (!pendingCreateBoundingBox) return
    const localId = `__new__${Date.now()}`
    const draftRow: ComponentSummaryRow = {
      component_id: localId,
      tag: '',
      type: '',
      description: '',
      class: '',
      subType: '',
      confidence: 0,
      bounding_box: pendingCreateBoundingBox,
      status: 'user_added',
      comment: '',
      originalResponse: { class: '', type: '', subType: '' },
    }
    setSelectedRow(draftRow)
    setEditTag('')
    setEditClass('')
    setEditType('')
    setEditSubType('')
    setEditDescription('')
    setEditStatus('user_added')
    setEditVerified('no')
    setEditComment('')
    onConsumePendingCreateBoundingBox?.()
  }, [pendingCreateBoundingBox, onConsumePendingCreateBoundingBox])

  return (
    <div className={styles.wrap}>
      <div className={styles.headerCompact}>
        {!panelTitleInShell && <h2 className={styles.title}>{panelName}</h2>}
        <div className={styles.headerCompactRight}>
          <input
            type="search"
            placeholder="Search components…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${styles.searchInputCompact} ${styles.searchInHeader}`}
            aria-label="Search components"
          />
          <button
            type="button"
            onClick={() => setFiltersExpanded((x) => !x)}
            className={styles.iconBtn}
            aria-expanded={filtersExpanded}
            aria-label={filtersExpanded ? 'Hide filters' : 'Show filters'}
            title={filtersExpanded ? 'Hide filters' : 'Show filters'}
          >
            <FilterIcon />
          </button>
          <button
            type="button"
            onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
            className={styles.iconBtn}
            aria-label={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
            title={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
          >
            {sortOrder === 'asc' ? <SortAscIcon /> : <SortDescIcon />}
          </button>
          <div className={styles.headerCompactActions} ref={runInfoRef}>
            <div className={styles.runInfoWrap}>
              <button
                type="button"
                className={styles.runInfoBtn}
                aria-expanded={runInfoOpen}
                aria-haspopup="dialog"
                aria-label="Run details"
                onClick={() => setRunInfoOpen((o) => !o)}
              >
                <span className="material-symbols-outlined" aria-hidden>
                  info
                </span>
              </button>
              {runInfoOpen && (
                <div className={styles.runInfoPopover} role="dialog" aria-label="Run details">
                  <dl className={styles.runInfoDl}>
                    <dt>Run ID</dt>
                    <dd>{runId}</dd>
                    <dt>Run time</dt>
                    <dd>
                      {timestamp ? (
                        <>
                          <span className={styles.runInfoDdPrimary}>{timestamp}</span>
                          {shortRun && shortRun !== timestamp && (
                            <span className={styles.runInfoDdSecondary}>{shortRun}</span>
                          )}
                        </>
                      ) : (
                        <span className={styles.runInfoDdMuted}>—</span>
                      )}
                    </dd>
                    {status ? (
                      <>
                        <dt>Status</dt>
                        <dd>
                          <span className={styles.statusBadge} aria-label={`Run status: ${status}`}>
                            {status}
                          </span>
                        </dd>
                      </>
                    ) : null}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {filtersExpanded && (
        <div className={styles.filterPanel} role="region" aria-label="Component filters">
          <div className={styles.filterPanelHeader}>
            <div className={styles.filterPanelHeaderLeft}>
              <span className={styles.filterPanelTitle} id="component-filters-heading">
                Filters
              </span>
              {hasActiveFilters ? (
                <span className={styles.filterActiveBadge} aria-live="polite">
                  Active
                </span>
              ) : null}
            </div>
            <button
              type="button"
              className={styles.clearFiltersBtn}
              onClick={clearAllFilters}
              disabled={!hasActiveFilters}
              title={hasActiveFilters ? 'Reset search and all dropdowns' : 'No filters to clear'}
            >
              Reset filters
            </button>
          </div>
          <div className={styles.filterPanelBody} aria-labelledby="component-filters-heading">
            <div className={styles.filterSection}>
              <p className={styles.filterSectionTitle}>Component type</p>
              <div className={styles.filterGridTriple}>
                <div className={styles.filterField}>
                  <label className={styles.filterLabel} id="component-filter-class-label" htmlFor="component-filter-class">
                    Class
                  </label>
                  <FilterMultiSelect
                    buttonId="component-filter-class"
                    labelId="component-filter-class-label"
                    options={classOptions}
                    values={selectedClasses}
                    onChange={setSelectedClasses}
                    emptySummary="All classes"
                    countNoun="classes"
                    ariaLabel="Filter by class"
                  />
                </div>
                <div className={styles.filterField}>
                  <label className={styles.filterLabel} id="component-filter-type-label" htmlFor="component-filter-type">
                    Type
                  </label>
                  <FilterMultiSelect
                    buttonId="component-filter-type"
                    labelId="component-filter-type-label"
                    options={typeOptions}
                    values={selectedTypes}
                    onChange={setSelectedTypes}
                    emptySummary="All types"
                    countNoun="types"
                    ariaLabel="Filter by type"
                  />
                </div>
                <div className={styles.filterField}>
                  <label className={styles.filterLabel} id="component-filter-subtype-label" htmlFor="component-filter-subtype">
                    Sub-type
                  </label>
                  <FilterMultiSelect
                    buttonId="component-filter-subtype"
                    labelId="component-filter-subtype-label"
                    options={subTypeOptions}
                    values={selectedSubTypes}
                    onChange={setSelectedSubTypes}
                    emptySummary="All sub-types"
                    countNoun="sub-types"
                    ariaLabel="Filter by sub-type"
                  />
                </div>
              </div>
            </div>
            <div className={styles.filterSection}>
              <p className={styles.filterSectionTitle}>Review &amp; detection</p>
              <div className={styles.filterGrid}>
                <div className={styles.filterField}>
                  <label className={styles.filterLabel} id="component-filter-status-label" htmlFor="component-filter-status">
                    Status
                  </label>
                  <FilterMultiSelect
                    buttonId="component-filter-status"
                    labelId="component-filter-status-label"
                    options={COMPONENT_STATUS_FILTER_OPTIONS}
                    values={selectedStatuses}
                    onChange={setSelectedStatuses}
                    emptySummary="All statuses"
                    countNoun="statuses"
                    ariaLabel="Filter by status"
                    buttonClassName={styles.statusFilterSelect}
                  />
                </div>
                <div className={styles.filterField}>
                  <label className={styles.filterLabel} id="component-filter-confidence-label" htmlFor="component-filter-confidence">
                    Confidence
                  </label>
                  <FilterMultiSelect
                    buttonId="component-filter-confidence"
                    labelId="component-filter-confidence-label"
                    options={CONFIDENCE_FILTER_OPTIONS}
                    values={selectedConfidences}
                    onChange={setSelectedConfidences}
                    emptySummary="All levels"
                    countNoun="levels"
                    ariaLabel="Filter by confidence"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <div ref={tableWrapperRef} className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.thCheckbox}>
                <span className={styles.checkboxCellAlign}>
                  <span className={styles.checkboxHeaderWrap}>
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      className={styles.rowSelectCheckbox}
                      checked={allVisibleRowsSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label={
                        allVisibleRowsSelected
                          ? 'Deselect all visible rows'
                          : 'Select all visible rows'
                      }
                      title={allVisibleRowsSelected ? 'Deselect all' : 'Select all'}
                      disabled={visibleRowIds.length === 0}
                    />
                  </span>
                </span>
              </th>
              <th aria-label="Status"></th>
              <th>Component ID</th>
              <th>Tag</th>
              <th>Class</th>
              <th>Type</th>
              <th>Sub-type</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSortedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className={styles.emptyCell}>
                  No components match the current filters.
                </td>
              </tr>
            ) : (
              filteredAndSortedRows.map((c) => {
                const rowStatus = normalizeComponentRowStatusForFilter(c)
                return (
                <tr
                  key={c.component_id}
                  ref={c.component_id === highlightedComponentId ? highlightedRowRef : undefined}
                  className={[
                    styles.rowClickable,
                    c.component_id === highlightedComponentId ? styles.rowHighlighted : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey) {
                      toggleRowSelected(c.component_id)
                      return
                    }
                    onHighlightComponent?.(c.component_id)
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const multi = selectedRowIds.size > 1 && selectedRowIds.has(c.component_id)
                    const targetRows: ComponentSummaryRow[] = multi
                      ? [...selectedRowIds]
                          .map((id) => components.find((r) => r.component_id === id))
                          .filter((r): r is ComponentSummaryRow => Boolean(r))
                      : [c]
                    const pad = 8
                    const estW = 200
                    const estH = multi ? 152 : 176
                    setRowContextMenu({
                      multi,
                      targetRows,
                      x: clamp(e.clientX, pad, window.innerWidth - estW - pad),
                      y: clamp(e.clientY, pad, window.innerHeight - estH - pad),
                    })
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation()
                    fillEditStateFromRow(c)
                  }}
                >
                  <td
                    className={styles.tdCheckbox}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <span className={styles.checkboxCellAlign}>
                      <input
                        type="checkbox"
                        className={styles.rowSelectCheckbox}
                        checked={selectedRowIds.has(c.component_id)}
                        onChange={() => toggleRowSelected(c.component_id)}
                        aria-label={`Select row ${c.component_id}`}
                        title="Select row"
                      />
                    </span>
                  </td>
                  <td>
                    {rowStatus === 'user_added' && (
                      <span
                        className={styles.statusIconUserAdded}
                        title="User added"
                        aria-hidden
                      >
                        +
                      </span>
                    )}
                    {rowStatus === 'human-verified' && (
                      <span
                        className={styles.statusIconVerified}
                        title="Human verified"
                        aria-hidden
                      >
                        ✓✓
                      </span>
                    )}
                    {rowStatus === 'human-edited' && (
                      <span
                        className={styles.statusIconEdited}
                        title="Human edited"
                        aria-hidden
                      >
                        ✎
                      </span>
                    )}
                    {rowStatus === 'system-generated' && (
                      <span
                        className={styles.confidenceDot}
                        style={{ backgroundColor: confidenceColor(c.confidence) }}
                        title={`Confidence: ${(c.confidence * 100).toFixed(0)}%`}
                        aria-hidden
                      />
                    )}
                  </td>
                  <td>{c.component_id}</td>
                  <td>{c.tag}</td>
                  <td>{c.class}</td>
                  <td>{c.type}</td>
                  <td>{c.subType}</td>
                  <td>{c.description}</td>
                </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
      {rowContextMenu &&
        createPortal(
          <div
            className={styles.rowContextMenu}
            role="menu"
            style={{
              position: 'fixed',
              left: rowContextMenu.x,
              top: rowContextMenu.y,
              zIndex: 2500,
            }}
          >
            <button
              type="button"
              className={styles.rowContextMenuItem}
              role="menuitem"
              disabled={
                !onDeleteSelected ||
                rowContextMenu.targetRows.length === 0 ||
                rowContextMenu.targetRows.every((r) => r.component_id.startsWith('__new__'))
              }
              onClick={() => {
                if (!onDeleteSelected) return
                const ids = rowContextMenu.targetRows
                  .map((r) => r.component_id)
                  .filter((id) => !id.startsWith('__new__'))
                if (ids.length === 0) return
                onDeleteSelected(ids)
                setSelectedRowIds((prev) => {
                  const next = new Set(prev)
                  ids.forEach((id) => next.delete(id))
                  return next
                })
                setRowContextMenu(null)
              }}
            >
              Delete
              {(() => {
                const n = rowContextMenu.targetRows.filter((r) => !r.component_id.startsWith('__new__')).length
                return n > 1 ? ` (${n})` : ''
              })()}
            </button>
            <button
              type="button"
              className={styles.rowContextMenuItem}
              role="menuitem"
              disabled={
                !onUpdateComponent ||
                rowContextMenu.targetRows.filter(canVerifyComponentRowNotYetVerified).length === 0
              }
              onClick={() => {
                if (!onUpdateComponent) return
                rowContextMenu.targetRows.filter(canVerifyComponentRowNotYetVerified).forEach((row) => {
                  onUpdateComponent(row.component_id, {
                    tagId: row.tag,
                    class: row.class,
                    type: row.type,
                    subType: row.subType,
                    description: row.description,
                    status: 'human-verified',
                    comment: row.comment,
                  })
                })
                setRowContextMenu(null)
              }}
            >
              Verify
              {(() => {
                const n = rowContextMenu.targetRows.filter(canVerifyComponentRowNotYetVerified).length
                return n > 1 ? ` (${n})` : ''
              })()}
            </button>
            <button
              type="button"
              className={styles.rowContextMenuItem}
              role="menuitem"
              disabled={
                !onUpdateComponent ||
                rowContextMenu.targetRows.filter(canUnverifyComponentRow).length === 0
              }
              onClick={() => {
                if (!onUpdateComponent) return
                rowContextMenu.targetRows.filter(canUnverifyComponentRow).forEach((row) => {
                  onUpdateComponent(row.component_id, {
                    tagId: row.tag,
                    class: row.class,
                    type: row.type,
                    subType: row.subType,
                    description: row.description,
                    status: 'human-edited',
                    comment: row.comment,
                  })
                })
                setRowContextMenu(null)
              }}
            >
              Unverify
              {(() => {
                const n = rowContextMenu.targetRows.filter(canUnverifyComponentRow).length
                return n > 1 ? ` (${n})` : ''
              })()}
            </button>
            {!rowContextMenu.multi ? (
              <>
                <button
                  type="button"
                  className={styles.rowContextMenuItem}
                  role="menuitem"
                  disabled={rowContextMenu.targetRows.length !== 1}
                  onClick={() => {
                    const row = rowContextMenu.targetRows[0]
                    if (!row) return
                    fillEditStateFromRow(row)
                    setRowContextMenu(null)
                  }}
                >
                  Edit…
                </button>
                <button
                  type="button"
                  className={styles.rowContextMenuItem}
                  role="menuitem"
                  disabled={rowContextMenu.targetRows.length !== 1}
                  onClick={() => {
                    const row = rowContextMenu.targetRows[0]
                    if (!row) return
                    fillEditStateFromRow(row)
                    setRowContextMenu(null)
                  }}
                >
                  Add comment…
                </button>
              </>
            ) : null}
          </div>,
          document.body
        )}
      {selectedRow && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setSelectedRow(null)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Escape' && setSelectedRow(null)}
          aria-label="Close modal"
        >
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Component: {selectedRow.tag}</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setSelectedRow(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <dl className={styles.modalBody}>
              <dt>Component ID</dt>
              <dd>
                {selectedRow.component_id.startsWith('__new__')
                  ? 'Will be generated after save'
                  : selectedRow.component_id}
              </dd>
              <dt>Tag</dt>
              <dd>
                <input
                  className={styles.modalSelect}
                  value={editTag}
                  onChange={(e) => setEditTag(e.target.value)}
                  placeholder="Enter tag"
                />
              </dd>
              <dt>Class</dt>
              <dd>
                <select
                  className={styles.modalSelect}
                  value={editClass}
                  onChange={(e) => {
                    const next = e.target.value
                    setEditClass(next)
                    setEditType('')
                    setEditSubType('')
                    if (!selectedRow.status || editStatus === '' || editStatus === 'system-generated') {
                      setEditStatus('human-edited')
                    }
                  }}
                >
                  <option value="">Select class</option>
                  {modalClassOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </dd>
              <dt>Type</dt>
              <dd>
                <select
                  className={styles.modalSelect}
                  value={editType}
                  onChange={(e) => {
                    const next = e.target.value
                    setEditType(next)
                    setEditSubType('')
                    if (!selectedRow.status || editStatus === '' || editStatus === 'system-generated') {
                      setEditStatus('human-edited')
                    }
                  }}
                >
                  <option value="">Select type</option>
                  {modalTypeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </dd>
              <dt>Sub-type</dt>
              <dd>
                <select
                  className={styles.modalSelect}
                  value={editSubType}
                  onChange={(e) => {
                    setEditSubType(e.target.value)
                    if (!selectedRow.status || editStatus === '' || editStatus === 'system-generated') {
                      setEditStatus('human-edited')
                    }
                  }}
                >
                  <option value="">Select sub-type</option>
                  {modalSubTypeOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </dd>
              <dt>Description</dt>
              <dd>
                <textarea
                  className={styles.modalTextarea}
                  value={editDescription}
                  onChange={(e) => {
                    setEditDescription(e.target.value)
                    if (!selectedRow.status || editStatus === '' || editStatus === 'system-generated') {
                      setEditStatus('human-edited')
                    }
                  }}
                />
              </dd>
              {selectedRow.status !== 'user_added' && (
                <>
                  <dt>Verified</dt>
                  <dd>
                    <select
                      className={styles.modalSelect}
                      value={editVerified}
                      onChange={(e) => {
                        const value = e.target.value === 'yes' ? 'yes' : 'no'
                        setEditVerified(value)
                        if (value === 'yes') {
                          setEditStatus('human-verified')
                        } else if (editStatus === 'human-verified') {
                          setEditStatus('human-edited')
                        }
                      }}
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </dd>
                </>
              )}
              <dt>Comment</dt>
              <dd>
                <textarea
                  className={styles.modalTextarea}
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                />
              </dd>
              {selectedRow.status !== 'user_added' && (
                <>
                  <dt>Confidence</dt>
                  <dd>
                    {selectedRow.component_id.startsWith('__new__') ? (
                      <span>
                        x_center={selectedRow.bounding_box.x_center.toFixed(4)}, y_center=
                        {selectedRow.bounding_box.y_center.toFixed(4)}, width=
                        {selectedRow.bounding_box.width.toFixed(4)}, height=
                        {selectedRow.bounding_box.height.toFixed(4)}
                      </span>
                    ) : (
                      <>
                        <span
                          className={styles.confidenceDot}
                          style={{ backgroundColor: confidenceColor(selectedRow.confidence) }}
                          aria-hidden
                        />
                        {(selectedRow.confidence * 100).toFixed(1)}%
                      </>
                    )}
                  </dd>
                </>
              )}
            </dl>
            <div className={styles.modalActions}>
              {!selectedRow.component_id.startsWith('__new__') ? (
                <button
                  type="button"
                  className={styles.modalSecondaryButton}
                  onClick={() => {
                    const original = selectedRow.originalResponse
                    setEditClass(original.class)
                    setEditType(original.type)
                    setEditSubType(original.subType)
                    setEditStatus('system-generated')
                    setEditVerified('no')
                    // comment intentionally unchanged
                  }}
                >
                  Reset to system prediction
                </button>
              ) : (
                <span />
              )}
              <div className={styles.modalActionsRight}>
                <button
                  type="button"
                  className={styles.modalSecondaryButton}
                  onClick={() => setSelectedRow(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.modalPrimaryButton}
                  onClick={() => {
                    if (!selectedRow) return
                    if (!editClass || !editType || !editSubType) return
                    const isNewRow = selectedRow.component_id.startsWith('__new__')
                    if (isNewRow && !editTag.trim()) return
                    const nextStatus = editStatus || 'human-edited'
                    if (isNewRow && onAddComponent) {
                      onAddComponent({
                        tag_id: editTag.trim(),
                        class: editClass,
                        type: editType,
                        sub_type: editSubType,
                        description: editDescription,
                        comment: editComment || undefined,
                        bounding_box: selectedRow.bounding_box,
                        original_response: {
                          class: editClass,
                          type: editType,
                          sub_type: editSubType,
                        },
                      })
                    } else if (onUpdateComponent) {
                      onUpdateComponent(selectedRow.component_id, {
                        tagId: editTag.trim(),
                        class: editClass,
                        type: editType,
                        subType: editSubType,
                        description: editDescription,
                        status: nextStatus,
                        comment: editComment,
                      })
                    }
                    setSelectedRow(null)
                  }}
                >
                  Save changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

type RunResultViewProps = {
  panelName: string
  panelType: 'component' | 'tag' | 'venting'
  runId: string
  componentSummaryTimestamp?: string
  componentSummaryStatus?: string
  componentSummaryRows?: ComponentSummaryRow[]
  componentSummaryLoading?: boolean
  componentSummaryError?: boolean
  ventingDocSelection?: VentingDocSelection
  sdsOptions?: { value: string; label: string }[]
  complianceOptions?: { value: string; label: string }[]
  highlightedComponentId?: string | null
  onTableSelectionChange?: (componentIds: string[]) => void
  onHighlightComponent?: (componentId: string) => void
  onUpdateComponent?: (
    componentId: string,
    updates: {
      tagId: string
      class: string
      type: string
      subType: string
      description: string
      status: string
      comment: string
    },
  ) => void
  onAddComponent?: (component: ComponentCreate) => void
  onDeleteSelected?: (componentIds: string[]) => void
  pendingCreateBoundingBox?: BoundingBox | null
  onConsumePendingCreateBoundingBox?: () => void
  selectedComponentIdsFromCanvas?: string[] | null
}

export function RunResultView({
  panelName,
  panelType,
  runId,
  componentSummaryTimestamp,
  componentSummaryStatus,
  componentSummaryRows,
  componentSummaryLoading,
  componentSummaryError,
  ventingDocSelection,
  sdsOptions = [],
  complianceOptions = [],
  highlightedComponentId,
  onTableSelectionChange,
  onHighlightComponent,
  onUpdateComponent,
  onAddComponent,
  onDeleteSelected,
  pendingCreateBoundingBox,
  onConsumePendingCreateBoundingBox,
  selectedComponentIdsFromCanvas,
}: RunResultViewProps) {
  if (panelType === 'component') {
    if (componentSummaryLoading) {
      return (
        <div className={styles.wrap}>
          <p className={styles.runMeta}>Loading run…</p>
        </div>
      )
    }
    if (componentSummaryError) {
      return (
        <div className={styles.wrap}>
          <p className={styles.runMeta}>Failed to load run.</p>
        </div>
      )
    }
    const rows = componentSummaryRows ?? []
    const timestamp = componentSummaryTimestamp ?? ''
    const status = componentSummaryStatus ?? ''
    return (
      <ComponentSummaryView
        panelName={panelName}
        runId={runId}
        timestamp={timestamp}
        status={status}
        components={rows}
        highlightedComponentId={highlightedComponentId}
        onTableSelectionChange={onTableSelectionChange}
        onHighlightComponent={onHighlightComponent}
        onUpdateComponent={onUpdateComponent}
        onAddComponent={onAddComponent}
        onDeleteSelected={onDeleteSelected}
        pendingCreateBoundingBox={pendingCreateBoundingBox}
        onConsumePendingCreateBoundingBox={onConsumePendingCreateBoundingBox}
        selectedComponentIdsFromCanvas={selectedComponentIdsFromCanvas}
      />
    )
  }

  if (panelType === 'tag') {
    const d = dummyTagVerificationRun
    return (
      <div className={styles.wrap}>
        <div className={styles.header}>
          <h2 className={styles.title}>{panelName}</h2>
          <span className={styles.runBadge}>{runId}</span>
        </div>
        <div className={styles.metaRow}>
          <span>Run: {d.timestamp}</span>
          <span>Tags: {d.verified} verified, {d.issues} issues</span>
        </div>
        <div className={styles.content}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Tag</th>
                <th>Status</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {d.items.map((i) => (
                <tr key={i.tag}>
                  <td>{i.tag}</td>
                  <td>
                    <span className={i.status === 'Verified' ? styles.ok : styles.warn}>{i.status}</span>
                  </td>
                  <td>{i.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  const d = dummyVentingComplianceRun
  const sdsLabel = ventingDocSelection?.sdsDocId
    ? (ventingDocSelection.sdsDocId.startsWith('uploaded:')
        ? `Uploaded: ${ventingDocSelection.sdsDocId.slice(9)}`
        : sdsOptions.find((o) => o.value === ventingDocSelection.sdsDocId)?.label)
    : null
  const complianceLabel = ventingDocSelection?.complianceDocId
    ? (ventingDocSelection.complianceDocId.startsWith('uploaded:')
        ? `Uploaded: ${ventingDocSelection.complianceDocId.slice(9)}`
        : complianceOptions.find((o) => o.value === ventingDocSelection.complianceDocId)?.label)
    : null
  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <h2 className={styles.title}>{panelName}</h2>
        <span className={styles.runBadge}>{runId}</span>
      </div>
      <div className={styles.metaRow}>
        <span>Run: {d.timestamp}</span>
        <span className={styles.score}>Compliance score: {d.score}%</span>
        <span className={styles.statusBadge}>{d.status}</span>
        {(sdsLabel || complianceLabel) && (
          <span className={styles.docMeta}>
            {sdsLabel && `SDS: ${sdsLabel}`}
            {sdsLabel && complianceLabel && ' · '}
            {complianceLabel && `Compliance: ${complianceLabel}`}
          </span>
        )}
      </div>
      <div className={styles.content}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Item</th>
              <th>Result</th>
              <th>Standard / Note</th>
            </tr>
          </thead>
          <tbody>
            {d.findings.map((f) => (
              <tr key={f.item}>
                <td>{f.item}</td>
                <td>
                  <span className={f.result === 'Compliant' ? styles.ok : styles.warn}>{f.result}</span>
                </td>
                <td>{f.standard}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
