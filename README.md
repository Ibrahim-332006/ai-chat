# ai-chat

An AI chat application built step-by-step to learn Node.js, Express, and modern backend practices.

## Tech Stack

- **Node.js** >= 22.9 (uses `--env-file-if-exists` and `--watch`)
- **Express** 5
- **@anthropic-ai/sdk** for AI
- **helmet / cors / express-rate-limit** for security
- **zod** for input validation
- **CommonJS** modules (`require` / `module.exports`)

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

| Command          | What it does                              |
| ---------------- | ------------------------------------------ |
| `npm run chat`   | Terminal CLI chat                         |
| `npm start`      | HTTP server on http://localhost:3000      |
| `npm run dev`    | HTTP server with auto-reload (watch mode) |
| `npm test`       | Run tests with node:test                  |
| `npm run lint`   | Run ESLint                                |
| `npm run format` | Format with Prettier                      |

## Frontend

The chat UI lives in `web/` (React + Vite). It has its own `package.json`.

```bash
cd web
npm install
npm run dev
```

Then open http://localhost:5173. The dev server proxies `/api` to the backend on port 3000, so start the backend first with `npm start` (from the project root).

| Command (inside `web/`) | What it does                  |
| ------------------------ | ------------------------------ |
| `npm run dev`            | Dev server on port 5173       |
| `npm run build`          | Production build into `dist/` |
| `npm run lint`           | Run ESLint on the frontend    |

For the API contract (endpoints, errors, SSE events), see [docs/API.md](docs/API.md).

## API Endpoints

Full reference (auth, conversations, messages, streaming, errors) is in [docs/API.md](docs/API.md).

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
├── auth.js                         # Password hashing and session tokens
├── ai.js                           # AI provider (Anthropic + mock fallback)
├── ai-custom.js                    # Custom AI adapter (fetch-based, e.g. ngrok)
├── logger.js                       # JSON structured logging
├── storage.js                      # CLI conversation persistence (JSON)
├── routes/
│   ├── auth.routes.js
│   └── conversations.routes.js
├── controllers/
│   ├── auth.controller.js
│   ├── conversations.controller.js
│   └── shared.js                   # Shared message validation + SSE helper
├── store/
│   ├── users.js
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

| Variable             | Required | Default             | Description                                   |
| --------------------- | -------- | -------------------- | ----------------------------------------------- |
| `ANTHROPIC_API_KEY`  | No       | —                   | If empty, uses mock AI                        |
| `AI_MODEL`           | No       | `claude-sonnet-5-5` | Anthropic model name                          |
| `PORT`               | No       | `3000`              | HTTP server port                              |
| `CORS_ORIGINS`       | No       | —                   | Comma-separated allowed origins (empty = all) |
| `RATE_LIMIT_PER_MIN` | No       | `30`                | Max requests per minute per IP                |

## Roadmap

- [x] **Phase 0**: Setup & Git
- [x] **Phase 1**: Node basics (CLI chat)
- [x] **Phase 2**: Express API
- [x] **Phase 3**: Streaming (SSE)
- [x] **Phase 4**: Database (SQLite via `node:sqlite`, users/sessions/conversations/messages)
- [x] **Phase 5**: Auth (scrypt password hashing, random session tokens stored hashed — not JWT)
- [x] **Phase 6**: Quality (tests, lint, logging) — backend (46 tests) and frontend (`api.js`, `App.jsx`, `Auth.jsx`, `Settings.jsx`, 23 tests) all covered
- [ ] **Phase 7**: DevOps (CI, Docker, deploy)
- [ ] **Phase 8**: Advanced features

## Security

- `.env` is gitignored and never committed
- API key read only from environment variables
- Input validated with zod
- helmet for security headers, CORS allow-list, IP rate limiting
- Centralized error handler prevents leaking internals
- SSE errors are sanitized server-side; details only logged
- Graceful shutdown on SIGINT/SIGTERM

## License

ISC
