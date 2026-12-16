import type { Project } from '../types/projects'

/** UI row shape for Projects table (stable for DataTable). */
export type ProjectRow = {
  id: string
  name: string
  client: string
  owner: string
  status: string
  verificationStatus: string
  updated: string
  pidCount: number
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' })
  } catch {
    return '—'
  }
}

function normalizeCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return 0
}

export function projectToRow(p: Project, pidCount?: number): ProjectRow {
  const count = normalizeCount(
    pidCount ??
      p.pnid_count ??
      p.pid_count ??
      p.pnidCount ??
      p.pidCount ??
      p.total_pnids ??
      p.totalPnids
  )
  const client = (p.client ?? p.description) ?? '—'
  const owner = (p.owner ?? p.description) ?? '—'
  return {
    id: p.id,
    name: p.name,
    client,
    owner,
    status: String(p.status ?? '').trim(),
    verificationStatus: String(p.verification_status ?? '').trim(),
    updated: formatDate(p.updatedAt),
    pidCount: count,
  }
}

export function projectsToRows(projects: Project[], pidCountByProjectId?: Record<string, number>): ProjectRow[] {
  return projects.map((p) => projectToRow(p, pidCountByProjectId?.[p.id]))
}
