/**
 * Dummy data for ISAFE DEPICT (Figma reference).
 * Use for development and demo; replace with API later.
 */

export const dummyProjects = [
  {
    id: 'proj-001',
    name: 'North Refinery Phase 2',
    client: 'Acme Refining',
    owner: 'J. Martinez',
    updated: '2025-03-06',
    pidCount: 4,
  },
  {
    id: 'proj-002',
    name: 'Offshore Platform A',
    client: 'Global Energy',
    owner: 'S. Chen',
    updated: '2025-03-05',
    pidCount: 3,
  },
  {
    id: 'proj-003',
    name: 'Chemical Plant Expansion',
    client: 'ChemCorp',
    owner: 'R. Williams',
    updated: '2025-03-04',
    pidCount: 6,
  },
] as const

export const dummyPidsByProject: Record<string, Array<{
  id: string
  name: string
  revision: string
  uploadDate: string
  status: string
  lastAnalyzed: string
}>> = {
  'proj-001': [
    { id: 'pid-101', name: 'P-101 Process Line 4', revision: 'Rev 2', uploadDate: '2025-03-01', status: 'Ready', lastAnalyzed: '2025-03-06' },
    { id: 'pid-102', name: 'V-205 Vent System', revision: 'Rev 1', uploadDate: '2025-02-28', status: 'Ready', lastAnalyzed: '2025-03-05' },
    { id: 'pid-103', name: 'E-301 Heat Exchanger', revision: 'Rev 3', uploadDate: '2025-02-25', status: 'Processing', lastAnalyzed: '—' },
    { id: 'pid-104', name: 'P&ID Name - Main Loop', revision: 'Rev 1', uploadDate: '2025-02-20', status: 'Ready', lastAnalyzed: '2025-03-04' },
  ],
  'proj-002': [
    { id: 'pid-201', name: 'Platform A - Utility P&ID', revision: 'Rev 1', uploadDate: '2025-03-02', status: 'Ready', lastAnalyzed: '2025-03-05' },
    { id: 'pid-202', name: 'Platform A - Process Section', revision: 'Rev 2', uploadDate: '2025-02-28', status: 'Ready', lastAnalyzed: '2025-03-03' },
  ],
  'proj-003': [
    { id: 'pid-301', name: 'Reactor R-401 P&ID', revision: 'Rev 2', uploadDate: '2025-03-04', status: 'Ready', lastAnalyzed: '2025-03-06' },
  ],
}

export const dummyTagVerificationRun = {
  runId: 'r1',
  timestamp: '2025-03-06 14:28',
  totalTags: 24,
  verified: 22,
  issues: 2,
  items: [
    { tag: 'P-101', status: 'Verified', note: '' },
    { tag: 'V-205', status: 'Verified', note: '' },
    { tag: 'T-401', status: 'Mismatch', note: 'Tag not found in master list' },
    { tag: 'LV-302', status: 'Warning', note: 'Revision mismatch' },
  ],
}

export const dummyVentingComplianceRun = {
  runId: 'r1',
  timestamp: '2025-03-06 14:30',
  score: 92,
  status: 'Compliant',
  findings: [
    { item: 'Relief valve RV-101', result: 'Compliant', standard: 'ASME VIII' },
    { item: 'Vent stack VS-01', result: 'Compliant', standard: 'API 521' },
    { item: 'Rupture disk RD-202', result: 'Review', standard: 'Check sizing' },
  ],
}

/** SDS options for Venting Compliance per-run selector (required). */
export const dummySdsOptions: { value: string; label: string }[] = [
  { value: 'sds-methanol', label: 'Methanol SDS' },
  { value: 'sds-h2s', label: 'Hydrogen Sulfide SDS' },
  { value: 'sds-ammonia', label: 'Ammonia SDS' },
  { value: 'sds-crude', label: 'Crude Oil SDS' },
]

/** Compliance standards options for Venting Compliance per-run selector (optional). */
export const dummyComplianceOptions: { value: string; label: string }[] = [
  { value: 'api-521', label: 'API 521' },
  { value: 'osha-1910', label: 'OSHA 1910.106' },
  { value: 'nfpa-30', label: 'NFPA 30' },
]
