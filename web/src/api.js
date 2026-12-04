async function request(path, options) {
  const res = await fetch(path, options)
  if (res.status === 204) return null
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`)
  return body
}

export const createConversation = () =>
  request('/api/conversations', { method: 'POST' })

export const listConversations = async () =>
  (await request('/api/conversations')).conversations

export const getConversation = (id) => request(`/api/conversations/${id}`)

export const deleteConversation = (id) =>
  request(`/api/conversations/${id}`, { method: 'DELETE' })

// Sends a message and reads the SSE stream. Calls onText for each piece.
export async function sendMessageStream(id, message, onText, signal) {
  const res = await fetch(`/api/conversations/${id}/messages/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
    signal,
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true })

    // Events are separated by a blank line
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop()

    for (const block of blocks) {
      const lines = block.split('\n')
      const eventLine = lines.find((l) => l.startsWith('event: '))
      const dataLine = lines.find((l) => l.startsWith('data: '))
      if (!eventLine || !dataLine) continue // heartbeat
      const event = eventLine.slice(7)
      const data = JSON.parse(dataLine.slice(6))

      if (event === 'text') onText(data.text)
      else if (event === 'error') throw new Error(data.message)
      else if (event === 'done') return
    }
  }
}