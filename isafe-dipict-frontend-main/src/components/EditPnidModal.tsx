import { useState, useEffect, useMemo } from 'react'
import { env } from '../config/env'
import { useDisplayImageUrl } from '../api/useDisplayImageUrl'
import { usePnidDetail } from '../api/hooks/usePnids'
import modalStyles from './CreateProjectModal.module.css'
import layoutStyles from './EditPnidModal.module.css'

export type EditPnidSubmitPayload = {
  pnidName?: string | null
  tags?: string[]
  description?: string | null
  comment?: string | null
  status?: string | null
  verification_status?: string | null
}

type EditPnidModalProps = {
  projectId: string
  pnidId: string
  initialPnidName: string
  initialTags: string[]
  initialDescription: string
  initialComment: string
  initialVerificationStatus: string
  onClose: () => void
  onSubmit: (payload: EditPnidSubmitPayload) => Promise<void>
}

function tagsToInputValue(tags: string[]): string {
  return tags.join(', ')
}

function toAbsoluteImageUrl(base: string, path: string): string {
  if (path.startsWith('http')) return path
  const baseNorm = base.replace(/\/$/, '')
  const pathNorm = path.startsWith('/') ? path : `/${path}`
  return `${baseNorm}${pathNorm}`
}

export function EditPnidModal({
  projectId,
  pnidId,
  initialPnidName,
  initialTags,
  initialDescription,
  initialComment,
  initialVerificationStatus,
  onClose,
  onSubmit,
}: EditPnidModalProps) {
  const [pnidName, setPnidName] = useState(initialPnidName)
  const [tagsRaw, setTagsRaw] = useState(() => tagsToInputValue(initialTags))
  const [description, setDescription] = useState(initialDescription)
  const [comment, setComment] = useState(initialComment)
  const [verificationStatus, setVerificationStatus] = useState(initialVerificationStatus)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const detailQuery = usePnidDetail(projectId, pnidId)

  const imageSrc = useMemo(() => {
    const d = detailQuery.data
    const raw = d?.normalizedImage ?? d?.imageUrl ?? null
    if (!raw || typeof raw !== 'string') return null
    return toAbsoluteImageUrl(env.apiBaseUrl, raw)
  }, [detailQuery.data])
  const displayImageSrc = useDisplayImageUrl(imageSrc)

  const initialTagsKey = useMemo(() => initialTags.join('\u0001'), [initialTags])

  useEffect(() => {
    setPnidName(initialPnidName)
    setTagsRaw(tagsToInputValue(initialTags))
    setDescription(initialDescription)
    setComment(initialComment)
    setVerificationStatus(initialVerificationStatus)
  }, [
    initialComment,
    initialDescription,
    initialPnidName,
    initialTagsKey,
    initialVerificationStatus,
    pnidId,
  ])

  const verificationOptions = useMemo(() => {
    const base = ['', 'pending', 'verified', 'rejected', 'needs_review']
    const current = initialVerificationStatus.trim()
    if (!current || base.includes(current)) return base
    return [...base, current]
  }, [initialVerificationStatus])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const nameTrim = pnidName.trim()
      const tagParts = tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      const descTrim = description.trim()
      const commentTrim = comment.trim()
      const verificationTrim = verificationStatus.trim()
      const payload: EditPnidSubmitPayload = {}
      if (nameTrim !== initialPnidName.trim()) payload.pnidName = nameTrim.length > 0 ? nameTrim : null
      if (tagsToInputValue(tagParts) !== tagsToInputValue(initialTags)) payload.tags = tagParts
      if (descTrim !== initialDescription.trim()) payload.description = descTrim.length > 0 ? descTrim : null
      if (commentTrim !== initialComment.trim()) payload.comment = commentTrim.length > 0 ? commentTrim : null
      if (verificationTrim !== initialVerificationStatus.trim()) {
        payload.verification_status = verificationTrim.length > 0 ? verificationTrim : null
      }
      if (Object.keys(payload).length === 0) {
        onClose()
        return
      }
      await onSubmit(payload)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update P&ID')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={modalStyles.overlay} onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`${modalStyles.modal} ${layoutStyles.modalWide}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={modalStyles.header}>
          <h2 className={modalStyles.title}>Edit P&amp;ID</h2>
          <button type="button" className={modalStyles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className={layoutStyles.splitBody}>
          <div className={layoutStyles.formSide}>
            <form onSubmit={handleSubmit} className={modalStyles.form}>
              <div className={modalStyles.formScrollable}>
                <label className={modalStyles.label} htmlFor={`edit-pnid-name-${pnidId}`}>
                  Display name
                </label>
                <input
                  id={`edit-pnid-name-${pnidId}`}
                  type="text"
                  className={modalStyles.input}
                  value={pnidName}
                  onChange={(e) => setPnidName(e.target.value)}
                  placeholder="Optional; falls back to file name when empty"
                  autoComplete="off"
                />

                <label className={modalStyles.label} htmlFor={`edit-pnid-tags-${pnidId}`}>
                  Tags
                </label>
                <input
                  id={`edit-pnid-tags-${pnidId}`}
                  type="text"
                  className={modalStyles.input}
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="Comma-separated, e.g. area-12, revision-a"
                  autoComplete="off"
                />

                <label className={modalStyles.label} htmlFor={`edit-pnid-desc-${pnidId}`}>
                  Description
                </label>
                <textarea
                  id={`edit-pnid-desc-${pnidId}`}
                  className={modalStyles.textarea}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional"
                  rows={3}
                />

                <label className={modalStyles.label} htmlFor={`edit-pnid-comment-${pnidId}`}>
                  Comment
                </label>
                <textarea
                  id={`edit-pnid-comment-${pnidId}`}
                  className={modalStyles.textarea}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional"
                  rows={2}
                />
                <label className={modalStyles.label} htmlFor={`edit-pnid-verification-${pnidId}`}>
                  Verification status
                </label>
                <select
                  id={`edit-pnid-verification-${pnidId}`}
                  className={modalStyles.input}
                  value={verificationStatus}
                  onChange={(e) => setVerificationStatus(e.target.value)}
                >
                  {verificationOptions.map((opt) => (
                    <option key={opt || '__empty'} value={opt}>
                      {opt || 'Optional'}
                    </option>
                  ))}
                </select>

                {error && <p className={modalStyles.error}>{error}</p>}
              </div>
              <div className={modalStyles.actions}>
                <button type="button" className={modalStyles.cancel} onClick={onClose} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className={modalStyles.submit} disabled={submitting}>
                  {submitting ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
          <aside className={layoutStyles.previewSide} aria-label="P&amp;ID preview">
            <p className={layoutStyles.previewHeading}>Drawing</p>
            <div className={layoutStyles.previewFrame}>
              {detailQuery.isFetching && !imageSrc ? (
                <div className={layoutStyles.previewSpinner} role="status" aria-label="Loading preview" />
              ) : null}
              {detailQuery.isError ? (
                <p className={layoutStyles.previewMessage}>Could not load preview.</p>
              ) : null}
              {displayImageSrc ? (
                <img
                  src={displayImageSrc}
                  alt={`P&amp;ID ${pnidId}`}
                  className={layoutStyles.previewImage}
                />
              ) : null}
              {!detailQuery.isFetching && !detailQuery.isError && !imageSrc ? (
                <p className={layoutStyles.previewMessage}>No image available for this P&amp;ID.</p>
              ) : null}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
