// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import History from './History'

afterEach(() => {
    cleanup()
})

const CONVERSATIONS = [
    { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
    { id: 'b', title: 'Recipe ideas', createdAt: '', updatedAt: '', messageCount: 2 },
]

function renderHistory() {
    const handlers = { onOpen: vi.fn(), onRename: vi.fn(), onDelete: vi.fn(), onClose: vi.fn() }
    render(<History conversations={CONVERSATIONS} activeId={null} {...handlers} />)
    return handlers
}

describe('History', () => {
    it('is a dialog that lists and filters all conversations', async () => {
        const user = userEvent.setup()
        renderHistory()

        expect(screen.getByRole('dialog', { name: /history/i })).toBeInTheDocument()
        expect(screen.getByText('Recipe ideas')).toBeInTheDocument()

        await user.type(screen.getByPlaceholderText(/search\s*conversations/i), 'cairo')

        expect(screen.getByText('Trip to Cairo')).toBeInTheDocument()
        expect(screen.queryByText('Recipe ideas')).not.toBeInTheDocument()
    })

    it('opens a conversation when its title is clicked', async () => {
        const user = userEvent.setup()
        const { onOpen } = renderHistory()

        await user.click(screen.getByRole('button', { name: 'Trip to Cairo' }))

        expect(onOpen).toHaveBeenCalledWith('a')
    })

    it('renames a conversation', async () => {
        const user = userEvent.setup()
        const { onRename } = renderHistory()

        await user.click(screen.getAllByRole('button', { name: /rename conversation/i })[0])
        const input = screen.getByDisplayValue('Trip to Cairo')
        await user.clear(input)
        await user.type(input, 'Cairo 2026{Enter}')

        expect(onRename).toHaveBeenCalledWith('a', 'Cairo 2026')
    })

    it('deletes a conversation', async () => {
        const user = userEvent.setup()
        const { onDelete } = renderHistory()

        await user.click(screen.getAllByRole('button', { name: /delete conversation/i })[0])

        expect(onDelete).toHaveBeenCalledWith('a')
    })

    it('clears the search on the first Escape and closes on the next one', async () => {
        const user = userEvent.setup()
        const { onClose } = renderHistory()

        await user.type(screen.getByPlaceholderText(/search\s*conversations/i), 'zzz')
        expect(screen.getByText(/no\s*conversations\s*match/i)).toBeInTheDocument()

        await user.keyboard('{Escape}')
        expect(screen.getByText('Recipe ideas')).toBeInTheDocument()
        expect(onClose).not.toHaveBeenCalled()

        await user.keyboard('{Escape}')
        expect(onClose).toHaveBeenCalledTimes(1)
    })
})