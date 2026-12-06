
import { useEffect, useState } from 'react'
import { getMe, saveInstructions } from './api'
import './Settings.css'

const MAX = 1000

export default function Settings({ onClose }) {
  const [text, setText] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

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
      <form className="settings-card" onClick={(e) => e.stopPropagation()} onSubmit={save}>
        <h2>Custom instructions</h2>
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