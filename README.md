# BreatheWise — Intelligent Clean-Air & Sustainable Lifestyle Companion

> **"Know Your Air. Protect Your Family. Make Every Action Count."**

BreatheWise combines **environmental data intelligence**, a **deterministic context-aware decision engine**, **transparent emission impact calculations**, and **Google Gemini structured reasoning** so families and communities can turn raw AQI numbers into practical, affordable, explainable everyday actions.

---

## Core Features Implemented

1. **Air Quality Dashboard (India CPCB NAQI)**
   - Implements official India CPCB National AQI breakpoints (24-hr PM2.5 and PM10 sub-indices) across all 6 categories (**Good**, **Satisfactory**, **Moderate**, **Poor**, **Very Poor**, **Severe**) plus honest **Unavailable** state.
   - Displays explicit data-quality states (`LIVE`, `STALE`, `DEMO`, `UNAVAILABLE`), observation timestamps, freshness, weather dispersion metrics, and accessible hourly trend charts with textual summaries.
   - Never presents demo datasets as live readings.
2. **Context-Aware Household Profiling & Instant Demo Switcher**
   - Progressive 4-step personalization modal (skip-friendly, local-only, no exact GPS/street address required) plus full Settings editor and profile deletion.
   - Includes preconfigured fictional **Sharma Household (Dwarka Sector 10, New Delhi)** with instant judge toggles for 6 pollution scenarios and household constraints (school child, air purifier, limited budget, outdoor run, commute mode).
3. **Deterministic Decision Engine**
   - Independently testable TypeScript engine handling all core scenarios: severe smog + school child, poor air + outdoor exercise, limited budget / no air purifier, daily commuting safety, unavailable monitoring data, and good air quality.
   - Every recommendation explains **Why it matters**, **Context factors used**, **Recommended time**, **Expected benefit**, **Cost level**, **Assumptions**, **Limitations**, and **Supporting data**.
4. **My Daily Breathe Plan**
   - Organizes daily guidance into **Morning**, **Afternoon**, **Evening**, and **Night** with completion tracking and automatic regeneration when context or air quality changes.
5. **Gemini-Powered Environmental Advisor**
   - Server-side `@google/genai` (`gemini-4-hydrogen`) integration with strict `responseSchema` + Zod runtime validation, bounded retries with exponential backoff, conversational continuity, emergency symptom redirect (112 / 108), and deterministic grounding.
6. **Indoor Air Quality Coach**
   - Resource-aware guidance across ventilation, kitchen smoke, dust management, indoor combustion, HEPA purifier care (or zero-cost alternatives), and bedroom recovery—explicitly clarifying that indoor houseplants do not replace filtration and warning against airtight sealing during indoor combustion.
7. **Smart Commute Assistant**
   - Compares Remote Work, Public Transit, Carpooling, Electric Mobility, Trip Chaining, Cycling, and Walking across personal exposure, safety, emissions, cost, and convenience—avoiding recommending open-road cycling/walking during heavy smog.
8. **Transparent Environmental Impact Tracker**
   - Separates personal exposure-reduction actions, estimated fuel saved (L), estimated CO2e avoided (kg), estimated local PM avoided (g), and community actions—showing baseline, alternative, quantity, emission factor, formula, data source, and uncertainty range for every logged entry.
9. **Community Clean-Air Challenges**
   - Clean-air, mobility, and awareness challenges combining clearly labeled demo community aggregates with local household participation while protecting individual privacy.
10. **Visual Air Watch (Optional Decoupled Module)**
    - Client-side Dark Channel Prior & Sobel edge-contrast analyzer for sky/skyline photos (JPEG/PNG/WebP ≤ 5 MB) with clear scientific disclaimer that photographs cannot measure AQI, PM2.5, or PM10.

---

## Judging Criteria Alignment

