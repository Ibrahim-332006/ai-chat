// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import * as api from './api'

Element.prototype.scrollIntoView = vi.fn()

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

beforeEach(() => {
    vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
})

function mockEmptyList() {
    vi.spyOn(api, 'listConversations').mockResolvedValue([])
}

describe('App', () => {
    it('shows the empty state when there are no conversations', async () => {
        mockEmptyList()
        render(<App onLogout={vi.fn()} />)

        expect(await screen.findByText(/start a conversation/i)).toBeInTheDocument()
    })

    it('creates a new conversation and shows it as active', async () => {
        mockEmptyList()
        const newConv = { id: 'c1', title: 'New conversation', messages: [] }
        vi.spyOn(api, 'createConversation').mockResolvedValue(newConv)
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText(/start a conversation/i)
        await user.click(screen.getByRole('button', { name: /new\s*chat/i }))

        await waitFor(() => expect(api.createConversation).toHaveBeenCalledTimes(1))
    })

    it('filters the conversation list using the search box', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
            { id: 'b', title: 'Recipe ideas', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('Trip to Cairo')
        expect(screen.getByText('Recipe ideas')).toBeInTheDocument()

        await user.type(screen.getByPlaceholderText(/search\s*conversations/i), 'cairo')

        expect(screen.getByText('Trip to Cairo')).toBeInTheDocument()
        expect(screen.queryByText('Recipe ideas')).not.toBeInTheDocument()
    })

    it('clears the search when the clear button is clicked', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
            { id: 'b', title: 'Recipe ideas', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Trip to Cairo')
        await user.type(screen.getByPlaceholderText(/search\s*conversations/i), 'cairo')
        expect(screen.queryByText('Recipe ideas')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /clear\s*search/i }))
        expect(screen.getByText('Recipe ideas')).toBeInTheDocument()
    })

    it('shows a message when the search matches nothing', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
        ])
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('Trip to Cairo')
        await user.type(screen.getByPlaceholderText(/search\s*conversations/i), 'zzz')

        expect(await screen.findByText(/no\s*conversations\s*match/i)).toBeInTheDocument()
    })

    it('asks for confirmation before deleting a conversation, and cancels if declined', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
        ])
        const deleteMock = vi.spyOn(api, 'deleteConversation')
        vi.spyOn(window, 'confirm').mockReturnValue(false)
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('Trip to Cairo')
        await user.click(screen.getByRole('button', { name: /delete conversation/i }))

        expect(window.confirm).toHaveBeenCalledTimes(1)
        expect(deleteMock).not.toHaveBeenCalled()
    })

    it('deletes a conversation when the confirmation is accepted', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 1 },
        ])
        const deleteMock = vi.spyOn(api, 'deleteConversation').mockResolvedValue(null)
        vi.spyOn(window, 'confirm').mockReturnValue(true)
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('Trip to Cairo')
        await user.click(screen.getByRole('button', { name: /delete conversation/i }))

        await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('a'))
    })
    it('shows the account email and opens Settings from the footer', async () => {
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        expect(await screen.findByText('me@x.com')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /^settings$/i }))

        expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument()
        await screen.findByPlaceholderText(/answer briefly/i)
    })

    it('calls onLogout when Log out is clicked', async () => {
        mockEmptyList()
        const onLogout = vi.fn()
        const user = userEvent.setup()
        render(<App onLogout={onLogout} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /log\s*out/i }))

        expect(onLogout).toHaveBeenCalledTimes(1)
    })
    it('collapses the sidebar on desktop and remembers it', async () => {
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /collapse sidebar/i }))

        expect(localStorage.getItem('axi-sidebar')).toBe('collapsed')
        const expand = screen.getByRole('button', { name: /expand sidebar/i })
        expect(expand).toHaveFocus()
        expect(expand).toHaveAttribute('aria-expanded', 'false')
    })

    it('starts collapsed when saved, and expanding forgets it', async () => {
        localStorage.setItem('axi-sidebar', 'collapsed')
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /expand sidebar/i }))

        expect(localStorage.getItem('axi-sidebar')).toBeNull()
        expect(screen.queryByRole('button', { name: /expand sidebar/i })).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: /collapse sidebar/i })).toHaveFocus()
    })
})