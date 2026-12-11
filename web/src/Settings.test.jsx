// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Settings from './Settings'
import * as api from './api'

beforeEach(() => {
    vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    const root = document.documentElement
    delete root.dataset.theme
    delete root.dataset.fontSize
    delete root.dataset.density
})

// The instructions live in the Personalization tab; this waits until they have loaded
async function openPersonalization(user) {
    await user.click(screen.getByRole('tab', { name: 'Personalization' }))
    const textarea = await screen.findByPlaceholderText(/answer briefly/i)
    await waitFor(() => expect(textarea).not.toBeDisabled())
    return textarea
}

describe('Settings', () => {
    it('opens as a dialog on the General tab', async () => {
        render(<Settings onClose={vi.fn()} />)

        expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument()
        const general = screen.getByRole('tab', { name: 'General' })
        expect(general).toHaveAttribute('aria-selected', 'true')
        expect(general).toHaveFocus()
        expect(screen.getByRole('button', { name: /theme: system/i })).toBeInTheDocument()
        await waitFor(() => expect(api.getMe).toHaveBeenCalled())
    })

    it('cycles System → Light → Dark with one button and saves each choice', async () => {
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)
        const toggle = screen.getByRole('button', { name: /theme: system/i })

        await user.click(toggle)
        expect(toggle).toHaveAccessibleName(/theme: light/i)
        expect(document.documentElement.dataset.theme).toBe('light')
        expect(localStorage.getItem('ibo-theme')).toBe('light')

        await user.click(toggle)
        expect(toggle).toHaveAccessibleName(/theme: dark/i)
        expect(document.documentElement.dataset.theme).toBe('dark')
        expect(localStorage.getItem('ibo-theme')).toBe('dark')

        await user.click(toggle)
        expect(toggle).toHaveAccessibleName(/theme: system/i)
        expect(document.documentElement.dataset.theme).toBeUndefined()
        expect(localStorage.getItem('ibo-theme')).toBeNull()
    })

    it('saves the text size and message spacing on this device', async () => {
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)

        await user.click(screen.getByText('Large'))
        await user.click(screen.getByText('Compact'))

        expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked()
        expect(localStorage.getItem('axi-font-size')).toBe('large')
        expect(document.documentElement.dataset.fontSize).toBe('large')
        expect(document.documentElement.dataset.density).toBe('compact')
    })

    it('moves between tabs with the arrow keys', async () => {
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)

        await user.keyboard('{ArrowDown}')

        const personalization = screen.getByRole('tab', { name: 'Personalization' })
        expect(personalization).toHaveFocus()
        expect(personalization).toHaveAttribute('aria-selected', 'true')
        expect(await screen.findByPlaceholderText(/answer briefly/i)).toBeInTheDocument()
    })

    it('loads the saved instructions', async () => {
        vi.mocked(api.getMe).mockResolvedValue({ id: '1', email: 'me@x.com', instructions: 'Be brief.' })
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)
        await user.click(screen.getByRole('tab', { name: 'Personalization' }))

        expect(await screen.findByDisplayValue('Be brief.')).toBeInTheDocument()
    })

    it('saves the typed instructions and stays open', async () => {
        const saveMock = vi.spyOn(api, 'saveInstructions').mockResolvedValue({
            id: '1',
            instructions: 'Reply in Arabic.',
        })
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        const textarea = await openPersonalization(user)
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
        await user.type(textarea, 'Reply in Arabic.')
        await user.click(screen.getByRole('button', { name: 'Save' }))

        await waitFor(() => expect(saveMock).toHaveBeenCalledWith('Reply in Arabic.'))
        expect(await screen.findByText('Saved')).toBeInTheDocument()
        expect(onClose).not.toHaveBeenCalled()
    })

    it('shows the server error when saving fails', async () => {
        vi.spyOn(api, 'saveInstructions').mockRejectedValue(new Error('instructions are too long'))
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)

        const textarea = await openPersonalization(user)
        await user.type(textarea, 'x')
        await user.click(screen.getByRole('button', { name: 'Save' }))

        expect(await screen.findByRole('alert')).toHaveTextContent(/instructions\s*are\s*too\s*long/i)
    })

    it('adds a ready-made instruction with one click', async () => {
        const user = userEvent.setup()
        render(<Settings onClose={vi.fn()} />)

        const textarea = await openPersonalization(user)
        const template = screen.getByRole('button', { name: /answer briefly and get to the point/i })
        await user.click(template)

        expect(textarea).toHaveValue('Answer briefly and get to the point.')
        expect(template).toBeDisabled()
    })

    it('deletes everything only after DELETE is typed', async () => {
        const onDeleteAll = vi.fn().mockResolvedValue()
        const user = userEvent.setup()
        render(<Settings conversationCount={3} onDeleteAll={onDeleteAll} onClose={vi.fn()} />)
        await user.click(screen.getByRole('tab', { name: 'Data' }))

        const confirm = screen.getByLabelText(/type delete to confirm/i)
        const button = screen.getByRole('button', { name: 'Delete all' })
        expect(button).toBeDisabled()
        await user.type(confirm, 'delete')
        expect(button).toBeDisabled()

        await user.clear(confirm)
        await user.type(confirm, 'DELETE')
        await user.click(button)

        expect(onDeleteAll).toHaveBeenCalledTimes(1)
        expect(await screen.findByText(/were deleted/i)).toBeInTheDocument()
    })

    it('exports and unpins from the Data tab', async () => {
        const onExportAll = vi.fn().mockResolvedValue()
        const onUnpinAll = vi.fn()
        const user = userEvent.setup()
        render(
            <Settings
                conversationCount={2}
                pinnedCount={1}
                onExportAll={onExportAll}
                onUnpinAll={onUnpinAll}
                onClose={vi.fn()}
            />,
        )
        await user.click(screen.getByRole('tab', { name: 'Data' }))

        await user.click(screen.getByRole('button', { name: 'Export all conversations' }))
        expect(await screen.findByText(/were downloaded/i)).toBeInTheDocument()
        expect(onExportAll).toHaveBeenCalledTimes(1)

        await user.click(screen.getByRole('button', { name: 'Unpin all' }))
        await waitFor(() => expect(onUnpinAll).toHaveBeenCalledTimes(1))
    })

    it('shows the account email and logs out', async () => {
        const onLogout = vi.fn()
        const user = userEvent.setup()
        render(<Settings email="me@x.com" onLogout={onLogout} onClose={vi.fn()} />)
        await user.click(screen.getByRole('tab', { name: 'Account' }))

        expect(screen.getByText('me@x.com')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Log out' }))
        expect(onLogout).toHaveBeenCalledTimes(1)
    })

    it('closes from the close button and on Escape', async () => {
        const onClose = vi.fn()
        const user = userEvent.setup()
        render(<Settings onClose={onClose} />)

        await user.click(screen.getByRole('button', { name: 'Close settings' }))
        await user.keyboard('{Escape}')

        expect(onClose).toHaveBeenCalledTimes(2)
    })
})
