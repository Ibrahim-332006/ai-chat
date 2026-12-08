// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Logo from './Logo'

afterEach(() => {
    cleanup()
})

describe('Logo', () => {
    it('is decorative, so screen readers read the IBO name next to it instead', () => {
        const { container } = render(<Logo />)
        const svg = container.querySelector('svg')

        expect(svg).toHaveAttribute('aria-hidden', 'true')
        expect(svg).toHaveAttribute('width', '28')
    })

    it('uses the given size and keeps its own class next to the given one', () => {
        const { container } = render(<Logo size={40} className="brand-mark" />)
        const svg = container.querySelector('svg')

        expect(svg).toHaveAttribute('width', '40')
        expect(svg).toHaveClass('logo', 'brand-mark')
    })
})