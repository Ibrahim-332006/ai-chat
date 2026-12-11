import { describe, expect, it } from 'vitest'
import { groupConversations } from './groups'

describe('groupConversations', () => {
    it('puts conversations in date groups using local calendar days', () => {
        const now = new Date(2026, 11, 8, 10, 0)
        const list = [
            { id: '1', updatedAt: new Date(2026, 11, 8, 9, 0).toISOString() },
            { id: '2', updatedAt: new Date(2026, 11, 7, 23, 0).toISOString() },
            { id: '3', updatedAt: new Date(2026, 11, 3, 12, 0).toISOString() },
            { id: '4', updatedAt: new Date(2026, 10, 20, 12, 0).toISOString() },
            { id: '5', updatedAt: new Date(2026, 0, 1, 12, 0).toISOString() },
            { id: '6', updatedAt: '' },
        ]

        const result = groupConversations(list, now).map((g) => [g.label, g.items.map((c) => c.id)])

        expect(result).toEqual([
            ['Today', ['1']],
            ['Yesterday', ['2']],
            ['Previous 7 days', ['3']],
            ['Previous 30 days', ['4']],
            ['Older', ['5', '6']],
        ])
    })
})
