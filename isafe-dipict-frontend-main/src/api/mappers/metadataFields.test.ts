import { describe, expect, it } from 'vitest'
import { projectToRow } from './projects'
import { pnidToRow } from './pnids'

describe('metadata field mapping', () => {
  it('maps project status and verification_status', () => {
    const row = projectToRow({
      id: 'p1',
      name: 'Alpha',
      description: 'Desc',
      status: 'processed',
      verification_status: 'verified',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    })

    expect(row.status).toBe('processed')
    expect(row.verificationStatus).toBe('verified')
  })

  it('maps pnid verification_status', () => {
    const row = pnidToRow({
      id: 'n1',
      projectId: 'p1',
      sourceFilename: 'line.png',
      status: 'ready',
      verification_status: 'verified',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      pnidName: null,
      tags: [],
      description: null,
      comment: null,
    })

    expect(row.status).toBe('ready')
    expect(row.verificationStatus).toBe('verified')
  })
})
