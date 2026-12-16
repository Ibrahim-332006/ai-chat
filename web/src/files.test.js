// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ACCEPT, checkFile, formatSize } from './files'

// Only the name and size matter: the browser's type is not trusted
const file = (name, size, type = '') => ({ name, size, type })

describe('checkFile', () => {
  it('takes the type from the extension, not from the browser', () => {
    expect(checkFile(file('data.CSV', 10, 'application/vnd.ms-excel'))).toEqual({
      type: 'text/csv',
      kind: 'text',
    })
    expect(checkFile(file('notes.md', 10))).toEqual({ type: 'text/markdown', kind: 'text' })
    expect(checkFile(file('photo.JPG', 10))).toEqual({ type: 'image/jpeg', kind: 'image' })
    expect(checkFile(file('report.pdf', 10))).toEqual({ type: 'application/pdf', kind: 'pdf' })
  })

  it('rejects unknown, empty and too large files', () => {
    expect(checkFile(file('logo.svg', 10)).error).toBe('Unsupported type')
    expect(checkFile(file('README', 10)).error).toBe('Unsupported type')
    expect(checkFile(file('empty.txt', 0)).error).toBe('Empty file')
    expect(checkFile(file('big.txt', 100 * 1024 + 1)).error).toBe('Too large (max 100 KB)')
    expect(checkFile(file('big.png', 5 * 1024 * 1024 + 1)).error).toBe('Too large (max 5 MB)')
    expect(checkFile(file('ok.png', 5 * 1024 * 1024)).error).toBeUndefined()
  })
})

  it('does not treat names like constructor as a known type', () => {
    expect(checkFile(file('x.constructor', 10)).error).toBe('Unsupported type')
    expect(checkFile(file('x.__proto__', 10)).error).toBe('Unsupported type')
  })

describe('ACCEPT and formatSize', () => {
  it('lists the accepted extensions only', () => {
    expect(ACCEPT).toContain('.png')
    expect(ACCEPT).toContain('.md')
    expect(ACCEPT).not.toContain('.svg')
  })

  it('shows sizes in B, KB and MB', () => {
    expect(formatSize(512)).toBe('512 B')
    expect(formatSize(2048)).toBe('2 KB')
    expect(formatSize(1572864)).toBe('1.5 MB')
  })
})