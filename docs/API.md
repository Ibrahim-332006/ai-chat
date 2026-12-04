# API Reference

Base URL (local): `http://localhost:3000`

All request and response bodies are JSON (`Content-Type: application/json`), except the streaming endpoints, which return Server-Sent Events.

## Conventions

### Errors

Every error response has this shape:

```json
{ "error": "message is required" }
```

| Status | Meaning                                                                                         |
| ------ | ----------------------------------------------------------------------------------------------- |
| 400    | Validation error (`message is required`, `message is too long (max 2000)`, `Invalid JSON body`) |
| 404    | Unknown route or unknown conversation (`conversation not found`)                                |
| 429    | Rate limit exceeded (`Too many requests, please slow down.`)                                    |
| 502    | The AI provider failed (`AI service error`)                                                     |
| 500    | Unexpected server error (`Internal server error`)                                               |

Internal error details are never sent to the client. They are logged on the server.

### Limits

- `message`: a string, trimmed, 1 to 2000 characters.
- Request body: max 10 KB.
- Rate limit: `RATE_LIMIT_PER_MIN` requests per minute per IP (default 30). It counts **POST requests only** on `/api/chat` and `/api/conversations`. GET and DELETE are not counted. Limit info is returned in the `RateLimit` and `RateLimit-Policy` headers.
- History: the last 20 messages of a conversation are sent to the model.

### CORS

In production, only the origins listed in `CORS_ORIGINS` are allowed. In development, all origins are allowed.

---

## Health

### `GET /api/health`

Response `200`:

```json
{ "status": "ok" }
```

---

## Conversations

### `POST /api/conversations`

Creates an empty conversation. No body needed.

Response `201`:

```json
{
    "id": "f934b919-4fce-409d-be70-39e5063922c0",
    "title": "New conversation",
    "createdAt": "2026-12-02T13:38:44.471Z",
    "updatedAt": "2026-12-02T13:38:44.471Z",
    "messages": []
}
```

The title is set automatically from the first 40 characters of the first user message.

### `GET /api/conversations`

Lists conversations, most recently updated first.

Response `200`:

```json
{
    "conversations": [
        {
            "id": "f934b919-4fce-409d-be70-39e5063922c0",
            "title": "hello",
            "createdAt": "2026-12-02T13:38:44.471Z",
            "updatedAt": "2026-12-02T13:39:29.739Z",
            "messageCount": 2
        }
    ]
}
```

### `GET /api/conversations/:id`

Returns one conversation with all its messages.

Response `200`:

```json
{
    "id": "f934b919-4fce-409d-be70-39e5063922c0",
    "title": "hello",
    "createdAt": "2026-12-02T13:38:44.471Z",
    "updatedAt": "2026-12-02T13:39:29.739Z",
    "messages": [
        { "role": "user", "content": "hello", "createdAt": "2026-12-02T13:39:29.739Z" },
        { "role": "assistant", "content": "...", "createdAt": "2026-12-02T13:39:29.739Z" }
    ]
}
```

Errors: `404 conversation not found`.

### `DELETE /api/conversations/:id`

Deletes the conversation and all its messages.

Response `204` (no body). Errors: `404 conversation not found`.

---

## Messages

### `POST /api/conversations/:id/messages`

Sends a message and waits for the full reply.

Request:

```json
{ "message": "hello" }
```

Response `200`:

```json
{ "reply": "..." }
```

The user message and the reply are saved together after the reply completes.

Errors: `400` (validation), `404 conversation not found`, `429`, `502`.

### `POST /api/conversations/:id/messages/stream`

Same as above, but the reply is streamed as Server-Sent Events.

Request: same as above.

Response `200` with `Content-Type: text/event-stream`. Events:

| Event   | Data                              | Meaning                                    |
| ------- | --------------------------------- | ------------------------------------------ |
| `text`  | `{"text": "..."}`                 | A piece of the reply. Append it to the UI. |
| `done`  | `{}`                              | The reply is complete and was saved.       |
| `error` | `{"message": "AI service error"}` | The stream failed. Nothing was saved.      |

Example:

```
event: text
data: {"text":"You "}

event: text
data: {"text":"said: "}

event: done
data: {}
```

Notes:

- Validation errors (`400`) and `404` are returned as a normal JSON response **before** the stream starts. Check `res.ok` before reading the stream.
- The reply is saved only if the stream finishes with `done`. If the client disconnects or an `error` event is sent, nothing is saved.
- Lines starting with `: ping` are heartbeats (every 15 seconds). Ignore them.

---

## Single-message chat (no history)

### `POST /api/chat`

Request: `{ "message": "hello" }`. Response `200`: `{ "reply": "..." }`.

### `POST /api/chat/stream`

Same SSE events as the conversation stream. Nothing is saved.

---

## Notes for the frontend

### Streaming with `fetch` (not `EventSource`)

The browser `EventSource` only supports GET requests, so it cannot be used with these POST endpoints. Use `fetch` and read the response body stream:

```js
async function sendStream(conversationId, message, onText) {
    const res = await fetch(`/api/conversations/${conversationId}/messages/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
    });

    if (!res.ok) {
        const { error } = await res.json();
        throw new Error(error);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Events are separated by a blank line
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop();

        for (const block of blocks) {
            const eventLine = block.split('\n').find((l) => l.startsWith('event: '));
            const dataLine = block.split('\n').find((l) => l.startsWith('data: '));
            if (!eventLine || !dataLine) continue; // heartbeat
            const event = eventLine.slice(7);
            const data = JSON.parse(dataLine.slice(6));

            if (event === 'text') onText(data.text);
            else if (event === 'error') throw new Error(data.message);
            else if (event === 'done') return;
        }
    }
}
```

### Other tips

- Create a conversation first (`POST /api/conversations`) and keep its `id`.
- To stop a reply, abort the `fetch` (`AbortController`). The server stops the AI call and saves nothing.
- Without an API key the server answers with a simulated reply (`You said: "...". This is a simulated answer (no API key set).`), which is useful for frontend development.
