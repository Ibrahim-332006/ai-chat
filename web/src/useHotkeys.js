import { useEffect, useRef } from 'react';

// For key labels such as "⌘K" or "Ctrl K"
export const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

// Ctrl+K (⌘K on Mac) runs onSearch; Ctrl+/ (⌘/) runs onToggleShortcuts.
// The listener is added once; the ref always holds the latest handlers, so they never go stale.
export function useHotkeys({ onSearch, onToggleShortcuts }) {
    const handlersRef = useRef({ onSearch, onToggleShortcuts });
    useEffect(() => {
        handlersRef.current = { onSearch, onToggleShortcuts };
    });

    useEffect(() => {
        function onKeyDown(e) {
            if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
            // e.code also works with non-Latin keyboard layouts (e.g. Arabic)
            const isK = e.key?.toLowerCase() === 'k' || e.code === 'KeyK';
            const isSlash = e.key === '/' || e.code === 'Slash';

            if (isSlash) {
                e.preventDefault();
                handlersRef.current.onToggleShortcuts();
                return;
            }
            if (!isK) return;

            e.preventDefault();
            handlersRef.current.onSearch();
        }
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
}
