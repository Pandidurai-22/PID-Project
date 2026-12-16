import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useMutation } from '@tanstack/react-query'
import { PidWorkspaceMicroHelp } from '../components/PidWorkspaceMicroHelp'
import { UploadPidDrawer } from '../components/UploadPidDrawer'
import { EditPnidModal } from '../components/EditPnidModal'
import { Toast } from '../components/Toast'
import { usePnidsList, useCreatePnids, useUpdatePnid, useDeletePnid } from '../api/hooks/usePnids'
import { createComponentSummaryRun } from '../api/services/pnids'
import type { PnidRow } from '../api/mappers/pnids'
import type { ApiError } from '../api/client'

function reliabilityFromStatus(status: string): { label: string; dotClass: string } {
  const s = status.trim().toLowerCase()
  if (s === 'ready' || s === 'completed' || s === 'processed') {
    return { label: 'Processed', dotClass: 'bg-success' }
  }
  if (s === 'processing' || s === 'pending' || s === 'queued' || s === 'uploading') {
    return { label: 'Processing', dotClass: 'bg-warning' }
  }
  if (s === 'review' || s === 'in_review') {
    return { label: 'Review Req.', dotClass: 'bg-warning' }
  }
  if (s === 'failed' || s === 'error' || s === 'errored') {
    return { label: 'Failed', dotClass: 'bg-error' }
  }
  return { label: 'Archived', dotClass: 'bg-outline-variant' }
}

