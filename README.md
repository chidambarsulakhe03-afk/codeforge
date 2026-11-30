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

## AI provider configuration

CodeForge uses Ollama locally by default. It selects Gemini automatically when `GEMINI_API_KEY` is set in the backend environment. Get a key from [Google AI Studio](https://aistudio.google.com/apikey), then add `GEMINI_API_KEY` as a backend environment secret. Never put it in frontend variables or commit it to source control. The default Gemini model is `gemini-3.8-flash`; set `GEMINI_MODEL` to change it.

When no Gemini key is set, Ollama normally serves its API at `http://localhost:11434`; the default model is `qwen2.5-coder:3b`. To override these defaults, set `OLLAMA_BASE_URL` or `OLLAMA_MODEL` in the root `.env` file. Copy `.env.example` to `.env` only if you need custom configuration.

For local Ollama photo support, install the vision model once with `ollama pull qwen2.5vl:3b`. CodeForge selects it automatically for image messages; text/code chats continue to use the coder model. Gemini supports image messages with the same attachment flow. PDF and DOCX uploads have their readable text extracted locally. Scanned PDFs need to be attached as images for vision analysis.

The attachment picker accepts code/text files, PDF, DOCX, JPG, PNG, and WebP files (up to 4 MB each for documents/images).

## Supabase

The Supabase schema and authenticated backend endpoints remain available for a future signed-in mode, but the current frontend guest mode does not use Supabase. No Supabase credentials or Anonymous Sign-Ins provider are needed to chat locally.
