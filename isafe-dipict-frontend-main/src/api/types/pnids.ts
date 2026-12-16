/**
 * Backend DTOs for P&IDs / PNIDs (OpenAPI-aligned).
 */

export type RunSummary = {
  id: string
  status: string
}

export type Pnid = {
  id: string
  projectId: string
  sourceFilename: string
  status: string
  verification_status?: string | null
  available?: string[]
  pipelineStatus?: Record<string, string>
  pipelineTrace?: Record<string, Record<string, unknown>>
  createdAt: string
  updatedAt: string
  pnidName: string | null
  tags: string[]
  description: string | null
  comment: string | null
  /** @deprecated Ignored by API; prefer description / comment */
  notes?: string | null
}

export type PnidDetail = Pnid & {
  normalizedImage: string | null
  /** URL or path to the P&ID image (e.g. /projects/.../pnids/.../image). Used when normalizedImage is null. */
  imageUrl?: string | null
  componentSummaryRuns: RunSummary[]
  tagVerificationRuns: RunSummary[]
  vettingComplianceRuns: RunSummary[]
}

export type PnidListResponse = {
  items: Pnid[]
  total: number
  limit: number
  offset: number
}

export type PnidUpdateRequest = {
  pnidName?: string | null
  tags?: string[]
  description?: string | null
  comment?: string | null
  status?: string | null
  verification_status?: string | null
  available?: string[] | null
  pipelineStatus?: Record<string, string> | null
  pipelineTrace?: Record<string, Record<string, unknown>> | null
  /** @deprecated Prefer pnidName; kept if backend still accepts renames via filename */
  sourceFilename?: string | null
}

export type PnidBatchCreateResponse = {
  items: Pnid[]
}

/**
 * Generic AnalysisRun DTOs used by Component Summary runs and other analyses.
 * Mirrors the backend AnalysisRun* schemas in the OpenAPI spec.
 */

export type AnalysisRun = {
  id: string
  projectId: string
  pnidId: string
  analysisType: string
  status: string
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  reportPath: string | null
  notes: string | null
}

export type AnalysisRunListResponse = {
  items: AnalysisRun[]
  total: number
  limit: number
  offset: number
}

export type ComponentUpdate = {
  component_id: string
  tag_id?: string
  class?: string
  type?: string
  sub_type?: string
  description?: string
  status?: string
  comment?: string
}

export type ComponentCreate = {
  tag_id: string
  class: string
  type: string
  sub_type: string
  description: string
  comment?: string
  bounding_box: {
    x_center: number
    y_center: number
    width: number
    height: number
  }
  original_response: {
    class: string
    type: string
    sub_type: string
  }
}

export type AnalysisRunCreateRequest = {
  analysisType?: string | null
  notes?: string | null
}

export type AnalysisRunUpdateRequest = {
  status?: string | null
  reportPath?: string | null
  notes?: string | null
  componentDeletes?: string[]
  componentUpdates?: ComponentUpdate[]
  componentCreates?: ComponentCreate[]
}

/**
 * Component Summary report payload.
 * metadata: arbitrary key/value pairs
 * components: list of detected components, structure aligned with dummy comp_summary_dummy.json.
 */

export type ComponentSummaryItem = {
  component_id: string
  tag_id?: string
  tag?: string
  class?: string
  type?: string
  sub_type?: string
  description?: string
  confidence?: number
  bounding_box?: {
    x_center: number
    y_center: number
    width: number
    height: number
  }
  status?: string
  comment?: string
  original_response?: {
    class?: string
    type?: string
    sub_type?: string
    [key: string]: unknown
  }
  // Allow backend to attach extra fields without breaking the UI
  [key: string]: unknown
}

export type ComponentSummaryReport = {
  metadata: Record<string, unknown>
  components: ComponentSummaryItem[]
}

