# Security, Privacy & Responsible AI Guide

## 1. API & Server Security
- **Server-Side Secrets Only**: `GEMINI_API_KEY` is read exclusively from `process.env` inside `server/services/geminiService.ts`. No API keys or secrets are bundled into client code or exposed in UI inputs.
- **Input Validation**: All REST endpoints validate query parameters and JSON bodies using `zod` schemas (`server/app.ts`). Invalid inputs return HTTP `400` with concise error codes.
- **Payload & Rate Limits**: JSON request bodies are capped at `512kb`. Sliding-window rate limiting protects `/api/*` and enforces stricter limits on `/api/assistant` (`429 RATE_LIMITED`).
- **Safe Error Handling**: Centralized `safeErrorHandler` strips stack traces and internal paths from HTTP error responses. `x-powered-by` is disabled.
- **Structured Logging**: Request latency, status codes, and error codes are logged as structured JSON without logging secrets, headers, or user conversational text.

## 2. File Upload Security (Visual Air Watch)
- Strict MIME allowlist: `image/jpeg`, `image/png`, `image/webp` only (SVG, HTML, PDF, and scripts are rejected).
- Maximum file size enforced at `5 MB` (`MAX_IMAGE_BYTES`).
- Processing happens entirely in-memory via browser Canvas; uploaded photographs are never persisted to disk or sent to external servers.

## 3. Privacy by Design
- **Data Minimization**: Collects only city/locality (never precise GPS or street address) and general household context (never medical diagnoses or personal health records).
- **User Control**: Users can inspect, edit, reset to the fictional demo household, or permanently delete all locally stored profile data and logs in **Settings**.
- **Community Anonymity**: Community challenge totals display aggregated counts only and never expose individual household attributes.

## 4. Responsible AI Guardrails
- **No Fabricated Data**: When environmental feeds are offline, BreatheWise marks status `UNAVAILABLE` and directs users to CPCB Sameer / SAFAR India rather than guessing AQI values.
- **Deterministic Grounding**: Core risk rules and emission calculations live in pure TypeScript (`decisionEngine.ts`, `impactCalculator.ts`), not inside LLM prompts.
- **Emergency Redirection**: Both the footer and Gemini system instructions direct users experiencing acute breathing difficulties or chest pain to immediate emergency medical services (112 / 108).
- **Scientific Honesty**: Explicitly states that indoor plants do not replace filtration, photos cannot determine AQI/PM2.5/PM10, and individual actions do not single-handedly alter neighbourhood AQI.
