export const queryKeys = {
  projects: {
    all: ['projects'] as const,
    list: (params?: { limit?: number; offset?: number }) => ['projects', 'list', params] as const,
    detail: (projectId: string) => ['projects', projectId] as const,
    componentSummary: (projectId: string) => ['projects', projectId, 'components-summary'] as const,
    tagVerificationAnalysis: (projectId: string) =>
      ['projects', projectId, 'tag-verification-analysis'] as const,
  },
  pnids: {
    all: (projectId: string) => ['projects', projectId, 'pnids'] as const,
    list: (projectId: string, params?: { limit?: number; offset?: number }) =>
      ['projects', projectId, 'pnids', 'list', params] as const,
    detail: (projectId: string, pnidId: string) => ['projects', projectId, 'pnids', pnidId] as const,
    componentSummaryRuns: {
      all: (projectId: string, pnidId: string) =>
        ['projects', projectId, 'pnids', pnidId, 'component-summary', 'runs'] as const,
      list: (projectId: string, pnidId: string, params?: { limit?: number; offset?: number }) =>
        ['projects', projectId, 'pnids', pnidId, 'component-summary', 'runs', 'list', params] as const,
      detail: (projectId: string, pnidId: string, runId: string) =>
        ['projects', projectId, 'pnids', pnidId, 'component-summary', 'runs', runId] as const,
    },
  },
} as const
