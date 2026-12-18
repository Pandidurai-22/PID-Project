import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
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
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    setModalOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('create')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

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
    <main className={styles.institute}>
      <header className={styles.instituteHead}>
        <div>
          <p className={styles.kicker}>Department of Chemical Engineering</p>
          <h1 className={styles.instituteTitle}>Projects</h1>
          <p className={styles.instituteLead}>Records, drawings, and checks for each study.</p>
        </div>

        <div className={styles.tools}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects"
            className={styles.search}
            aria-label="Search projects"
          />
          <button type="button" className={styles.create} onClick={() => setModalOpen(true)}>
            <span className="material-symbols-outlined" aria-hidden>
              add
            </span>
            New project
          </button>
        </div>
      </header>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Projects</p>
          <h3 className={styles.statValue}>{projects.length}</h3>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>P&amp;IDs</p>
          <h3 className={styles.statValue}>{totalPidCount}</h3>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>With drawings</p>
          <h3 className={styles.statValue}>{projectsWithPidCount}</h3>
        </div>
        <div className={styles.stat}>
          <p className={styles.statLabel}>Need a drawing</p>
          <h3 className={styles.statValue}>{projectsWithoutPidCount}</h3>
        </div>
      </div>

      <div className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Client / Site</th>
                <th>Owner</th>
                <th>Updated</th>
                <th className={styles.center}>P&amp;IDs</th>
                <th className={styles.right}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Loading projects…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    {(error as ApiError)?.message ?? 'Failed to load projects'}
                  </td>
                </tr>
              ) : projects.length > 0 ? (
                projects.map((r) => (
                  <tr key={r.id}>
                    <td className={styles.projectName}>{r.name}</td>
                    <td>{r.client}</td>
                    <td>{r.owner}</td>
                    <td>{r.updated}</td>
                    <td className={styles.center}>
                      <span className={styles.count}>{r.pidCount}</span>
                    </td>
                    <td className={styles.right}>
                      <div className={styles.actions}>
                        <Link to={`/project/new-view/${r.id}`} className={styles.openBtn}>
                          Open
                        </Link>
                        <div ref={openMenuRowId === r.id ? menuRef : undefined}>
                          <button
                            type="button"
                            className={styles.menuBtn}
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuRowId((id) => (id === r.id ? null : r.id))
                            }}
                            aria-label="Project row options"
                            aria-expanded={openMenuRowId === r.id}
                            aria-haspopup="true"
                          >
                            <span className="material-symbols-outlined" aria-hidden>
                              more_vert
                            </span>
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    No projects yet.{' '}
                    <button type="button" className={styles.textBtn} onClick={() => setModalOpen(true)}>
                      Create the first project
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFoot}>
          <span>
            {projects.length} project{projects.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>
      {openMenuRowId &&
        menuPopupRect &&
        (() => {
          const openRow = projects.find((p) => p.id === openMenuRowId) as ProjectRow | undefined
          if (!openRow) return null
          return createPortal(
            <div
              ref={menuPopupRef}
              className={styles.menu}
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
