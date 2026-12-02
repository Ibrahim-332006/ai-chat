const { randomUUID } = require('node:crypto');

const conversations = new Map();

function create() {
    const now = new Date().toISOString();
    const conversation = {
        id: randomUUID(),
        title: 'New conversation',
        createdAt: now,
        updatedAt: now,
        messages: [],
    };
    conversations.set(conversation.id, conversation);
    return conversation;
}

function list() {
    return [...conversations.values()]
        .map(({ id, title, createdAt, updatedAt, messages }) => ({
            id,
            title,
            createdAt,
            updatedAt,
            messageCount: messages.length,
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function get(id) {
    return conversations.get(id) ?? null;
}

function remove(id) {
    return conversations.delete(id);
}

// Saves the user message and the assistant reply together,
// so history never ends up with a user message that has no answer.
function addExchange(id, userText, assistantText) {
    const conversation = conversations.get(id);
    if (!conversation) return null;

    const now = new Date().toISOString();
    if (conversation.messages.length === 0) {
        conversation.title = userText.slice(0, 40);
    }
    conversation.messages.push(
        { role: 'user', content: userText, createdAt: now },
        { role: 'assistant', content: assistantText, createdAt: now }
    );
    conversation.updatedAt = now;
    return conversation;
}

module.exports = { create, list, get, remove, addExchange };
