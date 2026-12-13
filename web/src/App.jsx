import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
    createConversation,
    deleteAttachment,
    deleteConversation,
    getConversation,
    getMe,
    regenerateStream,
    sendMessageStream,
    uploadAttachment,
} from './api';
import './App.css';
import Settings from './Settings';
import Logo from './Logo';
import History from './History';
import Shortcuts from './Shortcuts';
import Attachments, { PendingFiles } from './Attachments';
import Camera from './Camera';
import Rail from './Rail';
import SidebarPanel from './SidebarPanel';
import { AttachIcon, CameraIcon, SendIcon, StopIcon } from './Icons';
import { ACCEPT, MAX_FILES, checkFile } from './files';
import { conversationToMarkdown, downloadMarkdown, exportFileName } from './sidebar';
import { getTheme, setTheme } from './theme';
import { useSidebar } from './useSidebar';
import { useHotkeys } from './useHotkeys';
import { useConversations } from './useConversations';

// "system" has no fixed answer, so ask the OS what it is showing right now
function isDarkTheme(theme) {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

export default function App({ onLogout }) {
    const [activeId, setActiveId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [editingMessage, setEditingMessage] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [theme, setThemeChoice] = useState(getTheme);
    const [email, setEmail] = useState('');
    const [search, setSearch] = useState('');
    const {
        sidebarOpen,
        setSidebarOpen,
        collapsed,
        isDesktop,
        searchRef,
        railToggleRef,
        toggleSidebar,
        expandAndSearch,
        openSearch,
    } = useSidebar();
    const {
        conversations,
        visibleConversations,
        filteredConversations,
        groupedConversations,
        pins,
        refreshList,
        renameTitle,
        updatePins,
        togglePin,
    } = useConversations({ activeId, search, setError });
    const abortRef = useRef(null);
    const bottomRef = useRef(null);

    const fileInputRef = useRef(null);
    const fileKeyRef = useRef(0);
    // Files picked for the next message: { key, file, type, kind, name, size, previewUrl, status, id, error, controller }
    const [pending, setPending] = useState([]);
    const cameraInputRef = useRef(null);
    const [cameraOpen, setCameraOpen] = useState(false);

    // The conversation ends with a user message and its reply: it can be regenerated or edited
    const canRegenerate =
        !sending &&
        messages.length >= 2 &&
        messages.at(-1).role === 'assistant' &&
        messages.at(-2).role === 'user';
    // An edit needs text. A new message needs text or a ready file, and no upload still running.
    const canSend = editingMessage
        ? input.trim() !== ''
        : !pending.some((p) => p.status === 'uploading') &&
        (input.trim() !== '' || pending.some((p) => p.status === 'ready'));

    // The signed-in email for the sidebar footer (stays empty if it cannot load)
    useEffect(() => {
        let cancelled = false;
        getMe()
            .then((user) => {
                if (!cancelled) setEmail(user?.email ?? '');
            })
            .catch(() => { });
        return () => {
            cancelled = true;
        };
    }, []);

    // Ctrl+K (⌘K on Mac) jumps to the conversation search; Ctrl+/ (⌘/) opens or closes the shortcuts list
    useHotkeys({
        onSearch: openSearch,
        onToggleShortcuts: () => setShortcutsOpen((open) => !open),
    });

    // Keep the newest message in view while replies stream in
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

    // A new chat only clears the screen. The conversation is created with its first message
    // (see send), so no empty "New conversation" is saved.
    function newConversation() {
        abortRef.current?.abort();
        setError('');
        setEditingMessage(false);
        setSidebarOpen(false);
        setActiveId(null);
        setMessages([]);
    }

    async function removeConversation(id) {
        if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
        try {
            await deleteConversation(id);
            if (pins.includes(id)) updatePins(pins.filter((p) => p !== id));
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

    // Downloads the whole conversation as a .md file, built in the browser from the saved messages
    async function exportConversation(id) {
        try {
            const conversation = await getConversation(id);
            downloadMarkdown(exportFileName(conversation.title), conversationToMarkdown(conversation));
        } catch (err) {
            setError(err.message);
        }
    }

    // Settings → Data. One request at a time, so the server's rate limit is not hit all at once.
    // Errors are shown inside Settings, so they are not caught here.
    async function exportAllConversations() {
        const full = [];
        for (const c of visibleConversations) full.push(await getConversation(c.id));
        const d = new Date();
        const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        downloadMarkdown(`axi-conversations-${date}.md`, full.map((c) => conversationToMarkdown(c)).join('\n---\n\n'));
    }

    // The server has no "delete all", so each conversation is deleted with the normal endpoint.
    // If one fails, the ones already deleted are still cleaned up here.
    async function deleteAllConversations() {
        const deleted = [];
        try {
            for (const c of conversations) {
                await deleteConversation(c.id);
                deleted.push(c.id);
            }
        } finally {
            updatePins(pins.filter((id) => !deleted.includes(id)));
            if (deleted.includes(activeId)) {
                abortRef.current?.abort();
                setEditingMessage(false);
                setActiveId(null);
                setMessages([]);
            }
            await refreshList().catch(() => { });
        }
    }

    function toggleTheme() {
        const next = isDarkTheme(theme) ? 'light' : 'dark';
        setTheme(next);
        setThemeChoice(next);
    }

    // The same account actions in the sidebar footer and in the collapsed rail
    const accountItems = [
        { label: 'Keyboard shortcuts', icon: '⌨', onSelect: () => setShortcutsOpen(true) },
        {
            label: isDarkTheme(theme) ? 'Light theme' : 'Dark theme',
            icon: isDarkTheme(theme) ? '☀' : '☾',
            onSelect: toggleTheme,
        },
        { label: 'Log out', icon: '⎋', onSelect: onLogout },
    ];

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

    // Each picked file is checked here, then uploaded on its own; a bad file shows its error in its chip
    function pickFiles(e) {
        const picked = [...e.target.files];
        e.target.value = ''; // lets the same file be picked again after removing it
        addFiles(picked);
    }

    function addFiles(picked) {
        const room = MAX_FILES - pending.length;
        if (picked.length > room) setError(`You can attach up to ${MAX_FILES} files`);

        const items = picked.slice(0, Math.max(room, 0)).map((file) => {
            const check = checkFile(file);
            fileKeyRef.current += 1;
            return {
                key: fileKeyRef.current,
                file,
                name: file.name,
                size: file.size,
                type: check.type,
                kind: check.kind ?? null,
                previewUrl: check.kind === 'image' ? URL.createObjectURL(file) : null,
                status: check.error ? 'error' : 'uploading',
                error: check.error ?? '',
                controller: new AbortController(),
            };
        });
        setPending((prev) => [...prev, ...items]);
        items.filter((item) => item.status === 'uploading').forEach(uploadPending);
    }

    function updatePending(key, changes) {
        setPending((prev) => prev.map((p) => (p.key === key ? { ...p, ...changes } : p)));
    }

    async function uploadPending(item) {
        try {
            const saved = await uploadAttachment(item.file, {
                type: item.type,
                signal: item.controller.signal,
            });
            updatePending(item.key, { status: 'ready', id: saved.id });
        } catch (err) {
            if (err.name !== 'AbortError') updatePending(item.key, { status: 'error', error: err.message });
        }
    }

    function removePending(item) {
        setPending((prev) => prev.filter((p) => p.key !== item.key));
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        if (item.status === 'uploading') item.controller.abort();
        // The server also removes unsent files after 24 hours, so a failed delete is harmless
        else if (item.status === 'ready') deleteAttachment(item.id).catch(() => { });
    }

    // Phones open their own camera app from a file input; desktops get the live preview dialog
    function openCamera() {
        if (window.matchMedia?.('(pointer: coarse)').matches) cameraInputRef.current?.click();
        else setCameraOpen(true);
    }

    // A photo from the dialog is checked and uploaded like any picked file
    function takePhoto(file) {
        setCameraOpen(false);
        addFiles([file]);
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
                    { ...previous.at(-2), content: text },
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
        if (sending || !canSend) return;

        if (editingMessage) {
            await regenerate(text);
            return;
        }

        const files = pending.filter((p) => p.status === 'ready');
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

        // The message shows its files right away (pictures from this device, no request)
        const shown = files.map(({ id: fileId, kind, name, size, previewUrl }) => ({
            id: fileId,
            kind,
            name,
            size,
            previewUrl,
        }));
        const picked = pending;
        setInput('');
        setPending([]);
        await runReply(
            (signal, onText) => sendMessageStream(id, text, onText, signal, files.map((f) => f.id)),
            {
                begin: () =>
                    setMessages((prev) => [
                        ...prev,
                        { role: 'user', content: text, attachments: shown },
                        { role: 'assistant', content: '' },
                    ]),
                rollback: () => {
                    setMessages((prev) => prev.slice(0, -2));
                    setInput(text);
                    // Nothing was saved, so the same files can be sent again
                    setPending(picked);
                },
            },
        );
    }

    return (
        <div className={`app ${collapsed ? 'sidebar-collapsed' : ''} ${isDesktop ? 'has-rail' : ''}`}>
            {/* Desktop only: the rail of icons is always on screen, and the sidebar opens next to it */}
            {isDesktop && (
                <Rail
                    collapsed={collapsed}
                    email={email}
                    accountItems={accountItems}
                    toggleRef={railToggleRef}
                    onToggle={toggleSidebar}
                    onNewChat={newConversation}
                    onSearch={expandAndSearch}
                    onHistory={() => setHistoryOpen(true)}
                    onSettings={() => setSettingsOpen(true)}
                />
            )}
            <div
                className={`backdrop ${sidebarOpen ? 'open' : ''}`}
                aria-hidden="true"
                onClick={() => setSidebarOpen(false)}
            />
            <SidebarPanel
                open={sidebarOpen}
                isDesktop={isDesktop}
                searchRef={searchRef}
                search={search}
                onSearchChange={setSearch}
                groups={groupedConversations}
                noMatches={filteredConversations.length === 0}
                activeId={activeId}
                pins={pins}
                email={email}
                accountItems={accountItems}
                onNewChat={newConversation}
                onHistory={() => setHistoryOpen(true)}
                onSettings={() => setSettingsOpen(true)}
                onOpen={openConversation}
                onRename={renameTitle}
                onTogglePin={togglePin}
                onExport={exportConversation}
                onDelete={removeConversation}
            />
            {settingsOpen && (
                <Settings
                    email={email}
                    conversationCount={visibleConversations.length}
                    pinnedCount={visibleConversations.filter((c) => pins.includes(c.id)).length}
                    onExportAll={exportAllConversations}
                    onUnpinAll={() => updatePins([])}
                    onDeleteAll={deleteAllConversations}
                    onLogout={onLogout}
                    onClose={() => {
                        setSettingsOpen(false);
                        setThemeChoice(getTheme());
                    }}
                />
            )}
            {historyOpen && (
                <History
                    conversations={visibleConversations}
                    activeId={activeId}
                    onOpen={(id) => {
                        setHistoryOpen(false);
                        openConversation(id);
                    }}
                    onRename={renameTitle}
                    onDelete={removeConversation}
                    onClose={() => setHistoryOpen(false)}
                />
            )}
            {shortcutsOpen && <Shortcuts onClose={() => setShortcutsOpen(false)} />}
            {/* chat-empty: no messages yet, so the logo and the composer sit together in the middle */}
            <main className={`chat ${messages.length === 0 ? 'chat-empty' : ''}`}>
                {/* Same drifting glow as the login page; it never catches clicks */}
                <div className="chat-glow" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                </div>
                <header className="topbar">
                    <button
                        className="menu"
                        aria-label="Open conversations"
                        onClick={() => setSidebarOpen(true)}
                    >
                        ☰
                    </button>
                    <span className="topbar-brand">AxI</span>
                </header>

                <div className="messages">
                    {messages.length === 0 && (
                        // Only the logo is shown; screen readers still hear the name
                        <div className="empty-state" role="img" aria-label="AxI">
                            <Logo size={64} />
                        </div>
                    )}
                    {messages.map((m, i) => {
                        const streaming = sending && i === messages.length - 1;
                        const isLastReply = canRegenerate && i === messages.length - 1;
                        const isLastQuestion = canRegenerate && i === messages.length - 2;
                        return (
                            <div key={i} className={`message ${m.role}`} dir="auto">
                                <Attachments files={m.attachments} />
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

                <PendingFiles files={pending} onRemove={removePending} />

                {cameraOpen && <Camera onCapture={takePhoto} onClose={() => setCameraOpen(false)} />}

                {/* A card: the text on top, then a tools row (attach and camera at the start, send/stop at the end).
                    The text comes first in the DOM too, so Tab reaches it before the buttons */}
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
                    <div className="composer-toolbar">
                        <div className="composer-tools">
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept={ACCEPT}
                                hidden
                                onChange={pickFiles}
                            />
                            <button
                                type="button"
                                className="composer-btn attach"
                                aria-label="Attach files"
                                title={`Attach files (max ${MAX_FILES})`}
                                disabled={sending || editingMessage || pending.length >= MAX_FILES}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <AttachIcon />
                            </button>
                            <input
                                ref={cameraInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                hidden
                                onChange={pickFiles}
                            />
                            <button
                                type="button"
                                className="composer-btn attach"
                                aria-label="Take a photo"
                                title="Take a photo"
                                disabled={sending || editingMessage || pending.length >= MAX_FILES}
                                onClick={openCamera}
                            >
                                <CameraIcon />
                            </button>
                        </div>
                        {sending ? (
                            <button
                                key="stop"
                                type="button"
                                className="composer-btn stop"
                                aria-label="Stop generating"
                                title="Stop"
                                onClick={stop}
                            >
                                <StopIcon />
                            </button>
                        ) : (
                            <button
                                key="send"
                                type="submit"
                                className="composer-btn"
                                aria-label="Send message"
                                title="Send (Enter)"
                                disabled={!canSend}
                            >
                                <SendIcon />
                            </button>
                        )}
                    </div>
                </form>
            </main>
        </div>
    );
}