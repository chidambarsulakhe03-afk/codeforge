# CodeForge

CodeForge is a local AI coding assistant with a React chat UI, an Express API, and one shared Ollama model routed through specialized coding agents.

## Requirements

- Node.js 20+ and npm
- [Ollama for Windows](https://ollama.com/download/windows)

Supabase is not required for the default guest experience.

## Run on Windows

From `D:\codeforge`:

```powershell
npm install
ollama pull qwen2.5-coder:3b
npm run dev
```

Open `http://localhost:5173`. The frontend listens on the local machine at port 5173 and the API at port 3001. Check `http://localhost:3001/api/health` for Ollama status.

For a production frontend build, run `npm run build`; run tests with `npm test`; start the API with `npm start`.

## Guest mode and chat storage

CodeForge opens directly to chat without sign-in, email, phone, or an account setup screen. Conversations are stored in this browser's local storage. They are not synced to Supabase or other devices; clearing browser data removes them.

The guest chat endpoint is unauthenticated and is bound to `127.0.0.1`, so it is intended for local use only. CodeForge never executes submitted code.

## Ollama configuration

Ollama normally serves its API at `http://localhost:11434`; the default model is `qwen2.5-coder:3b`. To override these defaults, set `OLLAMA_BASE_URL` or `OLLAMA_MODEL` in the root `.env` file. Copy `.env.example` to `.env` only if you need custom configuration.

## Supabase

The Supabase schema and authenticated backend endpoints remain available for a future signed-in mode, but the current frontend guest mode does not use Supabase. No Supabase credentials or Anonymous Sign-Ins provider are needed to chat locally.
