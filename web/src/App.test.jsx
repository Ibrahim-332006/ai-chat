// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import * as api from './api'

Element.prototype.scrollIntoView = vi.fn()

const originalMatchMedia = window.matchMedia

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.removeItem('axi-sidebar')
    window.matchMedia = originalMatchMedia
})

beforeEach(() => {
    vi.spyOn(api, 'getMe').mockResolvedValue({ id: '1', email: 'me@x.com', instructions: '' })
})

function mockEmptyList() {
    vi.spyOn(api, 'listConversations').mockResolvedValue([])
}

// jsdom has no matchMedia, so App sees a phone by default; this makes it a desktop (the rail is shown)
function mockDesktop() {
    window.matchMedia = vi.fn((query) => ({
        matches: query === '(min-width: 701px)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }))
}

describe('App', () => {
    it('shows the empty state when there are no conversations', async () => {
        mockEmptyList()
        render(<App onLogout={vi.fn()} />)

        expect(await screen.findByRole('img', { name: 'AxI' })).toBeInTheDocument()
    })

    it('starts a new chat without saving an empty conversation', async () => {
        mockEmptyList()
        const createMock = vi.spyOn(api, 'createConversation').mockResolvedValue({ id: 'c1', title: 'New conversation', messages: [] })
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /new\s*chat/i }))

        expect(createMock).not.toHaveBeenCalled()
        expect(screen.getByRole('img', { name: 'AxI' })).toBeInTheDocument()
    })

    it('hides empty conversations in the sidebar', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
            { id: 'b', title: 'Empty chat', createdAt: '', updatedAt: '', messageCount: 0 },
        ])
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('Trip to Cairo')
        expect(screen.queryByText('Empty chat')).not.toBeInTheDocument()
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
        await user.click(screen.getByRole('button', { name: /more options/i }))
        await user.click(screen.getByRole('menuitem', { name: /^delete$/i }))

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
        await user.click(screen.getByRole('button', { name: /more options/i }))
        await user.click(screen.getByRole('menuitem', { name: /^delete$/i }))

        await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('a'))
    })
    it('shows the account email and opens Settings from the footer', async () => {
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        expect(await screen.findByText('me@x.com')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /^settings$/i }))

        expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument()
        expect(screen.getByRole('tab', { name: 'General' })).toHaveAttribute('aria-selected', 'true')
    })

    it('logs out from the account menu', async () => {
        mockEmptyList()
        const onLogout = vi.fn()
        const user = userEvent.setup()
        render(<App onLogout={onLogout} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /account/i }))
        await user.click(screen.getByRole('menuitem', { name: /log\s*out/i }))

        expect(onLogout).toHaveBeenCalledTimes(1)
    })

    it('opens the keyboard shortcuts from the account menu and with Ctrl+/', async () => {
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /account/i }))
        await user.click(screen.getByRole('menuitem', { name: /keyboard shortcuts/i }))
        expect(screen.getByRole('dialog', { name: /keyboard shortcuts/i })).toBeInTheDocument()

        await user.keyboard('{Escape}')
        expect(screen.queryByRole('dialog', { name: /keyboard shortcuts/i })).not.toBeInTheDocument()

        await user.keyboard('{Control>}/{/Control}')
        expect(screen.getByRole('dialog', { name: /keyboard shortcuts/i })).toBeInTheDocument()
    })

    it('switches the theme from the account menu', async () => {
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        await user.click(screen.getByRole('button', { name: /account/i }))
        const item = screen.getByRole('menuitem', { name: /(light|dark) theme/i })
        const toLight = /light/i.test(item.textContent)
        await user.click(item)

        await user.click(screen.getByRole('button', { name: /account/i }))
        expect(screen.getByRole('menuitem', { name: toLight ? /dark theme/i : /light theme/i })).toBeInTheDocument()
    })
    it('collapses the sidebar on desktop and remembers it', async () => {
        mockDesktop()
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
        mockDesktop()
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
    it('keeps a rail of icons when collapsed, and its search opens the sidebar', async () => {
        mockDesktop()
        localStorage.setItem('axi-sidebar', 'collapsed')
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        const rail = screen.getByRole('navigation', { name: /sidebar shortcuts/i })
        await user.click(within(rail).getByRole('button', { name: /search conversations/i }))

        expect(localStorage.getItem('axi-sidebar')).toBeNull()
        // On desktop the rail stays; the sidebar opens next to it
        expect(screen.getByRole('navigation', { name: /sidebar shortcuts/i })).toBeInTheDocument()
        expect(screen.getByPlaceholderText(/search conversations/i)).toHaveFocus()
    })

    it('opens the account menu and History from the rail', async () => {
        mockDesktop()
        localStorage.setItem('axi-sidebar', 'collapsed')
        mockEmptyList()
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        const rail = screen.getByRole('navigation', { name: /sidebar shortcuts/i })
        await user.click(within(rail).getByRole('button', { name: /account/i }))
        expect(screen.getByRole('menuitem', { name: /keyboard shortcuts/i })).toBeInTheDocument()
        await user.keyboard('{Escape}')

        await user.click(within(rail).getByRole('button', { name: /^history$/i }))
        expect(screen.getByRole('dialog', { name: /history/i })).toBeInTheDocument()
    })

    it('keeps the rail on desktop while the sidebar is open, with no duplicate buttons', async () => {
        mockDesktop()
        mockEmptyList()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        const rail = screen.getByRole('navigation', { name: /sidebar shortcuts/i })
        expect(within(rail).getByRole('button', { name: /collapse sidebar/i })).toHaveAttribute('aria-expanded', 'true')
        expect(screen.getAllByRole('button', { name: /new\s*chat/i })).toHaveLength(1)
        expect(screen.getAllByRole('button', { name: /^history$/i })).toHaveLength(1)
        expect(screen.getAllByRole('button', { name: /^settings$/i })).toHaveLength(1)
    })

    it('has no rail on phones', async () => {
        mockEmptyList()
        render(<App onLogout={vi.fn()} />)

        await screen.findByText('me@x.com')
        expect(screen.queryByRole('navigation', { name: /sidebar shortcuts/i })).not.toBeInTheDocument()
    })
    it('uploads a picked file and sends it with the message', async () => {
        mockEmptyList()
        vi.spyOn(api, 'createConversation').mockResolvedValue({ id: 'c1', title: 'New conversation', messages: [] })
        vi.spyOn(api, 'uploadAttachment').mockResolvedValue({
            id: 'f1',
            kind: 'text',
            name: 'notes.txt',
            mime: 'text/plain',
            size: 8,
        })
        const sendMock = vi.spyOn(api, 'sendMessageStream').mockResolvedValue()
        const user = userEvent.setup()
        const { container } = render(<App onLogout={vi.fn()} />)
        await screen.findByText('me@x.com')

        const note = new File(['buy milk'], 'notes.txt', { type: 'text/plain' })
        await user.upload(container.querySelector('input[type="file"]'), note)

        expect(await screen.findByText('8 B')).toBeInTheDocument()
        expect(api.uploadAttachment).toHaveBeenCalledWith(note, expect.objectContaining({ type: 'text/plain' }))

        await user.click(screen.getByRole('button', { name: /send message/i }))

        await waitFor(() => expect(sendMock).toHaveBeenCalledTimes(1))
        const [id, text, , , ids] = sendMock.mock.calls[0]
        expect(id).toBe('c1')
        expect(text).toBe('')
        expect(ids).toEqual(['f1'])
        expect(screen.queryByRole('button', { name: /remove notes\.txt/i })).not.toBeInTheDocument()
    })

    it('shows the error in the chip for a file that is too large, without uploading it', async () => {
        mockEmptyList()
        const uploadMock = vi.spyOn(api, 'uploadAttachment')
        const user = userEvent.setup()
        const { container } = render(<App onLogout={vi.fn()} />)
        await screen.findByText('me@x.com')

        const big = new File(['x'], 'big.txt', { type: 'text/plain' })
        Object.defineProperty(big, 'size', { value: 200 * 1024 })
        await user.upload(container.querySelector('input[type="file"]'), big)

        expect(await screen.findByText('Too large (max 100 KB)')).toBeInTheDocument()
        expect(uploadMock).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
    })

    it('removing an uploaded file deletes it on the server', async () => {
        mockEmptyList()
        vi.spyOn(api, 'uploadAttachment').mockResolvedValue({
            id: 'f1',
            kind: 'text',
            name: 'notes.txt',
            mime: 'text/plain',
            size: 8,
        })
        const deleteMock = vi.spyOn(api, 'deleteAttachment').mockResolvedValue(null)
        const user = userEvent.setup()
        const { container } = render(<App onLogout={vi.fn()} />)
        await screen.findByText('me@x.com')

        const note = new File(['buy milk'], 'notes.txt', { type: 'text/plain' })
        await user.upload(container.querySelector('input[type="file"]'), note)
        await screen.findByText('8 B')
        await user.click(screen.getByRole('button', { name: /remove notes\.txt/i }))

        expect(deleteMock).toHaveBeenCalledWith('f1')
        expect(screen.queryByText('notes.txt')).not.toBeInTheDocument()
    })

    it('does not send while a file is still uploading', async () => {
        mockEmptyList()
        vi.spyOn(api, 'uploadAttachment').mockReturnValue(new Promise(() => { }))
        const user = userEvent.setup()
        const { container } = render(<App onLogout={vi.fn()} />)
        await screen.findByText('me@x.com')

        const note = new File(['buy milk'], 'notes.txt', { type: 'text/plain' })
        await user.upload(container.querySelector('input[type="file"]'), note)
        await user.type(screen.getByPlaceholderText(/type a message/i), 'hi')

        expect(screen.getByText('Uploading…')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled()
    })

    it('opens and closes the camera dialog from the camera button', async () => {
        mockEmptyList()
        // No camera in jsdom: the dialog shows its "not available" message
        Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true })
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('me@x.com')

        await user.click(screen.getByRole('button', { name: /take a photo/i }))
        expect(screen.getByRole('dialog', { name: /take a photo/i })).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(screen.queryByRole('dialog', { name: /take a photo/i })).not.toBeInTheDocument()
        delete navigator.mediaDevices
    })

    it('pins a conversation to the top and remembers it', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
            { id: 'b', title: 'Recipe ideas', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Recipe ideas')

        await user.click(screen.getAllByRole('button', { name: /more options/i })[1])
        await user.click(screen.getByRole('menuitem', { name: /^pin$/i }))

        const pinned = screen.getByRole('heading', { name: 'Pinned' }).closest('section')
        expect(within(pinned).getByText('Recipe ideas')).toBeInTheDocument()
        expect(within(pinned).queryByText('Trip to Cairo')).not.toBeInTheDocument()
        expect(JSON.parse(localStorage.getItem('axi-pins'))).toEqual(['b'])
        localStorage.removeItem('axi-pins')
    })

    it('renames a conversation from its menu', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        const renameMock = vi.spyOn(api, 'renameConversation').mockResolvedValue({ id: 'a', title: 'Cairo plan' })
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Trip to Cairo')

        await user.click(screen.getByRole('button', { name: /more options/i }))
        await user.click(screen.getByRole('menuitem', { name: /^rename$/i }))
        const box = screen.getByDisplayValue('Trip to Cairo')
        expect(box).toHaveFocus()
        await user.clear(box)
        await user.type(box, 'Cairo plan{Enter}')

        await waitFor(() => expect(renameMock).toHaveBeenCalledWith('a', 'Cairo plan'))
    })

    it('exports a conversation as a Markdown file from its menu', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        vi.spyOn(api, 'getConversation').mockResolvedValue({
            id: 'a',
            title: 'Trip to Cairo',
            messages: [
                { role: 'user', content: 'Hi' },
                { role: 'assistant', content: 'Hello!' },
            ],
        })
        // jsdom has no object URLs and cannot download, so both are replaced here
        URL.createObjectURL = vi.fn(() => 'blob:export')
        URL.revokeObjectURL = vi.fn()
        const downloads = []
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
            downloads.push(this.download)
        })
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Trip to Cairo')

        await user.click(screen.getByRole('button', { name: /more options/i }))
        await user.click(screen.getByRole('menuitem', { name: /export as markdown/i }))

        await waitFor(() => expect(downloads).toEqual(['Trip to Cairo.md']))
        expect(api.getConversation).toHaveBeenCalledWith('a')
        expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
    })

    it('deletes every conversation from Settings after DELETE is typed', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
            { id: 'b', title: 'Recipe ideas', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        const deleteMock = vi.spyOn(api, 'deleteConversation').mockResolvedValue(null)
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Recipe ideas')

        await user.click(screen.getByRole('button', { name: /^settings$/i }))
        await user.click(screen.getByRole('tab', { name: 'Data' }))
        await user.type(screen.getByLabelText(/type delete to confirm/i), 'DELETE')
        await user.click(screen.getByRole('button', { name: 'Delete all' }))

        await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2))
        expect(deleteMock).toHaveBeenNthCalledWith(1, 'a')
        expect(deleteMock).toHaveBeenNthCalledWith(2, 'b')
    })

    it('scrolls to the newest message when a conversation opens', async () => {
        vi.spyOn(api, 'listConversations').mockResolvedValue([
            { id: 'a', title: 'Trip to Cairo', createdAt: '', updatedAt: '', messageCount: 2 },
        ])
        vi.spyOn(api, 'getConversation').mockResolvedValue({
            id: 'a',
            title: 'Trip to Cairo',
            messages: [
                { role: 'user', content: 'Hi' },
                { role: 'assistant', content: 'Hello!' },
            ],
        })
        const user = userEvent.setup()
        render(<App onLogout={vi.fn()} />)
        await screen.findByText('Trip to Cairo')
        Element.prototype.scrollIntoView.mockClear()

        await user.click(screen.getByRole('button', { name: 'Trip to Cairo' }))

        await screen.findByText('Hello!')
        expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    })
})