import { useEffect, useState } from 'react'
import { getMe, saveInstructions } from './api'
import { THEMES, getTheme, setTheme } from './theme'
import './Settings.css'

const MAX = 1000
const THEME_LABELS = { system: 'System', light: 'Light', dark: 'Dark' }

export default function Settings({ onClose }) {
  const [text, setText] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [theme, setCurrentTheme] = useState(getTheme)

  useEffect(() => {
    let cancelled = false
    getMe()
      .then((user) => {
        if (cancelled) return
        setText(user.instructions ?? '')
        setLoaded(true)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Escape closes the dialog, like Cancel
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Appearance applies and saves right away; Save/Cancel are only for the instructions
  function chooseTheme(value) {
    setTheme(value)
    setCurrentTheme(value)
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await saveInstructions(text)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="settings-backdrop" onClick={onClose}>
      <form
        className="settings-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <h2 id="settings-title">Settings</h2>

        <fieldset className="theme-options">
          <legend>Appearance</legend>
          <div className="theme-choices">
            {THEMES.map((value) => (
              <label key={value} className={theme === value ? 'selected' : ''}>
                <input
                  type="radio"
                  name="theme"
                  value={value}
                  checked={theme === value}
                  onChange={() => chooseTheme(value)}
                />
                {THEME_LABELS[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <h3>Custom instructions</h3>
        <p>
          Tell the assistant how you want it to answer. These instructions are used in every
          conversation.
        </p>

        <textarea
          dir="auto"
          rows={8}
          maxLength={MAX}
          value={text}
          disabled={!loaded}
          placeholder="For example: answer briefly, explain like I am a beginner."
          onChange={(e) => setText(e.target.value)}
        />
        <small>
          {text.length} / {MAX}
        </small>

        {error && <div className="error">{error}</div>}

        <div className="settings-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={!loaded || saving}>
            Save
          </button>
        </div>
      </form>
    </div>
  )
}