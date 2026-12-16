import type { Pnid, ComponentSummaryItem, ComponentSummaryReport } from '../types/pnids'

/** UI row shape for P&ID table (stable for DataTable). */
export type PnidRow = {
  id: string
  /** Display title: pnidName if set, else source filename */
  name: string
  /** Raw display name from API; empty string when unset (table rows must stay string-valued) */
  pnidName: string
  sourceFilename: string
  revision: string
  uploadDate: string
  status: string
  verificationStatus: string
  lastAnalyzed: string
  tags: string[]
  description: string | null
  comment: string | null
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return '—'
  }
}

export function pnidToRow(p: Pnid): PnidRow {
  const file = (p.sourceFilename ?? '').trim() || '—'
  const customName = (p.pnidName ?? '').trim()
  const pnidName = customName.length > 0 ? customName : ''
  const displayName = pnidName.length > 0 ? pnidName : file
  return {
    id: p.id,
    name: displayName,
    pnidName,
    sourceFilename: p.sourceFilename ?? '',
    revision: '—',
    uploadDate: formatDate(p.createdAt),
    status: p.status ?? 'pending',
    verificationStatus: String(p.verification_status ?? '').trim(),
    lastAnalyzed: '—',
    tags: Array.isArray(p.tags) ? p.tags : [],
    description: p.description ?? null,
    comment: p.comment ?? null,
  }
}

export function pnidsToRows(pnids: Pnid[]): PnidRow[] {
  return pnids.map(pnidToRow)
}

/**
 * Component Summary mapping
 */

export type BoundingBox = {
  x_center: number
  y_center: number
  width: number
  height: number
}

export type ComponentSummaryRow = {
  component_id: string
  tag: string
  type: string
  description: string
  class: string
  subType: string
  confidence: number
  bounding_box: BoundingBox
  status: string
  comment: string
  originalResponse: {
    class: string
    type: string
    subType: string
  }
}

function componentItemToRow(item: ComponentSummaryItem): ComponentSummaryRow | null {
  const id = String(item.component_id ?? '').trim()
  if (!id) return null

  const tag = String((item.tag ?? item.tag_id ?? '') || '').trim()
  const type = String(item.type ?? '').trim()
  const description = String(item.description ?? '').trim()
  const klass = String(item.class ?? '').trim()
  const subType = String(item.sub_type ?? '').trim()

  const original = item.original_response ?? {}
  const originalClass = String((original.class ?? klass) ?? '').trim()
  const originalType = String((original.type ?? type) ?? '').trim()
  const originalSubType = String((original.sub_type ?? subType) ?? '').trim()

  const bb = item.bounding_box
  if (!bb) return null

  return {
    component_id: id,
    tag,
    type,
    description,
    class: klass,
    subType,
    confidence: typeof item.confidence === 'number' ? item.confidence : 0,
    bounding_box: {
      x_center: bb.x_center,
      y_center: bb.y_center,
      width: bb.width,
      height: bb.height,
    },
    status: String(item.status ?? '').trim(),
    comment: String(item.comment ?? '').trim(),
    originalResponse: {
      class: originalClass,
      type: originalType,
      subType: originalSubType,
    },
  }
}

export function componentSummaryReportToRows(report: ComponentSummaryReport): ComponentSummaryRow[] {
  const items = Array.isArray(report.components) ? report.components : []
  const rows: ComponentSummaryRow[] = []
  for (const item of items) {
    const row = componentItemToRow(item)
    if (row) rows.push(row)
  }
  return rows
}

