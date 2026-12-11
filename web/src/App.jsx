import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import { flushSync } from 'react-dom';
import {
    createConversation,
    deleteAttachment,
    deleteConversation,
    getConversation,
    getMe,
    listConversations,
    regenerateStream,
    renameConversation,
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
import Menu from './Menu';
import { ACCEPT, MAX_FILES, checkFile } from './files';
import { groupConversations } from './groups';
import { conversationToMarkdown, downloadMarkdown, exportFileName, getPins, savePins } from './sidebar';
import { getTheme, setTheme } from './theme';

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
// "system" has no fixed answer, so ask the OS what it is showing right now
function isDarkTheme(theme) {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}
const SIDEBAR_KEY = 'axi-sidebar';
// The rail of icons is desktop only (same width as the CSS media queries)
const DESKTOP_QUERY = '(min-width: 701px)';

function getIsDesktop() {
    return window.matchMedia?.(DESKTOP_QUERY).matches ?? false;
}

// Desktop only: remembers a collapsed sidebar (storage can be blocked, e.g. private mode)
function getSidebarCollapsed() {
    try {
        return localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
    } catch {
        return false;
    }
}

function saveSidebarCollapsed(collapsed) {
    try {
        if (collapsed) localStorage.setItem(SIDEBAR_KEY, 'collapsed');
        else localStorage.removeItem(SIDEBAR_KEY);
    } catch {
        // The choice still applies for this visit
    }
}

// Sidebar toggle icon: a panel with its divider on the start side
function PanelIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path d="M9.5 4.5v15" fill="none" stroke="currentColor" strokeWidth="1.75" />
        </svg>
    );
}
// Rail icons: same size and stroke as PanelIcon
function PlusIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
    );
}

function SearchIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path d="M16 16l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
    );
}

function HistoryIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <path d="M6.5 3v4h4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 8v4l2.5 2" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
// Settings icon: same size and stroke as the other rail icons (the ⚙ glyph looked different on each system)
function GearIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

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
    const [collapsed, setCollapsed] = useState(getSidebarCollapsed);
    const [isDesktop, setIsDesktop] = useState(getIsDesktop);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [theme, setThemeChoice] = useState(getTheme);
    const [email, setEmail] = useState('');
    const [search, setSearch] = useState('');
    const [pins, setPins] = useState(getPins);
    const abortRef = useRef(null);
    const bottomRef = useRef(null);

    const searchRef = useRef(null);
    // The rail's open/close button: the only sidebar toggle, so the focus can stay on it
    const railToggleRef = useRef(null);

    const fileInputRef = useRef(null);
    const fileKeyRef = useRef(0);
    // Files picked for the next message: { key, file, type, kind, name, size, previewUrl, status, id, error, controller }
    const [pending, setPending] = useState([]);
    const cameraInputRef = useRef(null);
    const [cameraOpen, setCameraOpen] = useState(false);

    // The conversation ends with a user message and its reply: it can be regenerated or edited
    // Empty conversations stay hidden, except the open one
    const visibleConversations = conversations.filter(
        (c) => c.messageCount !== 0 || c.id === activeId
    );
    const filteredConversations = search.trim()
        ? visibleConversations.filter((c) =>
            c.title.toLowerCase().includes(search.trim().toLowerCase()))
        : visibleConversations;

    // Pinned conversations go first in their own group; the rest keep their date groups
    const pinnedConversations = filteredConversations.filter((c) => pins.includes(c.id));
    const groupedConversations = [
        ...(pinnedConversations.length ? [{ label: 'Pinned', items: pinnedConversations }] : []),
        ...groupConversations(filteredConversations.filter((c) => !pins.includes(c.id))),
    ];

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

    // Follow the window size, so the rail shows or hides when crossing the desktop width
    useEffect(() => {
        const query = window.matchMedia?.(DESKTOP_QUERY);
        if (!query?.addEventListener) return;
        const onChange = (e) => setIsDesktop(e.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Ctrl+K (⌘K on Mac) jumps to the conversation search; Ctrl+/ (⌘/) opens or closes the shortcuts list
    useEffect(() => {
        function onKeyDown(e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
            // e.code also works with non-Latin keyboard layouts (e.g. Arabic)
            const isK = e.key?.toLowerCase() === 'k' || e.code === 'KeyK';
            const isSlash = e.key === '/' || e.code === 'Slash';

            if (isSlash) {
                e.preventDefault();
                setShortcutsOpen((open) => !open);
                return;
            }
            if (!isK) return;

            e.preventDefault();
            // On mobile the sidebar is a closed drawer, so open it first
            if (window.matchMedia?.('(max-width: 700px)').matches) {
                setSidebarOpen(true);
            } else {
                // A collapsed desktop sidebar is hidden: show it now so the search can take focus
                saveSidebarCollapsed(false);
                flushSync(() => setCollapsed(false));
            }
            searchRef.current?.focus();
            searchRef.current?.select();
        }
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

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

    async function renameFromHistory(id, title) {
        try {
            await renameConversation(id, title);
            await refreshList();
        } catch (err) {
            setError(err.message);
        }
    }

    // Pins live in this browser only (the server has no pin field)
    function updatePins(next) {
        savePins(next);
        setPins(next);
    }

    function togglePin(id) {
        updatePins(pins.includes(id) ? pins.filter((p) => p !== id) : [id, ...pins]);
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

    // The rail toggle stays on screen and only changes its label; flushSync renders that first,
    // so the keyboard focus stays on the button that undoes this
    function toggleSidebar() {
        const next = !collapsed;
        saveSidebarCollapsed(next);
        flushSync(() => setCollapsed(next));
        railToggleRef.current?.focus();
    }
    // Rail → Search: show the sidebar again and put the cursor in the search box (like Ctrl+K)
    function expandAndSearch() {
        saveSidebarCollapsed(false);
        flushSync(() => setCollapsed(false));
        searchRef.current?.focus();
        searchRef.current?.select();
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
                <nav className="rail" aria-label="Sidebar shortcuts">
                    <Logo className="rail-logo" />
                    <div className="rail-group">
                        <button
                            ref={railToggleRef}
                            type="button"
                            className="rail-button rail-toggle"
                            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            aria-controls="sidebar"
                            aria-expanded={String(!collapsed)}
                            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            onClick={toggleSidebar}
                        >
                            <PanelIcon />
                        </button>
                        <button
                            type="button"
                            className="rail-button"
                            aria-label="New chat"
                            title="New chat"
                            onClick={newConversation}
                        >
                            <PlusIcon />
                        </button>
                        <button
                            type="button"
                            className="rail-button"
                            aria-label="Search conversations"
                            title={IS_MAC ? 'Search (⌘K)' : 'Search (Ctrl+K)'}
                            onClick={expandAndSearch}
                        >
                            <SearchIcon />
                        </button>
                        <button
                            type="button"
                            className="rail-button"
                            aria-label="History"
                            aria-haspopup="dialog"
                            title="History"
                            onClick={() => setHistoryOpen(true)}
                        >
                            <HistoryIcon />
                        </button>
                    </div>
                    {/* With the sidebar open, the account menu and Settings are in its footer instead */}
                    {collapsed && (
                        <div className="rail-bottom">
                            <Menu
                                label={email ? `Account: ${email}` : 'Account'}
                                buttonClassName="rail-button"
                                icon={
                                    <span className="account-avatar" aria-hidden="true">
                                        {email.charAt(0).toUpperCase() || '?'}
                                    </span>
                                }
                                items={accountItems}
                            />
                            <button
                                type="button"
                                className="rail-button"
                                aria-label="Settings"
                                title="Settings"
                                onClick={() => setSettingsOpen(true)}
                            >
                                <GearIcon />
                            </button>
                        </div>
                    )}
                </nav>
            )}
            <div
                className={`backdrop ${sidebarOpen ? 'open' : ''}`}
                aria-hidden="true"
                onClick={() => setSidebarOpen(false)}
            />
            <aside id="sidebar" className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
                <div className="brand">
                    {/* On desktop the logo is at the top of the rail */}
                    {!isDesktop && <Logo className="brand-mark" />}
                    <span className="brand-name">AxI</span>
                </div>
                {/* On desktop New chat and History are in the rail */}
                {!isDesktop && (
                    <>
                        <button className="new-chat" onClick={newConversation}>
                            + New chat
                        </button>
                        <button
                            type="button"
                            className="new-chat"
                            aria-haspopup="dialog"
                            onClick={() => setHistoryOpen(true)}
                        >
                            History
                        </button>
                    </>
                )}
                <div className="search-wrap">
                    <input
                        ref={searchRef}
                        className="search-conversations"
                        type="search"
                        dir="auto"
                        placeholder="Search conversations…"
                        aria-keyshortcuts="Control+K Meta+K"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape' && search) {
                                e.stopPropagation();
                                setSearch('');
                            }
                        }}
                    />
                    {search ? (
                        <button
                            type="button"
                            className="search-clear"
                            aria-label="Clear search"
                            onClick={() => setSearch('')}
                        >
                            ×
                        </button>
                    ) : (
                        <kbd className="search-shortcut" aria-hidden="true">
                            {IS_MAC ? '⌘K' : 'Ctrl K'}
                        </kbd>
                    )}
                </div>

                <nav className="conversation-groups" aria-label="Conversations">
                    {groupedConversations.map((group) => (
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
                                                <button
                                                    className="title"
                                                    dir="auto"
                                                    onClick={() => openConversation(c.id)}
                                                >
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
                                                            onSelect: () => togglePin(c.id),
                                                        },
                                                        {
                                                            label: 'Export as Markdown',
                                                            icon: '⤓',
                                                            onSelect: () => exportConversation(c.id),
                                                        },
                                                        {
                                                            label: 'Delete',
                                                            icon: '🗑',
                                                            danger: true,
                                                            onSelect: () => removeConversation(c.id),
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

                    {filteredConversations.length === 0 && search.trim() && (
                        <p className="empty-search">No conversations match "{search}"</p>
                    )}
                </nav>
                <footer className="sidebar-footer">
                    {/* Theme, shortcuts and log out live in the account menu; Settings keeps its own button */}
                    <Menu
                        label={email ? `Account: ${email}` : 'Account'}
                        buttonClassName="account-button"
                        icon={
                            <>
                                <span className="account-avatar" aria-hidden="true">
                                    {email.charAt(0).toUpperCase() || '?'}
                                </span>
                                <span className="account-email" dir="auto">
                                    {email}
                                </span>
                            </>
                        }
                        items={accountItems}
                    />
                    <button
                        type="button"
                        className="settings-button"
                        aria-label="Settings"
                        title="Settings"
                        onClick={() => setSettingsOpen(true)}
                    >
                        <GearIcon />
                    </button>
                </footer>
            </aside>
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
                    onRename={renameFromHistory}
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
                                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                    <path
                                        d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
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
                                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                    <path
                                        d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                    <circle cx="12" cy="13" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
                                </svg>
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
                                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                    <rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" />
                                </svg>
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
                                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                                    <path
                                        d="M12 19V5M5 12l7-7 7 7"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.25"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                </svg>
                            </button>
                        )}
                    </div>
                </form>
            </main>
        </div>
    );
}