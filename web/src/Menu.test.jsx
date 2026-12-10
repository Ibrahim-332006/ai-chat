// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Menu from './Menu'

afterEach(() => {
    cleanup()
})

describe('Menu', () => {
    it('opens, moves with the arrow keys and runs the chosen item', async () => {
        const onPin = vi.fn()
        const user = userEvent.setup()
        render(
            <Menu
                label="More options"
                icon="⋯"
                items={[
                    { label: 'Pin', onSelect: onPin },
                    { label: 'Export', onSelect: vi.fn() },
                ]}
            />,
        )
        const button = screen.getByRole('button', { name: 'More options' })
        expect(button).toHaveAttribute('aria-expanded', 'false')

        await user.click(button)
        expect(button).toHaveAttribute('aria-expanded', 'true')
        expect(screen.getByRole('menuitem', { name: 'Pin' })).toHaveFocus()

        await user.keyboard('{ArrowDown}')
        expect(screen.getByRole('menuitem', { name: 'Export' })).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(screen.getByRole('menuitem', { name: 'Pin' })).toHaveFocus()

        await user.keyboard('{Enter}')
        expect(onPin).toHaveBeenCalledTimes(1)
        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
        expect(button).toHaveFocus()
    })

    it('closes on Escape and on a click outside', async () => {
        const user = userEvent.setup()
        render(
            <>
                <Menu label="More options" icon="⋯" items={[{ label: 'Pin', onSelect: vi.fn() }]} />
                <button type="button">Outside</button>
            </>,
        )
        const button = screen.getByRole('button', { name: 'More options' })

        await user.click(button)
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
        expect(button).toHaveFocus()

        await user.click(button)
        await user.click(screen.getByRole('button', { name: 'Outside' }))
        expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    })
})
