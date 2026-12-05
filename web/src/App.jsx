import { useEffect, useRef, useState } from 'react';
import {
    createConversation,
    deleteConversation,
    getConversation,
    listConversations,
    sendMessageStream,
} from './api';
import './App.css';
import Markdown from 'react-markdown';

export default function App({ onLogout }) {
    const [conversations, setConversations] = useState([]);
    const [activeId, setActiveId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const abortRef = useRef(null);
    const bottomRef = useRef(null);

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
        setActiveId(id);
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
        try {
            await deleteConversation(id);
            if (id === activeId) {
                abortRef.current?.abort();
                setActiveId(null);
                setMessages([]);
            }
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    function stop() {
        abortRef.current?.abort();
    }

    async function send(e) {
        e.preventDefault();
        const text = input.trim();
        if (!text || sending) return;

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
        setSending(true);
        setMessages((prev) => [
            ...prev,
            { role: 'user', content: text },
            { role: 'assistant', content: '' },
        ]);

        const controller = new AbortController();
        abortRef.current = controller;

        try {
            await sendMessageStream(
                id,
                text,
                (piece) =>
                    setMessages((prev) => {
                        const next = [...prev];
                        const last = next[next.length - 1];
                        next[next.length - 1] = { ...last, content: last.content + piece };
                        return next;
                    }),
                controller.signal
            );
        } catch (err) {
            // Nothing should be saved on the server (error or stop), so drop the unfinished exchange
            if (err.name === 'AbortError') {
                // Only restore when this send was stopped, not when another chat was opened
                if (abortRef.current === controller) {
                    setMessages((prev) => prev.slice(0, -2));
                    setInput(text);
                }
            } else {
                setError(err.message);
                setMessages((prev) => prev.slice(0, -2));
                setInput(text);
            }
        } finally {
            setSending(false);
            refreshList().catch(() => {});
        }
    }

    return (
        <div className="app">
            <aside className="sidebar">
                <button className="new-chat" onClick={newConversation}>
                    + New chat
                </button>
                <ul>
                    {conversations.map((c) => (
                        <li key={c.id} className={c.id === activeId ? 'active' : ''}>
                            <button
                                className="title"
                                dir="auto"
                                onClick={() => openConversation(c.id)}
                            >
                                {c.title}
                            </button>
                            <button
                                className="delete"
                                aria-label="Delete conversation"
                                onClick={() => removeConversation(c.id)}
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
                        <button className="new-chat logout" onClick={onLogout}>
                Log out
        </button>
            </aside>

            <main className="chat">
                <div className="messages">
                    {messages.length === 0 && (
                        <p className="empty">Start a conversation by sending a message.</p>
                    )}
            {messages.map((m, i) => (
            <div key={i} className={`message ${m.role}`} dir="auto">
                {m.content ? (
                m.role === 'assistant' ? (
                    <Markdown>{m.content}</Markdown>
                ) : (
                    m.content
                )
                ) : sending && i === messages.length - 1 ? (
                '…'
                ) : (
                ''
                )}
            </div>
            ))}
                    <div ref={bottomRef} />
                </div>

                {error && <div className="error">{error}</div>}

                <form className="composer" onSubmit={send}>
                    <input
                        value={input}
                        dir="auto"
                        onChange={(e) => setInput(e.target.value)}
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
