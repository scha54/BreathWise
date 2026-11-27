# BreatheWise Automated Testing Report

- **Test Runner**: Vitest (`npx vitest run --reporter=verbose`)
- **Execution Result**: **5 test files passed · 26 / 26 tests passed** (Duration: ~1.83s)

## Suite Breakdown

### 1. `tests/aqi.test.ts` (4 passed)
- Verified exact India CPCB National AQI PM2.5 linear sub-index breakpoints across Good, Satisfactory, Moderate, Poor, Very Poor, Severe, upper cap (`500`), and `null` input.
- Verified PM10 sub-index math and dominant pollutant selection (`PM2.5` vs `PM10` vs `Unknown`).
- Verified CPCB category classification across all 6 official tiers plus `Unavailable`.
- Verified freshness classification (`LIVE` ≤ 120 min, `STALE` > 120 min, `DEMO`, `UNAVAILABLE`).

### 2. `tests/decisionEngine.test.ts` (8 passed)
- **Scenario 1**: Severe smog + school-going child triggers critical school commute & indoor play guidance.
- **Scenario 2**: Poor AQI + outdoor runner shifts workout indoors and states lower intensity does not eliminate exposure risk.
- **Scenario 3**: Poor AQI + limited budget / no purifier recommends free source control (never pushes expensive hardware) and dynamically switches to HEPA guidance when purifier is enabled.
- **Scenario 4**: Very Poor AQI + daily commute marks cycling `Not Advised Today` and elevates Remote Work / enclosed transit.
- **Scenario 5**: Unavailable AQI data refuses to fabricate readings and directs users to CPCB Sameer / SAFAR.
- **Scenario 6**: Good AQI avoids alarmist recommendations and distinguishes low risk from zero risk.
- **Dynamic Context Reactivity**: Removing school-going child removes child-specific cards immediately.
- **Daily Plan & Indoor Coach**: Verified 4-block daily plan (Morning, Afternoon, Evening, Night), explicit houseplant filtration disclaimer, and carbon-monoxide combustion safety warning.

### 3. `tests/impactCalculator.test.ts` (3 passed)
- Verified deterministic CO2e, fuel saved (L), and local PM calculations for car-to-metro switches with full baseline, source, and uncertainty fields.
- Verified strict separation of personal exposure-reduction actions (`0 kg CO2e` claimed) from emissions/fuel and community metrics, plus individual vs neighbourhood AQI disclaimer.
- Verified unsupported action types throw cleanly without inventing emission factors.

### 4. `tests/validationAndVisual.test.ts` (4 passed)
- Verified structured Gemini JSON validator accepts valid plain and fenced JSON responses.
- Verified malformed JSON, empty responses, and incomplete schemas are rejected safely.
- Verified Visual Air Watch file security rejects `image/svg+xml`, `application/pdf`, empty files, and >5 MB uploads while allowing JPEG/PNG/WebP.
- Verified pixel-buffer Dark Channel & Sobel edge-contrast analysis distinguishes clear high-contrast scenes from uniform haze and always attaches the non-AQI limitation notice.

### 5. `tests/api.integration.test.ts` (7 passed)
- Verified `GET /api/health` returns `200` and disables `x-powered-by`.
- Verified `GET /api/air-quality` serves all 6 demo scenarios with explicit `DEMO` / `UNAVAILABLE` quality states.
- Verified invalid query parameters return sanitized HTTP `400`.
- Verified end-to-end API flow across `POST /api/decisions` and `POST /api/impact/calculate`.
- Verified malformed JSON bodies return HTTP `400` (`INVALID_JSON`) with zero stack trace disclosure.
- Verified `POST /api/assistant` input validation (`400`) and honest graceful degradation (`503 GEMINI_NOT_CONFIGURED`) paired with deterministic backing when API key is unset.
- Verified sliding-window rate limiter enforces HTTP `429 RATE_LIMITED`.
