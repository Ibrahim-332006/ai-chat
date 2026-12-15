export const GROUPS = ['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'] as const;

// One of the five labels above, and nothing else
export type GroupLabel = (typeof GROUPS)[number];

// The only field grouping needs; the rest of each conversation is kept as it is
export interface Dated {
    updatedAt: string;
}

export interface Group<T> {
    label: GroupLabel;
    items: T[];
}

// Puts a conversation in a group by its last update, using the user's local calendar days
function groupLabel(dateString: string, now: Date): GroupLabel {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return 'Older';

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    // Math.round, not floor: a day can be 23 or 25 hours long around daylight saving changes
    const daysAgo = Math.round((today.getTime() - day.getTime()) / (24 * 60 * 60 * 1000));

    if (daysAgo <= 0) return 'Today';
    if (daysAgo === 1) return 'Yesterday';
    if (daysAgo <= 7) return 'Previous 7 days';
    if (daysAgo <= 30) return 'Previous 30 days';
    return 'Older';
}

// The list comes from the API already sorted by updatedAt (newest first), so each group keeps that order
export function groupConversations<T extends Dated>(list: readonly T[], now: Date = new Date()): Group<T>[] {
    const groups = new Map(GROUPS.map((label): [GroupLabel, T[]] => [label, []]));
    for (const conversation of list) {
        // Every label is in the map from the line above, so get() always finds it
        groups.get(groupLabel(conversation.updatedAt, now))!.push(conversation);
    }
    return GROUPS.map((label) => ({ label, items: groups.get(label)! })).filter(
        (group) => group.items.length > 0,
    );
}