# BreatheWise System Architecture

BreatheWise separates presentation, API orchestration, context normalization, deterministic decision-making, environmental data providers, Gemini reasoning, and persistence into independently testable modules.

## Logical Layers

### 1. Presentation Layer (`src/components/`, `src/views/`, `src/App.tsx`)
- Responsive sidebar workspace (`AppShell`) with 9 dedicated views.
- Accessible forms, screen-reader chart summaries, and color-independent CPCB severity labels.
- Zero critical business rules embedded inside UI markup.

### 2. Application / API Layer (`server.ts`, `server/app.ts`, `server/middleware/security.ts`)
- Express server on port `3000` serving `/api/*` endpoints alongside Vite middleware in development and static `dist/` in production.
- Endpoints:
  - `GET /api/health`
  - `GET /api/air-quality`
  - `POST /api/decisions`
  - `POST /api/assistant`
  - `POST /api/impact/calculate`
- Enforces Zod schema validation, sliding-window rate limits, `512kb` body limits, structured logging, and sanitized error responses.

### 3. Environmental Data Layer (`src/domain/aqi.ts`, `src/domain/demoData.ts`, `server/services/environmentalService.ts`)
- Provider-independent `EnvironmentalDataProvider` interface.
- `DemoEnvironmentalProvider`: 6 repeatable CPCB scenarios (`good`, `moderate`, `poor`, `very_poor`, `severe`, `unavailable`) explicitly tagged `DEMO` or `UNAVAILABLE`.
- `OpenMeteoEnvironmentalProvider`: Live adapter with 5-second timeout, 10-minute response cache, CPCB NAQI sub-index computation, freshness tracking (`LIVE` vs `STALE` > 120 min), and honest degradation to `UNAVAILABLE`.

### 4. Context Intelligence Engine (`src/domain/contextEngine.ts`)
- Consolidates household composition, lifestyle, resources, budget, environmental snapshot, and time of day into `NormalizedContext`.
- Derives vulnerability factors, active household constraints, and evidence-backed safer outdoor windows (only when hourly trends justify one).

### 5. Deterministic Decision Engine (`src/domain/decisionEngine.ts`, `src/domain/impactCalculator.ts`)
- Pure TypeScript functions producing prioritized, explainable `DecisionRecommendation[]`, 4-block `DailyPlanItem[]`, `IndoorCoachTip[]`, and `CommuteOptionEvaluation[]`.
- Deterministic `calculateActionImpact()` and `aggregateImpactLogs()` using documented India GHG / TERI / IPCC / DEFRA emission factors.

### 6. Gemini Intelligence Layer (`server/services/geminiService.ts`)
- Server-side `@google/genai` SDK (`gemini-4-hydrogen`) with strict `responseSchema` and Zod post-validation (`validateStructuredAiResponse`).
- Consumes `NormalizedContext` and `DecisionRecommendation[]` as ground truth—never independently fabricating AQI values or impact calculations.
- Bounded retries with exponential backoff and explicit error propagation paired with deterministic backing.

### 7. Persistence Layer (`src/services/persistence.ts`)
- `PersistenceAdapter` interface backed by schema-versioned, Zod-validated `localStorage` with profile reset and full local deletion controls.

### 8. Decoupled Visual Air Watch (`src/domain/visualWatch.ts`, `src/views/VisualWatchView.tsx`)
- Runs Dark Channel Prior and Sobel gradient contrast analysis directly on browser canvas pixel buffers without uploading user photos to servers.
