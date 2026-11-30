# ai-chat

An AI chat application built step-by-step to learn Node.js, Express, and modern backend practices.

## Tech Stack

- **Node.js** >= 22 (uses `--env-file` and `--watch`)
- **Express** 5
- **@anthropic-ai/sdk** for AI
- **CommonJS** modules (`require` / `module.exports`)

## Requirements

- Node.js >= 22.0.0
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

| Command | What it does |
|---------|--------------|
| `npm run chat` | Terminal CLI chat |
| `npm start` | HTTP server on http://localhost:3000 |
| `npm run dev` | HTTP server with auto-reload (watch mode) |

## API Endpoints

### `GET /api/health`

Health check.

```bash
curl http://localhost:3000/api/health
# → {"status":"ok"}
```

### `POST /api/chat`

Send a message, get an AI reply.

**Request:**

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"hello"}'
```

**Response:**

```json
{ "reply": "Hi! How can I help you?" }
```

**Validation:**

- `message` is required
- Max length: 2000 characters

## Project Structure

```
src/
├── index.js              # CLI entry point
├── server.js             # HTTP server entry point
├── app.js                # Express app (middleware + routes)
├── ai.js                 # AI provider abstraction (with mock fallback)
├── storage.js            # Conversation persistence (JSON file)
├── routes/
│   └── chat.routes.js
├── controllers/
│   └── chat.controller.js
└── middleware/
    └── errors.js         # Centralized error handling
data/                     # Runtime data (gitignored)
```

## Environment Variables

See `.env.example`. Key variables:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | No | — | If empty, uses mock AI |
| `AI_MODEL` | No | `claude-sonnet-4-5` | Anthropic model name |
| `PORT` | No | `3000` | HTTP server port |

## Roadmap

- [x] **Phase 0**: Setup & Git
- [x] **Phase 1**: Node basics (CLI chat)
- [x] **Phase 2**: Express API
- [ ] **Phase 3**: Streaming (SSE)
- [ ] **Phase 4**: Database
- [ ] **Phase 5**: Auth & security
- [ ] **Phase 6**: Quality (validation, logging, tests, lint)
- [ ] **Phase 7**: DevOps (CI, Docker, deploy)
- [ ] **Phase 8**: Advanced features

## Security

- `.env` is gitignored and **never** committed
- API key is only read from environment variables
- Input is validated on the controller level
- Centralized error handler prevents leaking internals

## License

ISC