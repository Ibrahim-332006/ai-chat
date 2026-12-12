# ai-chat

An AI chat application built step-by-step to learn Node.js, Express, and modern backend practices.

## Tech Stack

- **Node.js** >= 22.9 (uses `--env-file-if-exists` and `--watch`)
- **Express** 5
- **@anthropic-ai/sdk** for AI
- **helmet / cors / express-rate-limit** for security
- **zod** for input validation
- **CommonJS** modules (`require` / `module.exports`)
- **React 19 + Vite** frontend in `web/`, tested with Vitest and Testing Library

## Requirements

- Node.js >= 22.9.0
- An Anthropic API key (optional — falls back to mock AI)

## Setup

```bash
git clone https://github.com/Ibrahim-332006/ai-chat.git
cd ai-chat
npm install
cp .env.example .env
# Then edit .env and add your ANTHROPIC_API_KEY (optional)
```

## Run

| Command                | What it does                              |
| ---------------------- | ----------------------------------------- |
| `npm run chat`         | Terminal CLI chat                         |
| `npm start`            | HTTP server on http://localhost:3000      |
| `npm run dev`          | HTTP server with auto-reload (watch mode) |
| `npm test`             | Run tests with node:test                  |
| `npm run lint`         | Run ESLint                                |
| `npm run format`       | Format with Prettier                      |
| `npm run format:check` | Check formatting (used in CI)             |

## Frontend

The chat UI lives in `web/` (React + Vite). It has its own `package.json`.

```bash
cd web
npm install
npm run dev
```

Then open http://localhost:5173. The dev server proxies `/api` to the backend on port 3000, so start the backend first with `npm start` (from the project root).

| Command (inside `web/`) | What it does                  |
| ----------------------- | ----------------------------- |
| `npm run dev`           | Dev server on port 5173       |
| `npm run build`         | Production build into `dist/` |
| `npm run lint`          | Run ESLint on the frontend    |
| `npm test`              | Run tests with Vitest         |

What the web app does:

- Streaming replies with a Stop button, and regenerate or edit of the last message
- Conversation list grouped by date, search (Ctrl+K / Cmd+K) and a full History dialog
- A menu on each conversation: rename, pin, export as Markdown and delete (pins are saved in this browser only)
- On desktop the app fills the whole page with an always-on rail: the logo, a pill with the sidebar toggle, new chat, search and History, and the account menu and Settings at the bottom; the conversation list opens next to it
- A centered composer card on an empty chat: the text on top, attach and camera in a small pill, send/stop at the end
- File attachments: images, PDF and text files (up to 4 per message), with upload progress and an error per file, plus a camera button for photos
- Settings with four tabs:
    - **General:** one icon that cycles the theme (System → Light → Dark), text size and message spacing
    - **Personalization:** your own instructions for the AI, with ready-made templates
    - **Data:** export all conversations as Markdown, unpin all, and delete all (only after typing `DELETE`)
    - **Account:** your email and log out
- An account menu in the sidebar footer (keyboard shortcuts, theme, log out) and a keyboard shortcuts dialog (Ctrl+/ / Cmd+/)
- Theme, text size, spacing and the collapsed sidebar are remembered in this browser
- No empty conversations: a chat is saved only when its first message is sent
- Works on mobile (full screen, the sidebar becomes a drawer) and respects the reduced-motion setting

For the API contract (endpoints, errors, SSE events), see [docs/API.md](docs/API.md).

## API Endpoints

Full reference (auth, conversations, messages, streaming, attachments, errors) is in [docs/API.md](docs/API.md).

Quick check:

```bash
curl http://localhost:3000/api/health
# → {"status":"ok"}
```

## Project Structure

```
src/
├── index.js                        # CLI entry point (npm run chat)
├── server.js                       # HTTP server entry point (+ graceful shutdown)
├── app.js                          # Express app (security, logging, routes)
├── config.js                       # Environment variable validation
├── db.js                           # SQLite schema and migrations (node:sqlite)
├── migrations/
│   ├── runner.js                   # migrate(): each migration once, in a transaction
│   ├── index.js                    # The ordered list of migrations
│   ├── 001-baseline.js             # The schema before migrations existed
│   └── 002-modes.js                # conversations.mode and per-mode settings
├── auth.js                         # Password hashing and session tokens
├── ai.js                           # System prompt + askAI / streamEvents on the engine registry
├── engines/
│   ├── index.js                    # buildEngines + defaultEngine (config to engines)
│   ├── registry.js                 # EngineRegistry: register / get / list
│   ├── errors.js                   # EngineError and its codes
│   ├── plain-text.js               # Files to plain text for text-only engines
│   ├── mock.js                     # Built-in mock engine
│   ├── anthropic.js                # Claude (Anthropic SDK, real streaming)
│   ├── custom.js                   # Custom { reply } API (e.g. ngrok)
│   └── openai-compatible.js        # Ollama / vLLM / LM Studio (real SSE streaming)
├── logger.js                       # JSON structured logging
├── storage.js                      # CLI conversation persistence (JSON)
├── routes/
│   ├── attachments.routes.js       # Upload (raw bytes), download, delete
│   ├── auth.routes.js
│   └── conversations.routes.js
├── controllers/
│   ├── attachments.controller.js   # File type, size and content checks
│   ├── auth.controller.js
│   ├── conversations.controller.js
│   └── shared.js                   # Shared message validation + SSE helper
├── store/
│   ├── users.js
│   ├── attachments.js              # Uploaded files (stored in SQLite)
│   └── conversations.js
└── middleware/
    ├── auth.js                     # requireAuth
    └── errors.js                   # Centralized error handling
web/                                 # React + Vite frontend (see Frontend section)
data/                                # Runtime SQLite database (gitignored)
test/                                # node:test backend tests
docs/API.md                         # Full API reference
```

