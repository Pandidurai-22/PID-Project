import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { pdfToPngFiles } from '../utils/pdfToPngFiles'
import styles from './UploadPidDrawer.module.css'

type UploadPidDrawerProps = {
  onClose: () => void
  onUpload: (formData: FormData) => Promise<void>
  onSuccess: () => void
}

type UploadItem = {
  id: string
  file: File
  previewUrl: string
  pnidName: string
  tagsRaw: string
  description: string
  comment: string
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/tiff'])
const MAX_SIZE_MB = 50

function isAllowedRasterImage(file: File): boolean {
  if (ALLOWED_IMAGE_TYPES.has(file.type)) return true
  return /\.(png|jpe?g|tiff?)$/i.test(file.name.trim())
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().trim().endsWith('.pdf')
}

function validateFileForPicker(file: File): string | null {
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return `File too large. Max ${MAX_SIZE_MB} MB each.`
  }
  if (isAllowedRasterImage(file) || isPdfFile(file)) return null
  return 'Only images (PNG, JPG, TIFF) or PDF are allowed. Other types are rejected.'
}

function appendUploadMetadata(
  formData: FormData,
  meta: { pnidName: string; tagsRaw: string; description: string; comment: string }
) {
  const pnidName = meta.pnidName.trim()
  if (pnidName) formData.append('pnidName', pnidName)

  const tagParts = meta.tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
  if (tagParts.length > 0) {
    formData.append('tags', JSON.stringify(tagParts))
  }

  const description = meta.description.trim()
  if (description) formData.append('description', description)

  const comment = meta.comment.trim()
  if (comment) formData.append('comment', comment)
}

function makeItemId(file: File, index: number): string {
  return `${file.name}-${file.size}-${index}-${Math.random().toString(36).slice(2, 9)}`
}

function revokePreviewUrls(list: UploadItem[]) {
  for (const it of list) {
    URL.revokeObjectURL(it.previewUrl)
  }
}

function isRasterImage(file: File): boolean {
  return file.type.startsWith('image/')
}

