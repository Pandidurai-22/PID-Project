import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useParams, Link } from 'react-router-dom'
import { SearchFilterBar } from '../components/SearchFilterBar'
import { DataTable } from '../components/DataTable'
import { UploadPidDrawer } from '../components/UploadPidDrawer'
import { EditPnidModal, type EditPnidSubmitPayload } from '../components/EditPnidModal'
import { Toast } from '../components/Toast'
import { StatusBadge } from '../components/StatusBadge'
import { useProject } from '../api/hooks/useProjects'
import { usePnidsList, useCreatePnids, useUpdatePnid, useDeletePnid } from '../api/hooks/usePnids'
import type { PnidRow } from '../api/mappers/pnids'
import type { ApiError } from '../api/client'
import styles from './ProjectPidList.module.css'

export function ProjectPidList() {
  const { projectId } = useParams<{ projectId: string }>()
  const [search, setSearch] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [editRow, setEditRow] = useState<PnidRow | null>(null)
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null)
  const [menuPopupRect, setMenuPopupRect] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const [deleteConfirmRow, setDeleteConfirmRow] = useState<PnidRow | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuPopupRef = useRef<HTMLDivElement>(null)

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

  const { data: project } = useProject(projectId)
  const { rows, isLoading, isError, error } = usePnidsList(projectId)
  const createPnids = useCreatePnids(projectId ?? '')
  const updatePnid = useUpdatePnid(projectId ?? '')
  const deletePnid = useDeletePnid(projectId ?? '')

  const pids = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter((p) => {
      const hay = [
        p.name,
        p.sourceFilename,
        ...p.tags,
        p.description ?? '',
        p.comment ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [rows, search])

  const handleUpload = async (formData: FormData) => {
    await createPnids.mutateAsync(formData)
  }

  const handleEditSubmit = async (payload: EditPnidSubmitPayload) => {
    if (!editRow) return
    await updatePnid.mutateAsync({
      pnidId: editRow.id,
      body: payload,
    })
    setEditRow(null)
    setToast('P&ID updated.')
  }

  const handleDeleteClick = (row: PnidRow) => {
    setOpenMenuRowId(null)
    setDeleteConfirmRow(row)
  }

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmRow) return
    try {
      await deletePnid.mutateAsync(deleteConfirmRow.id)
      setDeleteConfirmRow(null)
      setToast('P&ID deleted.')
    } catch (err) {
      setToast((err as ApiError)?.message ?? 'Delete failed')
    }
  }

  const projectName = project?.name ?? `Project ${projectId ?? '—'}`

  return (
    <div className={styles.page}>
      <div className={styles.contextHeader}>
        <h1 className={styles.title}>P&ID List — {projectName}</h1>
      </div>
      <div className={styles.actionBar}>
        <Link to={`/projects/${projectId}/analysis`} className={styles.analysisBtn}>
          Analysis
        </Link>
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          placeholder="Search by P&ID name or tag"
        />
        <button
          type="button"
          className={styles.uploadBtn}
          onClick={() => setUploadOpen(true)}
          disabled={!projectId}
        >
          Upload P&ID
        </button>
      </div>
      <div className={styles.tableWrap}>
        {isLoading && <p className={styles.loading}>Loading P&IDs…</p>}
        {isError && (
          <p className={styles.error}>
            {(error as ApiError)?.message ?? 'Failed to load P&IDs'}
          </p>
        )}
        {!projectId && (
          <p className={styles.error}>Project not found.</p>
        )}
        {!isLoading && !isError && projectId && (
          <DataTable
            columns={[
              { key: 'name', label: 'P&ID name' },
              { key: 'revision', label: 'Revision' },
              { key: 'uploadDate', label: 'Upload date' },
              { key: 'status', label: 'Status' },
              { key: 'verificationStatus', label: 'Verification' },
              { key: 'lastAnalyzed', label: 'Last analyzed' },
              { key: 'actions', label: 'Actions' },
            ]}
            rows={pids}
            emptyMessage="No P&IDs in this project."
            emptyAction={
              <button type="button" className={styles.emptyCta} onClick={() => setUploadOpen(true)}>
                Upload your first P&ID
              </button>
            }
            renderCell={(row, key) => {
              const r = row as PnidRow
              if (key === 'actions') {
                return (
                  <span className={styles.actionGroup}>
                    <Link to={`/projects/${projectId}/pid/${r.id}`} className={styles.link}>
                      Open workspace
                    </Link>
                    <div
                      className={styles.menuWrap}
                      ref={openMenuRowId === r.id ? menuRef : undefined}
                    >
                      <button
                        type="button"
                        className={styles.menuBtn}
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenMenuRowId((id) => (id === r.id ? null : r.id))
                        }}
                        aria-label="Row options"
                        aria-expanded={openMenuRowId === r.id}
                        aria-haspopup="true"
                      >
                        ⋮
                      </button>
                    </div>
                  </span>
                )
              }
              if (key === 'status') {
                const variant =
                  r.status === 'ready' || r.status === 'Ready'
                    ? 'success'
                    : r.status === 'processing' || r.status === 'Processing'
                      ? 'default'
                      : 'warning'
                return <StatusBadge status={r.status} variant={variant} />
              }
              if (key === 'verificationStatus') {
                return r.verificationStatus || '—'
              }
              return undefined
            }}
          />
        )}
      </div>
      {openMenuRowId &&
        menuPopupRect &&
        (() => {
          const openRow = pids.find((p) => p.id === openMenuRowId) as PnidRow | undefined
          if (!openRow) return null
          return createPortal(
            <div
              ref={menuPopupRef}
              className={styles.dropdownPopup}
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
                className={styles.dropdownItem}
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
                className={styles.dropdownItem}
                role="menuitem"
                onClick={() => handleDeleteClick(openRow)}
              >
                Delete
              </button>
            </div>,
            document.body
          )
        })()}
      {uploadOpen && projectId && (
        <UploadPidDrawer
          onClose={() => setUploadOpen(false)}
          onUpload={handleUpload}
          onSuccess={() => {
            setUploadOpen(false)
            setToast('P&ID uploaded.')
          }}
        />
      )}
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
          onSubmit={handleEditSubmit}
        />
      )}
      {deleteConfirmRow && (
        <div
          className={styles.confirmOverlay}
          onClick={() => setDeleteConfirmRow(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className={styles.confirmModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.confirmHeader}>
              <h2 id="delete-confirm-title" className={styles.confirmTitle}>
                Delete P&ID?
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
              &quot;{deleteConfirmRow.name}&quot; will be permanently deleted. This cannot be undone.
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
    </div>
  )
}
