import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
    createConversation,
    deleteConversation,
    getConversation,
    listConversations,
    regenerateStream,
    renameConversation,
    sendMessageStream,
} from './api';
import './App.css';
import Settings from './Settings';

export default function App({ onLogout }) {
    const [conversations, setConversations] = useState([]);
    const [activeId, setActiveId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editingMessage, setEditingMessage] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const abortRef = useRef(null);
    const bottomRef = useRef(null);

    // The conversation ends with a user message and its reply: it can be regenerated or edited
    const filteredConversations = search.trim()
        ? conversations.filter((c) =>
            c.title.toLowerCase().includes(search.trim().toLowerCase()))
        : conversations;

    const canRegenerate =
        !sending &&
        messages.length >= 2 &&
        messages.at(-1).role === 'assistant' &&
        messages.at(-2).role === 'user';

    async function refreshList() {
        setConversations(await listConversations());
    }

    useEffect(() => {
        let cancelled = false;
        listConversations()
            .then((list) => {
                if (!cancelled) setConversations(list);
            })
            .catch((err) => {
                if (!cancelled) setError(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    async function openConversation(id) {
        abortRef.current?.abort();
        setError('');
        setEditingMessage(false);
        setActiveId(id);
        setSidebarOpen(false);
        try {
            const conv = await getConversation(id);
            setMessages(conv.messages);
        } catch (err) {
            setError(err.message);
        }
    }

    async function newConversation() {
        abortRef.current?.abort();
        setError('');
        setEditingMessage(false);
        setSidebarOpen(false);
        try {
            const conv = await createConversation();
            setActiveId(conv.id);
            setMessages([]);
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    async function removeConversation(id) {
        if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
        try {
            await deleteConversation(id);
            if (id === activeId) {
                abortRef.current?.abort();
                setEditingMessage(false);
                setActiveId(null);
                setMessages([]);
            }
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    function startRename(conversation) {
        setEditingId(conversation.id);
        setEditTitle(conversation.title);
    }

    async function saveTitle(e) {
        e.preventDefault();
        const id = editingId;
        const title = editTitle.trim();
        setEditingId(null);
        if (!title) return;
        try {
            await renameConversation(id, title);
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    async function copyReply(text, index) {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedIndex(index);
            setTimeout(() => setCopiedIndex(null), 1500);
        } catch {
            setError('Could not copy to the clipboard');
        }
    }

    function stop() {
        abortRef.current?.abort();
    }

    function appendToLast(piece) {
        setMessages((prev) => {
            const next = [...prev];
            const last = next[next.length - 1];
            next[next.length - 1] = { ...last, content: last.content + piece };
            return next;
        });
    }

    // Runs one streamed reply. `begin` shows the new messages; `rollback` puts the screen
    // back when the reply fails or is stopped (the server saves nothing in that case).
    async function runReply(streamFn, { begin, rollback }) {
        setSending(true);
        begin();

        const controller = new AbortController();
        abortRef.current = controller;

        try {
            await streamFn(controller.signal, appendToLast);
        } catch (err) {
            if (err.name === 'AbortError') {
                // Only roll back when this reply was stopped, not when another chat was opened
                if (abortRef.current === controller) rollback();
            } else {
                setError(err.message);
                rollback();
            }
        } finally {
            setSending(false);
            refreshList().catch(() => { });
        }
    }

    function startEdit() {
        setEditingMessage(true);
        setInput(messages.at(-2).content);
    }

    function cancelEdit() {
        setEditingMessage(false);
        setInput('');
    }

    // editedText is undefined for a plain regenerate
    async function regenerate(editedText) {
        if (sending || !activeId || !canRegenerate) return;
        const id = activeId;
        const previous = messages;
        const text = editedText ?? previous.at(-2).content;

        setError('');
        setEditingMessage(false);
        setInput('');

        await runReply((signal, onText) => regenerateStream(id, editedText, onText, signal), {
            begin: () =>
                setMessages([
                    ...previous.slice(0, -2),
                    { role: 'user', content: text },
                    { role: 'assistant', content: '' },
                ]),
            rollback: () => {
                setMessages(previous);
                if (editedText !== undefined) {
                    setEditingMessage(true);
                    setInput(editedText);
                }
            },
        });
    }

    async function send(e) {
        e.preventDefault();
        const text = input.trim();
        if (!text || sending) return;

        if (editingMessage) {
            await regenerate(text);
            return;
        }

        let id = activeId;
        setError('');
        try {
            if (!id) {
                const conv = await createConversation();
                id = conv.id;
                setActiveId(id);
            }
        } catch (err) {
            setError(err.message);
            return;
        }

        setInput('');
        await runReply((signal, onText) => sendMessageStream(id, text, onText, signal), {
            begin: () =>
                setMessages((prev) => [
                    ...prev,
                    { role: 'user', content: text },
                    { role: 'assistant', content: '' },
                ]),
            rollback: () => {
                setMessages((prev) => prev.slice(0, -2));
                setInput(text);
            },
        });
    }

    return (
        <div className="app">
            {sidebarOpen && <div className="backdrop" onClick={() => setSidebarOpen(false)} />}

            <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
                <button className="new-chat" onClick={newConversation}>
                    + New chat
                </button>
                <div className="search-wrap">
                    <input
                        className="search-conversations"
                        type="search"
                        dir="auto"
                        placeholder="Search conversations…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape' && search) {
                                e.stopPropagation();
                                setSearch('');
                            }
                        }}
                    />
                    {search && (
                        <button
                            type="button"
                            className="search-clear"
                            aria-label="Clear search"
                            onClick={() => setSearch('')}
                        >
                            ×
                        </button>
                    )}
                </div>
                <ul>
                    {filteredConversations.map((c) => (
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
                                    <button
                                        className="title"
                                        dir="auto"
                                        onClick={() => openConversation(c.id)}
                                    >
                                        {c.title}
                                    </button>
                                    <button
                                        className="icon"
                                        aria-label="Rename conversation"
                                        onClick={() => startRename(c)}
                                    >
                                        ✎
                                    </button>
                                    <button
                                        className="icon"
                                        aria-label="Delete conversation"
                                        onClick={() => removeConversation(c.id)}
                                    >
                                        ×
                                    </button>
                                </>
                            )}
                        </li>
                    ))}

                    {filteredConversations.length === 0 && search.trim() && (
                        <li className="empty-search">No conversations match "{search}"</li>
                    )}

                </ul>
                <button className="new-chat logout" onClick={() => setSettingsOpen(true)}>
                    Custom instructions
                </button>
                <button className="new-chat" onClick={onLogout}>
                    Log out
                </button>
            </aside>

            {settingsOpen && <Settings onClose={() => setSettingsOpen(false)} />}

            <main className="chat">
                <header className="topbar">
                    <button
                        className="menu"
                        aria-label="Open conversations"
                        onClick={() => setSidebarOpen(true)}
                    >
                        ☰
                    </button>
                </header>

                <div className="messages">
                    {messages.length === 0 && (
                        <p className="empty">Start a conversation by sending a message.</p>
                    )}
                    {messages.map((m, i) => {
                        const streaming = sending && i === messages.length - 1;
                        const isLastReply = canRegenerate && i === messages.length - 1;
                        const isLastQuestion = canRegenerate && i === messages.length - 2;
                        return (
                            <div key={i} className={`message ${m.role}`} dir="auto">
                                {m.content ? (
                                    m.role === 'assistant' ? (
                                        <Markdown>{m.content}</Markdown>
                                    ) : (
                                        m.content
                                    )
                                ) : streaming ? (
                                    <span className="typing-dots">
                                        <span></span>
                                        <span></span>
                                        <span></span>
                                    </span>
                                ) : (
                                    ''
                                )}

                                {m.role === 'assistant' && m.content && !streaming && (
                                    <div className="actions">
                                        <button
                                            className="copy"
                                            type="button"
                                            onClick={() => copyReply(m.content, i)}
                                        >
                                            {copiedIndex === i ? 'Copied' : 'Copy'}
                                        </button>
                                        {isLastReply && (
                                            <button
                                                className="copy"
                                                type="button"
                                                onClick={() => regenerate()}
                                            >
                                                Regenerate
                                            </button>
                                        )}
                                    </div>
                                )}
                                {isLastQuestion && !editingMessage && (
                                    <div className="actions">
                                        <button className="copy" type="button" onClick={startEdit}>
                                            Edit
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    <div ref={bottomRef} />
                </div>

                {error && <div className="error">{error}</div>}

                {editingMessage && (
                    <div className="editing">
                        <span>Editing your last message</span>
                        <button type="button" onClick={cancelEdit}>
                            Cancel
                        </button>
                    </div>
                )}

                <form className="composer" onSubmit={send}>
                    <textarea
                        value={input}
                        dir="auto"
                        rows={1}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            // Enter sends, Shift+Enter adds a new line
                            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                                e.preventDefault();
                                e.currentTarget.form.requestSubmit();
                            }
                        }}
                        placeholder="Type a message…"
                        maxLength={2000}
                    />
                    {sending ? (
                        <button key="stop" type="button" onClick={stop}>
                            Stop
                        </button>
                    ) : (
                        <button key="send" type="submit" disabled={!input.trim()}>
                            Send
                        </button>
                    )}
                </form>
            </main>
        </div>
    );
}