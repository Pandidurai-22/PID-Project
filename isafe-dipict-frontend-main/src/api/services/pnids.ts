import { get, patch, del, post, postMultipart } from '../client'
import type {
  Pnid,
  PnidDetail,
  PnidListResponse,
  PnidUpdateRequest,
  PnidBatchCreateResponse,
  AnalysisRun,
  AnalysisRunListResponse,
  AnalysisRunCreateRequest,
  AnalysisRunUpdateRequest,
  ComponentSummaryReport,
} from '../types/pnids'

/** Raw API response may use snake_case (e.g. normalized_image, image_url). */
type PnidDetailRaw = Record<string, unknown> & {
  normalized_image?: string | null
  normalizedImage?: string | null
  image_url?: string | null
  imageUrl?: string | null
}

function toPnidDetail(raw: PnidDetailRaw): PnidDetail {
  const normalizedImage = raw.normalizedImage ?? raw.normalized_image ?? null
  const imageUrl = raw.imageUrl ?? raw.image_url ?? null
  return { ...raw, normalizedImage, imageUrl } as PnidDetail
}

function projectPath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/pnids`
}

function pnidPath(projectId: string, pnidId: string): string {
  return `${projectPath(projectId)}/${encodeURIComponent(pnidId)}`
}

function componentSummaryRunsPath(projectId: string, pnidId: string): string {
  return `${pnidPath(projectId, pnidId)}/component-summary/runs`
}

function componentSummaryRunDetailPath(projectId: string, pnidId: string, runId: string): string {
  return `${componentSummaryRunsPath(projectId, pnidId)}/${encodeURIComponent(runId)}`
}

export async function listPnids(
  projectId: string,
  params?: { limit?: number; offset?: number }
): Promise<PnidListResponse> {
  const res = await get<PnidListResponse>(projectPath(projectId), params as Record<string, number>)
  return res ?? { items: [], total: 0, limit: 20, offset: 0 }
}

export async function getPnid(projectId: string, pnidId: string): Promise<PnidDetail> {
  const raw = await get<PnidDetailRaw>(pnidPath(projectId, pnidId))
  return toPnidDetail(raw ?? {})
}

export async function createPnids(projectId: string, formData: FormData): Promise<PnidBatchCreateResponse> {
  return postMultipart<PnidBatchCreateResponse>(projectPath(projectId), formData)
}

export async function updatePnid(projectId: string, pnidId: string, body: PnidUpdateRequest): Promise<Pnid> {
  return patch<Pnid>(pnidPath(projectId, pnidId), body)
}

export async function deletePnid(projectId: string, pnidId: string): Promise<void> {
  return del(pnidPath(projectId, pnidId))
}

/**
 * Component Summary Runs API
 */

export async function listComponentSummaryRuns(
  projectId: string,
  pnidId: string,
  params?: { limit?: number; offset?: number }
): Promise<AnalysisRunListResponse> {
  const res = await get<AnalysisRunListResponse>(
    componentSummaryRunsPath(projectId, pnidId),
    params as Record<string, number> | undefined
  )
  return (
    res ?? {
      items: [],
      total: 0,
      limit: params?.limit ?? 20,
      offset: params?.offset ?? 0,
    }
  )
}

export async function createComponentSummaryRun(
  projectId: string,
  pnidId: string,
  body: AnalysisRunCreateRequest
): Promise<AnalysisRun> {
  return post<AnalysisRun>(componentSummaryRunsPath(projectId, pnidId), body)
}

export async function getComponentSummaryRun(
  projectId: string,
  pnidId: string,
  runId: string
): Promise<ComponentSummaryReport> {
  return get<ComponentSummaryReport>(componentSummaryRunDetailPath(projectId, pnidId, runId))
}

export async function updateComponentSummaryRun(
  projectId: string,
  pnidId: string,
  runId: string,
  body: AnalysisRunUpdateRequest
): Promise<AnalysisRun> {
  return patch<AnalysisRun>(componentSummaryRunDetailPath(projectId, pnidId, runId), body)
}

export async function deleteComponentSummaryRun(
  projectId: string,
  pnidId: string,
  runId: string
): Promise<void> {
  return del(componentSummaryRunDetailPath(projectId, pnidId, runId))
}
