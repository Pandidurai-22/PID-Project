import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as projectsService from '../services/projects'
import * as pnidsService from '../services/pnids'
import { projectsToRows, type ProjectRow } from '../mappers/projects'
import { queryKeys } from '../queryKeys'
import type {
  Project,
  ProjectComponentsSummaryResponse,
  ProjectCreateRequest,
  ProjectTagVerificationAnalysisResponse,
  ProjectUpdateRequest,
} from '../types/projects'

function hasProjectPidCount(p: Project): boolean {
  return (
    p.pnid_count != null ||
    p.pid_count != null ||
    p.pnidCount != null ||
    p.pidCount != null ||
    p.total_pnids != null ||
    p.totalPnids != null
  )
}

export function useProjectsList(params?: { limit?: number; offset?: number }) {
  const query = useQuery({
    queryKey: queryKeys.projects.list(params),
    queryFn: async () => {
      const projects = await projectsService.listProjects(params)
      const missingCountProjects = projects.filter((p) => !hasProjectPidCount(p))

      if (missingCountProjects.length === 0) {
        return { projects, rows: projectsToRows(projects) }
      }

      const pidCountByProjectId: Record<string, number> = {}
      await Promise.all(
        missingCountProjects.map(async (project) => {
          try {
            const res = await pnidsService.listPnids(project.id, { limit: 1, offset: 0 })
            pidCountByProjectId[project.id] = typeof res.total === 'number' ? res.total : 0
          } catch {
            pidCountByProjectId[project.id] = 0
          }
        })
      )

      return { projects, rows: projectsToRows(projects, pidCountByProjectId) }
    },
  })
  const rows: ProjectRow[] = query.data?.rows ?? []
  return { ...query, rows, projects: query.data?.projects ?? [] }
}

export function useProject(projectId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.projects.detail(projectId ?? ''),
    queryFn: () => projectsService.getProject(projectId!),
    enabled: !!projectId,
  })
}

export function useProjectComponentsSummary(projectId: string | undefined) {
  return useQuery<ProjectComponentsSummaryResponse>({
    queryKey: queryKeys.projects.componentSummary(projectId ?? ''),
    queryFn: () => projectsService.getProjectComponentsSummary(projectId!),
    enabled: !!projectId,
  })
}

export function useProjectTagVerificationAnalysis(projectId: string | undefined) {
  return useQuery<ProjectTagVerificationAnalysisResponse>({
    queryKey: queryKeys.projects.tagVerificationAnalysis(projectId ?? ''),
    queryFn: () => projectsService.getProjectTagVerificationAnalysis(projectId!),
    enabled: !!projectId,
  })
}

export function useCreateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ProjectCreateRequest) => projectsService.createProject(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all })
    },
  })
}

export function useUpdateProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ projectId, body }: { projectId: string; body: ProjectUpdateRequest }) =>
      projectsService.updateProject(projectId, body),
    onSuccess: (_, { projectId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all })
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(projectId) })
    },
  })
}

export function useDeleteProject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (projectId: string) => projectsService.deleteProject(projectId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.projects.all })
    },
  })
}
