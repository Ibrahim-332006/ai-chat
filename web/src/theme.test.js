// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { getTheme, isDarkTheme, setTheme } from './theme'

afterEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
})

describe('theme', () => {
    it('defaults to system when nothing is saved', () => {
        expect(getTheme()).toBe('system')
        expect(document.documentElement.dataset.theme).toBeUndefined()
    })

    it('saves and applies a manual choice', () => {
        setTheme('dark')
        expect(getTheme()).toBe('dark')
        expect(document.documentElement.dataset.theme).toBe('dark')
    })

    it('goes back to system and removes the attribute', () => {
        setTheme('light')
        setTheme('system')
        expect(getTheme()).toBe('system')
        expect(document.documentElement.dataset.theme).toBeUndefined()
    })

    it('ignores an unknown saved value', () => {
        localStorage.setItem('ibo-theme', 'neon')
        expect(getTheme()).toBe('system')
    })
})

describe('isDarkTheme', () => {
    it('dark and light are fixed', () => {
        expect(isDarkTheme('dark')).toBe(true)
        expect(isDarkTheme('light')).toBe(false)
    })

    it('system is light when the browser cannot tell', () => {
        const original = window.matchMedia
        window.matchMedia = undefined
        try {
            expect(isDarkTheme('system')).toBe(false)
        } finally {
            window.matchMedia = original
        }
    })

    it('system follows what the OS is showing', () => {
        const original = window.matchMedia
        window.matchMedia = (query) => ({ matches: query === '(prefers-color-scheme: dark)' })
        try {
            expect(isDarkTheme('system')).toBe(true)
        } finally {
            window.matchMedia = original
        }
    })
})