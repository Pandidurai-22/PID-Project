import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { CreateProjectModal } from '../components/CreateProjectModal'
import { EditProjectModal } from '../components/EditProjectModal'
import { Toast } from '../components/Toast'
import { useProjectsList, useCreateProject, useUpdateProject, useDeleteProject } from '../api/hooks/useProjects'
import type { ProjectRow } from '../api/mappers/projects'
import type { ApiError } from '../api/client'
import styles from './Projects.module.css'

export function Projects() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editRow, setEditRow] = useState<ProjectRow | null>(null)
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null)
  const [menuPopupRect, setMenuPopupRect] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const [deleteConfirmRow, setDeleteConfirmRow] = useState<ProjectRow | null>(null)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuPopupRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (openMenuRowId === null) {
      setMenuPopupRect(null)
      return
    }
    const measure = () => {
      const el = menuRef.current
      if (el) {
        const rect = el.getBoundingClientRect()
        setMenuPopupRect({
          top: rect.bottom,
          left: rect.right - 120,
          width: rect.width,
        })
      }
    }
    const t = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(t)
  }, [openMenuRowId])

  useEffect(() => {
    if (openMenuRowId === null) return
    const close = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuRef.current?.contains(target) || menuPopupRef.current?.contains(target)) return
      setOpenMenuRowId(null)
    }
    const id = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(id)
      document.removeEventListener('click', close)
    }
  }, [openMenuRowId])

  const { rows, isLoading, isError, error } = useProjectsList()
  const createProject = useCreateProject()
  const updateProject = useUpdateProject()
  const deleteProject = useDeleteProject()

  const projects = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.client.toLowerCase().includes(q) ||
        p.owner.toLowerCase().includes(q)
    )
  }, [rows, search])

  const totalPidCount = projects.reduce((acc, p) => acc + (typeof p.pidCount === 'number' ? p.pidCount : 0), 0)
  const projectsWithPidCount = projects.filter((p) => p.pidCount > 0).length
  const projectsWithoutPidCount = Math.max(0, projects.length - projectsWithPidCount)

  const handleCreateSubmit = async (payload: { name: string; description?: string | null }) => {
    await createProject.mutateAsync(payload)
    setToast('Project created.')
  }

  const handleEditSubmit = async (payload: {
    name?: string | null
    description?: string | null
    status?: string | null
    verification_status?: string | null
  }) => {
    if (!editRow) return
    await updateProject.mutateAsync({ projectId: editRow.id, body: payload })
    setEditRow(null)
    setToast('Project updated.')
  }

  const handleDeleteClick = (row: ProjectRow) => {
    setOpenMenuRowId(null)
    setDeleteConfirmRow(row)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmRow) return
    try {
      await deleteProject.mutateAsync(deleteConfirmRow.id)
      setDeleteConfirmRow(null)
      setToast('Project deleted.')
    } catch (err) {
      const msg = (err as ApiError).message ?? 'Delete failed'
      setToast(msg)
    }
  }

  return (
    <main className="pt-24 pb-12 px-8 w-full max-w-none min-h-[calc(100vh-64px)] flex flex-col">
      <header className="mb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-4xl font-extrabold font-headline tracking-tight text-on-surface mb-2">Projects</h1>
            <p className="text-on-surface-variant font-body">Manage and monitor your engineering asset lifecycle analysis.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full md:w-80">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-sm" aria-hidden>
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects"
                className="w-full bg-surface-container-highest/50 border-none rounded-lg py-2.5 pl-10 pr-4 text-sm focus:ring-1 focus:ring-primary/40 placeholder:text-outline transition-all"
                aria-label="Search projects"
              />
            </div>

            <button
              type="button"
              className="flex items-center gap-2 bg-gradient-to-br from-primary to-primary-container text-on-primary px-5 py-2.5 rounded-lg font-bold text-sm shadow-lg shadow-primary/10 active:scale-95 transition-all"
              onClick={() => setModalOpen(true)}
            >
              <span className="material-symbols-outlined text-lg" aria-hidden>
                add
              </span>
              Create New Project
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-surface-container-low p-6 rounded-lg border border-outline-variant/10">
          <p className="text-label-sm uppercase tracking-wider text-outline mb-1 font-bold text-[10px]">Active Assets</p>
          <h3 className="text-2xl font-headline font-bold text-on-surface">{projects.length}</h3>
        </div>
        <div className="bg-surface-container-low p-6 rounded-lg border border-outline-variant/10">
          <p className="text-label-sm uppercase tracking-wider text-outline mb-1 font-bold text-[10px]">P&amp;IDs Total</p>
          <h3 className="text-2xl font-headline font-bold text-on-surface">{totalPidCount}</h3>
        </div>
        <div className="bg-surface-container-low p-6 rounded-lg border border-outline-variant/10">
          <p className="text-label-sm uppercase tracking-wider text-outline mb-1 font-bold text-[10px]">Projects With P&amp;IDs</p>
          <h3 className="text-2xl font-headline font-bold text-on-surface">{projectsWithPidCount}</h3>
        </div>
        <div className="bg-surface-container-low p-6 rounded-lg border border-outline-variant/10">
          <p className="text-label-sm uppercase tracking-wider text-outline mb-1 font-bold text-[10px]">Projects Without P&amp;IDs</p>
          <h3 className="text-2xl font-headline font-bold text-on-surface">{projectsWithoutPidCount}</h3>
        </div>
      </div>

      <div className="@container bg-surface-container-low rounded-lg border border-outline-variant/15 overflow-hidden shadow-2xl flex-1 min-h-0 flex flex-col">
        <div className="overflow-x-auto overflow-y-auto flex-1 min-h-0">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-surface-container-high z-10">
              <tr>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10">Name</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10">Client / Site</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10">Owner</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10">Last Updated</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10 text-center">P&amp;ID Count</th>
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-widest text-outline border-b border-outline-variant/10 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-outline-variant/5">
              {isLoading ? (
                Array.from({ length: 6 }, (_, idx) => (
                  <tr key={idx} className="opacity-50 animate-pulse">
                    <td className="px-6 py-5">
                      <div className="h-4 w-[280px] bg-surface-container-highest/50 rounded" />
                    </td>
                    <td className="px-6 py-5">
                      <div className="h-4 w-[180px] bg-surface-container-highest/50 rounded" />
                    </td>
                    <td className="px-6 py-5">
                      <div className="h-4 w-[140px] bg-surface-container-highest/50 rounded" />
                    </td>
                    <td className="px-6 py-5">
                      <div className="h-4 w-[120px] bg-surface-container-highest/50 rounded" />
                    </td>
                    <td className="px-6 py-5">
                      <div className="h-6 w-[70px] bg-surface-container-highest/50 rounded mx-auto" />
                    </td>
                    <td className="px-6 py-5">
                      <div className="h-4 w-[120px] bg-surface-container-highest/50 rounded ml-auto" />
                    </td>
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-on-surface-variant text-sm">
                    {(error as ApiError)?.message ?? 'Failed to load projects'}
                  </td>
                </tr>
              ) : projects.length > 0 ? (
                projects.map((r, idx) => {
                  const dotBg = idx % 2 === 0 ? 'bg-tertiary shadow-[0_0_8px_#ffb960]' : 'bg-primary-container shadow-[0_0_8px_#5d8ef1]'
                  const dotShadow = idx % 2 === 0 ? 'shadow-[0_0_8px_rgba(255,185,96,0.6)]' : ''
                  return (
                    <tr key={r.id} className="hover:bg-surface-container-highest/30 transition-colors group">
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div className={`w-1.5 h-1.5 rounded-full ${dotBg} ${dotShadow}`} />
                          <div>
                            <div className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">{r.name}</div>
                            <div className="text-[11px] text-on-surface-variant">{r.client}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-sm text-on-surface-variant">{r.client}</td>
                      <td className="px-6 py-5 text-sm text-on-surface-variant">{r.owner}</td>
                    <td className="px-6 py-5 text-sm text-on-surface-variant font-mono">{r.updated}</td>
                      <td className="px-6 py-5 text-center">
                        <span className="px-2.5 py-1 rounded bg-surface-container-highest text-[11px] font-bold text-outline">{r.pidCount}</span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <Link
                            to={`/project/new-view/${r.id}`}
                            className="inline-flex shrink-0 items-center gap-[clamp(0.375rem,0.2rem+0.5cqw,0.5rem)] whitespace-nowrap rounded-lg border border-primary/35 bg-primary/8 px-[clamp(0.75rem,0.35rem+2cqw,1.25rem)] py-[clamp(0.375rem,0.2rem+0.9cqw,0.625rem)] text-[clamp(0.8125rem,0.65rem+0.55cqw,1rem)] font-bold text-primary/90 shadow-[0_0_18px_-6px_rgba(174,198,255,0.2)] transition-all duration-200 hover:border-primary/70 hover:bg-primary hover:text-on-primary hover:shadow-[0_0_22px_-4px_rgba(174,198,255,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container-low"
                          >
                            <span className="material-symbols-outlined text-[clamp(1.125rem,0.85rem+0.9cqw,1.375rem)] leading-none" aria-hidden>
                              dashboard
                            </span>
                            Open Workspace
                          </Link>
                          <div className="relative" ref={openMenuRowId === r.id ? menuRef : undefined}>
                            <button
                              type="button"
                              className="text-outline hover:text-on-surface"
                              onClick={(e) => {
                                e.stopPropagation()
                                setOpenMenuRowId((id) => (id === r.id ? null : r.id))
                              }}
                              aria-label="Project row options"
                              aria-expanded={openMenuRowId === r.id}
                              aria-haspopup="true"
                            >
                              <span className="material-symbols-outlined text-base leading-none" aria-hidden>
                                more_vert
                              </span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-on-surface-variant text-sm">
                    No projects yet.{' '}
                    <button type="button" className="text-primary font-bold hover:text-white transition-colors" onClick={() => setModalOpen(true)}>
                      Create your first project
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-surface-container p-4 flex items-center justify-between border-t border-outline-variant/10">
          <span className="text-[11px] text-outline">{projects.length} projects</span>
        </div>
      </div>
      <div className="fixed bottom-8 right-8 z-40 group">
        <div className="absolute bottom-16 right-0 w-64 p-4 bg-surface-bright/90 backdrop-blur-md rounded-lg shadow-2xl border-l-4 border-primary opacity-0 group-hover:opacity-100 transition-all pointer-events-none translate-y-2 group-hover:translate-y-0">
          <p className="text-xs text-on-surface">Need help organizing your projects? Use labels to categorize by unit or site.</p>
        </div>
        <button className="w-12 h-12 rounded-full bg-surface-container-highest text-primary flex items-center justify-center shadow-lg border border-outline-variant/20 hover:bg-primary hover:text-on-primary transition-all">
          <span className="material-symbols-outlined" aria-hidden>
            help_center
          </span>
        </button>
      </div>
      {openMenuRowId &&
        menuPopupRect &&
        (() => {
          const openRow = projects.find((p) => p.id === openMenuRowId) as ProjectRow | undefined
          if (!openRow) return null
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
                  setOpenMenuRowId(null)
                  navigate(`/projects/${openRow.id}/pid`)
                }}
              >
                Open
              </button>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-[11px] font-bold text-outline rounded hover:bg-surface-container-highest/30 transition-colors"
                role="menuitem"
                onClick={() => {
                  setOpenMenuRowId(null)
                  navigate(`/projects/${openRow.id}/analysis`)
                }}
              >
                Analysis
              </button>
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
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-[11px] font-bold text-outline rounded hover:bg-surface-container-highest/30 transition-colors"
                role="menuitem"
                onClick={() => handleDeleteClick(openRow)}
              >
                Delete
              </button>
            </div>,
            document.body
          )
        })()}
      {modalOpen && (
        <CreateProjectModal
          onClose={() => setModalOpen(false)}
          onSubmit={handleCreateSubmit}
        />
      )}
      {editRow && (
        <EditProjectModal
          projectId={editRow.id}
          initialName={editRow.name}
          initialDescription={editRow.client === '—' ? '' : editRow.client}
          initialVerificationStatus={editRow.verificationStatus}
          onClose={() => setEditRow(null)}
          onSubmit={handleEditSubmit}
        />
      )}
      {deleteConfirmRow && (
        <div
          className={styles.confirmOverlay}
          onClick={() => setDeleteConfirmRow(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-project-confirm-title"
        >
          <div className={styles.confirmModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.confirmHeader}>
              <h2 id="delete-project-confirm-title" className={styles.confirmTitle}>
                Delete project?
              </h2>
              <button
                type="button"
                className={styles.confirmClose}
                onClick={() => setDeleteConfirmRow(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p className={styles.confirmBody}>
              &quot;{deleteConfirmRow.name}&quot; will be permanently deleted. This cannot be
              undone.
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.confirmCancel}
                onClick={() => setDeleteConfirmRow(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmDanger}
                onClick={handleDeleteConfirm}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className={styles.toastWrap}>
          <Toast message={toast} onDismiss={() => setToast(null)} />
        </div>
      )}
    </main>
  )
}
