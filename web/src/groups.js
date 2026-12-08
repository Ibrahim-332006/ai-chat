export const GROUPS = ['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'];

// Puts a conversation in a group by its last update, using the user's local calendar days
function groupLabel(dateString, now) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return 'Older';

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    // Math.round, not floor: a day can be 23 or 25 hours long around daylight saving changes
    const daysAgo = Math.round((today - day) / (24 * 60 * 60 * 1000));

    if (daysAgo <= 0) return 'Today';
    if (daysAgo === 1) return 'Yesterday';
    if (daysAgo <= 7) return 'Previous 7 days';
    if (daysAgo <= 30) return 'Previous 30 days';
    return 'Older';
}

// The list comes from the API already sorted by updatedAt (newest first), so each group keeps that order
export function groupConversations(list, now = new Date()) {
    const groups = new Map(GROUPS.map((label) => [label, []]));
    for (const conversation of list) {
        groups.get(groupLabel(conversation.updatedAt, now)).push(conversation);
    }
    return GROUPS.map((label) => ({ label, items: groups.get(label) })).filter(
        (group) => group.items.length > 0,
    );
}