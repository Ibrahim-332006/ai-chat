
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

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

// The sidebar's state: the mobile drawer (sidebarOpen), the remembered desktop collapse,
// and whether the window is wide enough for the rail
export function useSidebar() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(getSidebarCollapsed);
    const [isDesktop, setIsDesktop] = useState(getIsDesktop);
    const searchRef = useRef(null);
    // The rail's open/close button: the only sidebar toggle, so the focus can stay on it
    const railToggleRef = useRef(null);

    // Follow the window size, so the rail shows or hides when crossing the desktop width
    useEffect(() => {
        const query = window.matchMedia?.(DESKTOP_QUERY);
        if (!query?.addEventListener) return;
        const onChange = (e) => setIsDesktop(e.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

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

    // Ctrl+K (⌘K): the same, but on mobile the sidebar is a closed drawer, so open it first
    function openSearch() {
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

    return {
        sidebarOpen,
        setSidebarOpen,
        collapsed,
        isDesktop,
        searchRef,
        railToggleRef,
        toggleSidebar,
        expandAndSearch,
        openSearch,
    };
}
