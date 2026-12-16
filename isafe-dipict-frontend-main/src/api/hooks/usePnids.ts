import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as pnidsService from '../services/pnids'
import { pnidsToRows, type PnidRow } from '../mappers/pnids'
import { queryKeys } from '../queryKeys'
import type {
  PnidUpdateRequest,
  AnalysisRun,
  AnalysisRunCreateRequest,
  AnalysisRunUpdateRequest,
  ComponentSummaryReport,
} from '../types/pnids'

export function usePnidsList(projectId: string | undefined, params?: { limit?: number; offset?: number }) {
  const query = useQuery({
    queryKey: queryKeys.pnids.list(projectId ?? '', params),
    queryFn: () => pnidsService.listPnids(projectId!, params),
    enabled: !!projectId,
  })
  const rows: PnidRow[] = query.data?.items ? pnidsToRows(query.data.items) : []
  return { ...query, rows, pnids: query.data?.items ?? [], total: query.data?.total ?? 0 }
}

export function usePnidDetail(projectId: string | undefined, pnidId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.pnids.detail(projectId ?? '', pnidId ?? ''),
    queryFn: () => pnidsService.getPnid(projectId!, pnidId!),
    enabled: !!projectId && !!pnidId,
  })
}

export function useCreatePnids(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (formData: FormData) => pnidsService.createPnids(projectId, formData),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.all(projectId) })
    },
  })
}

export function useUpdatePnid(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ pnidId, body }: { pnidId: string; body: PnidUpdateRequest }) =>
      pnidsService.updatePnid(projectId, pnidId, body),
    onSuccess: (_, { pnidId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.all(projectId) })
      qc.invalidateQueries({ queryKey: queryKeys.pnids.detail(projectId, pnidId) })
    },
  })
}

export function useDeletePnid(projectId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (pnidId: string) => pnidsService.deletePnid(projectId, pnidId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.all(projectId) })
    },
  })
}

/**
 * Component Summary Runs hooks
 */

export function useComponentSummaryRuns(
  projectId: string | undefined,
  pnidId: string | undefined,
  params?: { limit?: number; offset?: number }
) {
  const query = useQuery({
    queryKey: queryKeys.pnids.componentSummaryRuns.list(projectId ?? '', pnidId ?? '', params),
    queryFn: () => pnidsService.listComponentSummaryRuns(projectId!, pnidId!, params),
    enabled: !!projectId && !!pnidId,
  })
  const runs: AnalysisRun[] = query.data?.items ?? []
  return { ...query, runs, total: query.data?.total ?? 0 }
}

export function useComponentSummaryRunDetail(
  projectId: string | undefined,
  pnidId: string | undefined,
  runId: string | undefined
) {
  return useQuery<ComponentSummaryReport>({
    queryKey: queryKeys.pnids.componentSummaryRuns.detail(projectId ?? '', pnidId ?? '', runId ?? ''),
    queryFn: () => pnidsService.getComponentSummaryRun(projectId!, pnidId!, runId!),
    enabled: !!projectId && !!pnidId && !!runId,
  })
}

export function useCreateComponentSummaryRun(projectId: string, pnidId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: AnalysisRunCreateRequest) =>
      pnidsService.createComponentSummaryRun(projectId, pnidId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.componentSummaryRuns.all(projectId, pnidId) })
      qc.invalidateQueries({ queryKey: queryKeys.pnids.detail(projectId, pnidId) })
    },
  })
}

export function useUpdateComponentSummaryRun(projectId: string, pnidId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ runId, body }: { runId: string; body: AnalysisRunUpdateRequest }) =>
      pnidsService.updateComponentSummaryRun(projectId, pnidId, runId, body),
    onSuccess: (_, { runId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.componentSummaryRuns.all(projectId, pnidId) })
      qc.invalidateQueries({
        queryKey: queryKeys.pnids.componentSummaryRuns.detail(projectId, pnidId, runId),
      })
      qc.invalidateQueries({ queryKey: queryKeys.pnids.detail(projectId, pnidId) })
    },
  })
}

export function useDeleteComponentSummaryRun(projectId: string, pnidId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (runId: string) => pnidsService.deleteComponentSummaryRun(projectId, pnidId, runId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.pnids.componentSummaryRuns.all(projectId, pnidId) })
      qc.invalidateQueries({ queryKey: queryKeys.pnids.detail(projectId, pnidId) })
    },
  })
}
