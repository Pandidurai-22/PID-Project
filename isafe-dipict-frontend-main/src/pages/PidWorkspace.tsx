import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AnalysisSidebar } from '../components/AnalysisSidebar'
import { NewVentingRunModal } from '../components/NewVentingRunModal'
import { PidCanvasViewer } from '../components/PidCanvasViewer'
import { RunResultView } from '../components/RunResultView'
import type { RunItem } from '../components/RunSelectorTabs'
import { useWorkspacePanel } from '../context/WorkspacePanelContext'
import {
  usePnidsList,
  usePnidDetail,
  useComponentSummaryRuns,
  useComponentSummaryRunDetail,
  useCreateComponentSummaryRun,
  useUpdateComponentSummaryRun,
  useDeleteComponentSummaryRun,
} from '../api/hooks/usePnids'
import { env } from '../config/env'
import { dummySdsOptions, dummyComplianceOptions } from '../data/dummyData'
import { componentSummaryReportToRows, type BoundingBox } from '../api/mappers/pnids'
import type { ComponentCreate, ComponentUpdate } from '../api/types/pnids'
import type { ApiError } from '../api/client'
import { queryKeys } from '../api/queryKeys'
import styles from './PidWorkspace.module.css'

const MIN_LEFT_PX = 280
const MIN_RIGHT_PX = 320
const DIVIDER_WIDTH_PX = 4
const DEFAULT_LEFT_FRACTION = 0.6

const DEFAULT_SIDEBAR_WIDTH = 280
const MIN_SIDEBAR_PX = 200
const MAX_SIDEBAR_PX = 480

type PanelType = 'component' | 'tag' | 'venting' | null

type VentingDocSelection = { sdsDocId: string | null; complianceDocId: string | null }

function toAbsoluteImageUrl(base: string, path: string): string {
  if (path.startsWith('http')) return path
  const baseNorm = base.replace(/\/$/, '')
  const pathNorm = path.startsWith('/') ? path : `/${path}`
  return `${baseNorm}${pathNorm}`
}

const NEW_VIEW_PID_PATH = /^\/project\/new-view\/[^/]+\/pid\/[^/]+$/