| Criterion | Implemented Functionality & Evidence |
| :--- | :--- |
| **Code Quality** | TypeScript `strict: true` (`tsconfig.json`), strict separation of pure domain logic (`src/domain/`), server services (`server/`), and UI views (`src/views/`). Zero business logic hidden in React or Gemini prompts. |
| **Security** | Server-side `GEMINI_API_KEY` isolation, Zod input & AI response validation, `512kb` payload limits, sliding-window rate limiting (`429`), strict image MIME/size validation, sanitized error responses with no stack traces, structured logging without secrets or PII. |
| **Efficiency** | 10-minute server-side cache for live environmental queries, memoized client context & deterministic rules, bounded Gemini retries with timeouts, zero unnecessary AI calls when deterministic rules suffice. |
| **Testing** | Automated Vitest suite across `tests/aqi.test.ts`, `tests/decisionEngine.test.ts`, `tests/impactCalculator.test.ts`, `tests/validationAndVisual.test.ts`, and `tests/api.integration.test.ts`. See `docs/TESTING_REPORT.md`. |
| **Accessibility** | WCAG 2.2 AA practices: skip link, semantic landmarks, `focus-visible` rings, color-independent CPCB text labels, screen-reader chart summaries, accessible forms and progress bars, `prefers-reduced-motion` support, responsive mobile drawer. |
| **Problem Statement Alignment** | Realistic Indian family personalization (budget, school child, no purifier, commute, exercise), practical daily routines, honest low-cost indoor guidance, transparent deterministic impact math, and community challenges. |

---

## Hackathon Demonstration Script (3 Minutes)

1. **Start on the Dashboard (Severe 448 AQI Demo — Fictional Sharma Household)**:
   - Point out explicit `DEMO` status, CPCB Severe category, PM2.5/PM10 telemetry, and hourly chart.
   - Show the top critical recommendations: school child protection, moving the morning run indoors, and zero-cost indoor air actions tailored for a limited budget with no purifier.
2. **Demonstrate Live Context Reactivity**:
   - Click **Air Purifier: None → Available** and watch the zero-cost indoor card switch immediately to HEPA purifier bedroom optimization.
   - Switch scenario from **Severe (448 AQI)** → **Good (38 AQI)** and show recommendations shift from exposure reduction to cross-ventilation, outdoor play, and sustainable mobility—still noting low risk ≠ zero risk.
   - Click **Data Unavailable** to prove BreatheWise refuses to fabricate AQI readings and points users to CPCB Sameer / SAFAR.
3. **Walk Through Core Modules**:
   - **My Daily Plan**: Check off morning actions and see progress update.
   - **Smart Commute**: Compare options under Severe vs Good air (note Cycling is marked *Not Advised Today* during Severe smog), then click **Log Trip Switch**.
   - **My Impact**: Inspect the exact CO2e / fuel calculation math, data source, and uncertainty range.
   - **AI Assistant**: Ask *"I have no air purifier. What affordable alternatives do I have?"* to demonstrate structured, context-grounded Gemini output.

---

## Honest Integration Notes

- **Demo Mode vs Live Mode**: Demo Mode uses repeatable CPCB-calibrated scenarios (`dataQuality: 'DEMO'`). Live Mode connects to public Open-Meteo Air Quality & Weather feeds mapped to India CPCB NAQI breakpoints (`dataQuality: 'LIVE'` or `'STALE'`). Direct statutory CPCB/SPCB real-time station APIs require government/partner credentials not bundled here; the `EnvironmentalDataProvider` interface in `server/services/environmentalService.ts` is ready for drop-in CPCB/SAFAR adapters.
- **Persistence**: Uses a modular `PersistenceAdapter` (`src/services/persistence.ts`) backed by validated `localStorage` so the app runs cleanly out of the box with edit, reset, and full data deletion controls.

---

## Setup & Commands

```bash
npm install
npm run dev      # Starts Express + Vite server on port 3000
npm run test     # Runs Vitest unit, integration, security & E2E journey tests
npm run lint     # TypeScript strict typecheck
npm run build    # Production Vite build
```

Configure `GEMINI_API_KEY` via server environment variables (or AI Studio **Settings > Secrets**). Never expose API keys to client bundles.
