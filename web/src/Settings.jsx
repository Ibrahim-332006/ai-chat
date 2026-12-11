import { useEffect, useRef, useState } from 'react'
import { getMe, saveInstructions } from './api'
import { DENSITIES, FONT_SIZES, getPref, setPref } from './prefs'
import { THEMES, getTheme, setTheme } from './theme'
import './Settings.css'

const MAX = 1000
const THEME_LABELS = { system: 'System', light: 'Light', dark: 'Dark' }
const THEME_ICONS = { system: '◐', light: '☀', dark: '☾' }
const FONT_LABELS = { small: 'Small', default: 'Default', large: 'Large' }
const DENSITY_LABELS = { comfortable: 'Comfortable', compact: 'Compact' }

const TABS = [
  { id: 'general', label: 'General', icon: '⚙' },
  { id: 'personalization', label: 'Personalization', icon: '✦' },
  { id: 'data', label: 'Data', icon: '⛁' },
  { id: 'account', label: 'Account', icon: '◉' },
]

// One click adds the line to the custom instructions
const TEMPLATES = [
  'Answer briefly and get to the point.',
  "Explain things like I'm a beginner, step by step.",
  'Reply in Egyptian Arabic, but keep technical terms in English.',
  'Use bullet points and short headings when it helps.',
  'When you write code, add short comments that explain why.',
]

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

