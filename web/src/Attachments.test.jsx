// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Attachments from './Attachments'
import * as api from './api'

const IMAGE = { id: 'f1', kind: 'image', mime: 'image/png', name: 'cat.png', size: 1572864 }
const NOTE = { id: 'f2', kind: 'text', mime: 'text/plain', name: 'notes.txt', size: 2048 }

beforeEach(() => {
    // jsdom has no object URLs
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

describe('Attachments', () => {
    it('renders nothing when there are no files', () => {
        const { container } = render(<Attachments files={[]} />)

        expect(container).toBeEmptyDOMElement()
    })

    it('fetches an image with the token and frees it when it leaves the screen', async () => {
        vi.spyOn(api, 'getAttachmentBlob').mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
        const { unmount } = render(<Attachments files={[IMAGE]} />)

        const img = await screen.findByRole('img', { name: 'cat.png' })
        expect(img).toHaveAttribute('src', 'blob:test')
        expect(api.getAttachmentBlob).toHaveBeenCalledWith('f1', expect.anything())

        unmount()
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')
    })

    it('shows a picked image right away without a request', () => {
        vi.spyOn(api, 'getAttachmentBlob')
        render(<Attachments files={[{ ...IMAGE, previewUrl: 'blob:local' }]} />)

        expect(screen.getByRole('img', { name: 'cat.png' })).toHaveAttribute('src', 'blob:local')
        expect(api.getAttachmentBlob).not.toHaveBeenCalled()
    })

    it('shows a text file with its size and downloads it on click', async () => {
        vi.spyOn(api, 'getAttachmentBlob').mockResolvedValue(new Blob(['buy milk']))
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => { })
        const user = userEvent.setup()
        render(<Attachments files={[NOTE]} />)

        expect(screen.getByText('notes.txt')).toBeInTheDocument()
        expect(screen.getByText('2 KB')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: /download notes\.txt/i }))

        await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
        expect(api.getAttachmentBlob).toHaveBeenCalledWith('f2')
    })

    it('shows "Not available" when an image cannot be loaded', async () => {
        vi.spyOn(api, 'getAttachmentBlob').mockRejectedValue(new Error('attachment not found'))
        render(<Attachments files={[IMAGE]} />)

        expect(await screen.findByText(/not available/i)).toBeInTheDocument()
    })
})