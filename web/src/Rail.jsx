import Logo from './Logo';
import Menu from './Menu';
import { GearIcon, HistoryIcon, PanelIcon, PlusIcon, SearchIcon } from './Icons';
import { IS_MAC } from './useHotkeys';

// Desktop only: the rail of icons is always on screen, and the sidebar opens next to it
export default function Rail({
    collapsed,
    email,
    accountItems,
    toggleRef,
    onToggle,
    onNewChat,
    onSearch,
    onHistory,
    onSettings,
}) {
    return (
        <nav className="rail" aria-label="Sidebar shortcuts">
            <Logo className="rail-logo" />
            <div className="rail-group">
                <button
                    ref={toggleRef}
                    type="button"
                    className="rail-button rail-toggle"
                    aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    aria-controls="sidebar"
                    aria-expanded={String(!collapsed)}
                    title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    onClick={onToggle}
                >
                    <PanelIcon />
                </button>
                <button type="button" className="rail-button" aria-label="New chat" title="New chat" onClick={onNewChat}>
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    className="rail-button"
                    aria-label="Search conversations"
                    title={IS_MAC ? 'Search (⌘K)' : 'Search (Ctrl+K)'}
                    onClick={onSearch}
                >
                    <SearchIcon />
                </button>
                <button
                    type="button"
                    className="rail-button"
                    aria-label="History"
                    aria-haspopup="dialog"
                    title="History"
                    onClick={onHistory}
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
                    <button type="button" className="rail-button" aria-label="Settings" title="Settings" onClick={onSettings}>
                        <GearIcon />
                    </button>
                </div>
            )}
        </nav>
    );
}