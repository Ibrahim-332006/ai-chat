// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Settings from './Settings'
import * as api from './api'

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.theme
})

describe('Settings', () => {
    it('loads and shows the current instructions', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({
            id: '1', email: 'me@x.com', instructions: 'Be brief.'
        })
        render(<Settings onClose={vi.fn()} />)

        expect(await screen.findByDisplayValue('Be brief.')).toBeInTheDocument()
    })

    it('enables the textarea and Save button once loaded', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        render(<Settings onClose={vi.fn()} />)

        const textarea = await screen.findByPlaceholderText(/answer briefly/i)
        await waitFor(() => expect(textarea).not.toBeDisabled())
        expect(screen.getByRole('button', { name: /save/i })).not.toBeDisabled()
    })

    it('saves the typed instructions and closes', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        const saveMock = vi.spyOn(api, 'saveInstructions').mockResolvedValue({
            id: '1', instructions:
                'Reply in Arabic.'
        })
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        const textarea = await screen.findByPlaceholderText(/answer briefly/i)
        await user.type(textarea, 'Reply in Arabic.')
        await user.click(screen.getByRole('button', { name: /save/i }))

        await waitFor(() => expect(saveMock).toHaveBeenCalledWith('Reply in Arabic.'))
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    })

    it('shows an error and does not close when saving fails', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        vi.spyOn(api, 'saveInstructions').mockRejectedValue(new Error('instructions are too long'))
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        await screen.findByPlaceholderText(/answer briefly/i)
        await user.click(screen.getByRole('button', { name: /save/i }))

        expect(await screen.findByText(/instructions\s*are\s*too\s*long/i)).toBeInTheDocument()
        expect(onClose).not.toHaveBeenCalled()
    })

    it('calls onClose when Cancel is clicked', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        await screen.findByPlaceholderText(/answer briefly/i)
        await user.click(screen.getByRole('button', { name: /cancel/i }))

        expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('is shown as a dialog named Settings', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        render(<Settings onClose={vi.fn()} />)

        await screen.findByPlaceholderText(/answer briefly/i)
        expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument()
    })

    it('applies and saves the chosen theme right away', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)

        await screen.findByPlaceholderText(/answer briefly/i)
        expect(screen.getByRole('radio', { name: /system/i })).toBeChecked()

        await user.click(screen.getByText('Dark'))

        expect(screen.getByRole('radio', { name: /dark/i })).toBeChecked()
        expect(document.documentElement.dataset.theme).toBe('dark')
        expect(localStorage.getItem('ibo-theme')).toBe('dark')
    })

    it('calls onClose when Escape is pressed', async () => {
        vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        await screen.findByPlaceholderText(/answer briefly/i)
        await user.keyboard('{Escape}')

        expect(onClose).toHaveBeenCalledTimes(1)
    })
})