import { useEffect, useState } from 'react';
import { deleteConversation, getConversation, getMe } from './api';
import './App.css';
import Settings from './Settings';
import History from './History';
import Shortcuts from './Shortcuts';
import Rail from './Rail';
import SidebarPanel from './SidebarPanel';
import MessageList from './MessageList';
import Composer from './Composer';
import { conversationToMarkdown, downloadMarkdown, exportFileName } from './sidebar';
import { getTheme, isDarkTheme, setTheme } from './theme';
import { useSidebar } from './useSidebar';
import { useHotkeys } from './useHotkeys';
import { useConversations } from './useConversations';
import { useAttachments } from './useAttachments';
import { useChat } from './useChat';

export default function App({ onLogout }) {
    // The open conversation. It lives here, not in useChat, because useConversations needs it
    // and useChat needs useConversations' refreshList (see useChat.js)
    const [activeId, setActiveId] = useState(null);
    const [error, setError] = useState('');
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

    // The messages of the open conversation, and sending, stopping, regenerating and editing a reply
    const {
        messages,
        input,
        setInput,
        sending,
        editingMessage,
        canRegenerate,
        canSend,
        loadConversation,
        resetChat,
        stop,
        startEdit,
        cancelEdit,
        regenerate,
        send,
    } = useChat({ activeId, setActiveId, pending, setPending, setError, refreshList });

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

    function openConversation(id) {
        setSidebarOpen(false);
        return loadConversation(id);
    }

    // A new chat only clears the screen. The conversation is created with its first message
    // (see send in useChat), so no empty "New conversation" is saved.
    function newConversation() {
        setError('');
        setSidebarOpen(false);
        resetChat();
    }

    async function removeConversation(id) {
        if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
        try {
            await deleteConversation(id);
            if (pins.includes(id)) updatePins(pins.filter((p) => p !== id));
            if (id === activeId) resetChat();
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
            if (deleted.includes(activeId)) resetChat();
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