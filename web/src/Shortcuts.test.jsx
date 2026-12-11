// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Shortcuts from './Shortcuts'

afterEach(cleanup)

describe('Shortcuts', () => {
    it('lists the shortcuts and focuses Close', () => {
        render(<Shortcuts onClose={vi.fn()} />)

        expect(screen.getByRole('dialog', { name: /keyboard shortcuts/i })).toBeInTheDocument()
        expect(screen.getByText('Search conversations')).toBeInTheDocument()
        expect(screen.getByText('Send message')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /close keyboard shortcuts/i })).toHaveFocus()
    })

    it('closes with Escape, the Close button and a click outside', async () => {
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Shortcuts onClose={onClose} />)

        await user.keyboard('{Escape}')
        await user.click(screen.getByRole('button', { name: /close keyboard shortcuts/i }))
        await user.click(screen.getByRole('dialog').parentElement)

        expect(onClose).toHaveBeenCalledTimes(3)
    })
})