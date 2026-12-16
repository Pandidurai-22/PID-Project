import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EditProjectModal } from './EditProjectModal'

describe('EditProjectModal', () => {
  it('submits only changed metadata fields in PATCH payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <EditProjectModal
        projectId="p1"
        initialName="Plant A"
        initialDescription="Desc A"
        initialVerificationStatus="pending"
        onClose={() => {}}
        onSubmit={onSubmit}
      />
    )

    const verificationInput = screen.getByLabelText('Verification status')
    fireEvent.change(verificationInput, { target: { value: 'verified' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({
      verification_status: 'verified',
    })
  })
})
