import { useEffect, useRef } from 'react'
import './Shortcuts.css'

// ⌘ on Apple devices, Ctrl everywhere else
const MOD = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'

// Keep in step with the key handlers in App.jsx (Ctrl+K, Ctrl+/, Enter, Escape)
const SHORTCUTS = [
    { label: 'Search conversations', keys: [MOD, 'K'] },
    { label: 'Show keyboard shortcuts', keys: [MOD, '/'] },
    { label: 'Send message', keys: ['Enter'] },
    { label: 'New line in a message', keys: ['Shift', 'Enter'] },
    { label: 'Close a dialog or menu, or clear the search', keys: ['Esc'] },
]

export default function Shortcuts({ onClose }) {
    const closeRef = useRef(null)

    // Focus starts on Close, and goes back to where it was when the dialog closes
    useEffect(() => {
        const previous = document.activeElement
        closeRef.current?.focus()
        return () => previous?.focus?.()
    }, [])

    useEffect(() => {
        function onKeyDown(e) {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [onClose])

    return (
        <div className="shortcuts-backdrop" onClick={onClose}>
            <div
                className="shortcuts-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="shortcuts-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="shortcuts-header">
                    <h2 id="shortcuts-title">Keyboard shortcuts</h2>
                    <button
                        ref={closeRef}
                        type="button"
                        className="shortcuts-close"
                        aria-label="Close keyboard shortcuts"
                        onClick={onClose}
                    >
                        ×
                    </button>
                </div>
                <dl className="shortcuts-list">
                    {SHORTCUTS.map((s) => (
                        <div key={s.label} className="shortcuts-row">
                            <dt>{s.label}</dt>
                            <dd>
                                {s.keys.map((key) => (
                                    <kbd key={key}>{key}</kbd>
                                ))}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </div>
    )
}