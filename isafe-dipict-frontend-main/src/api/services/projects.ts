import { get, post, patch, del } from '../client'
import type {
  Project,
  ProjectComponentsSummaryResponse,
  ProjectCreateRequest,
  ProjectTagVerificationAnalysisResponse,
  ProjectUpdateRequest,
} from '../types/projects'

const BASE = '/projects'

export async function listProjects(params?: { limit?: number; offset?: number }): Promise<Project[]> {
  const res = await get<Project[] | { items?: Project[] }>(BASE, params as Record<string, number>)
  if (Array.isArray(res)) return res
  return (res as { items?: Project[] })?.items ?? []
}

export async function getProject(projectId: string): Promise<Project> {
  return get<Project>(`${BASE}/${encodeURIComponent(projectId)}`)
}

export async function createProject(body: ProjectCreateRequest): Promise<Project> {
  return post<Project>(BASE, body)
}

export async function updateProject(projectId: string, body: ProjectUpdateRequest): Promise<Project> {
  return patch<Project>(`${BASE}/${encodeURIComponent(projectId)}`, body)
}

export async function deleteProject(projectId: string): Promise<void> {
  return del(`${BASE}/${encodeURIComponent(projectId)}`)
}

export async function getProjectComponentsSummary(
  projectId: string
): Promise<ProjectComponentsSummaryResponse> {
  return get<ProjectComponentsSummaryResponse>(
    `${BASE}/${encodeURIComponent(projectId)}/components-summary`
  )
}

export async function getProjectTagVerificationAnalysis(
  projectId: string
): Promise<ProjectTagVerificationAnalysisResponse> {
  return get<ProjectTagVerificationAnalysisResponse>(
    `${BASE}/${encodeURIComponent(projectId)}/tag-verification-analysis`
  )
}