## Environment Variables

| Variable                   | Required                 | Default             | Description                                                                                                         |
| -------------------------- | ------------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`        | No                       | —                   | Anthropic key. With `AI_PROVIDER=auto`, empty means the mock AI                                                     |
| `AI_MODEL`                 | No                       | `claude-sonnet-5-5` | Anthropic model name                                                                                                |
| `AI_PROVIDER`              | No                       | `auto`              | `auto`, `mock`, `anthropic`, `custom` or `openai-compatible` (`auto` = Anthropic when a key is set, otherwise mock) |
| `CUSTOM_AI_URL`            | With `custom`            | —                   | URL of the custom model                                                                                             |
| `CUSTOM_AI_API_KEY`        | No                       | —                   | Sent to the custom model as `Authorization: Bearer ...`                                                             |
| `CUSTOM_AI_TIMEOUT_MS`     | No                       | `60000`             | Timeout for the custom model (min 1000)                                                                             |
| `OPENAI_COMPAT_URL`        | With `openai-compatible` | —                   | Base URL of an OpenAI-style server, e.g. `http://localhost:11434/v1`                                                |
| `OPENAI_COMPAT_MODEL`      | With `openai-compatible` | —                   | Model name, e.g. `llama3.1`                                                                                         |
| `OPENAI_COMPAT_API_KEY`    | No                       | —                   | Sent as a bearer token in the `Authorization` header (Ollama does not need one)                                     |
| `OPENAI_COMPAT_TIMEOUT_MS` | No                       | `120000`            | Timeout for the whole reply (min 1000)                                                                              |
| `PORT`                     | No                       | `3000`              | HTTP server port                                                                                                    |
| `NODE_ENV`                 | No                       | `development`       | `development`, `production` or `test`                                                                               |
| `CORS_ORIGINS`             | In production            | —                   | Comma-separated allowed origins (empty = all)                                                                       |
| `RATE_LIMIT_PER_MIN`       | No                       | `30`                | Max chat requests per minute per IP (uploads have their own counter with the same limit)                            |
| `AUTH_RATE_LIMIT_PER_MIN`  | No                       | `10`                | Max register/login attempts per minute per IP                                                                       |
| `DB_PATH`                  | No                       | `data/ai-chat.db`   | SQLite file, or `:memory:` for a throwaway DB                                                                       |
| `LOG_LEVEL`                | No                       | `info`              | `debug`, `info`, `warn` or `error`                                                                                  |

## Roadmap

- [x] **Phase 0**: Setup & Git
- [x] **Phase 1**: Node basics (CLI chat)
- [x] **Phase 2**: Express API
- [x] **Phase 3**: Streaming (SSE)
- [x] **Phase 4**: Database (SQLite via `node:sqlite`, users/sessions/conversations/messages)
- [x] **Phase 5**: Auth (scrypt password hashing, random session tokens stored hashed — not JWT)
- [x] **Phase 6**: Quality (tests, lint, logging, Prettier) — backend (63 tests) and frontend (94 tests)
- [ ] **Phase 7**: DevOps — CI done (GitHub Actions on `main`, `feat/**` and pull requests to `main`: lint, format check, tests, build); Docker and deploy still to do
- [ ] **Phase 8**: Advanced features — in progress (search, file attachments, camera, conversation menu with pins and Markdown export, redesigned Settings, keyboard shortcuts, collapsed sidebar rail)

## Security

- `.env` is gitignored and never committed
- API key read only from environment variables
- Input validated with zod
- Uploads: the content is checked against the declared type (file signatures, UTF-8 for text), SVG is rejected, size limits apply, and unsent files are removed after 24 hours
- Every conversation and file belongs to its owner: another user's looks like it does not exist
- helmet for security headers, CORS allow-list, IP rate limiting
- Centralized error handler prevents leaking internals
- SSE errors are sanitized server-side; details only logged
- Graceful shutdown on SIGINT/SIGTERM

## License

ISC
