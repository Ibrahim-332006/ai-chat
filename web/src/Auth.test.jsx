// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from
    '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Auth from './Auth'
import * as api from './api'

Element.prototype.scrollIntoView = vi.fn()

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.theme
})

describe('Auth', () => {
    it('renders the login form by default', () => {
        render(<Auth onAuth={vi.fn()} />)
        expect(screen.getByRole('heading', {
            name: /log\s*in/i
        })).toBeInTheDocument()
        expect(screen.getByRole('button', {
            name: /log\s*in/i
        })).toBeInTheDocument()
    })

    it('switches to the register form', async () => {
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)

        await user.click(screen.getByRole('button', {
            name: /sign\s*up/i
        }))

        expect(screen.getByRole('heading', {
            name: /create\s*account/i
        })).toBeInTheDocument()
        expect(screen.getByText(/at\s*least\s*8\s*characters/i)).toBeInTheDocument()
    })

    it('calls login with the typed credentials and reports success',
        async () => {
            const loginMock = vi.spyOn(api, 'login').mockResolvedValue({
                id:
                    '1', email: 'me@x.com'
            })
            const onAuth = vi.fn()
            const user = userEvent.setup()
            render(<Auth onAuth={onAuth} />)

            await user.type(screen.getByPlaceholderText(/email/i),
                'me@x.com')
            await user.type(screen.getByPlaceholderText(/password/i),
                'secret123')
            await user.click(screen.getByRole('button', {
                name: /log\s*in/i
            }))

            await waitFor(() => expect(onAuth).toHaveBeenCalledTimes(1))
            expect(loginMock).toHaveBeenCalledWith('me@x.com', 'secret123')
        })

    it('shows the server error message when login fails', async () => {
        vi.spyOn(api, 'login').mockRejectedValue(new Error('invalid emailor password'))
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)

        await user.type(screen.getByPlaceholderText(/email/i),
            'me@x.com')
        await user.type(screen.getByPlaceholderText(/password/i),
            'wrong1234')
        await user.click(screen.getByRole('button', {
            name: /log\s*in/i
        }))

        expect(await screen.findByText(/invalid\s*email\s*or\s*password/i
        )).toBeInTheDocument()
    })

    it('calls register (not login) when in register mode', async () => {
        const registerMock = vi
            .spyOn(api, 'register')
            .mockResolvedValue({ id: '2', email: 'new@x.com' })
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)

        await user.click(screen.getByRole('button', {
            name: /sign\s*up/i
        }))
        await user.type(screen.getByPlaceholderText(/email/i),
            'new@x.com')
        await user.type(screen.getByPlaceholderText(/password/i),
            'brandnew1')
        await user.click(screen.getByRole('button', {
            name: /sign\s*up/i
        }))

        await waitFor(() =>
            expect(registerMock).toHaveBeenCalledWith('new@x.com', 'brandnew1'))
    })

    it('shows and hides the password', async () => {
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)
        const passwordInput = screen.getByLabelText('Password')

        expect(passwordInput).toHaveAttribute('type', 'password')
        await user.click(screen.getByRole('button', { name: /show password/i }))
        expect(passwordInput).toHaveAttribute('type', 'text')
        await user.click(screen.getByRole('button', { name: /hide password/i }))
        expect(passwordInput).toHaveAttribute('type', 'password')
    })

    it('switches the theme from the login page', async () => {
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)

        await user.click(screen.getByRole('button', { name: /switch to dark theme/i }))

        expect(localStorage.getItem('ibo-theme')).toBe('dark')
        expect(document.documentElement.dataset.theme).toBe('dark')
        expect(screen.getByRole('button', { name: /switch to light theme/i })).toBeInTheDocument()
    })

    it('shows a spinner and keeps the button busy while logging in', async () => {
        // A login that never finishes, so the busy state stays on screen
        vi.spyOn(api, 'login').mockReturnValue(new Promise(() => { }))
        const user = userEvent.setup()
        const { container } = render(<Auth onAuth={vi.fn()} />)

        await user.type(screen.getByPlaceholderText(/email/i), 'me@x.com')
        await user.type(screen.getByPlaceholderText(/password/i), 'secret123')
        await user.click(screen.getByRole('button', { name: /log\s*in/i }))

        const busyButton = await screen.findByRole('button', { name: /logging in/i })
        expect(busyButton).toBeDisabled()
        expect(busyButton).toHaveAttribute('aria-busy', 'true')
        expect(container.querySelector('.auth-spinner')).toBeInTheDocument()
    })

    it('keeps focus on the switch button after changing the form', async () => {
        const user = userEvent.setup()
        render(<Auth onAuth={vi.fn()} />)

        await user.click(screen.getByRole('button', { name: /sign\s*up/i }))

        expect(screen.getByRole('button', { name: /already have an account/i })).toHaveFocus()
    })
})
