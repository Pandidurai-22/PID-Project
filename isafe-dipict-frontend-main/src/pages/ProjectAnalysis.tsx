import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { SearchFilterBar } from '../components/SearchFilterBar'
import { MultiSelectDropdown } from '../components/MultiSelectDropdown'
import { ErrorState } from '../components/ErrorState'
import { EmptyState } from '../components/EmptyState'
import {
  useProject,
  useProjectComponentsSummary,
  useProjectTagVerificationAnalysis,
} from '../api/hooks/useProjects'
import { usePnidDetail, useUpdateComponentSummaryRun } from '../api/hooks/usePnids'
import { queryKeys } from '../api/queryKeys'
import type { ApiError } from '../api/client'
import type {
  ProjectComponentsSummaryComponent,
} from '../api/types/projects'
import { env } from '../config/env'
import { useDisplayImageUrl } from '../api/useDisplayImageUrl'
import modalStyles from '../components/RunResultView.module.css'
import rawClassData from '../../data/class.json'
import styles from './ProjectAnalysis.module.css'

type LegendClassNode = {
  class: string
  types: { type: string; subTypes: string[] }[]
}

const classData = rawClassData as LegendClassNode[]

type TabKey = 'component-summary' | 'tag-verification' | 'venting-compliance'

function safeLower(v: unknown): string {
  return typeof v === 'string' ? v.toLowerCase() : ''
}

function fmtMaybe(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'string' && v.trim() === '') return '—'
  return String(v)
}

function fmtTableCell(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'string') return v.trim() === '' ? '—' : v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) {
    const parts = v
      .map((item) => fmtTableCell(item))
      .filter((item) => item !== '—')
    return parts.length > 0 ? parts.join(', ') : '—'
  }
  if (typeof v === 'object') {
    try {
      return JSON.stringify(v)
    } catch {
      return String(v)
    }
  }
  return String(v)
}

type FlattenedIssueRow = Record<string, string>
type TagIssueTableColumn = {
  label: string
  key: string
}
type TagIssueGroupedField = {
  section: string
  key: string
  label: string
  value: string
}

const TAG_ISSUE_TABLE_COLUMNS = [
  { label: 'Issue Id', keys: ['Issue_ID', 'Issue Id', 'Issue ID'] },
  { label: 'Issue Type', keys: ['Issue Type', 'Issue_Type'] },
  { label: 'Severity', keys: ['Severity'] },
  { label: 'Details Tag Type', keys: ['Details Tag Type', 'Detail Tag Type', 'Tag Type'] },
  { label: 'Detected Tag', keys: ['Detected Tag', 'Tag ID', 'Tag Id'] },
  { label: 'Object type', keys: ['Object type', 'Object Type', 'Component Type'] },
  { label: 'P&id Id', keys: ['P&ID ID', 'P&ID Id', 'P&id Id', 'P&ID'] },
] as Array<{ label: string; keys: string[] }>

const TAG_ISSUE_HIDDEN_KEYS: ReadonlySet<string> = new Set(['run_id', 'Location Grid'])

function flattenIssueForTable(
  value: unknown,
  prefix = '',
  out: FlattenedIssueRow = {}
): FlattenedIssueRow {
  if (value === null || value === undefined) {
    if (prefix) out[prefix] = '—'
    return out
  }

  if (Array.isArray(value)) {
    const key = prefix || 'value'
    if (value.length === 0) {
      out[key] = '—'
      return out
    }
    out[key] = value.map((item) => fmtTableCell(item)).join(', ')
    return out
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) {
      if (prefix) out[prefix] = '—'
      return out
    }
    for (const [key, nested] of entries) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key
      flattenIssueForTable(nested, nextPrefix, out)
    }
    return out
  }

  const key = prefix || 'value'
  out[key] = fmtTableCell(value)
  return out
}

function fmtConfidence(v: number | null): string {
  if (v === null || Number.isNaN(v)) return '—'
  return `${Math.round(v * 100)}%`
}

function titleCaseWords(input: string): string {
  return input
    .split(' ')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function normalizeIssuePath(rawKey: string): string[] {
  const cleaned = rawKey
    .replace(/^details\.attributes\./, '')
    .replace(/^details\./, '')
  return cleaned
    .split('.')
    .map((part) => part.replace(/_/g, ' ').trim())
    .filter(Boolean)
}

function toIssueSectionAndLabel(rawKey: string): { section: string; label: string } {
  const parts = normalizeIssuePath(rawKey)
  if (parts.length === 0) return { section: 'General', label: rawKey }
  if (parts.length === 1) return { section: 'General', label: titleCaseWords(parts[0]) }

  const section = titleCaseWords(parts[0])
  const label = titleCaseWords(parts.slice(1).join(' '))
  return { section, label }
}

function confidenceColor(conf: number): string {
  if (conf >= 0.9) return 'var(--color-success)'
  if (conf >= 0.75) return 'var(--color-warning)'
  return 'var(--color-error)'
}

function toAbsoluteImageUrl(base: string, path: string): string {
  if (path.startsWith('http')) return path
  const baseNorm = base.replace(/\/$/, '')
  const pathNorm = path.startsWith('/') ? path : `/${path}`
  return `${baseNorm}${pathNorm}`
}

const PREVIEW_MIN_ZOOM = 0.5
const PREVIEW_MAX_ZOOM = 6
const PREVIEW_ZOOM_STEP = 0.25

function clampPreviewZoom(v: number): number {
  return Math.min(PREVIEW_MAX_ZOOM, Math.max(PREVIEW_MIN_ZOOM, v))
}

const ZoomInIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>
)
const ZoomOutIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/><path d="M8 11h6"/></svg>
)
const MaximizeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
)
const FitIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/></svg>
)
const LocateIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 12h3"/><path d="M19 12h3"/><path d="M12 2v3"/><path d="M12 19v3"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>
)
const PanelRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/></svg>
)
const PanelRightCloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/><path d="m8 9 3 3-3 3"/></svg>
)

const EditIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
)

const FilterIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </svg>
)

const ChevronDownIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

const ChevronUpIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m18 15-6-6-6 6" />
  </svg>
)

