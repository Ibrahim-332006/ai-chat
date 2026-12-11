// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { conversationToMarkdown, exportFileName } from './sidebar'

describe('conversationToMarkdown', () => {
  it('writes the title and each message under who sent it', () => {
    const md = conversationToMarkdown({
      title: 'Trip to Cairo',
      messages: [
        { role: 'user', content: 'Plan a day', attachments: [{ id: 'f1', name: 'map.png' }] },
        { role: 'assistant', content: 'Start at the **Citadel**.' },
      ],
    })
    expect(md).toBe(
      '# Trip to Cairo\n\n## You\n\n- Attachment: map.png\n\nPlan a day\n\n## AxI\n\nStart at the **Citadel**.\n',
    )
  })
})

describe('exportFileName', () => {
  it('keeps the title but removes what Windows does not allow', () => {
    expect(exportFileName('Trip to Cairo')).toBe('Trip to Cairo.md')
    expect(exportFileName('a/b: c?')).toBe('a b c.md')
    expect(exportFileName('رحلة القاهرة')).toBe('رحلة القاهرة.md')
    expect(exportFileName('...')).toBe('conversation.md')
    expect(exportFileName('')).toBe('conversation.md')
  })
})
