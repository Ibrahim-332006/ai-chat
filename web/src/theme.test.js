// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { getTheme, setTheme } from './theme'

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