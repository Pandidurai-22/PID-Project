import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { BoundingBox } from '../api/mappers/pnids'
import { useDisplayImageUrl } from '../api/useDisplayImageUrl'
import styles from './PidCanvasViewer.module.css'

const MIN_ZOOM = 0.25
const MAX_ZOOM = 4
const ZOOM_STEP = 0.25

export type ComponentBox = {
  component_id: string
  tag: string
  bounding_box: BoundingBox
}

const TARGET_BOX_VIEWPORT_RATIO = 0.3
/** Avoid zooming to max when the model returns very small boxes (normalized width/height). */
const MIN_BOX_FOR_ZOOM_PX = 48
/** Programmatic zoom-to-row stays below this so double-click does not jump to 400%. */
const AUTO_ZOOM_MAX = 2

function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))
}

const FitIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M15 3h6v6" />
    <path d="M9 21H3v-6" />
    <path d="m21 3-7 7" />
    <path d="m3 21 7-7" />
  </svg>
)

type PidCanvasViewerProps = {
  children?: ReactNode
  showPlaceholder?: boolean
  /** P&ID image URL (e.g. from API imageUrl or normalizedImage). No image shown when not set. */
  imageUrl?: string | null
  /** When set, overlay bounding boxes on the P&ID image (e.g. from component summary run). */
  componentBoxes?: ComponentBox[]
  highlightedComponentId?: string | null
  /** Component IDs selected via the summary table checkboxes (for “Selected” overlay mode). */
  selectedTableComponentIds?: string[] | null
  /** When set, zoom and scroll to this box (e.g. from table row double-click). Not used when box is double-clicked. */
  zoomToComponentId?: string | null
  onDidZoomToComponent?: () => void
  onComponentBoxDoubleClick?: (componentId: string) => void
  canAddComponent?: boolean
  onRequestAddComponentBox?: (box: BoundingBox) => void
  onRequestSelectComponents?: (componentIds: string[]) => void
  onRequestToggleComponentSelection?: (componentId: string) => void
}