// A row of radio buttons that looks like one switch with several sides
function Segmented({ name, legend, options, labels, value, onChange }) {
  return (
    <fieldset className="settings-group">
      <legend>{legend}</legend>
      <div className="segmented" style={{ '--count': options.length }}>
        {options.map((option) => (
          <label key={option} className={value === option ? 'selected' : ''}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function Settings({
  email = '',
  conversationCount = 0,
  pinnedCount = 0,
  onExportAll,
  onUnpinAll,
  onDeleteAll,
  onLogout,
  onClose,
}) {
  const [tab, setTab] = useState('general')
  const [theme, setCurrentTheme] = useState(getTheme)
  const [fontSize, setFontSize] = useState(() => getPref('fontSize'))
  const [density, setDensity] = useState(() => getPref('density'))
  const nextTheme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]

  const [text, setText] = useState('')
  const [savedText, setSavedText] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const [confirmText, setConfirmText] = useState('')
  const [dataBusy, setDataBusy] = useState('')
  const [dataError, setDataError] = useState('')
  const [dataStatus, setDataStatus] = useState('')

  const tabRefs = useRef({})
  const dirty = text !== savedText

  useEffect(() => {
    let cancelled = false
    getMe()
      .then((user) => {
        if (cancelled) return
        setText(user.instructions ?? '')
        setSavedText(user.instructions ?? '')
        setLoaded(true)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // The open section takes focus, so the arrow keys work at once
  useEffect(() => {
    tabRefs.current.general?.focus()
  }, [])

  // Escape closes the dialog
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Arrow keys, Home and End move between the tabs (up/down on desktop, left/right on phones)
  function onTabKeyDown(e) {
    const index = TABS.findIndex((t) => t.id === tab)
    let next = null
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (index + 1) % TABS.length
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = TABS.length - 1
    if (next === null) return
    e.preventDefault()
    setTab(TABS[next].id)
    tabRefs.current[TABS[next].id]?.focus()
  }

  // General applies and saves right away
  function chooseTheme(value) {
    setTheme(value)
    setCurrentTheme(value)
  }

  // One click moves to the next theme: System → Light → Dark → System
  function cycleTheme() {
    chooseTheme(nextTheme)
  }

  function chooseFontSize(value) {
    setPref('fontSize', value)
    setFontSize(value)
  }

  function chooseDensity(value) {
    setPref('density', value)
    setDensity(value)
  }

  function editText(value) {
    setText(value)
    setStatus('')
  }

  function addTemplate(template) {
    const next = text.trim() ? `${text.trimEnd()}\n${template}` : template
    editText(next.slice(0, MAX))
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    setStatus('')
    setSaving(true)
    try {
      const user = await saveInstructions(text)
      // The server trims the text, so show what was really saved
      const saved = user?.instructions ?? text.trim()
      setText(saved)
      setSavedText(saved)
      setStatus('Saved')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function runData(action, fn, doneMessage) {
    setDataError('')
    setDataStatus('')
    setDataBusy(action)
    try {
      await fn()
      setDataStatus(doneMessage)
      return true
    } catch (err) {
      setDataError(err.message)
      return false
    } finally {
      setDataBusy('')
    }
  }

  async function deleteAll() {
    if (await runData('delete', onDeleteAll, 'All conversations were deleted.')) setConfirmText('')
  }

  const busy = Boolean(dataBusy)

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <div
        className="settings-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="settings-header">
          <h2 id="settings-title">Settings</h2>
          <button type="button" className="settings-close" aria-label="Close settings" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="settings-tabs" role="tablist" aria-label="Settings sections" onKeyDown={onTabKeyDown}>
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el
              }}
              type="button"
              role="tab"
              id={`settings-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`settings-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className="settings-tab"
              onClick={() => setTab(t.id)}
            >
              <span className="settings-tab-icon" aria-hidden="true">
                {t.icon}
              </span>
              {t.label}
            </button>
          ))}
        </div>

        {/* key={tab} replays the slide-in each time another section opens */}
        <div
          key={tab}
          role="tabpanel"
          id={`settings-panel-${tab}`}
          aria-labelledby={`settings-tab-${tab}`}
          className="settings-panel"
        >
          {tab === 'general' && (
            <>
              <fieldset className="settings-group">
                <legend>Appearance</legend>
                <div className="appearance-row">
                  <button
                    type="button"
                    className="appearance-toggle"
                    aria-label={`Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[nextTheme]}`}
                    title={`Switch to ${THEME_LABELS[nextTheme]}`}
                    onClick={cycleTheme}
                  >
                    {/* A new key on each switch replays the icon's turn animation, like the login page */}
                    <span key={theme} className="appearance-icon" aria-hidden="true">
                      {THEME_ICONS[theme]}
                    </span>
                  </button>
                  <span className="appearance-text">
                    <strong>{THEME_LABELS[theme]}</strong>
                    <small>{theme === 'system' ? 'Following your device' : `Click to switch to ${THEME_LABELS[nextTheme]}`}</small>
                  </span>
                  {/* The three choices in order; the current one is highlighted */}
                  <span className="appearance-steps" aria-hidden="true">
                    {THEMES.map((value) => (
                      <span key={value} className={value === theme ? 'current' : undefined}>
                        {THEME_ICONS[value]}
                      </span>
                    ))}
                  </span>
                </div>
              </fieldset>

              <Segmented
                name="font-size"
                legend="Text size"
                options={FONT_SIZES}
                labels={FONT_LABELS}
                value={fontSize}
                onChange={chooseFontSize}
              />

              <Segmented
                name="density"
                legend="Message spacing"
                options={DENSITIES}
                labels={DENSITY_LABELS}
                value={density}
                onChange={chooseDensity}
              />

              <p>These choices apply right away and are saved in this browser.</p>
            </>
          )}

          {tab === 'personalization' && (
            <form className="settings-form" onSubmit={save}>
              <div className="settings-intro">
                <h3>Custom instructions</h3>
                <p>
                  Tell the assistant how you want it to answer. These instructions are saved to your account and
                  used in every conversation.
                </p>
              </div>

              <textarea
                aria-label="Custom instructions"
                dir="auto"
                rows={7}
                maxLength={MAX}
                value={text}
                disabled={!loaded}
                placeholder="For example: answer briefly, explain like I am a beginner."
                onChange={(e) => editText(e.target.value)}
              />
              <div className="settings-meta">
                <span role="status">{dirty ? 'Unsaved changes' : status}</span>
                <span>
                  {text.length} / {MAX}
                </span>
              </div>

              <div className="settings-intro">
                <h3>Quick add</h3>
                <div className="settings-templates">
                  {TEMPLATES.map((template) => {
                    const added = text.includes(template)
                    return (
                      <button
                        key={template}
                        type="button"
                        className="settings-template"
                        disabled={!loaded || added}
                        onClick={() => addTemplate(template)}
                      >
                        <span aria-hidden="true">{added ? '✓' : '+'}</span> {template}
                      </button>
                    )
                  })}
                </div>
              </div>

              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}

              <div className="settings-actions">
                <button
                  type="button"
                  className="settings-btn"
                  disabled={!dirty || saving}
                  onClick={() => editText(savedText)}
                >
                  Discard
                </button>
                <button type="submit" className="settings-btn primary" disabled={!loaded || saving || !dirty}>
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {tab === 'data' && (
            <>
              <section className="settings-section">
                <h3>Export</h3>
                <p>Download {plural(conversationCount, 'conversation')} as one Markdown file.</p>
                <button
                  type="button"
                  className="settings-btn"
                  disabled={!conversationCount || busy}
                  onClick={() => runData('export', onExportAll, 'Your conversations were downloaded.')}
                >
                  {dataBusy === 'export' ? 'Exporting…' : 'Export all conversations'}
                </button>
              </section>

              <section className="settings-section">
                <h3>Pinned conversations</h3>
                <p>
                  {pinnedCount ? `${plural(pinnedCount, 'conversation')} pinned.` : 'Nothing is pinned.'} Pins are
                  saved in this browser only.
                </p>
                <button
                  type="button"
                  className="settings-btn"
                  disabled={!pinnedCount || busy}
                  onClick={() => runData('unpin', onUnpinAll, 'All conversations were unpinned.')}
                >
                  Unpin all
                </button>
              </section>

              <section className="settings-section danger-zone">
                <h3>Delete all conversations</h3>
                <p>Every conversation is removed for good. This cannot be undone.</p>
                <label htmlFor="settings-delete-confirm">Type DELETE to confirm</label>
                <div className="settings-confirm">
                  <input
                    id="settings-delete-confirm"
                    type="text"
                    value={confirmText}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={!conversationCount || busy}
                    onChange={(e) => setConfirmText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="settings-btn danger"
                    disabled={confirmText !== 'DELETE' || busy}
                    onClick={deleteAll}
                  >
                    {dataBusy === 'delete' ? 'Deleting…' : 'Delete all'}
                  </button>
                </div>
              </section>

              {dataError && (
                <div className="error" role="alert">
                  {dataError}
                </div>
              )}
              {dataStatus && (
                <p className="settings-done" role="status">
                  {dataStatus}
                </p>
              )}
            </>
          )}

          {tab === 'account' && (
            <>
              <div className="settings-account">
                <span className="settings-avatar" aria-hidden="true">
                  {(email[0] ?? '?').toUpperCase()}
                </span>
                <div className="settings-account-text">
                  <span>Signed in as</span>
                  <strong dir="auto" title={email}>
                    {email}
                  </strong>
                </div>
              </div>

              <section className="settings-section">
                <h3>Log out</h3>
                <p>You will need your email and password to sign in again.</p>
                <button type="button" className="settings-btn" onClick={onLogout}>
                  Log out
                </button>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
