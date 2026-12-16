/**
 * Backend DTOs for Projects (OpenAPI-aligned).
 */

export type Project = {
  id: string
  name: string
  description: string | null
  status?: string | null
  verification_status?: string | null
  /** Some backends include these fields; keep optional for compatibility. */
  client?: string | null
  owner?: string | null
  createdAt: string
  updatedAt: string
  /** P&ID count when returned by GET /projects (optional; field naming may vary by backend). */
  pnid_count?: number | string
  pid_count?: number | string
  pnidCount?: number | string
  pidCount?: number | string
  total_pnids?: number | string
  totalPnids?: number | string
}

export type ProjectCreateRequest = {
  name: string
  description?: string | null
}

export type ProjectUpdateRequest = {
  name?: string | null
  description?: string | null
  status?: string | null
  verification_status?: string | null
}

export type ProjectListResponse = Project[]

export type ProjectComponentsSummaryPnid = {
  pnidId: string
  runId: string | null
  status: string | null
}

export type ProjectComponentsSummaryBoundingBox = {
  x_center: number
  y_center: number
  width: number
  height: number
}

export type ProjectComponentsSummaryComponent = {
  component_id: string
  tag_id: string | null
  class: string | null
  type: string | null
  sub_type: string | null
  description: string | null
  confidence: number | null
  bounding_box: ProjectComponentsSummaryBoundingBox | null
  status: string | null
  comment: string | null
  original_response: Record<string, unknown> | null
  pnid_id: string
  run_id: string | null
}

export type ProjectComponentsSummaryResponse = {
  project: Project
  pnids: ProjectComponentsSummaryPnid[]
  components: ProjectComponentsSummaryComponent[]
}

export type ProjectTagVerificationPnid = {
  pnidId: string
  runId: string | null
  status: string | null
}

export type ProjectTagVerificationIssue = Record<string, unknown>

export type ProjectTagVerificationAnalysisResponse = {
  project: Project
  pnids: ProjectTagVerificationPnid[]
  issues: ProjectTagVerificationIssue[]
}
