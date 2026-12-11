// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { applyPrefs, getPref, setPref } from './prefs'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.fontSize
  delete document.documentElement.dataset.density
})

describe('prefs', () => {
  it('uses the defaults when nothing valid is saved', () => {
    localStorage.setItem('axi-font-size', 'huge')
    expect(getPref('fontSize')).toBe('default')
    expect(getPref('density')).toBe('comfortable')
  })

  it('saves and applies a choice, and the default forgets it', () => {
    setPref('fontSize', 'large')
    expect(localStorage.getItem('axi-font-size')).toBe('large')
    expect(document.documentElement.dataset.fontSize).toBe('large')

    setPref('fontSize', 'default')
    expect(localStorage.getItem('axi-font-size')).toBeNull()
    expect(document.documentElement.dataset.fontSize).toBeUndefined()
  })

  it('applies the saved choices at start', () => {
    localStorage.setItem('axi-density', 'compact')
    applyPrefs()
    expect(document.documentElement.dataset.density).toBe('compact')
  })
})
