import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EditPnidModal } from './EditPnidModal'

vi.mock('../api/hooks/usePnids', () => ({
  usePnidDetail: () => ({
    data: null,
    isFetching: false,
    isError: false,
  }),
}))

describe('EditPnidModal', () => {
  it('renders verification status and submits changed metadata fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <EditPnidModal
        projectId="p1"
        pnidId="n1"
        initialPnidName="PNID A"
        initialTags={[]}
        initialDescription=""
        initialComment=""
        initialVerificationStatus="pending"
        onClose={() => {}}
        onSubmit={onSubmit}
      />
    )

    const verificationInput = screen.getByLabelText('Verification status')
    expect(verificationInput).toHaveValue('pending')

    fireEvent.change(verificationInput, { target: { value: 'verified' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(onSubmit).toHaveBeenCalledWith({
      verification_status: 'verified',
    })
  })
})
