import { useEffect, useRef, useState } from 'react';
import {
    createConversation,
    deleteConversation,
    getConversation,
    getMe,
    regenerateStream,
    sendMessageStream,
} from './api';
import './App.css';
import Settings from './Settings';
import History from './History';
import Shortcuts from './Shortcuts';
import Rail from './Rail';
import SidebarPanel from './SidebarPanel';
import MessageList from './MessageList';
import Composer from './Composer';
import { conversationToMarkdown, downloadMarkdown, exportFileName } from './sidebar';
import { getTheme, setTheme } from './theme';
import { useSidebar } from './useSidebar';
import { useHotkeys } from './useHotkeys';
import { useConversations } from './useConversations';
import { useAttachments } from './useAttachments';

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

    // Files picked for the next message, their uploads, and the camera
    const {
        pending,
        setPending,
        cameraInputRef,
        cameraOpen,
        setCameraOpen,
        pickFiles,
        removePending,
        openCamera,
        takePhoto,
    } = useAttachments({ setError });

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

                <MessageList
                    messages={messages}
                    sending={sending}
                    canRegenerate={canRegenerate}
                    editingMessage={editingMessage}
                    onRegenerate={regenerate}
                    onEdit={startEdit}
                    onError={setError}
                />

                {error && <div className="error">{error}</div>}

                <Composer
                    input={input}
                    onInputChange={setInput}
                    onSubmit={send}
                    onStop={stop}
                    sending={sending}
                    canSend={canSend}
                    editingMessage={editingMessage}
                    onCancelEdit={cancelEdit}
                    pending={pending}
                    onPickFiles={pickFiles}
                    onRemoveFile={removePending}
                    cameraInputRef={cameraInputRef}
                    cameraOpen={cameraOpen}
                    onOpenCamera={openCamera}
                    onTakePhoto={takePhoto}
                    onCloseCamera={() => setCameraOpen(false)}
                />
            </main>
        </div>
    );
}