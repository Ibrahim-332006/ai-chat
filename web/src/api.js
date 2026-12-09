const TOKEN_KEY = 'token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // Storage can be unavailable (private mode): the session just will not survive a reload
  }
}

function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Nothing to clear
  }
}

function authHeaders() {
  const token = getToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// An expired or revoked token: forget it and tell the app to show the login screen
function handleUnauthorized(res) {
  if (res.status === 401 && getToken()) {
    clearToken()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('auth:logout'))
  }
}

async function request(path, { method = 'GET', body, headers } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...authHeaders(),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    handleUnauthorized(res)
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export async function register(email, password) {
  const data = await request('/api/auth/register', { method: 'POST', body: { email, password } })
  setToken(data.token)
  return data.user
}

export async function login(email, password) {
  const data = await request('/api/auth/login', { method: 'POST', body: { email, password } })
  setToken(data.token)
  return data.user
}

export async function logout() {
  try {
    await request('/api/auth/logout', { method: 'POST' })
  } catch {
    // Even if the server is unreachable, forget the token on this device
  } finally {
    clearToken()
  }
}

export const getMe = async () => (await request('/api/auth/me')).user

export const saveInstructions = async (instructions) =>
  (await request('/api/auth/me', { method: 'PATCH', body: { instructions } })).user

export const createConversation = () => request('/api/conversations', { method: 'POST' })

export const listConversations = async () => (await request('/api/conversations')).conversations

export const getConversation = (id) => request(`/api/conversations/${id}`)

export const deleteConversation = (id) => request(`/api/conversations/${id}`, { method: 'DELETE' })

export const renameConversation = (id, title) =>
  request(`/api/conversations/${id}`, { method: 'PATCH', body: { title } })

// POSTs to a streaming endpoint and reads the SSE stream. Calls onText for each piece.
async function readStream(path, body, onText, signal) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok) {
    handleUnauthorized(res)
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (${res.status})`)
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

// attachmentIds: ids from uploadAttachment (optional, max 4)
export const sendMessageStream = (id, message, onText, signal, attachmentIds = []) =>
  readStream(
    `/api/conversations/${id}/messages/stream`,
    attachmentIds.length ? { message, attachmentIds } : { message },
    onText,
    signal,
  )

// Answers the last message again. With `message`, that message is edited first.
export const regenerateStream = (id, message, onText, signal) =>
  readStream(
    `/api/conversations/${id}/regenerate/stream`,
    message === undefined ? {} : { message },
    onText,
    signal,
  )

  // Sends the file as raw bytes. `type` overrides the browser's type (Windows can give
// .csv as application/vnd.ms-excel and .md as no type at all)
export async function uploadAttachment(file, { type, signal } = {}) {
  const res = await fetch('/api/attachments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-File-Type': type || file.type,
      'X-File-Name': encodeURIComponent(file.name),
      ...authHeaders(),
    },
    body: file,
    signal,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    handleUnauthorized(res)
    throw new Error(data.error || `Upload failed (${res.status})`)
  }
  return data
}

// Only a file that was not sent yet can be removed
export const deleteAttachment = (id) => request(`/api/attachments/${id}`, { method: 'DELETE' })

// Files need the token, so they are fetched here and shown with URL.createObjectURL
export async function getAttachmentBlob(id, signal) {
  const res = await fetch(`/api/attachments/${id}`, { headers: authHeaders(), signal })
  if (!res.ok) {
    handleUnauthorized(res)
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return res.blob()
}