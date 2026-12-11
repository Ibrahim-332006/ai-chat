import { useEffect, useRef, useState } from 'react'
import { groupConversations } from './groups'
import './History.css'

export default function History({ conversations, activeId, onOpen, onRename, onDelete, onClose }) {
    const [search, setSearch] = useState('')
    const [editingId, setEditingId] = useState(null)
    const [editTitle, setEditTitle] = useState('')
    const searchRef = useRef(null)

    const query = search.trim().toLowerCase()
    const filtered = query
        ? conversations.filter((c) => c.title.toLowerCase().includes(query))
        : conversations
    const groups = groupConversations(filtered)

    // Start typing right away
    useEffect(() => {
        searchRef.current?.focus()
    }, [])

    // Escape closes the dialog (the search and rename boxes handle their own Escape first)
    useEffect(() => {
        function onKeyDown(e) {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [onClose])

    function startRename(conversation) {
        setEditingId(conversation.id)
        setEditTitle(conversation.title)
    }

    async function saveTitle(e) {
        e.preventDefault()
        const id = editingId
        const title = editTitle.trim()
        setEditingId(null)
        if (title) await onRename(id, title)
    }

    return (
        <div className="history-backdrop" onClick={onClose}>
            <div
                className="history-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="history-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="history-header">
                    <h2 id="history-title">History</h2>
                    <button type="button" className="history-close" aria-label="Close history" onClick={onClose}>
                        ×
                    </button>
                </div>

                <input
                    ref={searchRef}
                    className="history-search"
                    type="search"
                    dir="auto"
                    placeholder="Search conversations…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape' && search) {
                            e.stopPropagation()
                            setSearch('')
                        }
                    }}
                />

                <nav className="history-groups" aria-label="All conversations">
                    {groups.map((group) => (
                        <section key={group.label}>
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
                                                        if (e.key === 'Escape') {
                                                            e.stopPropagation()
                                                            setEditingId(null)
                                                        }
                                                    }}
                                                    onBlur={() => setEditingId(null)}
                                                />
                                            </form>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    className="title"
                                                    dir="auto"
                                                    onClick={() => onOpen(c.id)}
                                                >
                                                    {c.title}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon"
                                                    aria-label="Rename conversation"
                                                    onClick={() => startRename(c)}
                                                >
                                                    ✎
                                                </button>
                                                <button
                                                    type="button"
                                                    className="icon"
                                                    aria-label="Delete conversation"
                                                    onClick={() => onDelete(c.id)}
                                                >
                                                    ×
                                                </button>
                                            </>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}

                    {conversations.length === 0 && <p className="history-empty">No conversations yet</p>}
                    {conversations.length > 0 && filtered.length === 0 && (
                        <p className="history-empty">No conversations match "{search}"</p>
                    )}
                </nav>
            </div>
        </div>
    )
}