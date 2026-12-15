# API Reference

Base URL (development): `http://localhost:3000`

All request and response bodies are JSON (UTF-8), except the streaming endpoints, which respond with Server-Sent Events.

## Conventions

### Authentication

Every endpoint except `GET /api/health` and the register/login endpoints needs a token:

```
Authorization: Bearer <token>
```

Get a token from `POST /api/auth/register` or `POST /api/auth/login`. A token is valid for 30 days or until `POST /api/auth/logout`. A missing, wrong, expired or logged-out token gets `401 authentication required`.

Conversations belong to the user who created them. Another user's conversation behaves as if it does not exist (`404`).

### Errors

Every error response has the same shape:

```json
{ "error": "message is required" }
```

| Status | When                                                                                                                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | Invalid body (`message is required`, `message is too long (max 2000)`, `email is invalid`, `Invalid JSON body`, `too many attachments (max 4)`, `attachment not found or already sent`, `file is required`) |
| 401    | Missing or invalid token (`authentication required`), or wrong credentials (`invalid email or password`)                                                                                                    |
| 404    | Unknown route, unknown conversation (`conversation not found`) or file (`attachment not found`)                                                                                                             |
| 409    | Email already registered (`email is already registered`), `nothing to regenerate`, `attachment is already sent`                                                                                             |
| 413    | File too large (`file is too large (max 100 KB)` or `(max 5 MB)`)                                                                                                                                           |
| 415    | File type not supported, or not matching the content (`unsupported file type`)                                                                                                                              |
| 429    | Rate limit exceeded                                                                                                                                                                                         |
| 502    | The AI provider failed (`AI service error`)                                                                                                                                                                 |
| 500    | Unexpected server error (`Internal server error`)                                                                                                                                                           |

The server never sends provider error details to the client. They are logged on the server only.

### Limits

