import { useState, useEffect, useMemo } from 'react'
import styles from './CreateProjectModal.module.css'

type EditProjectModalProps = {
  projectId: string
  initialName: string
  initialDescription: string
  initialVerificationStatus: string
  onClose: () => void
  onSubmit: (payload: {
    name?: string | null
    description?: string | null
    status?: string | null
    verification_status?: string | null
  }) => Promise<void>
}

export function EditProjectModal({
  projectId,
  initialName,
  initialDescription,
  initialVerificationStatus,
  onClose,
  onSubmit,
}: EditProjectModalProps) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [verificationStatus, setVerificationStatus] = useState(initialVerificationStatus)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setName(initialName)
    setDescription(initialDescription)
    setVerificationStatus(initialVerificationStatus)
  }, [projectId, initialDescription, initialName, initialVerificationStatus])

  const verificationOptions = useMemo(() => {
    const base = ['', 'pending', 'verified', 'rejected', 'needs_review']
    const current = initialVerificationStatus.trim()
    if (!current || base.includes(current)) return base
    return [...base, current]
  }, [initialVerificationStatus])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nameTrim = name.trim()
    if (!nameTrim) return
    setError(null)
    setSubmitting(true)
    try {
      const descriptionTrim = description.trim()
      const verificationTrim = verificationStatus.trim()
      const payload: {
        name?: string | null
        description?: string | null
        status?: string | null
        verification_status?: string | null
      } = {}
      if (nameTrim !== initialName.trim()) payload.name = nameTrim
      if (descriptionTrim !== initialDescription.trim()) payload.description = descriptionTrim || null
      if (verificationTrim !== initialVerificationStatus.trim()) {
        payload.verification_status = verificationTrim || null
      }
      if (Object.keys(payload).length === 0) {
        onClose()
        return
      }
      await onSubmit(payload)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h2 className={styles.title}>Edit Project</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.label} htmlFor={`edit-project-name-${projectId}`}>
            Project Name <span className={styles.required}>*</span>
          </label>
          <input
            id={`edit-project-name-${projectId}`}
            type="text"
            className={styles.input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Project name"
          />
          <label className={styles.label} htmlFor={`edit-project-description-${projectId}`}>
            Description
          </label>
          <textarea
            id={`edit-project-description-${projectId}`}
            className={styles.textarea}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            rows={3}
          />
          <label className={styles.label} htmlFor={`edit-project-verification-${projectId}`}>
            Verification status
          </label>
          <select
            id={`edit-project-verification-${projectId}`}
            className={styles.input}
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value)}
          >
            {verificationOptions.map((opt) => (
              <option key={opt || '__empty'} value={opt}>
                {opt || 'Optional'}
              </option>
            ))}
          </select>
          {error && <p className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.cancel} onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={styles.submit} disabled={submitting}>
              {submitting ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
