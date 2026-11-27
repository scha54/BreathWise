import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../server/app';
import {
  DEFAULT_DEMO_HOUSEHOLD,
  buildDemoEnvironmentalSnapshot,
} from '../src/domain/demoData';

let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  const app = createApiApp({ rateLimitMax: 50, rateLimitWindowMs: 60_000 });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('BreatheWise API Integration, Security & End-to-End Journey Tests', () => {
  it('returns healthy status without exposing x-powered-by header', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-powered-by')).toBeNull();
    const json = (await res.json()) as { status: string };
    expect(json.status).toBe('ok');
  });

  it('serves all 6 repeatable demo scenarios via GET /api/air-quality with explicit DEMO/UNAVAILABLE tags', async () => {
    const scenarios = ['good', 'moderate', 'poor', 'very_poor', 'severe', 'unavailable'];
    for (const sc of scenarios) {
      const res = await fetch(
        `${baseUrl}/api/air-quality?mode=demo&scenario=${sc}&city=New+Delhi&locality=Dwarka`
      );
      expect(res.status).toBe(200);
      const data = (await res.json()) as { snapshot: { dataQuality: string; isDemo: boolean; aqi: number | null } };
      expect(data.snapshot.isDemo).toBe(true);
      if (sc === 'unavailable') {
        expect(data.snapshot.dataQuality).toBe('UNAVAILABLE');
        expect(data.snapshot.aqi).toBeNull();
      } else {
        expect(data.snapshot.dataQuality).toBe('DEMO');
        expect(typeof data.snapshot.aqi).toBe('number');
      }
    }
  });

  it('rejects invalid query parameters with 400 and sanitized error body', async () => {
    const res = await fetch(`${baseUrl}/api/air-quality?mode=invalid_mode&scenario=bad`);
    expect(res.status).toBe(400);
    const data = (await res.json()) as { error: { code: string } };
    expect(data.error.code).toBe('INVALID_QUERY');
  });

  it('executes full decision, daily plan, indoor coach, commute, and impact journey via API', async () => {
    const env = buildDemoEnvironmentalSnapshot('severe', DEFAULT_DEMO_HOUSEHOLD.location);
    const decRes = await fetch(`${baseUrl}/api/decisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile: DEFAULT_DEMO_HOUSEHOLD,
        environment: env,
        hour24: 8,
      }),
    });
    expect(decRes.status).toBe(200);
    const decData = (await decRes.json()) as {
      recommendations: Array<{ id: string }>;
      dailyPlan: Array<{ timeBlock: string }>;
      indoorCoach: Array<{ topic: string }>;
      commuteOptions: Array<{ mode: string }>;
    };

    expect(decData.recommendations.length).toBeGreaterThanOrEqual(3);
    expect(decData.dailyPlan.length).toBeGreaterThanOrEqual(4);
    expect(decData.indoorCoach.length).toBeGreaterThanOrEqual(5);
    expect(decData.commuteOptions.length).toBeGreaterThanOrEqual(6);

    const impRes = await fetch(`${baseUrl}/api/impact/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionType: 'switch_car_to_metro', quantity: 28 }),
    });
    expect(impRes.status).toBe(200);
    const impData = (await impRes.json()) as { calculation: { co2AvoidedKg: number } };
    expect(impData.calculation.co2AvoidedKg).toBeGreaterThan(4);
  });

  it('handles malformed JSON safely with 400 and zero stack trace leakage', async () => {
    const res = await fetch(`${baseUrl}/api/decisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{ invalid json',
    });
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).toContain('INVALID_JSON');
    expect(text).not.toMatch(/at Object\.|node_modules|stack/i);
  });

  it('validates assistant inputs and degrades gracefully with deterministic backing if Gemini key absent', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'a' }),
    });
    expect(invalidRes.status).toBe(400);

    // Explicitly check graceful degradation when GEMINI_API_KEY is temporarily unset
    const savedKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const env = buildDemoEnvironmentalSnapshot('severe', DEFAULT_DEMO_HOUSEHOLD.location);
      const res = await fetch(`${baseUrl}/api/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: 'Is it safe for my child to play outside today?',
          profile: DEFAULT_DEMO_HOUSEHOLD,
          environment: env,
        }),
      });
      expect(res.status).toBe(503);
      const body = (await res.json()) as {
        error: { code: string };
        deterministicBacking: Array<{ id: string }>;
      };
      expect(body.error.code).toBe('GEMINI_NOT_CONFIGURED');
      expect(body.deterministicBacking.length).toBeGreaterThan(0);
    } finally {
      if (savedKey !== undefined) {
        process.env.GEMINI_API_KEY = savedKey;
      }
    }
  });

  it('enforces API rate limiting with 429 status', async () => {
    const tightApp = createApiApp({ rateLimitMax: 2, rateLimitWindowMs: 60_000 });
    const tightServer = await new Promise<http.Server>((resolve) => {
      const s = tightApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = tightServer.address();
      const url = `http://127.0.0.1:${(addr as { port: number }).port}/api/health`;
      const r1 = await fetch(url);
      const r2 = await fetch(url);
      const r3 = await fetch(url);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
    } finally {
      await new Promise<void>((resolve) => tightServer.close(() => resolve()));
    }
  });
});
