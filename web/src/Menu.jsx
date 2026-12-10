import { useEffect, useId, useRef, useState } from 'react'
import './Menu.css'

// Keep in step with the .popmenu-list width in Menu.css
const MENU_WIDTH = 200

// The list is position: fixed, so the scrolling sidebar cannot cut it off.
// It opens above the button when the button is low on the screen (like the account menu)
function placeList(button) {
    const rect = button.getBoundingClientRect()
    const above = rect.bottom > window.innerHeight * 0.6
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8))
    return {
        above,
        style: above ? { left, bottom: window.innerHeight - rect.top + 4 } : { left, top: rect.bottom + 4 },
    }
}

// A button that opens a short list of actions. Arrow keys move between them;
// Escape, Tab, a click outside or scrolling closes it
export default function Menu({ label, icon, items, buttonClassName = 'popmenu-button' }) {
    const [place, setPlace] = useState(null)
    const rootRef = useRef(null)
    const buttonRef = useRef(null)
    const listRef = useRef(null)
    const listId = useId()
    const open = place !== null

    useEffect(() => {
        if (!open) return
        // The first action takes focus, so the keyboard can use the menu at once
        listRef.current?.querySelector('[role="menuitem"]')?.focus({ preventScroll: true })

        function onMouseDown(e) {
            if (!rootRef.current?.contains(e.target)) setPlace(null)
        }
        // The list stays where it opened, so it closes when the page moves under it
        function onMove() {
            setPlace(null)
        }
        document.addEventListener('mousedown', onMouseDown)
        document.addEventListener('scroll', onMove, true)
        window.addEventListener('resize', onMove)
        return () => {
            document.removeEventListener('mousedown', onMouseDown)
            document.removeEventListener('scroll', onMove, true)
            window.removeEventListener('resize', onMove)
        }
    }, [open])

    function toggle() {
        setPlace(open ? null : placeList(buttonRef.current))
    }

    // Focus goes back to the button, so the keyboard user is never left on a removed item
    function close() {
        setPlace(null)
        buttonRef.current?.focus()
    }

    function choose(item) {
        close()
        item.onSelect()
    }

    function onKeyDown(e) {
        const options = [...listRef.current.querySelectorAll('[role="menuitem"]')]
        const index = options.indexOf(document.activeElement)
        if (e.key === 'Escape' || e.key === 'Tab') {
            e.preventDefault()
            e.stopPropagation()
            close()
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const step = e.key === 'ArrowDown' ? 1 : -1
            options[(index + step + options.length) % options.length]?.focus()
        } else if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault()
            options[e.key === 'Home' ? 0 : options.length - 1]?.focus()
        }
    }

    return (
        <div ref={rootRef} className="popmenu">
            <button
                ref={buttonRef}
                type="button"
                className={buttonClassName}
                aria-label={label}
                title={label}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                onClick={toggle}
            >
                {icon}
            </button>
            {open && (
                <div
                    ref={listRef}
                    id={listId}
                    role="menu"
                    aria-label={label}
                    className={`popmenu-list ${place.above ? 'above' : ''}`.trim()}
                    style={place.style}
                    onKeyDown={onKeyDown}
                >
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            tabIndex={-1}
                            className={`popmenu-item ${item.danger ? 'danger' : ''}`.trim()}
                            onClick={() => choose(item)}
                        >
                            {item.icon && (
                                <span className="popmenu-item-icon" aria-hidden="true">
                                    {item.icon}
                                </span>
                            )}
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