export function UploadPidDrawer({ onClose, onUpload, onSuccess }: UploadPidDrawerProps) {
  const formPrefix = useId()
  const [step, setStep] = useState<'pick' | 'details'>('pick')
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [converting, setConverting] = useState(false)
  const [conversionLabel, setConversionLabel] = useState<string | null>(null)
  const [items, setItems] = useState<UploadItem[]>([])
  const itemsRef = useRef(items)
  itemsRef.current = items
  const addMoreInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      revokePreviewUrls(itemsRef.current)
    }
  }, [])

  /** After removing the last row, return to file picker. */
  useEffect(() => {
    if (step !== 'details') return
    if (items.length > 0) return
    setStep('pick')
    setError(null)
  }, [step, items.length])

  const mapFilesToItems = useCallback((files: File[], indexOffset: number): UploadItem[] => {
    return files.map((file, index) => ({
      id: makeItemId(file, indexOffset + index),
      file,
      previewUrl: URL.createObjectURL(file),
      pnidName: '',
      tagsRaw: '',
      description: '',
      comment: '',
    }))
  }, [])

  const goToDetails = useCallback(
    (files: File[]) => {
      if (files.length === 0) return
      setError(null)
      setItems((prev) => {
        revokePreviewUrls(prev)
        return mapFilesToItems(files, 0)
      })
      setStep('details')
    },
    [mapFilesToItems]
  )

  const appendFilesToList = useCallback(
    (files: File[]) => {
      if (files.length === 0) return
      setError(null)
      setItems((prev) => [...prev, ...mapFilesToItems(files, prev.length)])
    },
    [mapFilesToItems]
  )

  const processPickFiles = useCallback(
    async (rawFiles: File[]) => {
      for (const file of rawFiles) {
        const err = validateFileForPicker(file)
        if (err) {
          setError(err)
          return
        }
      }
      setError(null)
      setConverting(true)
      try {
        const raster: File[] = []
        let idx = 0
        for (const f of rawFiles) {
          idx += 1
          if (isPdfFile(f)) {
            setConversionLabel(`Converting PDF (${idx}/${rawFiles.length}): ${f.name}…`)
            raster.push(...(await pdfToPngFiles(f)))
          } else {
            setConversionLabel(`Reading (${idx}/${rawFiles.length}): ${f.name}…`)
            raster.push(f)
          }
        }
        if (raster.length === 0) return
        goToDetails(raster)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not process files')
      } finally {
        setConverting(false)
        setConversionLabel(null)
      }
    },
    [goToDetails]
  )

  const processAppendFiles = useCallback(
    async (rawFiles: File[]) => {
      for (const file of rawFiles) {
        const err = validateFileForPicker(file)
        if (err) {
          setError(err)
          return
        }
      }
      setError(null)
      setConverting(true)
      try {
        const raster: File[] = []
        let idx = 0
        for (const f of rawFiles) {
          idx += 1
          if (isPdfFile(f)) {
            setConversionLabel(`Converting PDF (${idx}/${rawFiles.length}): ${f.name}…`)
            raster.push(...(await pdfToPngFiles(f)))
          } else {
            setConversionLabel(`Reading (${idx}/${rawFiles.length}): ${f.name}…`)
            raster.push(f)
          }
        }
        if (raster.length > 0) appendFilesToList(raster)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not process files')
      } finally {
        setConverting(false)
        setConversionLabel(null)
      }
    },
    [appendFilesToList]
  )

  const handleDrop = (e: React.DragEvent) => {
    if (step !== 'pick' || converting) return
    e.preventDefault()
    setDragOver(false)
    const fileList = e.dataTransfer.files
    const picked: File[] = []
    for (let i = 0; i < fileList.length; i++) {
      picked.push(fileList[i])
    }
    if (picked.length > 0) void processPickFiles(picked)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (step !== 'pick' || converting) return
    const fileList = e.target.files
    if (!fileList?.length) return
    const picked: File[] = []
    for (let i = 0; i < fileList.length; i++) {
      picked.push(fileList[i])
    }
    void processPickFiles(picked)
    e.target.value = ''
  }

  const handleAddMoreFiles = (e: ChangeEvent<HTMLInputElement>) => {
    if (step !== 'details' || converting) return
    const fileList = e.target.files
    if (!fileList?.length) return
    const picked: File[] = []
    for (let i = 0; i < fileList.length; i++) {
      picked.push(fileList[i])
    }
    void processAppendFiles(picked)
    e.target.value = ''
  }

  const updateItem = (id: string, patch: Partial<Omit<UploadItem, 'id' | 'file' | 'previewUrl'>>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  const removeItemRow = (id: string) => {
    if (uploading || converting) return
    setItems((prev) => {
      const victim = prev.find((it) => it.id === id)
      if (victim) URL.revokeObjectURL(victim.previewUrl)
      return prev.filter((it) => it.id !== id)
    })
  }

  const handleUploadAll = async () => {
    if (items.length === 0) return
    setUploading(true)
    setError(null)
    const snapshot = items
    try {
      for (const item of snapshot) {
        const formData = new FormData()
        formData.append('images', item.file)
        appendUploadMetadata(formData, {
          pnidName: item.pnidName,
          tagsRaw: item.tagsRaw,
          description: item.description,
          comment: item.comment,
        })
        try {
          await onUpload(formData)
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Upload failed'
          setError(`“${item.file.name}”: ${msg}`)
          return
        }
      }
      revokePreviewUrls(snapshot)
      setItems([])
      onSuccess()
    } finally {
      setUploading(false)
    }
  }

  const drawerDragProps =
    step === 'pick'
      ? {
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault()
            setDragOver(true)
          },
          onDragLeave: () => setDragOver(false),
          onDrop: handleDrop,
        }
      : {
          onDragOver: (e: React.DragEvent) => e.preventDefault(),
          onDragLeave: () => {},
          onDrop: (e: React.DragEvent) => {
            e.preventDefault()
          },
        }

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`${styles.drawer} ${step === 'details' ? styles.drawerWide : ''}`}
        onClick={(e) => e.stopPropagation()}
        {...drawerDragProps}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>{step === 'pick' ? 'Upload P&ID' : 'Add file details'}</h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {step === 'pick' ? (
          <div className={styles.body}>
            <p className={styles.metaHint}>
              <strong>Images only</strong> on the wire: PNG, JPG, or TIFF. PDFs you add here are turned into{' '}
              <strong>one PNG per page</strong> in the browser, then the same upload flow runs. Max {MAX_SIZE_MB} MB per
              selected file.
            </p>
            <label
              className={`${styles.dropZone} ${dragOver ? styles.dragOver : ''} ${uploading || converting ? styles.uploading : ''}`}
            >
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.tiff,.tif,.pdf"
                multiple
                onChange={handleFileInput}
                disabled={uploading || converting}
                className={styles.hiddenInput}
              />
              {uploading || converting ? (
                <span>{converting ? conversionLabel || 'Preparing files…' : 'Uploading…'}</span>
              ) : (
                <>
                  <span className={styles.dropText}>Drag and drop files here, or click to select.</span>
                  <span className={styles.dropHint}>
                    PNG, JPG, TIFF, or PDF (multi-page PDF → multiple PNGs). Max {MAX_SIZE_MB} MB each.
                  </span>
                </>
              )}
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        ) : (
          <div className={styles.body}>
            <p className={styles.metaHint}>
              One row per image file. Use <strong>Add more files</strong> to extend the list (PDFs are converted to PNG
              pages first). Thumbnails show the local preview.
            </p>
            {converting ? <p className={styles.convertingNote}>{conversionLabel || 'Preparing files…'}</p> : null}

            <div className={styles.tableWrap}>
              <table className={styles.metaTable}>
                <thead>
                  <tr>
                    <th scope="col" className={styles.colIdx}>
                      #
                    </th>
                    <th scope="col" className={styles.colPreview}>
                      Preview
                    </th>
                    <th scope="col" className={styles.colFile}>
                      File
                    </th>
                    <th scope="col" className={styles.colName}>
                      Display name
                    </th>
                    <th scope="col" className={styles.colTags}>
                      Tags
                    </th>
                    <th scope="col" className={styles.colDesc}>
                      Description
                    </th>
                    <th scope="col" className={styles.colComment}>
                      Comment
                    </th>
                    <th scope="col" className={styles.colRemove}>
                      <span className={styles.srOnly}>Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={item.id}>
                      <td className={styles.cellIdx}>{index + 1}</td>
                      <td className={styles.cellPreview}>
                        {isRasterImage(item.file) ? (
                          <button
                            type="button"
                            className={styles.thumbButton}
                            onClick={() => window.open(item.previewUrl, '_blank', 'noopener,noreferrer')}
                            title="Open preview in new tab"
                          >
                            <img
                              src={item.previewUrl}
                              alt={`Preview ${item.file.name}`}
                              className={styles.rowThumb}
                            />
                          </button>
                        ) : (
                          <a
                            href={item.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.pdfPreviewLink}
                            title="Open PDF preview"
                          >
                            <span className={styles.pdfBadge}>PDF</span>
                            <span className={styles.pdfPreviewLabel}>Open</span>
                          </a>
                        )}
                      </td>
                      <td className={styles.cellFile} title={item.file.name}>
                        {item.file.name}
                      </td>
                      <td className={styles.cellInput}>
                        <input
                          id={`${formPrefix}-name-${item.id}`}
                          type="text"
                          className={styles.tableInput}
                          value={item.pnidName}
                          onChange={(e) => updateItem(item.id, { pnidName: e.target.value })}
                          disabled={uploading || converting}
                          placeholder="Optional"
                          aria-label={`Display name for ${item.file.name}`}
                          autoComplete="off"
                        />
                      </td>
                      <td className={styles.cellInput}>
                        <input
                          id={`${formPrefix}-tags-${item.id}`}
                          type="text"
                          className={styles.tableInput}
                          value={item.tagsRaw}
                          onChange={(e) => updateItem(item.id, { tagsRaw: e.target.value })}
                          disabled={uploading || converting}
                          placeholder="a, b"
                          aria-label={`Tags for ${item.file.name}`}
                          autoComplete="off"
                        />
                      </td>
                      <td className={styles.cellInput}>
                        <textarea
                          id={`${formPrefix}-desc-${item.id}`}
                          className={styles.tableTextarea}
                          value={item.description}
                          onChange={(e) => updateItem(item.id, { description: e.target.value })}
                          disabled={uploading || converting}
                          placeholder="—"
                          rows={2}
                          aria-label={`Description for ${item.file.name}`}
                        />
                      </td>
                      <td className={styles.cellInput}>
                        <textarea
                          id={`${formPrefix}-comment-${item.id}`}
                          className={styles.tableTextarea}
                          value={item.comment}
                          onChange={(e) => updateItem(item.id, { comment: e.target.value })}
                          disabled={uploading || converting}
                          placeholder="—"
                          rows={2}
                          aria-label={`Comment for ${item.file.name}`}
                        />
                      </td>
                      <td className={styles.cellRemove}>
                        <button
                          type="button"
                          className={styles.rowRemoveBtn}
                          onClick={() => removeItemRow(item.id)}
                          disabled={uploading || converting}
                          title={`Remove ${item.file.name} from list`}
                          aria-label={`Remove ${item.file.name} from upload list`}
                        >
                          <span className="material-symbols-outlined" aria-hidden>
                            delete_outline
                          </span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {error && <p className={styles.error}>{error}</p>}

            <div className={styles.detailsActions}>
              <input
                ref={addMoreInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.tiff,.tif,.pdf"
                multiple
                className={styles.hiddenInput}
                onChange={handleAddMoreFiles}
                disabled={uploading || converting}
                tabIndex={-1}
              />
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => addMoreInputRef.current?.click()}
                disabled={uploading || converting}
              >
                Add more files
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={handleUploadAll}
                disabled={uploading || converting}
              >
                {uploading ? 'Uploading…' : `Upload ${items.length === 1 ? 'file' : `${items.length} files`}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