export function PidCanvasViewer({
  children,
  showPlaceholder = true,
  imageUrl,
  componentBoxes = [],
  highlightedComponentId = null,
  selectedTableComponentIds = null,
  zoomToComponentId = null,
  onDidZoomToComponent,
  onComponentBoxDoubleClick,
  canAddComponent = false,
  onRequestAddComponentBox,
  onRequestSelectComponents,
  onRequestToggleComponentSelection,
}: PidCanvasViewerProps) {
  const displayImageUrl = useDisplayImageUrl(imageUrl)
  const [zoom, setZoom] = useState(1)
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null)
  const [boxDisplayMode, setBoxDisplayMode] = useState<'all' | 'selected'>('all')
  /** Solid white fill over each drawn box region (covers underlying diagram in those areas). */
  const [whiteBoxMask, setWhiteBoxMask] = useState(false)
  const [showBoxLabels, setShowBoxLabels] = useState(true)
  const areaRef = useRef<HTMLDivElement>(null)
  const imageWrapperRef = useRef<HTMLDivElement>(null)
  const [isAddMode, setIsAddMode] = useState(false)
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null)
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null)
  const [isSelectMode, setIsSelectMode] = useState(false)
  const [selectStart, setSelectStart] = useState<{ x: number; y: number } | null>(null)
  const [selectCurrent, setSelectCurrent] = useState<{ x: number; y: number } | null>(null)

  const selectedTableIdSet = useMemo(() => {
    const ids = selectedTableComponentIds ?? []
    return new Set(ids.map((id) => String(id ?? '').trim()).filter(Boolean))
  }, [selectedTableComponentIds])

  const boxesToDraw = useMemo(() => {
    if (boxDisplayMode === 'all') return componentBoxes
    if (selectedTableIdSet.size === 0) return []
    return componentBoxes.filter((b) => selectedTableIdSet.has(String(b.component_id ?? '').trim()))
  }, [boxDisplayMode, componentBoxes, selectedTableIdSet])

  const componentBoxesRef = useRef(componentBoxes)
  componentBoxesRef.current = componentBoxes
  const onDidZoomRef = useRef(onDidZoomToComponent)
  onDidZoomRef.current = onDidZoomToComponent

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))
  }, [])

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))
  }, [])

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      setZoom((z) => {
        const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP
        return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + delta))
      })
    },
    []
  )

  const onImgLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    setImgSize({ w: img.naturalWidth, h: img.naturalHeight })
  }, [])

  const fitImageWidth = useCallback(() => {
    const area = areaRef.current
    if (!area || !imgSize || imgSize.w <= 0) return
    const cs = getComputedStyle(area)
    const padL = parseFloat(cs.paddingLeft) || 0
    const padR = parseFloat(cs.paddingRight) || 0
    const availableW = area.clientWidth - padL - padR
    if (availableW <= 0) return
    const z = availableW / imgSize.w
    setZoom(clampZoom(z))
    requestAnimationFrame(() => {
      const el = areaRef.current
      if (el) {
        el.scrollLeft = 0
        el.scrollTop = 0
      }
    })
  }, [imgSize])

  useEffect(() => {
    if (!zoomToComponentId || !imgSize) return
    const boxes = componentBoxesRef.current
    if (boxes.length === 0) return
    const box = boxes.find((c) => c.component_id === zoomToComponentId)
    const area = areaRef.current
    if (!box || !area) return
    const b = box.bounding_box
    const viewportW = area.clientWidth
    const viewportH = area.clientHeight
    const boxW0 = b.width * imgSize.w
    const boxH0 = b.height * imgSize.h
    const targetDim = TARGET_BOX_VIEWPORT_RATIO * Math.max(viewportW, viewportH)
    const baseDim = Math.max(boxW0, boxH0, MIN_BOX_FOR_ZOOM_PX)
    let targetZoom = baseDim > 0 ? targetDim / baseDim : 1
    targetZoom = Math.min(targetZoom, AUTO_ZOOM_MAX)
    targetZoom = clampZoom(targetZoom)
    setZoom(targetZoom)
    const scrollToBox = () => {
      const areaEl = areaRef.current
      const wrapperEl = imageWrapperRef.current
      if (!areaEl || !box) return
      const wrapperW = imgSize.w * targetZoom
      const wrapperH = imgSize.h * targetZoom
      const areaRect = areaEl.getBoundingClientRect()
      const wrapperRect = wrapperEl?.getBoundingClientRect()
      const wrapperLeftInContent =
        wrapperRect != null
          ? areaEl.scrollLeft + (wrapperRect.left - areaRect.left)
          : parseFloat(getComputedStyle(areaEl).paddingLeft) || 0
      const wrapperTopInContent =
        wrapperRect != null
          ? areaEl.scrollTop + (wrapperRect.top - areaRect.top)
          : parseFloat(getComputedStyle(areaEl).paddingTop) || 0
      const boxCenterXInContent = wrapperLeftInContent + b.x_center * wrapperW
      const boxCenterYInContent = wrapperTopInContent + b.y_center * wrapperH
      const maxScrollLeft = Math.max(0, areaEl.scrollWidth - areaEl.clientWidth)
      const maxScrollTop = Math.max(0, areaEl.scrollHeight - areaEl.clientHeight)
      areaEl.scrollLeft = Math.max(0, Math.min(maxScrollLeft, boxCenterXInContent - areaEl.clientWidth / 2))
      areaEl.scrollTop = Math.max(0, Math.min(maxScrollTop, boxCenterYInContent - areaEl.clientHeight / 2))
      onDidZoomRef.current?.()
    }
    const t = window.setTimeout(scrollToBox, 50)
    return () => clearTimeout(t)
  }, [zoomToComponentId, imgSize])

  useEffect(() => {
    if (!canAddComponent) {
      setIsAddMode(false)
      setDrawStart(null)
      setDrawCurrent(null)
    }
  }, [canAddComponent])

  const getNormalizedPoint = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const wrapper = imageWrapperRef.current
    if (!wrapper) return null
    const rect = wrapper.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    return { x, y }
  }, [])

  const draftBox = useMemo(() => {
    if (!drawStart || !drawCurrent) return null
    const left = Math.min(drawStart.x, drawCurrent.x)
    const right = Math.max(drawStart.x, drawCurrent.x)
    const top = Math.min(drawStart.y, drawCurrent.y)
    const bottom = Math.max(drawStart.y, drawCurrent.y)
    return {
      x_center: (left + right) / 2,
      y_center: (top + bottom) / 2,
      width: right - left,
      height: bottom - top,
      left,
      top,
    }
  }, [drawStart, drawCurrent])

  const selectDraftBox = useMemo(() => {
    if (!selectStart || !selectCurrent) return null
    const left = Math.min(selectStart.x, selectCurrent.x)
    const right = Math.max(selectStart.x, selectCurrent.x)
    const top = Math.min(selectStart.y, selectCurrent.y)
    const bottom = Math.max(selectStart.y, selectCurrent.y)
    return { left, right, top, bottom, width: right - left, height: bottom - top }
  }, [selectStart, selectCurrent])

  return (
    <div className={styles.canvas}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeading}>
          <div className={styles.zoomControls}>
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= MIN_ZOOM}
              className={styles.zoomBtn}
              aria-label="Zoom out"
            >
              −
            </button>
            <span className={styles.zoomLabel}>{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= MAX_ZOOM}
              className={styles.zoomBtn}
              aria-label="Zoom in"
            >
              +
            </button>
          </div>
          {imageUrl ? (
            <div className={styles.segmentedToggle} role="group" aria-label="Full P&ID">
              <button
                type="button"
                className={styles.segmentActive}
                disabled={!imgSize}
                title={
                  imgSize
                    ? 'Zoom out until the full drawing width fits in this pane'
                    : 'Loading image…'
                }
                onClick={fitImageWidth}
              >
                <FitIcon /> Full P&ID
              </button>
            </div>
          ) : null}
          {canAddComponent ? (
            <button
              type="button"
              className={`${styles.addComponentBtn} ${isAddMode ? styles.addComponentBtnActive : ''}`}
              onClick={() => {
                setIsAddMode((v) => !v)
                setDrawStart(null)
                setDrawCurrent(null)
              }}
              disabled={!imgSize}
              title={
                imgSize
                  ? 'Draw a new component bounding box'
                  : 'Load P&ID image before adding components'
              }
            >
              Add
            </button>
          ) : null}
          <button
            type="button"
            className={`${styles.addComponentBtn} ${isSelectMode ? styles.addComponentBtnActive : ''}`}
            onClick={() => {
              setIsSelectMode((v) => !v)
              setSelectStart(null)
              setSelectCurrent(null)
              setIsAddMode(false)
              setDrawStart(null)
              setDrawCurrent(null)
            }}
            disabled={!imgSize || componentBoxes.length === 0}
            title="Draw a selection box to select matching rows"
          >
            Select Box
          </button>
        </div>
        {componentBoxes.length > 0 ? (
          <div className={styles.toolbarTrailing}>
            <button
              type="button"
              className={`${styles.maskToggleBtn} ${whiteBoxMask ? styles.maskToggleBtnActive : ''}`}
              aria-pressed={whiteBoxMask}
              title={
                whiteBoxMask
                  ? 'Show normal bounding box outlines'
                  : 'Cover box regions with white (same boxes as All or Selected above)'
              }
              onClick={() => setWhiteBoxMask((v) => !v)}
            >
              <span className={`material-symbols-outlined ${styles.maskToggleIcon}`} aria-hidden>
                format_color_fill
              </span>
              <span className={styles.maskToggleLabel}>White mask</span>
            </button>
            <button
              type="button"
              className={`${styles.maskToggleBtn} ${!showBoxLabels ? styles.maskToggleBtnActive : ''}`}
              aria-pressed={!showBoxLabels}
              title={showBoxLabels ? 'Hide component ID labels' : 'Show component ID labels'}
              onClick={() => setShowBoxLabels((v) => !v)}
            >
              <span className={`material-symbols-outlined ${styles.maskToggleIcon}`} aria-hidden>
                {showBoxLabels ? 'visibility_off' : 'visibility'}
              </span>
              <span className={styles.maskToggleLabel}>IDs</span>
            </button>
            <div
              className={styles.boxModeGroup}
              role="group"
              aria-label="Bounding boxes: show all or only table-selected rows"
            >
            <button
              type="button"
              className={`${styles.boxModeBtn} ${boxDisplayMode === 'all' ? styles.boxModeBtnActive : ''}`}
              aria-pressed={boxDisplayMode === 'all'}
              title="Show every component bounding box"
              onClick={() => setBoxDisplayMode('all')}
            >
              <span className={`material-symbols-outlined ${styles.boxModeBtnIcon}`} aria-hidden>
                grid_view
              </span>
              <span className={styles.boxModeBtnLabel}>All</span>
            </button>
            <div className={styles.boxModeDivider} aria-hidden />
            <button
              type="button"
              className={`${styles.boxModeBtn} ${boxDisplayMode === 'selected' ? styles.boxModeBtnActive : ''}`}
              aria-pressed={boxDisplayMode === 'selected'}
              title="Show only boxes for rows checked in the table"
              onClick={() => setBoxDisplayMode('selected')}
            >
              <span className={`material-symbols-outlined ${styles.boxModeBtnIcon}`} aria-hidden>
                checklist
              </span>
              <span className={styles.boxModeBtnLabel}>Selected</span>
            </button>
          </div>
          </div>
        ) : null}
      </div>
      <div
        ref={areaRef}
        className={styles.area}
        onWheel={handleWheel}
        style={{ overflow: children ? undefined : 'auto' }}
      >
        {children ?? (
          <>
            {displayImageUrl ? (
              <div
                ref={imageWrapperRef}
                className={styles.imageWrapper}
                style={
                  imgSize
                    ? {
                        width: imgSize.w * zoom,
                        height: imgSize.h * zoom,
                      }
                    : undefined
                }
              >
                <img
                  src={displayImageUrl}
                  alt="P&ID drawing"
                  className={styles.pidImage}
                  style={
                    imgSize
                      ? {
                          width: imgSize.w * zoom,
                          height: imgSize.h * zoom,
                          objectFit: 'fill',
                        }
                      : undefined
                  }
                  onLoad={onImgLoad}
                  draggable={false}
                />
                {imgSize && (
                <div
                  className={`${styles.boxOverlay} ${isAddMode || isSelectMode ? styles.boxOverlayDrawMode : ''}`}
                  aria-hidden
                  onPointerDown={(e) => {
                    if (!isAddMode && !isSelectMode) return
                    const p = getNormalizedPoint(e)
                    if (!p) return
                    if (isAddMode) {
                      setDrawStart(p)
                      setDrawCurrent(p)
                    } else {
                      setSelectStart(p)
                      setSelectCurrent(p)
                    }
                    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                  }}
                  onPointerMove={(e) => {
                    if (isAddMode && drawStart) {
                      const p = getNormalizedPoint(e)
                      if (!p) return
                      setDrawCurrent(p)
                      return
                    }
                    if (!isSelectMode || !selectStart) return
                    const p = getNormalizedPoint(e)
                    if (!p) return
                    setSelectCurrent(p)
                  }}
                  onPointerUp={(e) => {
                    if (!isAddMode && !isSelectMode) return
                    const p = getNormalizedPoint(e)
                    if (!p) return
                    if (isAddMode && drawStart) {
                      const left = Math.min(drawStart.x, p.x)
                      const right = Math.max(drawStart.x, p.x)
                      const top = Math.min(drawStart.y, p.y)
                      const bottom = Math.max(drawStart.y, p.y)
                      const width = right - left
                      const height = bottom - top
                      if (width >= 0.003 && height >= 0.003) {
                        onRequestAddComponentBox?.({
                          x_center: (left + right) / 2,
                          y_center: (top + bottom) / 2,
                          width,
                          height,
                        })
                      }
                      setIsAddMode(false)
                      setDrawStart(null)
                      setDrawCurrent(null)
                    } else if (isSelectMode && selectStart) {
                      const left = Math.min(selectStart.x, p.x)
                      const right = Math.max(selectStart.x, p.x)
                      const top = Math.min(selectStart.y, p.y)
                      const bottom = Math.max(selectStart.y, p.y)
                      const width = right - left
                      const height = bottom - top
                      if (width >= 0.003 && height >= 0.003) {
                        const hitIds = componentBoxes
                          .filter((box) => {
                            const b = box.bounding_box
                            const bLeft = b.x_center - b.width / 2
                            const bRight = b.x_center + b.width / 2
                            const bTop = b.y_center - b.height / 2
                            const bBottom = b.y_center + b.height / 2
                            const intersects =
                              bLeft < right && bRight > left && bTop < bottom && bBottom > top
                            return intersects
                          })
                          .map((box) => box.component_id)
                        onRequestSelectComponents?.(hitIds)
                      }
                      setIsSelectMode(false)
                      setSelectStart(null)
                      setSelectCurrent(null)
                    }
                    ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
                  }}
                >
                  {boxesToDraw.map((box) => {
                    const b = box.bounding_box
                    const left = (b.x_center - b.width / 2) * 100
                    const top = (b.y_center - b.height / 2) * 100
                    const isHighlighted = box.component_id === highlightedComponentId
                    return (
                      <div
                        key={box.component_id}
                        className={
                          [
                            styles.boxWrap,
                            isHighlighted ? styles.boxWrapHighlighted : '',
                            whiteBoxMask ? styles.boxWrapMasked : '',
                          ]
                            .filter(Boolean)
                            .join(' ')
                        }
                        style={{
                          left: `${left}%`,
                          top: `${top}%`,
                          width: `${b.width * 100}%`,
                          height: `${b.height * 100}%`,
                        }}
                        title={`${box.component_id} · ${box.tag}`}
                        onClick={(e) => {
                          if (!(e.ctrlKey || e.metaKey)) return
                          e.stopPropagation()
                          onRequestToggleComponentSelection?.(box.component_id)
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation()
                          onComponentBoxDoubleClick?.(box.component_id)
                        }}
                      >
                        {showBoxLabels ? (
                          <span className={styles.boxLabel}>{box.component_id}</span>
                        ) : null}
                        <div className={styles.boxRect} />
                      </div>
                    )
                  })}
                  {isAddMode && draftBox ? (
                    <div
                      className={styles.newBoxDraft}
                      style={{
                        left: `${draftBox.left * 100}%`,
                        top: `${draftBox.top * 100}%`,
                        width: `${draftBox.width * 100}%`,
                        height: `${draftBox.height * 100}%`,
                      }}
                    />
                  ) : null}
                  {isSelectMode && selectDraftBox ? (
                    <div
                      className={styles.newBoxDraft}
                      style={{
                        left: `${selectDraftBox.left * 100}%`,
                        top: `${selectDraftBox.top * 100}%`,
                        width: `${selectDraftBox.width * 100}%`,
                        height: `${selectDraftBox.height * 100}%`,
                      }}
                    />
                  ) : null}
                </div>
              )}
              </div>
            ) : null}
            {showPlaceholder && (
              <p className={styles.hint}>Choose an analysis panel and run from the sidebar.</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
