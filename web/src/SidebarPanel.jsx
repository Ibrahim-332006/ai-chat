import Logo from './Logo';
import Menu from './Menu';
import ConversationList from './ConversationList';
import { GearIcon } from './Icons';
import { IS_MAC } from './useHotkeys';

// The sidebar: a drawer on phones, a panel next to the rail on desktop
export default function SidebarPanel({
    open,
    isDesktop,
    searchRef,
    search,
    onSearchChange,
    groups,
    noMatches,
    activeId,
    pins,
    email,
    accountItems,
    onNewChat,
    onHistory,
    onSettings,
    onOpen,
    onRename,
    onTogglePin,
    onExport,
    onDelete,
}) {
    return (
        <aside id="sidebar" className={`sidebar ${open ? 'open' : ''}`}>
            <div className="brand">
                {/* On desktop the logo is at the top of the rail */}
                {!isDesktop && <Logo className="brand-mark" />}
                <span className="brand-name">AxI</span>
            </div>
            {/* On desktop New chat and History are in the rail */}
            {!isDesktop && (
                <>
                    <button className="new-chat" onClick={onNewChat}>
                        + New chat
                    </button>
                    <button type="button" className="new-chat" aria-haspopup="dialog" onClick={onHistory}>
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
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape' && search) {
                            e.stopPropagation();
                            onSearchChange('');
                        }
                    }}
                />
                {search ? (
                    <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onSearchChange('')}>
                        ×
                    </button>
                ) : (
                    <kbd className="search-shortcut" aria-hidden="true">
                        {IS_MAC ? '⌘K' : 'Ctrl K'}
                    </kbd>
                )}
            </div>

            <ConversationList
                groups={groups}
                activeId={activeId}
                pins={pins}
                search={search}
                noMatches={noMatches}
                onOpen={onOpen}
                onRename={onRename}
                onTogglePin={onTogglePin}
                onExport={onExport}
                onDelete={onDelete}
            />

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
                <button type="button" className="settings-button" aria-label="Settings" title="Settings" onClick={onSettings}>
                    <GearIcon />
                </button>
            </footer>
        </aside>
    );
}