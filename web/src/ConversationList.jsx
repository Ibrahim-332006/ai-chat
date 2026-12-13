import { useState } from 'react';
import Menu from './Menu';

// The sidebar's conversation groups. A rename is edited in place, so its state lives here.
export default function ConversationList({
    groups,
    activeId,
    pins,
    search,
    noMatches,
    onOpen,
    onRename,
    onTogglePin,
    onExport,
    onDelete,
}) {
    const [editingId, setEditingId] = useState(null);
    const [editTitle, setEditTitle] = useState('');

    function startRename(conversation) {
        setEditingId(conversation.id);
        setEditTitle(conversation.title);
    }

    function saveTitle(e) {
        e.preventDefault();
        const id = editingId;
        const title = editTitle.trim();
        setEditingId(null);
        if (!title) return;
        onRename(id, title);
    }

    return (
        <nav className="conversation-groups" aria-label="Conversations">
            {groups.map((group) => (
                <section key={group.label} className="conversation-group">
                    <h3 className="group-label">{group.label}</h3>
                    <ul>
                        {group.items.map((c) => (
                            <li key={c.id} className={c.id === activeId ? 'active' : ''}>
                                {editingId === c.id ? (
                                    <form className="rename" onSubmit={saveTitle}>
                                        <input
                                            autoFocus
                                            dir="auto"
                                            value={editTitle}
                                            maxLength={100}
                                            onChange={(e) => setEditTitle(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Escape') setEditingId(null);
                                            }}
                                            onBlur={() => setEditingId(null)}
                                        />
                                    </form>
                                ) : (
                                    <>
                                        <button className="title" dir="auto" onClick={() => onOpen(c.id)}>
                                            {c.title}
                                        </button>
                                        {/* Rename, pin, export and delete all live in one menu, so the title gets the room */}
                                        <Menu
                                            label="More options"
                                            icon="⋯"
                                            buttonClassName="icon"
                                            items={[
                                                {
                                                    label: 'Rename',
                                                    icon: '✎',
                                                    onSelect: () => startRename(c),
                                                },
                                                {
                                                    label: pins.includes(c.id) ? 'Unpin' : 'Pin',
                                                    icon: '📌',
                                                    onSelect: () => onTogglePin(c.id),
                                                },
                                                {
                                                    label: 'Export as Markdown',
                                                    icon: '⤓',
                                                    onSelect: () => onExport(c.id),
                                                },
                                                {
                                                    label: 'Delete',
                                                    icon: '🗑',
                                                    danger: true,
                                                    onSelect: () => onDelete(c.id),
                                                },
                                            ]}
                                        />
                                    </>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}

            {noMatches && search.trim() && <p className="empty-search">No conversations match "{search}"</p>}
        </nav>
    );
}