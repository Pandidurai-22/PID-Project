import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

/** Avoid giant canvases / browser OOM */
const MAX_CANVAS_SIDE_PX = 8192
const DEFAULT_RENDER_SCALE = 2
/** Safety cap for very long PDFs */
const MAX_PAGES = 150

let workerReady = false

function ensureWorker(): void {
  if (workerReady) return
  GlobalWorkerOptions.workerSrc = workerSrc
  workerReady = true
}

/**
 * Renders each PDF page to a PNG `File` in the browser (no PDF bytes are returned).
 */
export async function pdfToPngFiles(pdfFile: File): Promise<File[]> {
  ensureWorker()
  const data = new Uint8Array(await pdfFile.arrayBuffer())
  const loadingTask = getDocument({ data })
  const pdf = await loadingTask.promise

  const pageCount = Math.min(pdf.numPages, MAX_PAGES)
  if (pdf.numPages > MAX_PAGES) {
    console.warn(`PDF has ${pdf.numPages} pages; only the first ${MAX_PAGES} will be converted.`)
  }

  const baseStem = pdfFile.name.replace(/\.pdf$/i, '') || 'document'
  const out: File[] = []

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i)
    const baseViewport = page.getViewport({ scale: 1 })
    let scale = DEFAULT_RENDER_SCALE
    const rw = baseViewport.width * scale
    const rh = baseViewport.height * scale
    if (rw > MAX_CANVAS_SIDE_PX || rh > MAX_CANVAS_SIDE_PX) {
      scale = Math.min(MAX_CANVAS_SIDE_PX / baseViewport.width, MAX_CANVAS_SIDE_PX / baseViewport.height, scale)
    }
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context not available')

    const renderTask = page.render({ canvasContext: ctx, viewport })
    await renderTask.promise

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b)
        else reject(new Error('Failed to encode page as PNG'))
      }, 'image/png')
    })
    const pageLabel = pageCount > 1 ? `-page-${i}` : ''
    out.push(new File([blob], `${baseStem}${pageLabel}.png`, { type: 'image/png' }))
  }

  return out
}