- `message`: trimmed, 1 to 2000 characters. A new message that has files can have no text.
- `email`: valid address, up to 254 characters. It is stored in lowercase.
- `password`: 8 to 128 characters (the minimum is only checked at registration).
- JSON request body: 10 KB maximum. Files are uploaded as raw bytes (see [Attachments](#attachments)).
- Files: up to 4 per message, 5 MB for images and PDF, 100 KB for text files.
- Rate limit on `POST /api/chat` and `POST /api/conversations/...`: 30 requests per minute per IP (`RATE_LIMIT_PER_MIN`).
- Rate limit on `POST /api/auth/...`: 10 requests per minute per IP (`AUTH_RATE_LIMIT_PER_MIN`).
- Rate limit on `POST /api/attachments`: its own counter, also `RATE_LIMIT_PER_MIN` per IP, so uploads do not use up the chat limit.
- `GET` and `DELETE` are not rate limited. When a limit is hit the server answers `429` and sends the standard `RateLimit` headers.
- The last 20 messages of a conversation are sent to the model as context.

### CORS

Only the origins listed in the `CORS_ORIGINS` environment variable are allowed (comma-separated). When it is empty, all origins are allowed (development only).

## Health

### `GET /api/health`

Public.

```json
{ "status": "ok" }
```

## Auth

### `POST /api/auth/register`

```json
{ "email": "me@example.com", "password": "at-least-8-chars" }
```

Response `201` (the user is logged in right away):

```json
{
    "token": "mJ4...",
    "user": { "id": "2dbc6940-682f-4154-9f1f-1138945a1722", "email": "me@example.com" }
}
```

Errors: `400` (validation), `409` (email already registered).

### `POST /api/auth/login`

Same request body. Response `200`: same shape as register.

Errors: `400` (validation), `401 invalid email or password` (the same message for a wrong password and an unknown email).

### `POST /api/auth/logout`

Needs a token. Invalidates it. Response `204` (no body).

### `GET /api/auth/me`

Needs a token. Response `200`:

```json
{
    "user": {
        "id": "2dbc6940-682f-4154-9f1f-1138945a1722",
        "email": "me@example.com",
        "instructions": "Answer briefly."
    }
}
```

`instructions` are your own instructions for the AI in normal mode (`""` when none are saved).

### `PATCH /api/auth/me`

Needs a token. Saves your instructions for normal mode:

```json
{ "instructions": "Answer briefly." }
```

The value is trimmed, and an empty string clears it. Response `200`: the same shape as `GET /api/auth/me`. `400` if `instructions` is not a string or is longer than 1000 characters.

## Conversations

All endpoints below need a token.

A conversation has this shape:

```json
{
    "id": "dfade82c-271e-4b63-8d14-fd438b792ea8",
    "mode": "normal",
    "title": "hello",
    "createdAt": "2026-12-04T19:32:59.269Z",
    "updatedAt": "2026-12-04T19:36:21.277Z",
    "messages": [
        {
            "role": "user",
            "content": "hello",
            "createdAt": "2026-12-04T19:36:21.277Z",
            "attachments": [
                {
                    "id": "0b7e5c2a-3d1f-4c8e-9a6b-2f4d8e1c7a90",
                    "kind": "image",
                    "mime": "image/png",
                    "name": "photo.png",
                    "size": 20480
                }
            ]
        },
        {
            "role": "assistant",
            "content": "Hi!",
            "createdAt": "2026-12-04T19:36:21.277Z",
            "attachments": []
        }
    ]
}
```

Each message has an `attachments` list (file details without the data; download a file with `GET /api/attachments/:id`).

The title is set from the first 40 characters of the first user message, or from the name of its first file when it has no text. A new conversation is titled `New conversation` until its first message. The web app creates a conversation only when the first message is sent, and hides conversations that have no messages (`messageCount: 0`). Each conversation has a `mode` (`normal` or `hacking`), set when it is created; it never changes. Hacking mode is not enabled yet.

### `POST /api/conversations`

Creates an empty conversation. The body is optional:

```json
{ "mode": "normal" }
```

`mode` defaults to `normal`. Response `201`: the conversation object (with `"messages": []`). `400` if `mode` is not `normal` or `hacking`. `403 hacking mode is not enabled yet` for `hacking`.

### `GET /api/conversations`

Lists your conversations of one mode, most recently updated first. Query: `?mode=normal` (the default). `400` and `403` the same as `POST`. Response `200`:

```json
{
    "conversations": [
        {
            "id": "dfade82c-271e-4b63-8d14-fd438b792ea8",
            "mode": "normal",
            "title": "hello",
            "createdAt": "2026-12-04T19:32:59.269Z",
            "updatedAt": "2026-12-04T19:36:21.277Z",
            "messageCount": 2
        }
    ]
}
```

### `GET /api/conversations/:id`

Response `200`: the conversation object with all its messages. `404` if it does not exist or is not yours.

### `DELETE /api/conversations/:id`

Deletes the conversation and its messages. Response `204` (no body). `404` if it does not exist or is not yours.

### `PATCH /api/conversations/:id`

Renames the conversation.

```json
{ "title": "My chat" }
```

Response `200`: the conversation object. `400` if the title is empty or longer than 100 characters. `404` if it does not exist or is not yours.

## Messages

### `POST /api/conversations/:id/messages`

Sends a message and returns the full reply once it is ready.

```json
{ "message": "hello", "attachmentIds": ["0b7e5c2a-3d1f-4c8e-9a6b-2f4d8e1c7a90"] }
```

`attachmentIds` is optional (max 4, ids from `POST /api/attachments`). A message needs text, files, or both. Each file must be yours and not sent yet, otherwise `400 attachment not found or already sent`.

Response `200`:

```json
{ "reply": "Hi! How can I help?" }
```

Both the user message and the reply are saved only after the reply is complete. The files are linked to the message at the same moment, so after a failed or stopped reply the same `attachmentIds` can be sent again.

### `POST /api/conversations/:id/messages/stream`

Same as above, but the reply is streamed as Server-Sent Events. Authentication errors (`401`), validation errors (`400`) and `404` are returned as normal JSON responses **before** the stream starts. Once the stream has started, the status is always `200` and errors are sent as an `error` event.

Response headers: `Content-Type: text/event-stream`.

| Event   | Data                                | Meaning                               |
| ------- | ----------------------------------- | ------------------------------------- |
| `text`  | `{ "text": "Hi " }`                 | A piece of the reply. Append it.      |
| `done`  | `{}`                                | The reply is complete and was saved.  |
| `error` | `{ "message": "AI service error" }` | The stream failed. Nothing was saved. |

Example stream:

```
event: text
data: {"text":"You "}

event: text
data: {"text":"said: "}

event: done
data: {}

```

The server also sends a comment line (`: ping`) every 15 seconds to keep the connection alive. Ignore lines that do not start with `event:` or `data:`.

**Saving rules:** the exchange (user message and reply) is saved only when the stream finishes with `done`. If the stream fails, or the client closes the connection (for example, a Stop button calling `AbortController.abort()`), nothing is saved. The client should then remove the unfinished messages from the screen.

### `POST /api/conversations/:id/regenerate/stream`

Answers the last user message again, streamed with the same events as the endpoint above. The conversation must end with a user message and its reply (`409 nothing to regenerate` otherwise).

Send an empty body (`{}`) to regenerate the reply, or `{ "message": "new text" }` to edit the last user message first. The old exchange is replaced only when the new reply is complete (`done`). If the stream fails or the client stops it, the conversation stays as it was. The files of the last user message are sent to the model again; an edit only changes the text.

## Attachments

All endpoints below need a token. A file belongs to the user who uploaded it. Another user's file behaves as if it does not exist (`404`).

| Kind  | Types                                                                 | Max size |
| ----- | --------------------------------------------------------------------- | -------- |
| image | `image/png`, `image/jpeg`, `image/gif`, `image/webp`                  | 5 MB     |
| pdf   | `application/pdf`                                                     | 5 MB     |
| text  | `text/plain`, `text/markdown`, `text/csv`, `application/json` (UTF-8) | 100 KB   |

SVG and every other type are rejected with `415`. The server checks the content, not only the declared type: images and PDF by their first bytes, and text files must be valid UTF-8 with no NUL bytes.

### `POST /api/attachments`

Uploads one file as raw bytes (not JSON, not multipart). Headers:

```
Content-Type: application/octet-stream
X-File-Type: image/png
X-File-Name: photo.png
```

`X-File-Name` must be URI-encoded (for example with `encodeURIComponent`). The name is cleaned: control characters, `/` and `\` are removed, and it is cut to 200 characters (`file` when nothing is left).

Response `201`:

```json
{
    "id": "0b7e5c2a-3d1f-4c8e-9a6b-2f4d8e1c7a90",
    "kind": "image",
    "name": "photo.png",
    "mime": "image/png",
    "size": 20480
}
```

Errors: `400 file is required` (empty body), `400 invalid file name`, `413` (too large), `415 unsupported file type` (the type is not supported or does not match the content).

A file that is not sent with a message within 24 hours is deleted (the cleanup runs on the next upload).

### `GET /api/attachments/:id`

Returns the file bytes with its type as `Content-Type` and `Cache-Control: private, no-cache`. Works for sent and unsent files. `404` if it does not exist or is not yours.

### `DELETE /api/attachments/:id`

Removes a file that was not sent yet. Response `204` (no body). `404` if it does not exist or is not yours. `409 attachment is already sent` if it belongs to a message.

### How the model sees files

- **Anthropic:** images and PDF are sent as content blocks before the text. Text files are pasted into the message between `--- file: <name> ---` and `--- end of file ---`.
- **Custom provider and mock:** text only. Text files are pasted the same way, and images and PDF appear only by name (`[attached image: photo.png]`, `[attached PDF: doc.pdf]`).
- Files of older messages in the context (the last 20 messages) are sent again.

## Frontend notes

- The browser `EventSource` only supports `GET` and cannot send an `Authorization` header, so it cannot be used here. Use `fetch` with `POST` and read `response.body` with a reader, splitting events on a blank line (`\n\n`).
- Keep the token (for example in `localStorage`) and send it on every request. On any `401`, drop the token and show the login screen.
- To cancel a stream, pass an `AbortController` signal to `fetch`. The server detects the closed connection and stops.
- The mock AI is used when `ANTHROPIC_API_KEY` is empty. Its reply starts with `You said: "..."` and ends with the size of the context.
- Handle `429` by showing a message and letting the user retry later.
- Upload each file first with `POST /api/attachments`, then send the returned ids in `attachmentIds`. Browsers on Windows can report `.csv` as `application/vnd.ms-excel` and `.md` with no type, so set `X-File-Type` from the file extension.
- An `<img src>` cannot send the token, so fetch files with `fetch` and show them with `URL.createObjectURL`.
- There is no bulk endpoint. Settings → Data exports and deletes all conversations one request at a time with `GET` and `DELETE /api/conversations/:id`. These requests count against `RATE_LIMIT_PER_MIN`, so with many conversations a `429` can stop it part-way. The conversations already deleted stay deleted, and the error is shown in Settings.