export function ProjectNewViewOverview() {
  const { projectId } = useParams<{ projectId: string }>()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null)
  const [menuPopupRect, setMenuPopupRect] = useState<{ top: number; left: number; width: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuPopupRef = useRef<HTMLDivElement>(null)
  const [editRow, setEditRow] = useState<PnidRow | null>(null)
  const [deleteConfirmRow, setDeleteConfirmRow] = useState<PnidRow | null>(null)
  const [expandedPnidIds, setExpandedPnidIds] = useState<Set<string>>(() => new Set())

  const { rows: pnids, total, refetch, isFetching } = usePnidsList(projectId)

  const togglePnidExpanded = (id: string) => {
    setExpandedPnidIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const createPnids = useCreatePnids(projectId ?? '')
  const updatePnid = useUpdatePnid(projectId ?? '')
  const deletePnid = useDeletePnid(projectId ?? '')
  const retryFailedRun = useMutation({
    mutationFn: async (pnidId: string) => {
      if (!projectId) throw new Error('Project not found')
      return createComponentSummaryRun(projectId, pnidId, {
        analysisType: 'component-summary',
        notes: 'Retry from P&ID Repository',
      })
    },
    onSuccess: () => {
      setToast('Retry triggered.')
      void refetch()
    },
    onError: (err) => {
      const msg = (err as ApiError)?.message ?? 'Retry failed'
      setToast(msg)
    },
  })

  const hasProcessingPnids = useMemo(
    () =>
      pnids.some((pnid) => {
        const normalized = pnid.status.trim().toLowerCase()
        return (
          normalized === 'processing' ||
          normalized === 'review' ||
          normalized === 'in_review' ||
          normalized === 'pending' ||
          normalized === 'queued' ||
          normalized === 'uploading'
        )
      }),
    [pnids]
  )

  useEffect(() => {
    if (!openMenuRowId) {
      setMenuPopupRect(null)
      return
    }

    const measure = () => {
      const el = menuRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setMenuPopupRect({
        top: rect.bottom,
        left: rect.right - 120,
        width: rect.width,
      })
    }

    const t = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(t)
  }, [openMenuRowId])

  useEffect(() => {
    if (!openMenuRowId) return

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuRef.current?.contains(target)) return
      if (menuPopupRef.current?.contains(target)) return
      setOpenMenuRowId(null)
    }

    document.addEventListener('click', onDocClick)
    return () => document.removeEventListener('click', onDocClick)
  }, [openMenuRowId])

  useEffect(() => {
    if (!projectId || !hasProcessingPnids) return

    const intervalId = window.setInterval(() => {
      void refetch()
    }, 10000)

    return () => window.clearInterval(intervalId)
  }, [projectId, hasProcessingPnids, refetch])

  return (
    <div className="h-full overflow-y-auto">
      <div className="w-full max-w-none px-10 py-12 min-h-full flex flex-col">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="min-w-0 flex-1">
            <nav className="flex items-center gap-2 text-gray-500 text-[9px] font-bold uppercase tracking-[0.2em] mb-4">
              <span>Home</span>
              <span className="material-symbols-outlined text-[10px]" aria-hidden>
                chevron_right
              </span>
              <span className="text-gray-400">P&amp;ID Repository</span>
            </nav>
            <div className="flex flex-wrap items-baseline gap-2 mb-2">
              <h1 className="text-3xl font-headline font-extrabold tracking-tight text-white m-0">P&amp;ID Repository</h1>
              <PidWorkspaceMicroHelp
                buttonClassName="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-600 opacity-[0.35] hover:opacity-[0.75] hover:text-gray-500 hover:bg-white/[0.04] transition-all cursor-help p-0 border-0 bg-transparent translate-y-0.5"
                ariaLabel="About this repository table and the P&ID sidebar"
              />
            </div>
            <p className="text-gray-500 max-w-lg text-xs leading-relaxed">
              Systematic repository for instrumentation and piping schematics with integrated analysis tools.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              className="flex items-center gap-2 px-4 py-2 rounded border border-outline-variant/30 text-gray-300 text-[10px] font-bold uppercase tracking-wider hover:bg-white/5 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              onClick={() => {
                void refetch()
              }}
              disabled={!projectId || isFetching}
              aria-label="Refresh statuses"
              title="Refresh statuses"
            >
              <span className="material-symbols-outlined text-base" aria-hidden>
                refresh
              </span>
              Refresh
            </button>
            <button
              type="button"
              className="flex items-center gap-2 px-5 py-2 rounded bg-primary text-surface font-bold text-xs uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all"
              onClick={() => setUploadOpen(true)}
              disabled={!projectId}
            >
              <span className="material-symbols-outlined text-lg" aria-hidden>
                add
              </span>
              Upload P&amp;ID
            </button>
            <button
              type="button"
              className="p-2 rounded border border-outline-variant/30 text-gray-400 hover:bg-white/5 transition-all"
              onClick={(e) => e.preventDefault()}
              aria-label="Filter"
              title="Filter"
            >
              <span className="material-symbols-outlined" aria-hidden>
                filter_list
              </span>
            </button>
          </div>
        </div>

        {/* Table Container */}
        <div className="@container bg-surface-container-low rounded-lg border border-outline-variant/15 overflow-hidden shadow-2xl flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container text-[10px] font-bold uppercase tracking-widest text-gray-500 border-b border-outline-variant/15">
                  <th className="px-8 py-4">P&amp;ID</th>
                  <th className="px-4 py-4">Tags</th>
                  <th className="px-4 py-4 text-center">Status</th>
                  <th className="px-4 py-4 text-center">Verification</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/5">
                {pnids.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-8 py-10 text-on-surface-variant text-sm">
                      No P&IDs found.
                    </td>
                  </tr>
                ) : (
                  pnids.map((pnid) => {
                    const rel = reliabilityFromStatus(pnid.status)
                    const isExpanded = expandedPnidIds.has(pnid.id)
                    const showFileCaption =
                      Boolean(pnid.sourceFilename) && pnid.name !== pnid.sourceFilename.trim()
                    return (
                      <Fragment key={pnid.id}>
                      <tr className="hover:bg-white/[0.02] transition-colors group">
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-outline-variant/20 text-gray-400 hover:text-primary hover:border-primary/40 transition-colors"
                              aria-expanded={isExpanded}
                              aria-label={isExpanded ? 'Hide details' : 'Show tags, description, and comment'}
                              onClick={() => togglePnidExpanded(pnid.id)}
                            >
                              <span className="material-symbols-outlined text-lg leading-none" aria-hidden>
                                {isExpanded ? 'expand_less' : 'expand_more'}
                              </span>
                            </button>
                            <span
                              className="material-symbols-outlined text-primary/40 group-hover:text-primary transition-colors shrink-0"
                              aria-hidden
                            >
                              description
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-gray-200 uppercase tracking-wide truncate">{pnid.name}</p>
                              {showFileCaption ? (
                                <p className="text-[10px] text-gray-500 mt-0.5 truncate" title={pnid.sourceFilename}>
                                  File: {pnid.sourceFilename}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-5 align-top">
                          {pnid.tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[11rem]">
                              {pnid.tags.map((tag, i) => (
                                <span
                                  key={`${pnid.id}-col-tag-${i}-${tag}`}
                                  className="inline-flex items-center rounded-full border border-outline-variant/25 bg-white/5 px-2 py-0.5 text-[9px] font-medium text-gray-300"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[10px] text-gray-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-5">
                          {(() => {
                            const isProcessed = rel.label === 'Processed'
                            const isProcessing = rel.label === 'Processing'
                            const isReviewRequired = rel.label === 'Review Req.'
                            const isFailed = rel.label === 'Failed'
                            const statusTone = isProcessed
                              ? 'text-[#22c55e] border-[#22c55e]/30 bg-[#22c55e]/10'
                              : isProcessing || isReviewRequired
                                ? 'text-orange-400 border-orange-400/30 bg-orange-400/10'
                                : isFailed
                                  ? 'text-red-400 border-red-400/30 bg-red-400/10'
                                : 'text-on-surface-variant border-white/5 bg-white/5'
                            return (
                          <div
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-widest ${statusTone}`}
                          >
                            <div
                              className={`h-1 w-1 rounded-full ${isProcessed ? 'bg-[#22c55e]' : isProcessing ? 'bg-orange-400' : isFailed ? 'bg-red-400' : rel.dotClass}`}
                            />
                            {rel.label}
                          </div>
                            )
                          })()}
                        </td>
                        <td className="px-4 py-5 text-center text-[10px] text-gray-300">
                          {pnid.verificationStatus?.trim() ? pnid.verificationStatus : '—'}
                        </td>
                        <td className="px-8 py-5 text-right">
                          <div className="flex items-center justify-end gap-3">
                            <Link
                              to={`/project/new-view/${projectId}/pid/${pnid.id}`}
                              className="inline-flex shrink-0 items-center gap-[clamp(0.375rem,0.2rem+0.5cqw,0.5rem)] whitespace-nowrap rounded-lg border border-primary/35 bg-primary/8 px-[clamp(0.75rem,0.35rem+2cqw,1.25rem)] py-[clamp(0.375rem,0.2rem+0.9cqw,0.625rem)] text-[clamp(0.8125rem,0.65rem+0.55cqw,1rem)] font-bold text-primary/90 shadow-[0_0_18px_-6px_rgba(174,198,255,0.2)] transition-all duration-200 hover:border-primary/70 hover:bg-primary hover:text-on-primary hover:shadow-[0_0_22px_-4px_rgba(174,198,255,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container-low"
                            >
                              <span
                                className="material-symbols-outlined leading-none text-[clamp(1.125rem,0.85rem+0.9cqw,1.375rem)]"
                                aria-hidden
                              >
                                dashboard
                              </span>
                              Open Workspace
                            </Link>
                            <div className="relative" ref={openMenuRowId === pnid.id ? menuRef : undefined}>
                              <button
                                type="button"
                                className="text-outline hover:text-white transition-colors"
                                aria-label="Row options"
                                aria-expanded={openMenuRowId === pnid.id}
                                aria-haspopup="true"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOpenMenuRowId((cur) => (cur === pnid.id ? null : pnid.id))
                                }}
                              >
                                <span className="material-symbols-outlined text-base leading-none" aria-hidden>
                                  more_vert
                                </span>
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr className="bg-white/[0.03] border-t border-outline-variant/10">
                          <td colSpan={5} className="px-8 py-4">
                            <div className="grid gap-4 sm:grid-cols-1 max-w-3xl">
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 mb-2">Tags</p>
                                {pnid.tags.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {pnid.tags.map((tag, i) => (
                                      <span
                                        key={`${pnid.id}-tag-${i}-${tag}`}
                                        className="inline-flex items-center rounded-full border border-outline-variant/20 bg-surface-container/80 px-2.5 py-0.5 text-[10px] font-medium text-gray-300"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-gray-500">—</p>
                                )}
                              </div>
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 mb-2">Description</p>
                                <p className="text-[11px] text-gray-300 whitespace-pre-wrap break-words">
                                  {pnid.description?.trim() ? pnid.description : '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 mb-2">Comment</p>
                                <p className="text-[11px] text-gray-300 whitespace-pre-wrap break-words">
                                  {pnid.comment?.trim() ? pnid.comment : '—'}
                                </p>
                              </div>
                              <div>
                                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500 mb-2">Verification status</p>
                                <p className="text-[11px] text-gray-300 whitespace-pre-wrap break-words">
                                  {pnid.verificationStatus?.trim() ? pnid.verificationStatus : '—'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                      </Fragment>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="px-8 py-4 bg-surface-container border-t border-outline-variant/10 flex items-center justify-between">
            <span className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.2em]">{total} entities</span>
          </div>
        </div>
      </div>

      {openMenuRowId && menuPopupRect && (() => {
        const openRow = pnids.find((p) => p.id === openMenuRowId) as PnidRow | undefined
        if (!openRow) return null
        const openRowStatus = openRow.status.trim().toLowerCase()
        const isRetryable = openRowStatus === 'failed' || openRowStatus === 'error' || openRowStatus === 'errored'

        return createPortal(
          <div
            ref={menuPopupRef}
            className="min-w-[120px] bg-surface-container-highest/90 backdrop-blur-md border border-outline-variant/15 rounded-lg shadow-2xl p-2 flex flex-col gap-1"
            role="menu"
            style={{
              position: 'fixed',
              top: menuPopupRect.top,
              left: menuPopupRect.left,
              zIndex: 1050,
            }}
          >
            <button
              type="button"
              className="w-full px-3 py-2 text-left text-[11px] font-bold text-outline rounded hover:bg-surface-container-highest/30 transition-colors"
              role="menuitem"
              onClick={() => {
                setEditRow(openRow)
                setOpenMenuRowId(null)
              }}
            >
              Edit
            </button>
            {isRetryable && (
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-[11px] font-bold text-outline rounded hover:bg-surface-container-highest/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                role="menuitem"
                disabled={retryFailedRun.isPending}
                onClick={() => {
                  retryFailedRun.mutate(openRow.id)
                  setOpenMenuRowId(null)
                }}
              >
                {retryFailedRun.isPending ? 'Retrying...' : 'Retry'}
              </button>
            )}
            <button
              type="button"
              className="w-full px-3 py-2 text-left text-[11px] font-bold text-outline rounded hover:bg-surface-container-highest/30 transition-colors"
              role="menuitem"
              onClick={() => {
                setDeleteConfirmRow(openRow)
                setOpenMenuRowId(null)
              }}
            >
              Delete
            </button>
          </div>,
          document.body
        )
      })()}

      {editRow && projectId && (
        <EditPnidModal
          projectId={projectId}
          pnidId={editRow.id}
          initialPnidName={editRow.pnidName}
          initialTags={editRow.tags}
          initialDescription={editRow.description ?? ''}
          initialComment={editRow.comment ?? ''}
          initialVerificationStatus={editRow.verificationStatus ?? ''}
          onClose={() => setEditRow(null)}
          onSubmit={async (payload) => {
            await updatePnid.mutateAsync({
              pnidId: editRow.id,
              body: payload,
            })
          }}
        />
      )}

      {deleteConfirmRow && projectId && (
        <div
          className="fixed inset-0 z-1100 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteConfirmRow(null)}
        >
          <div
            className="bg-surface-container-highest rounded-xl border border-outline-variant/15 shadow-2xl w-full max-w-[420px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-outline-variant/15 flex justify-between items-center">
              <h2 className="font-headline font-bold text-on-surface">Delete P&amp;ID?</h2>
              <button
                type="button"
                className="text-on-surface-variant hover:text-white text-2xl leading-none"
                onClick={() => setDeleteConfirmRow(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="px-6 py-4 text-on-surface-variant text-sm">
              &quot;{deleteConfirmRow.name}&quot; will be permanently deleted.
            </div>
            <div className="px-6 py-4 flex justify-end gap-3 border-t border-outline-variant/15">
              <button
                type="button"
                className="px-4 py-2 rounded border border-outline-variant/15 text-on-surface-variant hover:bg-surface-container-highest/50"
                onClick={() => setDeleteConfirmRow(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="px-4 py-2 rounded bg-error text-on-surface hover:brightness-110"
                onClick={async () => {
                  try {
                    await deletePnid.mutateAsync(deleteConfirmRow.id)
                    setDeleteConfirmRow(null)
                    setToast('P&ID deleted.')
                  } catch (err) {
                    const msg = (err as ApiError)?.message ?? 'Delete failed'
                    setToast(msg)
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {uploadOpen && projectId && (
        <UploadPidDrawer
          onClose={() => setUploadOpen(false)}
          onUpload={async (formData) => {
            await createPnids.mutateAsync(formData)
          }}
          onSuccess={() => {
            setUploadOpen(false)
            setToast('P&ID uploaded.')
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-8 right-8 z-40">
          <Toast message={toast} onDismiss={() => setToast(null)} />
        </div>
      )}
    </div>
  )
}