export function ProjectAnalysis() {
  const { projectId } = useParams<{ projectId: string }>()
  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('panel')
  const tab: TabKey =
    tabParam === 'tag'
      ? 'tag-verification'
      : tabParam === 'venting'
        ? 'venting-compliance'
        : 'component-summary'
  const [search, setSearch] = useState('')
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([])
  const [selectedPnids, setSelectedPnids] = useState<string[]>([])
  const [filtersExpanded, setFiltersExpanded] = useState(false)
  const [kpisExpanded, setKpisExpanded] = useState(false)
  const [expandedKpi, setExpandedKpi] = useState<'components' | 'coverage' | 'runs' | 'noRun' | null>(null)
  const [classFilter, setClassFilter] = useState<string>('')
  const [typeFilter, setTypeFilter] = useState<string>('')
  const [subTypeFilter, setSubTypeFilter] = useState<string>('')
  const [detail, setDetail] = useState<ProjectComponentsSummaryComponent | null>(null)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [pnidPreviewMode, setPnidPreviewMode] = useState<'zoomed' | 'full'>('zoomed')
  const [pnidPreviewFullscreen, setPnidPreviewFullscreen] = useState(false)
  const [manualPreviewZoom, setManualPreviewZoom] = useState(1)
  const [showPreview, setShowPreview] = useState(true)
  const [drawerSplitPx, setDrawerSplitPx] = useState<number | null>(null)
  const [isSplitDragging, setIsSplitDragging] = useState(false)
  const drawerGridRef = useRef<HTMLDivElement>(null)
  const previewFrameRef = useRef<HTMLDivElement>(null)

  const qc = useQueryClient()

  const [editOpen, setEditOpen] = useState(false)
  const [editClass, setEditClass] = useState('')
  const [editType, setEditType] = useState('')
  const [editSubType, setEditSubType] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editStatus, setEditStatus] = useState('system-generated')
  const [editVerified, setEditVerified] = useState<'yes' | 'no'>('no')
  const [editComment, setEditComment] = useState('')
  const [selectedTagIssue, setSelectedTagIssue] = useState<FlattenedIssueRow | null>(null)
  const [tagIssueTypeFilter, setTagIssueTypeFilter] = useState('')
  const [tagSeverityFilter, setTagSeverityFilter] = useState('')

  const updateComponentSummaryRun = useUpdateComponentSummaryRun(projectId ?? '', detail?.pnid_id ?? '')

  const handlePreviewWheel = useCallback((e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaY > 0 ? -PREVIEW_ZOOM_STEP : PREVIEW_ZOOM_STEP
    setManualPreviewZoom((z) => clampPreviewZoom(z + delta))
  }, [])

  const handleRecenterComponent = useCallback(() => {
    setManualPreviewZoom(1)
    setPnidPreviewMode('zoomed')
  }, [])

  const editClassOptions = useMemo(() => {
    const base = classData.map((c) => c.class).filter((v) => v && v.trim() !== '')
    if (editClass && !base.includes(editClass)) base.push(editClass)
    return Array.from(new Set(base)).sort()
  }, [editClass])

  const editTypeOptions = useMemo(() => {
    const relevantClasses = editClass ? classData.filter((c) => c.class === editClass) : classData
    const seen = new Set<string>()
    relevantClasses.forEach((c) => {
      c.types.forEach((t) => {
        if (t.type) seen.add(t.type)
      })
    })
    if (editType) seen.add(editType)
    return Array.from(seen).sort()
  }, [editClass, editType])

  const editSubTypeOptions = useMemo(() => {
    const relevantClasses = editClass ? classData.filter((c) => c.class === editClass) : classData
    const relevantTypes = editType ? relevantClasses.flatMap((c) => c.types.filter((t) => t.type === editType)) : relevantClasses.flatMap((c) => c.types)
    const seen = new Set<string>()
    relevantTypes.forEach((t) => {
      t.subTypes.forEach((s) => {
        if (s) seen.add(s)
      })
    })
    if (editSubType) seen.add(editSubType)
    return Array.from(seen).sort()
  }, [editClass, editType, editSubType])

  const canEditComponent = !!projectId && !!detail?.pnid_id && !!detail?.run_id

  const openEditModal = useCallback(() => {
    if (!detail) return
    const original = detail.original_response as Record<string, unknown> | null | undefined
    const originalClass = typeof original?.class === 'string' ? original.class : ''
    const originalType = typeof original?.type === 'string' ? original.type : ''
    const originalSubType = typeof original?.sub_type === 'string' ? original.sub_type : ''
    const rawStatus = detail.status && detail.status.trim() ? detail.status : 'system-generated'
    setEditClass(detail.class ?? originalClass ?? '')
    setEditType(detail.type ?? originalType ?? '')
    setEditSubType(detail.sub_type ?? originalSubType ?? '')
    setEditDescription(detail.description ?? '')
    setEditComment(detail.comment ?? '')
    setEditStatus(rawStatus)
    setEditVerified(rawStatus === 'human-verified' ? 'yes' : 'no')
    setEditOpen(true)
  }, [detail])

  const closeEditModal = useCallback(() => setEditOpen(false), [])

  const handleSaveEdit = useCallback(() => {
    if (!projectId || !detail?.pnid_id || !detail?.run_id || !detail?.component_id) return
    if (!editClass || !editType || !editSubType) return

    const nextStatus = editStatus || 'human-edited'
    const nextComponentUpdates = [
      {
        component_id: detail.component_id,
        class: editClass,
        type: editType,
        sub_type: editSubType,
        description: editDescription,
        status: nextStatus,
        comment: editComment,
      },
    ]

    updateComponentSummaryRun.mutate(
      {
        runId: detail.run_id,
        body: { componentUpdates: nextComponentUpdates },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: queryKeys.projects.componentSummary(projectId) })
          setDetail((prev) =>
            prev
              ? {
                  ...prev,
                  class: editClass,
                  type: editType,
                  sub_type: editSubType,
                  description: editDescription,
                  status: nextStatus,
                  comment: editComment,
                }
              : prev
          )
          setEditOpen(false)
        },
      }
    )
  }, [projectId, detail, editClass, editType, editSubType, editDescription, editStatus, editComment, updateComponentSummaryRun, qc])

  const handleResetToSystemPrediction = useCallback(() => {
    if (!detail) return
    const original = detail.original_response as Record<string, unknown> | null | undefined
    const originalClass = typeof original?.class === 'string' ? original?.class : ''
    const originalType = typeof original?.type === 'string' ? original?.type : ''
    const originalSubType = typeof original?.sub_type === 'string' ? original?.sub_type : ''

    setEditClass(originalClass)
    setEditType(originalType)
    setEditSubType(originalSubType)
    setEditStatus('system-generated')
    setEditVerified('no')
    // description/comment intentionally kept as-is (matches existing UX pattern)
  }, [detail])


  const handleSplitPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    setIsSplitDragging(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [])

  const handleSplitPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isSplitDragging || !drawerGridRef.current) return
      const rect = drawerGridRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left
      const minLeft = 180
      const minRight = 200
      const clamped = Math.min(rect.width - minRight, Math.max(minLeft, x))
      setDrawerSplitPx(clamped)
    },
    [isSplitDragging]
  )

  const handleSplitPointerUp = useCallback((e: React.PointerEvent) => {
    setIsSplitDragging(false)
    ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
  }, [])

  const { data: project } = useProject(projectId)
  const summaryQuery = useProjectComponentsSummary(projectId)
  const tagVerificationQuery = useProjectTagVerificationAnalysis(projectId)
  const pnidDetailQuery = usePnidDetail(projectId, detail?.pnid_id)

  useEffect(() => {
    if (tab !== 'component-summary' && detail) setDetail(null)
  }, [tab, detail])

  useEffect(() => {
    if (tab !== 'tag-verification' && selectedTagIssue) setSelectedTagIssue(null)
  }, [tab, selectedTagIssue])

  const drawerPnidImageUrl = useMemo(() => {
    const raw = pnidDetailQuery.data?.normalizedImage ?? pnidDetailQuery.data?.imageUrl ?? null
    if (!raw || typeof raw !== 'string') return null
    return toAbsoluteImageUrl(env.apiBaseUrl, raw)
  }, [pnidDetailQuery.data?.normalizedImage, pnidDetailQuery.data?.imageUrl])
  const drawerPnidImageSrc = useDisplayImageUrl(drawerPnidImageUrl)

  const drawerBoundingBox = detail?.bounding_box ?? null
  const previewZoomScale = 2.8
  const zoomedLayerStyle = useMemo(() => {
    const z = previewZoomScale * manualPreviewZoom
    if (!drawerBoundingBox) {
      return {
        width: `${z * 100}%`,
        height: `${z * 100}%`,
        left: '0%',
        top: '0%',
      }
    }
    return {
      width: `${z * 100}%`,
      height: `${z * 100}%`,
      left: `${50 - drawerBoundingBox.x_center * z * 100}%`,
      top: `${50 - drawerBoundingBox.y_center * z * 100}%`,
    }
  }, [drawerBoundingBox, manualPreviewZoom])
  const fullLayerStyle = useMemo(
    () => ({
      width: `${manualPreviewZoom * 100}%`,
      height: `${manualPreviewZoom * 100}%`,
      left: '0%',
      top: '0%',
    }),
    [manualPreviewZoom]
  )

  void project

  const pnidOptions = useMemo(() => {
    const pnids = summaryQuery.data?.pnids ?? []
    const ids = Array.from(new Set(pnids.map((p) => p.pnidId))).sort()
    return ids
  }, [summaryQuery.data?.pnids])

  const statusOptions = useMemo(() => {
    const comps = summaryQuery.data?.components ?? []
    const set = new Set<string>()
    for (const c of comps) {
      const s = typeof c.status === 'string' ? c.status.trim() : ''
      set.add(s === '' ? '(blank)' : s)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [summaryQuery.data?.components])

  const classOptions = useMemo(() => {
    const comps = summaryQuery.data?.components ?? []
    const set = new Set<string>()
    for (const c of comps) {
      const v = typeof c.class === 'string' ? c.class.trim() : ''
      if (v) set.add(v)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [summaryQuery.data?.components])

  const typeOptions = useMemo(() => {
    const comps = summaryQuery.data?.components ?? []
    const set = new Set<string>()
    for (const c of comps) {
      if (classFilter && c.class !== classFilter) continue
      const v = typeof c.type === 'string' ? c.type.trim() : ''
      if (v) set.add(v)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [summaryQuery.data?.components, classFilter])

  const subTypeOptions = useMemo(() => {
    const comps = summaryQuery.data?.components ?? []
    const set = new Set<string>()
    for (const c of comps) {
      if (classFilter && c.class !== classFilter) continue
      if (typeFilter && c.type !== typeFilter) continue
      const v = typeof c.sub_type === 'string' ? c.sub_type.trim() : ''
      if (v) set.add(v)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [summaryQuery.data?.components, classFilter, typeFilter])

  const kpis = useMemo(() => {
    const pnids = summaryQuery.data?.pnids ?? []
    const components = summaryQuery.data?.components ?? []
    const completed = pnids.filter((p) => p.status === 'completed').length
    const running = pnids.filter((p) => p.status === 'running').length
    const noRun = pnids.filter((p) => !p.runId).length
    const uniquePnids = new Set(components.map((c) => c.pnid_id)).size
    return {
      componentCount: components.length,
      uniquePnids,
      completed,
      running,
      noRun,
    }
  }, [summaryQuery.data?.pnids, summaryQuery.data?.components])

  const filteredRows = useMemo(() => {
    const comps = summaryQuery.data?.components ?? []
    const q = search.trim().toLowerCase()

    return comps.filter((c) => {
      if (selectedPnids.length > 0 && !selectedPnids.includes(c.pnid_id)) return false

      if (selectedStatuses.length > 0) {
        const raw = typeof c.status === 'string' ? c.status.trim() : ''
        const normalized = raw === '' ? '(blank)' : raw
        if (!selectedStatuses.includes(normalized)) return false
      }

      if (classFilter && c.class !== classFilter) return false
      if (typeFilter && c.type !== typeFilter) return false
      if (subTypeFilter && c.sub_type !== subTypeFilter) return false

      if (!q) return true
      const hay = [
        c.component_id,
        c.tag_id,
        c.class,
        c.type,
        c.sub_type,
        c.pnid_id,
        c.run_id,
        c.status,
      ]
        .map(safeLower)
        .join(' ')
      return hay.includes(q)
    })
  }, [summaryQuery.data?.components, search, selectedStatuses, selectedPnids, classFilter, typeFilter, subTypeFilter])

  const filteredAndSortedRows = useMemo(() => {
    const sorted = [...filteredRows].sort((a, b) => {
      const aTag = a.tag_id ?? ''
      const bTag = b.tag_id ?? ''
      const cmp = aTag.localeCompare(bTag, undefined, { numeric: true })
      return sortOrder === 'asc' ? cmp : -cmp
    })
    return sorted
  }, [filteredRows, sortOrder])

  const tagIssues = useMemo(() => tagVerificationQuery.data?.issues ?? [], [tagVerificationQuery.data?.issues])
  const flattenedTagIssues = useMemo<FlattenedIssueRow[]>(
    () => tagIssues.map((issue) => flattenIssueForTable(issue)),
    [tagIssues]
  )
  const tagIssueKeys = useMemo(() => {
    const keys = new Set<string>()
    for (const issue of flattenedTagIssues) {
      for (const key of Object.keys(issue)) {
        if (TAG_ISSUE_HIDDEN_KEYS.has(key)) continue
        keys.add(key)
      }
    }
    return keys
  }, [flattenedTagIssues])

  const tagColumns = useMemo(() => {
    return TAG_ISSUE_TABLE_COLUMNS.reduce<TagIssueTableColumn[]>((acc, col) => {
      const matchedKey = col.keys.find((key) => tagIssueKeys.has(key))
      if (matchedKey) acc.push({ label: col.label, key: matchedKey })
      return acc
    }, [])
  }, [tagIssueKeys])

  const tagSortKey = useMemo(() => {
    const priority = ['Issue_ID', 'Issue Id', 'Issue Type', 'Detected Tag', 'Tag ID']
    return priority.find((key) => tagIssueKeys.has(key)) ?? tagColumns[0]?.key ?? null
  }, [tagColumns, tagIssueKeys])

  const tagIssueTypeKey = useMemo(
    () => ['Issue Type', 'Issue_Type'].find((key) => tagIssueKeys.has(key)) ?? null,
    [tagIssueKeys]
  )

  const tagSeverityKey = useMemo(
    () => ['Severity', 'severity'].find((key) => tagIssueKeys.has(key)) ?? null,
    [tagIssueKeys]
  )

  const tagIssueTypeOptions = useMemo(() => {
    if (!tagIssueTypeKey) return []
    const set = new Set<string>()
    for (const issue of flattenedTagIssues) {
      const value = (issue[tagIssueTypeKey] ?? '').trim()
      if (value) set.add(value)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [flattenedTagIssues, tagIssueTypeKey])

  const tagSeverityOptions = useMemo(() => {
    if (!tagSeverityKey) return []
    const set = new Set<string>()
    for (const issue of flattenedTagIssues) {
      const value = (issue[tagSeverityKey] ?? '').trim()
      if (value) set.add(value)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [flattenedTagIssues, tagSeverityKey])

  const visibleTagIssueKeys = useMemo(() => new Set(tagColumns.map((column) => column.key)), [tagColumns])

  const selectedTagIssueExtraFields = useMemo(() => {
    if (!selectedTagIssue) return []
    return Object.entries(selectedTagIssue)
      .filter(([key]) => !visibleTagIssueKeys.has(key) && !TAG_ISSUE_HIDDEN_KEYS.has(key))
      .sort(([a], [b]) => a.localeCompare(b))
  }, [selectedTagIssue, visibleTagIssueKeys])

  const selectedTagIssueGroupedFields = useMemo(() => {
    const grouped = new Map<string, TagIssueGroupedField[]>()

    for (const [key, value] of selectedTagIssueExtraFields) {
      const { section, label } = toIssueSectionAndLabel(key)
      const item: TagIssueGroupedField = { section, key, label, value }
      const list = grouped.get(section) ?? []
      list.push(item)
      grouped.set(section, list)
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([section, fields]) => ({
        section,
        fields: fields.sort((a, b) => a.label.localeCompare(b.label)),
      }))
  }, [selectedTagIssueExtraFields])

  const selectedTagIssueId = useMemo(() => {
    if (!selectedTagIssue) return '—'
    return selectedTagIssue.Issue_ID ?? selectedTagIssue['Issue Id'] ?? selectedTagIssue['Issue ID'] ?? '—'
  }, [selectedTagIssue])

  const filteredAndSortedTagRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = flattenedTagIssues.filter((issue) => {
      if (tagIssueTypeFilter) {
        const value = tagIssueTypeKey ? (issue[tagIssueTypeKey] ?? '').trim() : ''
        if (value !== tagIssueTypeFilter) return false
      }
      if (tagSeverityFilter) {
        const value = tagSeverityKey ? (issue[tagSeverityKey] ?? '').trim() : ''
        if (value !== tagSeverityFilter) return false
      }
      if (!q) return true
      const hay = Object.values(issue).join(' ').toLowerCase()
      return hay.includes(q)
    })
    if (!tagSortKey) return filtered
    return [...filtered].sort((a, b) => {
      const aValue = a[tagSortKey] ?? '—'
      const bValue = b[tagSortKey] ?? '—'
      const cmp = aValue.localeCompare(bValue, undefined, { numeric: true, sensitivity: 'base' })
      return sortOrder === 'asc' ? cmp : -cmp
    })
  }, [
    search,
    sortOrder,
    flattenedTagIssues,
    tagSortKey,
    tagIssueTypeFilter,
    tagSeverityFilter,
    tagIssueTypeKey,
    tagSeverityKey,
  ])

  const content = (() => {
    if (tab === 'tag-verification') {
      if (!projectId) {
        return (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Tag Verification Analysis</h2>
            </div>
            <div className={styles.panelBody}>
              <ErrorState message="Project not found." />
            </div>
          </div>
        )
      }

      if (tagVerificationQuery.isLoading) {
        return (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Tag Verification Analysis</h2>
            </div>
            <div className={styles.panelBody}>
              <p className={styles.placeholder}>Loading tag verification analysis…</p>
            </div>
          </div>
        )
      }

      if (tagVerificationQuery.isError) {
        const msg =
          (tagVerificationQuery.error as ApiError | undefined)?.message ??
          'Failed to load tag verification analysis'
        return (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Tag Verification Analysis</h2>
            </div>
            <div className={styles.panelBody}>
              <ErrorState message={msg} onRetry={() => tagVerificationQuery.refetch()} />
            </div>
          </div>
        )
      }

      if (tagIssues.length === 0) {
        return (
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Tag Verification Analysis</h2>
            </div>
            <div className={styles.panelBody}>
              <EmptyState message="No tag verification issues found for this project yet." />
            </div>
          </div>
        )
      }

      return (
        <div className={styles.panel}>
          <div className={styles.panelBody}>
            <div className={styles.filterBar}>
              <div className={styles.toolbar}>
                <div className={styles.toolbarLeft}>
                  <SearchFilterBar
                    searchValue={search}
                    onSearchChange={setSearch}
                    placeholder="Search issue id, type, severity, tag, P&ID…"
                  />
                  <div className={styles.filtersGroup}>
                    <span className={styles.filtersLabel}>Filters:</span>
                    <select
                      className={styles.select}
                      value={tagIssueTypeFilter}
                      onChange={(e) => setTagIssueTypeFilter(e.target.value)}
                      aria-label="Filter by issue type"
                    >
                      <option value="">All issue types</option>
                      {tagIssueTypeOptions.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      className={styles.select}
                      value={tagSeverityFilter}
                      onChange={(e) => setTagSeverityFilter(e.target.value)}
                      aria-label="Filter by severity"
                    >
                      <option value="">All severities</option>
                      {tagSeverityOptions.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(search.trim() !== '' || tagIssueTypeFilter !== '' || tagSeverityFilter !== '') && (
                    <button
                      type="button"
                      className={styles.clearBtn}
                      onClick={() => {
                        setSearch('')
                        setTagIssueTypeFilter('')
                        setTagSeverityFilter('')
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className={styles.toolbarRight}>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                    aria-label={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
                    title={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
                  >
                    <span>Sort: {sortOrder === 'asc' ? 'A–Z' : 'Z–A'}</span>
                    <span className="material-symbols-outlined" aria-hidden>
                      sort_by_alpha
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    {tagColumns.map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSortedTagRows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(tagColumns.length, 1)} className={styles.emptyCell}>
                        No tag verification issues match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredAndSortedTagRows.map((issue, idx) => (
                      <tr
                        key={`${issue.Issue_ID ?? issue['Issue Id'] ?? issue['Issue ID'] ?? 'issue'}:${idx}`}
                        className={styles.rowClickable}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedTagIssue(issue)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setSelectedTagIssue(issue)
                        }}
                      >
                        {tagColumns.map((column) => (
                          <td key={column.key}>
                            <span className={styles.tableCellText}>
                              {issue[column.key] ?? '—'}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )
    }

    if (tab === 'venting-compliance') {
      return (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Venting Compliance Analysis</h2>
          </div>
          <div className={styles.panelBody}>
            <p className={styles.placeholder}>
              Coming soon. This analysis will be available at project level in the next phase.
            </p>
          </div>
        </div>
      )
    }

    // Component Summary (active)
    if (!projectId) {
      return (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Component Summary</h2>
          </div>
          <div className={styles.panelBody}>
            <ErrorState message="Project not found." />
          </div>
        </div>
      )
    }

    if (summaryQuery.isLoading) {
      return (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Component Summary</h2>
          </div>
          <div className={styles.panelBody}>
            <p className={styles.placeholder}>Loading component summary…</p>
          </div>
        </div>
      )
    }

    if (summaryQuery.isError) {
      const msg = (summaryQuery.error as ApiError | undefined)?.message ?? 'Failed to load component summary'
      return (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Component Summary</h2>
          </div>
          <div className={styles.panelBody}>
            <ErrorState message={msg} onRetry={() => summaryQuery.refetch()} />
          </div>
        </div>
      )
    }

    const total = summaryQuery.data?.components?.length ?? 0
    if (total === 0) {
      return (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>Component Summary</h2>
          </div>
          <div className={styles.panelBody}>
            <EmptyState message="No components found for this project yet." />
          </div>
        </div>
      )
    }

    return (
      <div className={styles.panel}>
        <div className={styles.panelBody}>
          <section className={styles.kpiSection}>
            <button
              type="button"
              className={styles.kpiHeader}
              onClick={() => {
                setKpisExpanded((x) => {
                  const next = !x
                  if (!next) setExpandedKpi(null)
                  return next
                })
              }}
              aria-expanded={kpisExpanded}
            >
              <span className={styles.kpiHeaderTitle}>Summary</span>
              <span className={styles.kpiHeaderMeta}>
                {kpis.componentCount} components · {kpis.uniquePnids} P&IDs
              </span>
              <span className={styles.kpiHeaderChevron} aria-hidden>
                {kpisExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
              </span>
            </button>
            {kpisExpanded && (
              <div className={styles.kpis}>
                <div className={styles.kpiCard}>
                  <button
                    type="button"
                    className={styles.kpiCardButton}
                    aria-expanded={expandedKpi === 'components'}
                    onClick={() => setExpandedKpi((cur) => (cur === 'components' ? null : 'components'))}
                  >
                    <div className={styles.kpiCardTop}>
                      <p className={styles.kpiLabel}>Total components</p>
                      <span className={styles.kpiChevron} aria-hidden>
                        {expandedKpi === 'components' ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      </span>
                    </div>
                    <p className={styles.kpiValue}>{kpis.componentCount}</p>
                  </button>
                  {expandedKpi === 'components' && (
                    <div className={styles.kpiDetails}>
                      Components detected across all runs for this project.
                    </div>
                  )}
                </div>

                <div className={styles.kpiCard}>
                  <button
                    type="button"
                    className={styles.kpiCardButton}
                    aria-expanded={expandedKpi === 'coverage'}
                    onClick={() => setExpandedKpi((cur) => (cur === 'coverage' ? null : 'coverage'))}
                  >
                    <div className={styles.kpiCardTop}>
                      <p className={styles.kpiLabel}>P&IDs with components</p>
                      <span className={styles.kpiChevron} aria-hidden>
                        {expandedKpi === 'coverage' ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      </span>
                    </div>
                    <p className={styles.kpiValue}>{kpis.uniquePnids}</p>
                  </button>
                  {expandedKpi === 'coverage' && (
                    <div className={styles.kpiDetails}>
                      Unique P&IDs that contain at least one detected component.
                    </div>
                  )}
                </div>

                <div className={styles.kpiCard}>
                  <button
                    type="button"
                    className={styles.kpiCardButton}
                    aria-expanded={expandedKpi === 'runs'}
                    onClick={() => setExpandedKpi((cur) => (cur === 'runs' ? null : 'runs'))}
                  >
                    <div className={styles.kpiCardTop}>
                      <p className={styles.kpiLabel}>Runs</p>
                      <span className={styles.kpiChevron} aria-hidden>
                        {expandedKpi === 'runs' ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      </span>
                    </div>
                    <p className={styles.kpiValue}>
                      {kpis.completed}
                      <span className={styles.kpiValueSub}> completed</span>
                      <span className={styles.kpiValueSep}> · </span>
                      {kpis.running}
                      <span className={styles.kpiValueSub}> running</span>
                    </p>
                  </button>
                  {expandedKpi === 'runs' && (
                    <div className={styles.kpiDetails}>
                      Completed runs are finalized analyses; running runs are in-progress.
                    </div>
                  )}
                </div>

                <div className={styles.kpiCard}>
                  <button
                    type="button"
                    className={styles.kpiCardButton}
                    aria-expanded={expandedKpi === 'noRun'}
                    onClick={() => setExpandedKpi((cur) => (cur === 'noRun' ? null : 'noRun'))}
                  >
                    <div className={styles.kpiCardTop}>
                      <p className={styles.kpiLabel}>P&IDs without run</p>
                      <span className={styles.kpiChevron} aria-hidden>
                        {expandedKpi === 'noRun' ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      </span>
                    </div>
                    <p className={styles.kpiValue}>{kpis.noRun}</p>
                  </button>
                  {expandedKpi === 'noRun' && (
                    <div className={styles.kpiDetails}>
                      P&IDs that have not yet produced any component summary run.
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          <div className={styles.filterBar}>
            <div className={styles.toolbar}>
              <div className={styles.toolbarLeft}>
                <SearchFilterBar
                  searchValue={search}
                  onSearchChange={setSearch}
                  placeholder="Search component, tag, class, type, P&ID…"
                />
                <div className={styles.filtersGroup}>
                  <span className={styles.filtersLabel}>Filters:</span>

                  <MultiSelectDropdown
                    label="Status"
                    ariaLabel="Filter by status"
                    buttonTextAll="All"
                    options={statusOptions.map((s) => ({ value: s, label: s }))}
                    selectedValues={selectedStatuses}
                    onChangeSelectedValues={setSelectedStatuses}
                  />
                  <MultiSelectDropdown
                    label="P&ID"
                    ariaLabel="Filter by P&ID"
                    buttonTextAll="All"
                    options={pnidOptions.map((id) => ({ value: id, label: id }))}
                    selectedValues={selectedPnids}
                    onChangeSelectedValues={setSelectedPnids}
                  />
                </div>

                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => setFiltersExpanded((x) => !x)}
                  aria-expanded={filtersExpanded}
                  aria-label={filtersExpanded ? 'Hide filters' : 'Show filters'}
                  title={filtersExpanded ? 'Hide filters' : 'Show filters'}
                >
                  <FilterIcon />
                </button>
                {(selectedPnids.length > 0 ||
                  selectedStatuses.length > 0 ||
                  classFilter !== '' ||
                  typeFilter !== '' ||
                  subTypeFilter !== '' ||
                  search.trim() !== '') && (
                  <button
                    type="button"
                    className={styles.clearBtn}
                    onClick={() => {
                      setSearch('')
                      setSelectedPnids([])
                      setSelectedStatuses([])
                      setClassFilter('')
                      setTypeFilter('')
                      setSubTypeFilter('')
                      setFiltersExpanded(false)
                    }}
                  >
                    Clear
                  </button>
                  )}
              </div>
              <div className={styles.toolbarRight}>
                <button
                  type="button"
                  className={styles.sortBtn}
                  onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                  aria-label={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
                  title={sortOrder === 'asc' ? 'Sort Z–A' : 'Sort A–Z'}
                >
                  <span>Sort: {sortOrder === 'asc' ? 'A–Z' : 'Z–A'}</span>
                  <span className="material-symbols-outlined" aria-hidden>
                    sort_by_alpha
                  </span>
                </button>
                <span className={styles.sortDivider} aria-hidden />
                <button
                  type="button"
                  className={styles.smallIconBtn}
                  aria-label="Download"
                  title="Download"
                  onClick={() => {
                    // Placeholder: backend export can be wired later.
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden>
                    download
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.smallIconBtn}
                  aria-label="More"
                  title="More"
                  onClick={() => {
                    // Placeholder for future actions.
                  }}
                >
                  <span className="material-symbols-outlined" aria-hidden>
                    more_vert
                  </span>
                </button>
              </div>
            </div>

            {filtersExpanded && (
              <div className={styles.advancedRow}>
                <select
                  className={styles.select}
                  value={classFilter}
                  onChange={(e) => {
                    const next = e.target.value
                    setClassFilter(next)
                    setTypeFilter('')
                    setSubTypeFilter('')
                  }}
                  aria-label="Filter by class"
                >
                  <option value="">All classes</option>
                  {classOptions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  className={styles.select}
                  value={typeFilter}
                  onChange={(e) => {
                    const next = e.target.value
                    setTypeFilter(next)
                    setSubTypeFilter('')
                  }}
                  aria-label="Filter by type"
                >
                  <option value="">All types</option>
                  {typeOptions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  className={styles.select}
                  value={subTypeFilter}
                  onChange={(e) => setSubTypeFilter(e.target.value)}
                  aria-label="Filter by sub-type"
                >
                  <option value="">All sub-types</option>
                  {subTypeOptions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Component ID</th>
                  <th>Tag</th>
                  <th>Class</th>
                  <th>Type</th>
                  <th>Sub-type</th>
                  <th>P&ID ID</th>
                  <th>Description</th>
                  <th>Comment</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className={styles.emptyCell}>
                      No components match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedRows.map((c) => {
                    const conf = typeof c.confidence === 'number' ? c.confidence : null

                    return (
                      <tr
                        key={`${c.pnid_id}:${c.component_id}:${c.run_id ?? ''}`}
                        className={styles.rowClickable}
                        onClick={() => setDetail(c)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setDetail(c)
                        }}
                      >
                        <td className={styles.iconCell}>
                          {c.status === 'human-verified' && (
                            <span className={styles.statusIconVerified} title="Human verified" aria-hidden>
                              ✓✓
                            </span>
                          )}

                          {c.status === 'human-edited' && (
                            <span className={styles.statusIconEdited} title="Human edited" aria-hidden>
                              ✎
                            </span>
                          )}

                          {c.status !== 'human-verified' && c.status !== 'human-edited' && (
                            <span
                              className={styles.confidenceDot}
                              style={{ backgroundColor: conf === null ? undefined : confidenceColor(conf) }}
                              title={conf === null ? 'Confidence: —' : `Confidence: ${(conf * 100).toFixed(0)}%`}
                              aria-hidden
                            />
                          )}
                        </td>

                        <td>{fmtMaybe(c.component_id)}</td>
                        <td>{fmtMaybe(c.tag_id)}</td>
                        <td>{fmtMaybe(c.class)}</td>
                        <td>{fmtMaybe(c.type)}</td>
                        <td>{fmtMaybe(c.sub_type)}</td>

                        <td>
                          <span className={styles.pnidPill}>{fmtMaybe(c.pnid_id)}</span>
                        </td>

                        <td>
                          <span className={styles.truncateText}>{fmtMaybe(c.description)}</span>
                        </td>
                        <td>{fmtMaybe(c.comment)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  })()

  return (
    <div className={styles.page}>
      {content}

      {selectedTagIssue && (
        <div
          className={styles.fullscreenOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="Issue details"
          onClick={() => setSelectedTagIssue(null)}
        >
          <div className={styles.tagIssueModalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.fullscreenHeader}>
              <strong>Issue Details - {selectedTagIssueId}</strong>
              <button
                type="button"
                className={styles.drawerClose}
                onClick={() => setSelectedTagIssue(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className={styles.tagIssueModalBody}>
              {selectedTagIssueGroupedFields.length === 0 ? (
                <p className={styles.placeholder}>No additional issue details are available.</p>
              ) : (
                <div className={styles.tagIssueSections}>
                  {selectedTagIssueGroupedFields.map((group) => (
                    <section key={group.section} className={styles.tagIssueSection}>
                      <h4 className={styles.tagIssueSectionTitle}>{group.section}</h4>
                      <dl className={styles.tagIssueDetailGrid}>
                        {group.fields.map((field) => (
                          <div key={field.key} className={styles.tagIssueDetailRow}>
                            <dt className={styles.tagIssueDetailKey}>{field.label}</dt>
                            <dd className={styles.tagIssueDetailValue}>{field.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className={styles.drawerOverlay} role="dialog" aria-modal="true" onClick={() => setDetail(null)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div className={styles.drawerHeaderMain}>
                <span className={styles.drawerStatusIcon} aria-hidden>
                  {detail.status === 'human-verified' && (
                    <span className={styles.statusIconVerified} title="Human verified">
                      ✓✓
                    </span>
                  )}
                  {detail.status === 'human-edited' && (
                    <span className={styles.statusIconEdited} title="Human edited">
                      ✎
                    </span>
                  )}
                  {detail.status !== 'human-verified' && detail.status !== 'human-edited' && (
                    <span
                      className={styles.confidenceDot}
                      style={{
                        backgroundColor: typeof detail.confidence === 'number' ? confidenceColor(detail.confidence) : undefined,
                      }}
                      title={typeof detail.confidence === 'number' ? `Confidence: ${(detail.confidence * 100).toFixed(0)}%` : 'Confidence: —'}
                    />
                  )}
                </span>
                <div>
                <h3 className={styles.drawerTitle}>Component: {fmtMaybe(detail.tag_id)}</h3>
                <div className={styles.meta}>
                  Component ID {fmtMaybe(detail.component_id)} •{' '}
                    {projectId ? (
                      <Link
                        to={`/projects/${projectId}/pid/${detail.pnid_id}?highlightComponentId=${encodeURIComponent(detail.component_id)}`}
                        className={styles.drawerLink}
                      >
                        {fmtMaybe(detail.pnid_id)}
                      </Link>
                    ) : (
                      fmtMaybe(detail.pnid_id)
                    )}
                </div>
                </div>
              </div>
              <div className={styles.drawerHeaderActions}>
                <button
                  type="button"
                  className={styles.toolbarIconBtn}
                  onClick={() => setShowPreview((v) => !v)}
                  aria-label={showPreview ? 'Hide P&ID preview' : 'Show P&ID preview'}
                  title={showPreview ? 'Hide P&ID preview' : 'Show P&ID preview'}
                >
                  {showPreview ? <PanelRightCloseIcon /> : <PanelRightIcon />}
                </button>
                <button
                  type="button"
                  className={styles.toolbarIconBtn}
                  onClick={openEditModal}
                  disabled={!canEditComponent}
                  aria-label="Edit component"
                  title={canEditComponent ? 'Edit component' : 'Editing is not available for this row'}
                >
                  <EditIcon />
                </button>
                <button type="button" className={styles.drawerClose} onClick={() => setDetail(null)} aria-label="Close">
                  ×
                </button>
              </div>
            </div>
            <div className={styles.drawerBody}>
              <div
                ref={drawerGridRef}
                className={showPreview ? styles.drawerGrid : styles.drawerGridSingle}
                style={showPreview && drawerSplitPx ? { gridTemplateColumns: `${drawerSplitPx}px 4px 1fr` } : undefined}
              >
                <section className={styles.drawerCard}>
                  <div className={styles.detailGroup}>
                    <h5 className={styles.detailGroupLabel}>Identification</h5>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Component ID</span>
                      <span className={styles.detailValue}>{fmtMaybe(detail.component_id)}</span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Tag</span>
                      <span className={styles.detailValueMono}>{fmtMaybe(detail.tag_id)}</span>
                    </div>
                  </div>

                  <div className={styles.detailGroup}>
                    <h5 className={styles.detailGroupLabel}>Classification</h5>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Class</span>
                      <span className={styles.detailValue}>{fmtMaybe(detail.class)}</span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Type</span>
                      <span className={styles.detailValue}>{fmtMaybe(detail.type)}</span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Sub-type</span>
                      <span className={styles.detailValue}>{fmtMaybe(detail.sub_type)}</span>
                    </div>
                  </div>

                  <div className={styles.detailGroup}>
                    <h5 className={styles.detailGroupLabel}>Source</h5>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>P&ID</span>
                      <span className={styles.detailValueMono}>{fmtMaybe(detail.pnid_id)}</span>
                    </div>
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>File</span>
                      <span className={styles.detailValue}>{fmtMaybe(pnidDetailQuery.data?.sourceFilename)}</span>
                    </div>
                  </div>

                  <div className={styles.detailGroup}>
                    <h5 className={styles.detailGroupLabel}>Status</h5>
                    {detail.status !== 'human-verified' && detail.status !== 'human-edited' && typeof detail.confidence === 'number' && (
                      <div className={styles.detailRow}>
                        <span className={styles.detailLabel}>Confidence</span>
                        <span className={styles.detailValue}>
                          <span className={styles.confidenceBadge} style={{ background: confidenceColor(detail.confidence) }}>
                            {fmtConfidence(detail.confidence)}
                          </span>
                        </span>
                      </div>
                    )}
                    <div className={styles.detailRow}>
                      <span className={styles.detailLabel}>Status</span>
                      <span className={styles.detailValue}>
                        <span className={styles.statusBadge}>{fmtMaybe(detail.status && detail.status.trim() === '' ? '(blank)' : detail.status)}</span>
                      </span>
                    </div>
                  </div>

                  {(detail.comment || detail.description) && (
                    <div className={styles.detailGroup}>
                      <h5 className={styles.detailGroupLabel}>Notes</h5>
                      {detail.description && (
                        <div className={styles.detailBlock}>
                          <span className={styles.detailLabel}>Description</span>
                          <p className={styles.detailParagraph}>{detail.description}</p>
                        </div>
                      )}
                      {detail.comment && (
                        <div className={styles.detailBlock}>
                          <span className={styles.detailLabel}>Comment</span>
                          <p className={styles.detailParagraph}>{detail.comment}</p>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {showPreview && (
                  <div
                    className={styles.drawerSplitHandle}
                    onPointerDown={handleSplitPointerDown}
                    onPointerMove={handleSplitPointerMove}
                    onPointerUp={handleSplitPointerUp}
                    onPointerCancel={handleSplitPointerUp}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Resize panels"
                  />
                )}
                {showPreview && (
                <section className={`${styles.drawerCard} ${styles.drawerPreviewCard}`}>
                  {drawerPnidImageUrl ? (
                    <>
                      <div className={styles.previewToolbar}>
                        <div className={styles.segmentedToggle} role="radiogroup" aria-label="Preview mode">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={pnidPreviewMode === 'zoomed'}
                            className={pnidPreviewMode === 'zoomed' ? styles.segmentActive : styles.segment}
                            onClick={() => setPnidPreviewMode('zoomed')}
                          >
                            <LocateIcon /> Component
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={pnidPreviewMode === 'full'}
                            className={pnidPreviewMode === 'full' ? styles.segmentActive : styles.segment}
                            onClick={() => setPnidPreviewMode('full')}
                          >
                            <FitIcon /> Full P&amp;ID
                          </button>
                        </div>

                        <span className={styles.toolbarSpacer} />

                        <div className={styles.previewZoomControls}>
                          <button
                            type="button"
                            className={styles.toolbarIconBtn}
                            onClick={() => setManualPreviewZoom((z) => clampPreviewZoom(z - PREVIEW_ZOOM_STEP))}
                            disabled={manualPreviewZoom <= PREVIEW_MIN_ZOOM}
                            aria-label="Zoom out"
                            title="Zoom out"
                          >
                            <ZoomOutIcon />
                          </button>
                          <span className={styles.previewZoomValue}>{Math.round(manualPreviewZoom * 100)}%</span>
                          <button
                            type="button"
                            className={styles.toolbarIconBtn}
                            onClick={() => setManualPreviewZoom((z) => clampPreviewZoom(z + PREVIEW_ZOOM_STEP))}
                            disabled={manualPreviewZoom >= PREVIEW_MAX_ZOOM}
                            aria-label="Zoom in"
                            title="Zoom in"
                          >
                            <ZoomInIcon />
                          </button>
                          <button
                            type="button"
                            className={styles.toolbarIconBtn}
                            onClick={handleRecenterComponent}
                            aria-label="Re-center on component"
                            title="Re-center on component"
                          >
                            <LocateIcon />
                          </button>
                          <span className={styles.toolbarDivider} aria-hidden />
                          <button
                            type="button"
                            className={styles.toolbarIconBtn}
                            onClick={() => setPnidPreviewFullscreen(true)}
                            aria-label="Full screen"
                            title="Full screen"
                          >
                            <MaximizeIcon />
                          </button>
                        </div>
                      </div>

                      <div
                        ref={previewFrameRef}
                        className={styles.drawerPnidPreviewFrame}
                        onWheel={handlePreviewWheel}
                      >
                        {pnidPreviewMode === 'zoomed' ? (
                          <div className={styles.drawerPnidCanvas} style={zoomedLayerStyle}>
                            <img
                              src={drawerPnidImageSrc ?? ''}
                              alt={`P&ID ${detail.pnid_id}`}
                              className={styles.drawerPnidPreviewZoomed}
                            />
                            {drawerBoundingBox && (
                              <div
                                className={styles.drawerPnidZoomHighlight}
                                style={{
                                  left: `${(drawerBoundingBox.x_center - drawerBoundingBox.width / 2) * 100}%`,
                                  top: `${(drawerBoundingBox.y_center - drawerBoundingBox.height / 2) * 100}%`,
                                  width: `${drawerBoundingBox.width * 100}%`,
                                  height: `${drawerBoundingBox.height * 100}%`,
                                }}
                                aria-hidden
                              />
                            )}
                          </div>
                        ) : (
                          <div className={styles.drawerPnidCanvas} style={fullLayerStyle}>
                            <img src={drawerPnidImageSrc ?? ''} alt={`P&ID ${detail.pnid_id}`} className={styles.drawerPnidPreview} />
                            {drawerBoundingBox && (
                              <div
                                className={styles.drawerPnidHighlight}
                                style={{
                                  left: `${(drawerBoundingBox.x_center - drawerBoundingBox.width / 2) * 100}%`,
                                  top: `${(drawerBoundingBox.y_center - drawerBoundingBox.height / 2) * 100}%`,
                                  width: `${drawerBoundingBox.width * 100}%`,
                                  height: `${drawerBoundingBox.height * 100}%`,
                                }}
                                aria-hidden
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className={styles.placeholder}>P&amp;ID image preview is not available for this item.</p>
                  )}
                </section>
                )}
              </div>
              {editOpen && detail && (
                <div className={styles.drawerEditBackdrop} role="dialog" aria-modal="true" onClick={closeEditModal} tabIndex={-1}>
                  <div className={`${styles.drawerEditModal} ${modalStyles.modal}`} onClick={(e) => e.stopPropagation()}>
                    <div className={modalStyles.modalHeader}>
                      <h3>Component: {fmtMaybe(detail.tag_id)}</h3>
                      <button type="button" className={modalStyles.modalClose} onClick={closeEditModal} aria-label="Close">
                        ×
                      </button>
                    </div>

                    <dl className={modalStyles.modalBody}>
                      <dt>Component ID</dt>
                      <dd>{fmtMaybe(detail.component_id)}</dd>

                      <dt>Tag</dt>
                      <dd>{fmtMaybe(detail.tag_id)}</dd>

                      <dt>Class</dt>
                      <dd>
                        <select
                          className={modalStyles.modalSelect}
                          value={editClass}
                          onChange={(e) => {
                            const next = e.target.value
                            setEditClass(next)
                            setEditType('')
                            setEditSubType('')
                            if (!editStatus || editStatus === '' || editStatus === 'system-generated') setEditStatus('human-edited')
                          }}
                        >
                          <option value="">Select class</option>
                          {editClassOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </dd>

                      <dt>Type</dt>
                      <dd>
                        <select
                          className={modalStyles.modalSelect}
                          value={editType}
                          onChange={(e) => {
                            const next = e.target.value
                            setEditType(next)
                            setEditSubType('')
                            if (!editStatus || editStatus === '' || editStatus === 'system-generated') setEditStatus('human-edited')
                          }}
                        >
                          <option value="">Select type</option>
                          {editTypeOptions.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </dd>

                      <dt>Sub-type</dt>
                      <dd>
                        <select
                          className={modalStyles.modalSelect}
                          value={editSubType}
                          onChange={(e) => {
                            const next = e.target.value
                            setEditSubType(next)
                            if (!editStatus || editStatus === '' || editStatus === 'system-generated') setEditStatus('human-edited')
                          }}
                        >
                          <option value="">Select sub-type</option>
                          {editSubTypeOptions.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </dd>

                      <dt>Description</dt>
                      <dd>
                        <textarea
                          className={modalStyles.modalTextarea}
                          value={editDescription}
                          onChange={(e) => {
                            setEditDescription(e.target.value)
                            if (!editStatus || editStatus === '' || editStatus === 'system-generated') setEditStatus('human-edited')
                          }}
                        />
                      </dd>

                      <dt>Verified</dt>
                      <dd>
                        <select
                          className={modalStyles.modalSelect}
                          value={editVerified}
                          onChange={(e) => {
                            const value = e.target.value === 'yes' ? 'yes' : 'no'
                            setEditVerified(value)
                            if (value === 'yes') setEditStatus('human-verified')
                            else if (editStatus === 'human-verified') setEditStatus('human-edited')
                          }}
                        >
                          <option value="no">No</option>
                          <option value="yes">Yes</option>
                        </select>
                      </dd>

                      <dt>Comment</dt>
                      <dd>
                        <textarea className={modalStyles.modalTextarea} value={editComment} onChange={(e) => setEditComment(e.target.value)} />
                      </dd>

                      <dt>Confidence</dt>
                      <dd>
                        {typeof detail.confidence === 'number' ? (
                          <>
                            <span className={modalStyles.confidenceDot} style={{ backgroundColor: confidenceColor(detail.confidence) }} aria-hidden />
                            <span>{(detail.confidence * 100).toFixed(1)}%</span>
                          </>
                        ) : (
                          <span>—</span>
                        )}
                      </dd>
                    </dl>

                    <div className={modalStyles.modalActions}>
                      <button
                        type="button"
                        className={modalStyles.modalSecondaryButton}
                        onClick={handleResetToSystemPrediction}
                        disabled={!detail.original_response}
                      >
                        Reset to system prediction
                      </button>

                      <div className={modalStyles.modalActionsRight}>
                        <button type="button" className={modalStyles.modalSecondaryButton} onClick={closeEditModal}>
                          Cancel
                        </button>
                        <button type="button" className={modalStyles.modalPrimaryButton} onClick={handleSaveEdit} disabled={!canEditComponent}>
                          Save changes
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
          </div>
        </div>
        </div>
      )}
      {pnidPreviewFullscreen && drawerPnidImageUrl && detail && (
        <div className={styles.fullscreenOverlay} role="dialog" aria-modal="true" onClick={() => setPnidPreviewFullscreen(false)}>
          <div className={styles.fullscreenContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.fullscreenHeader}>
              <strong>P&amp;ID Preview - {detail.pnid_id}</strong>
              <button type="button" className={styles.drawerClose} onClick={() => setPnidPreviewFullscreen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className={styles.fullscreenBody}>
              {pnidPreviewMode === 'zoomed' ? (
                <div className={styles.fullscreenPreviewFrame}>
                  <div className={styles.drawerPnidCanvas} style={zoomedLayerStyle}>
                    <img
                      src={drawerPnidImageSrc ?? ''}
                      alt={`P&ID ${detail.pnid_id}`}
                      className={styles.fullscreenZoomed}
                    />
                    {drawerBoundingBox && (
                      <div
                        className={styles.drawerPnidZoomHighlight}
                        style={{
                          left: `${(drawerBoundingBox.x_center - drawerBoundingBox.width / 2) * 100}%`,
                          top: `${(drawerBoundingBox.y_center - drawerBoundingBox.height / 2) * 100}%`,
                          width: `${drawerBoundingBox.width * 100}%`,
                          height: `${drawerBoundingBox.height * 100}%`,
                        }}
                        aria-hidden
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div className={styles.fullscreenPreviewFrame}>
                  <div className={styles.drawerPnidCanvas} style={fullLayerStyle}>
                    <img src={drawerPnidImageSrc ?? ''} alt={`P&ID ${detail.pnid_id}`} className={styles.fullscreenImage} />
                    {drawerBoundingBox && (
                      <div
                        className={styles.drawerPnidHighlight}
                        style={{
                          left: `${(drawerBoundingBox.x_center - drawerBoundingBox.width / 2) * 100}%`,
                          top: `${(drawerBoundingBox.y_center - drawerBoundingBox.height / 2) * 100}%`,
                          width: `${drawerBoundingBox.width * 100}%`,
                          height: `${drawerBoundingBox.height * 100}%`,
                        }}
                        aria-hidden
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