export function PidWorkspace() {
  const { projectId, pidId } = useParams<{ projectId: string; pidId: string }>()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [selectedPidId, setSelectedPidId] = useState<string | null>(pidId ?? null)
  const [tagRuns, setTagRuns] = useState<RunItem[]>([
    { id: 'r1', label: 'Run 1' },
    { id: 'r2', label: 'Run 2' },
  ])
  const [ventingRuns, setVentingRuns] = useState<RunItem[]>([
    { id: 'r1', label: 'Run 1' },
    { id: 'r2', label: 'Run 2' },
    { id: 'r3', label: 'Run 3' },
  ])
  const [selectedComponentRunId, setSelectedComponentRunId] = useState<string | null>(null)
  const [selectedTagRunId, setSelectedTagRunId] = useState<string | null>(null)
  const [selectedVentingRunId, setSelectedVentingRunId] = useState<string | null>(null)
  const [activePanel, setActivePanel] = useState<PanelType>('component')
  const [ventingDocByRun, setVentingDocByRun] = useState<Record<string, VentingDocSelection>>({
    r1: { sdsDocId: null, complianceDocId: null },
    r2: { sdsDocId: null, complianceDocId: null },
    r3: { sdsDocId: null, complianceDocId: null },
  })
  const [newVentingRunModalOpen, setNewVentingRunModalOpen] = useState(false)
  const [highlightedComponentId, setHighlightedComponentId] = useState<string | null>(null)
  const [zoomToComponentId, setZoomToComponentId] = useState<string | null>(null)
  const [tableSelectedComponentIds, setTableSelectedComponentIds] = useState<string[]>([])
  const [canvasSelectionIds, setCanvasSelectionIds] = useState<string[] | null>(null)
  const [pendingCreateBoundingBox, setPendingCreateBoundingBox] = useState<BoundingBox | null>(null)
  const qc = useQueryClient()
  const panel = useWorkspacePanel()
  const activePidId = selectedPidId ?? pidId ?? null

  const highlightFromQuery = searchParams.get('highlightComponentId')

  // Keep local selection aligned with route param when navigating via sidebar links.
  useEffect(() => {
    setSelectedPidId(pidId ?? null)
  }, [pidId])

  // When switching P&ID, let run selection re-resolve from that P&ID's run list.
  useEffect(() => {
    setSelectedComponentRunId(null)
  }, [activePidId])

  useEffect(() => {
    setTableSelectedComponentIds([])
    setCanvasSelectionIds(null)
  }, [activePidId, selectedComponentRunId])

  useEffect(() => {
    setPendingCreateBoundingBox(null)
  }, [activePidId, selectedComponentRunId])

  const handleTableSelectionChange = useCallback((ids: string[]) => {
    setTableSelectedComponentIds(ids)
  }, [])

  const handleSelectComponentsFromCanvas = useCallback((ids: string[]) => {
    setCanvasSelectionIds(ids)
    setTableSelectedComponentIds(ids)
  }, [])

  const handleToggleComponentSelectionFromCanvas = useCallback((componentId: string) => {
    setTableSelectedComponentIds((prev) => {
      const set = new Set(prev)
      if (set.has(componentId)) set.delete(componentId)
      else set.add(componentId)
      const next = [...set]
      setCanvasSelectionIds(next)
      return next
    })
  }, [])

  // If navigation included a component to highlight, apply it after the P&ID loads.
  useEffect(() => {
    if (!activePidId) return

    // If the user selects a different P&ID from the sidebar, don't keep the query highlight.
    if (selectedPidId && pidId && selectedPidId !== pidId) {
      setHighlightedComponentId(null)
      setZoomToComponentId(null)
      return
    }

    if (!highlightFromQuery) {
      setHighlightedComponentId(null)
      setZoomToComponentId(null)
      return
    }

    setHighlightedComponentId(highlightFromQuery)
    // Also trigger a zoom/scroll in the canvas when component boxes become available.
    setZoomToComponentId(highlightFromQuery)
  }, [activePidId, highlightFromQuery, selectedPidId, pidId])

  const { rows: pnidRows } = usePnidsList(projectId)
  const { data: pnidDetail } = usePnidDetail(projectId, activePidId ?? undefined)
  const {
    runs: componentSummaryRuns,
  } = useComponentSummaryRuns(projectId, activePidId ?? undefined)
  const {
    data: componentSummaryReport,
    isLoading: componentSummaryReportLoading,
    isError: componentSummaryReportError,
  } = useComponentSummaryRunDetail(projectId, activePidId ?? undefined, selectedComponentRunId ?? undefined)
  const createComponentSummaryRun = useCreateComponentSummaryRun(projectId ?? '', activePidId ?? '')
  const updateComponentSummaryRun = useUpdateComponentSummaryRun(projectId ?? '', activePidId ?? '')
  const deleteComponentSummaryRun = useDeleteComponentSummaryRun(projectId ?? '', activePidId ?? '')
  const [leftFraction, setLeftFraction] = useState(DEFAULT_LEFT_FRACTION)
  const splitRef = useRef<HTMLDivElement>(null)
  const resizeRef = useRef<{ startX: number; startFraction: number } | null>(null)

  const [isResizing, setIsResizing] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const [isSidebarResizing, setIsSidebarResizing] = useState(false)
  const sidebarResizeRef = useRef<{ startX: number; startWidth: number } | null>(null)
  const [sidebarGripFraction, setSidebarGripFraction] = useState(0.5)
  const [splitGripFraction, setSplitGripFraction] = useState(0.5)
  const [gripDragging, setGripDragging] = useState<'sidebar' | 'split' | null>(null)
  const gripDragStartRef = useRef<{
    x: number
    y: number
    sidebarWidth?: number
    leftFraction?: number
  } | null>(null)
  const sidebarResizeHandleRef = useRef<HTMLDivElement>(null)
  const splitDividerRef = useRef<HTMLDivElement>(null)

  const pidImageUrl = useMemo(() => {
    const raw = pnidDetail?.normalizedImage ?? pnidDetail?.imageUrl ?? null
    if (!raw || typeof raw !== 'string') return undefined
    return toAbsoluteImageUrl(env.apiBaseUrl, raw)
  }, [pnidDetail?.normalizedImage, pnidDetail?.imageUrl])

  const handleSidebarResizePointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest?.('[data-resize-grip]')) return
    e.preventDefault()
    sidebarResizeRef.current = { startX: e.clientX, startWidth: sidebarWidth }
    setIsSidebarResizing(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [sidebarWidth])

  const handleSidebarGripPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    gripDragStartRef.current = { x: e.clientX, y: e.clientY, sidebarWidth }
    setGripDragging('sidebar')
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [sidebarWidth])

  const handleSplitGripPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    gripDragStartRef.current = { x: e.clientX, y: e.clientY, leftFraction }
    setGripDragging('split')
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [leftFraction])

  useEffect(() => {
    if (!gripDragging) return
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'move'
    const container = gripDragging === 'sidebar' ? sidebarResizeHandleRef.current : splitDividerRef.current
    const onMove = (e: PointerEvent) => {
      const start = gripDragStartRef.current
      if (!start || !container) return
      const rect = container.getBoundingClientRect()
      const fraction = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      if (gripDragging === 'sidebar') {
        setSidebarGripFraction(fraction)
        if (start.sidebarWidth != null) {
          const deltaX = e.clientX - start.x
          const next = Math.min(MAX_SIDEBAR_PX, Math.max(MIN_SIDEBAR_PX, start.sidebarWidth + deltaX))
          setSidebarWidth(next)
        }
      } else {
        setSplitGripFraction(fraction)
        if (start.leftFraction != null && splitRef.current) {
          const splitRect = splitRef.current.getBoundingClientRect()
          const total = splitRect.width - DIVIDER_WIDTH_PX
          if (total > 0) {
            const deltaFraction = (e.clientX - start.x) / total
            let next = start.leftFraction + deltaFraction
            const minLeft = MIN_LEFT_PX / total
            const maxLeft = (total - MIN_RIGHT_PX) / total
            next = Math.min(maxLeft, Math.max(minLeft, next))
            setLeftFraction(next)
          }
        }
      }
    }
    const onUp = () => {
      gripDragStartRef.current = null
      setGripDragging(null)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [gripDragging])

  useEffect(() => {
    if (!isSidebarResizing) return
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
    const onMove = (e: PointerEvent) => {
      if (!sidebarResizeRef.current) return
      const delta = e.clientX - sidebarResizeRef.current.startX
      const next = Math.min(MAX_SIDEBAR_PX, Math.max(MIN_SIDEBAR_PX, sidebarResizeRef.current.startWidth + delta))
      setSidebarWidth(next)
    }
    const onUp = () => {
      sidebarResizeRef.current = null
      setIsSidebarResizing(false)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [isSidebarResizing])

  const handleDividerPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest?.('[data-resize-grip]')) return
    e.preventDefault()
    if (!splitRef.current) return
    const rect = splitRef.current.getBoundingClientRect()
    const total = rect.width - DIVIDER_WIDTH_PX
    if (total <= 0) return
    const minLeft = MIN_LEFT_PX / total
    const maxLeft = (total - MIN_RIGHT_PX) / total
    const clamped = Math.min(maxLeft, Math.max(minLeft, leftFraction))
    resizeRef.current = { startX: e.clientX, startFraction: clamped }
    setIsResizing(true)
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [leftFraction])

  useEffect(() => {
    if (!isResizing) return
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
    const onMove = (e: PointerEvent) => {
      if (!resizeRef.current || !splitRef.current) return
      const rect = splitRef.current.getBoundingClientRect()
      const total = rect.width - DIVIDER_WIDTH_PX
      if (total <= 0) return
      const delta = (e.clientX - resizeRef.current.startX) / total
      let next = resizeRef.current.startFraction + delta
      const minLeft = MIN_LEFT_PX / total
      const maxLeft = (total - MIN_RIGHT_PX) / total
      next = Math.min(maxLeft, Math.max(minLeft, next))
      setLeftFraction(next)
    }
    const onUp = () => {
      resizeRef.current = null
      setIsResizing(false)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [isResizing])

  const handleDividerPointerUp = useCallback((e: React.PointerEvent) => {
    resizeRef.current = null
    setIsResizing(false)
    ;(e.target as HTMLElement).releasePointerCapture(e.pointerId)
  }, [])

  const showLeft = panel?.showLeftPanel ?? true
  const showRight = panel?.showRightPanel ?? true
  const showDivider = showLeft && showRight

  const pidOptions = useMemo(() => {
    const list = pnidRows.map((p) => ({ value: p.id, label: p.name }))
    const current = activePidId
    if (!current) return list
    if (list.some((p) => p.value === current)) return list
    return [...list, { value: current, label: `P&ID ${current}` }]
  }, [pnidRows, activePidId])

  const componentRuns: RunItem[] = useMemo(
    () =>
      componentSummaryRuns.map((run) => ({
        id: run.id,
        label: run.notes?.trim() || run.id,
      })),
    [componentSummaryRuns]
  )

  useEffect(() => {
    if (!selectedComponentRunId && componentRuns.length > 0) {
      setSelectedComponentRunId(componentRuns[0]?.id ?? null)
    } else if (
      selectedComponentRunId &&
      componentRuns.length > 0 &&
      !componentRuns.some((r) => r.id === selectedComponentRunId)
    ) {
      setSelectedComponentRunId(componentRuns[0]?.id ?? null)
    }
  }, [componentRuns, selectedComponentRunId])

  const addRun = useCallback(
    (which: 'component' | 'tag' | 'venting') => {
      if (which === 'component') {
        if (!projectId || !activePidId) return
        const nextIndex = componentRuns.length + 1
        const label = `Run ${nextIndex}`
        createComponentSummaryRun.mutate({ analysisType: 'component-summary', notes: label })
        return
      }
      if (which === 'tag') {
        setTagRuns((prev) => {
          const n = prev.length + 1
          return [...prev, { id: `r${n}`, label: `Run ${n}` }]
        })
      }
      if (which === 'venting') setNewVentingRunModalOpen(true)
    },
    [projectId, activePidId, componentRuns.length, createComponentSummaryRun]
  )

  const renameRun = useCallback(
    (which: 'component' | 'tag' | 'venting', runId: string) => {
      const getRuns = () => (which === 'tag' ? tagRuns : ventingRuns)
      const run = which === 'component'
        ? componentRuns.find((r) => r.id === runId)
        : getRuns().find((r) => r.id === runId)
      const newLabel = window.prompt('Rename run', run?.label ?? runId)
      if (newLabel == null || newLabel.trim() === '') return
      const update = (prev: RunItem[]) =>
        prev.map((r) => (r.id === runId ? { ...r, label: newLabel.trim() } : r))
      if (which === 'component') {
        if (!projectId || !activePidId) return
        updateComponentSummaryRun.mutate({
          runId,
          body: { notes: newLabel.trim() },
        })
      }
      if (which === 'tag') setTagRuns(update)
      if (which === 'venting') setVentingRuns(update)
    },
    [componentRuns, tagRuns, ventingRuns, projectId, activePidId, updateComponentSummaryRun]
  )

  const deleteRun = useCallback(
    (which: 'component' | 'tag' | 'venting', runId: string) => {
      const remove = (prev: RunItem[]) => prev.filter((r) => r.id !== runId)
      const clearIfSelected = (current: string | null) => (current === runId ? null : current)
      if (which === 'component') {
        if (!projectId || !activePidId) return
        deleteComponentSummaryRun.mutate(runId)
        setSelectedComponentRunId((id) => clearIfSelected(id))
      }
      if (which === 'tag') {
        setTagRuns((prev) => remove(prev))
        setSelectedTagRunId((id) => clearIfSelected(id))
      }
      if (which === 'venting') {
        setVentingRuns((prev) => remove(prev))
        setVentingDocByRun((prev) => {
          const next = { ...prev }
          delete next[runId]
          return next
        })
        setSelectedVentingRunId((id) => clearIfSelected(id))
      }
    },
    [projectId, activePidId, deleteComponentSummaryRun]
  )

  const hideRun = useCallback(
    (which: 'component' | 'tag' | 'venting', runId: string) => {
      deleteRun(which, runId)
    },
    [deleteRun]
  )

  const ventingDocSelection = selectedVentingRunId
    ? (ventingDocByRun[selectedVentingRunId] ?? { sdsDocId: null, complianceDocId: null })
    : { sdsDocId: null, complianceDocId: null }

  const handleNewVentingRunSubmit = useCallback(
    (payload: { sdsDocId: string; complianceDocId: string | null }) => {
      const nextRunId = `r${ventingRuns.length + 1}`
      setVentingRuns((prev) => [...prev, { id: nextRunId, label: `Run ${ventingRuns.length + 1}` }])
      setVentingDocByRun((prev) => ({
        ...prev,
        [nextRunId]: { sdsDocId: payload.sdsDocId, complianceDocId: payload.complianceDocId },
      }))
      setSelectedVentingRunId(nextRunId)
      setActivePanel('venting')
      setNewVentingRunModalOpen(false)
    },
    [ventingRuns.length]
  )

  const currentRunResult =
    activePanel === 'component' && selectedComponentRunId
      ? { panel: 'Component Summary', panelType: 'component' as const, runId: selectedComponentRunId }
      : activePanel === 'tag' && selectedTagRunId
        ? { panel: 'Tag Verification Analysis', panelType: 'tag' as const, runId: selectedTagRunId }
        : activePanel === 'venting' && selectedVentingRunId
          ? { panel: 'Venting Compliance Analysis', panelType: 'venting' as const, runId: selectedVentingRunId }
          : null

  const componentBoxesForCanvas = useMemo(() => {
    if (!componentSummaryReport) return undefined
    const rows = componentSummaryReportToRows(componentSummaryReport)
    if (rows.length === 0) return undefined
    return rows.map((c) => ({
      component_id: c.component_id,
      tag: c.tag,
      bounding_box: c.bounding_box,
    }))
  }, [componentSummaryReport])

  const patchComponentSummaryNow = useCallback(
    (body: {
      componentDeletes?: string[]
      componentUpdates?: ComponentUpdate[]
      componentCreates?: ComponentCreate[]
    }) => {
      if (!projectId || !activePidId || !selectedComponentRunId) return
      updateComponentSummaryRun.mutate(
        { runId: selectedComponentRunId, body },
        {
          onSuccess: () => {
            setPendingCreateBoundingBox(null)
            qc.invalidateQueries({
              queryKey: queryKeys.pnids.componentSummaryRuns.detail(
                projectId,
                activePidId,
                selectedComponentRunId
              ),
            })
          },
          onError: (error) => {
            const message = (error as ApiError | undefined)?.message ?? 'Failed to save component changes.'
            window.alert(message)
          },
        }
      )
    },
    [projectId, activePidId, selectedComponentRunId, updateComponentSummaryRun, qc]
  )

  const handleAddComponent = useCallback(
    (payload: ComponentCreate) => {
      patchComponentSummaryNow({ componentCreates: [payload] })
    },
    [patchComponentSummaryNow]
  )

  const handleDeleteComponents = useCallback(
    (componentIds: string[]) => {
      const existingIds = componentIds.filter((id) => !id.startsWith('__new__'))
      if (existingIds.length === 0) return
      patchComponentSummaryNow({ componentDeletes: existingIds })
    },
    [patchComponentSummaryNow]
  )

  const handleUpdateComponentDraft = useCallback(
    (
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
    ) => {
      if (componentId.startsWith('__new__')) {
        return
      }
      patchComponentSummaryNow({
        componentUpdates: [
          {
            component_id: componentId,
            tag_id: updates.tagId,
            class: updates.class,
            type: updates.type,
            sub_type: updates.subType,
            description: updates.description,
            status: updates.status,
            comment: updates.comment,
          },
        ],
      })
    },
    [patchComponentSummaryNow]
  )

  const handleDidZoomToComponent = useCallback(() => {
    setZoomToComponentId(null)
  }, [])

  const handleCanvasBoxDoubleClick = useCallback((id: string) => {
    setHighlightedComponentId(id)
  }, [])

  const handleRequestAddComponentBox = useCallback(
    (box: BoundingBox) => {
      if (!selectedComponentRunId) {
        window.alert('Select a component summary run first.')
        return
      }
      setActivePanel('component')
      panel?.setShowRightPanel(true)
      setPendingCreateBoundingBox(box)
    },
    [selectedComponentRunId, panel]
  )

  useEffect(() => {
    if (!panel) return
    const isNewViewPid = NEW_VIEW_PID_PATH.test(location.pathname)
    if (!isNewViewPid) {
      panel.setShellNavSubtitle(null)
      return
    }
    panel.setShellNavSubtitle(currentRunResult?.panel ?? null)
    return () => panel.setShellNavSubtitle(null)
  }, [location.pathname, currentRunResult?.panel, panel])

  return (
    <div className={styles.workspace}>
      {panel?.showSidebar !== false && (
      <div
        className={styles.sidebarWrap}
        style={{ width: sidebarWidth, minWidth: sidebarWidth }}
      >
        <AnalysisSidebar
        className={styles.sidebarFill}
        pidOptions={pidOptions}
        selectedPidId={selectedPidId}
        onSelectPid={(id) => setSelectedPidId(id)}
        componentRuns={componentRuns}
        tagRuns={tagRuns}
        ventingRuns={ventingRuns}
        selectedComponentRunId={selectedComponentRunId}
        selectedTagRunId={selectedTagRunId}
        selectedVentingRunId={selectedVentingRunId}
        onSelectComponentRun={(id) => {
          setSelectedComponentRunId(id)
          setActivePanel('component')
        }}
        onSelectTagRun={(id) => {
          setSelectedTagRunId(id)
          setActivePanel('tag')
        }}
        onSelectVentingRun={(id) => {
          setSelectedVentingRunId(id)
          setActivePanel('venting')
        }}
        onNewComponentRun={() => addRun('component')}
        onNewTagRun={() => addRun('tag')}
        onNewVentingRun={() => addRun('venting')}
        onRenameComponentRun={(id) => renameRun('component', id)}
        onDeleteComponentRun={(id) => deleteRun('component', id)}
        onHideComponentRun={(id) => hideRun('component', id)}
        onRenameTagRun={(id) => renameRun('tag', id)}
        onDeleteTagRun={(id) => deleteRun('tag', id)}
        onHideTagRun={(id) => hideRun('tag', id)}
        onRenameVentingRun={(id) => renameRun('venting', id)}
        onDeleteVentingRun={(id) => deleteRun('venting', id)}
        onHideVentingRun={(id) => hideRun('venting', id)}
      />
      <div
        ref={sidebarResizeHandleRef}
        className={`${styles.sidebarResizeHandle} ${isSidebarResizing ? styles.sidebarResizeHandleActive : ''}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        onPointerDown={handleSidebarResizePointerDown}
      >
        <span
          className={styles.resizeGrip}
          data-resize-grip
          aria-hidden
          style={{ top: `${sidebarGripFraction * 100}%` }}
          onPointerDown={handleSidebarGripPointerDown}
          title="Drag to move grip"
        />
      </div>
      </div>
      )}
      <main className={styles.main}>
        <div
          ref={splitRef}
          className={`${styles.splitContainer} ${!showDivider ? styles.splitContainerSingle : ''}`}
        >
          {showLeft && (
            <div
              className={styles.splitLeft}
              style={showDivider ? { flex: `0 0 ${leftFraction * 100}%` } : undefined}
            >
              {/** Map component summary report into canvas boxes when a component run is selected. */}
              {currentRunResult?.panelType === 'component' &&
              selectedComponentRunId &&
              componentSummaryReport ? (
                <PidCanvasViewer
                  key={`${activePidId ?? ''}-${selectedComponentRunId ?? ''}`}
                  showPlaceholder={true}
                  imageUrl={pidImageUrl}
                  componentBoxes={componentBoxesForCanvas}
                  selectedTableComponentIds={tableSelectedComponentIds}
                  highlightedComponentId={highlightedComponentId}
                  zoomToComponentId={zoomToComponentId}
                  onDidZoomToComponent={handleDidZoomToComponent}
                  onComponentBoxDoubleClick={handleCanvasBoxDoubleClick}
                  canAddComponent={true}
                  onRequestAddComponentBox={handleRequestAddComponentBox}
                  onRequestSelectComponents={handleSelectComponentsFromCanvas}
                  onRequestToggleComponentSelection={handleToggleComponentSelectionFromCanvas}
                >
                  {null}
                </PidCanvasViewer>
              ) : (
                <PidCanvasViewer
                  key={`${activePidId ?? ''}-${selectedComponentRunId ?? 'none'}`}
                  showPlaceholder={true}
                  imageUrl={pidImageUrl}
                  selectedTableComponentIds={tableSelectedComponentIds}
                  highlightedComponentId={highlightedComponentId}
                  zoomToComponentId={zoomToComponentId}
                  onDidZoomToComponent={handleDidZoomToComponent}
                  onComponentBoxDoubleClick={handleCanvasBoxDoubleClick}
                  canAddComponent={true}
                  onRequestAddComponentBox={handleRequestAddComponentBox}
                  onRequestSelectComponents={handleSelectComponentsFromCanvas}
                  onRequestToggleComponentSelection={handleToggleComponentSelectionFromCanvas}
                >
                  {null}
                </PidCanvasViewer>
              )}
            </div>
          )}
          {showDivider && (
            <div
              ref={splitDividerRef}
              className={`${styles.splitDivider} ${isResizing ? styles.splitDividerResizing : ''}`}
              role="separator"
              aria-orientation="vertical"
              onPointerDown={handleDividerPointerDown}
              onPointerUp={handleDividerPointerUp}
              onPointerCancel={handleDividerPointerUp}
            >
              <span
                className={styles.resizeGrip}
                data-resize-grip
                aria-hidden
                style={{ top: `${splitGripFraction * 100}%` }}
                onPointerDown={handleSplitGripPointerDown}
                title="Drag to move grip"
              />
            </div>
          )}
          {showRight && (
            <div
              className={styles.splitRight}
              style={showDivider ? { flex: `1 1 ${(1 - leftFraction) * 100}%` } : undefined}
            >
              <div className={styles.splitRightInner}>
                {currentRunResult ? (
                  <RunResultView
                    panelName={currentRunResult.panel}
                    panelType={currentRunResult.panelType}
                    runId={currentRunResult.runId}
                    componentSummaryTimestamp={
                      currentRunResult.panelType === 'component'
                        ? (() => {
                            const run = componentSummaryRuns.find((r) => r.id === currentRunResult.runId)
                            if (!run?.createdAt) return ''
                            try {
                              const d = new Date(run.createdAt)
                              if (Number.isNaN(d.getTime())) return run.createdAt
                              const y = d.getFullYear()
                              const m = String(d.getMonth() + 1).padStart(2, '0')
                              const day = String(d.getDate()).padStart(2, '0')
                              const h = String(d.getHours()).padStart(2, '0')
                              const min = String(d.getMinutes()).padStart(2, '0')
                              return `${y}-${m}-${day} ${h}:${min}`
                            } catch {
                              return run.createdAt
                            }
                          })()
                        : undefined
                    }
                    componentSummaryStatus={
                      currentRunResult.panelType === 'component'
                        ? componentSummaryRuns.find((r) => r.id === currentRunResult.runId)?.status ?? ''
                        : undefined
                    }
                    componentSummaryRows={
                      currentRunResult.panelType === 'component' && componentSummaryReport
                        ? componentSummaryReportToRows(componentSummaryReport)
                        : undefined
                    }
                    componentSummaryLoading={
                      currentRunResult.panelType === 'component' ? componentSummaryReportLoading : undefined
                    }
                    componentSummaryError={
                      currentRunResult.panelType === 'component' ? componentSummaryReportError : undefined
                    }
                    ventingDocSelection={
                      currentRunResult.panelType === 'venting' ? ventingDocSelection : undefined
                    }
                    sdsOptions={
                      currentRunResult.panelType === 'venting' ? dummySdsOptions : undefined
                    }
                    complianceOptions={
                      currentRunResult.panelType === 'venting' ? dummyComplianceOptions : undefined
                    }
                    highlightedComponentId={
                      currentRunResult.panelType === 'component' ? highlightedComponentId : undefined
                    }
                    onTableSelectionChange={
                      currentRunResult.panelType === 'component' ? handleTableSelectionChange : undefined
                    }
                    onHighlightComponent={
                      currentRunResult.panelType === 'component'
                        ? (id: string) => {
                            setHighlightedComponentId(id)
                            setZoomToComponentId(id)
                          }
                        : undefined
                    }
                    onUpdateComponent={
                      currentRunResult.panelType === 'component'
                        ? handleUpdateComponentDraft
                        : undefined
                    }
                    onAddComponent={
                      currentRunResult.panelType === 'component' ? handleAddComponent : undefined
                    }
                    onDeleteSelected={
                      currentRunResult.panelType === 'component' ? handleDeleteComponents : undefined
                    }
                    pendingCreateBoundingBox={
                      currentRunResult.panelType === 'component'
                        ? pendingCreateBoundingBox
                        : undefined
                    }
                    onConsumePendingCreateBoundingBox={
                      currentRunResult.panelType === 'component'
                        ? () => setPendingCreateBoundingBox(null)
                        : undefined
                    }
                    selectedComponentIdsFromCanvas={
                      currentRunResult.panelType === 'component'
                        ? canvasSelectionIds
                        : undefined
                    }
                  />
                ) : (
                  <div className={styles.resultsPlaceholder}>
                    <p>Run results appear here.</p>
                    <p className={styles.resultsPlaceholderHint}>Choose an analysis panel and run from the sidebar.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
      {newVentingRunModalOpen && (
        <NewVentingRunModal
          onClose={() => setNewVentingRunModalOpen(false)}
          onRun={handleNewVentingRunSubmit}
          sdsOptions={dummySdsOptions}
          complianceOptions={dummyComplianceOptions}
        />
      )}
    </div>
  )
}
