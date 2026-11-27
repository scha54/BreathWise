import { describe, expect, it } from 'vitest';
import {
  calculateCpcbPm10SubIndex,
  calculateCpcbPm25SubIndex,
  classifyCpcbAqi,
  computeCpcbAqiFromPollutants,
  evaluateDataFreshness,
} from '../src/domain/aqi';

describe('CPCB National AQI Classification & Breakpoints', () => {
  it('calculates accurate PM2.5 sub-indices across all 6 CPCB NAQI bands', () => {
    expect(calculateCpcbPm25SubIndex(15)).toBe(25); // Good (0-30 -> 0-50)
    expect(calculateCpcbPm25SubIndex(45)).toBe(75); // Satisfactory (31-60 -> 51-100)
    expect(calculateCpcbPm25SubIndex(75)).toBe(149); // Moderate (61-90 -> 101-200)
    expect(calculateCpcbPm25SubIndex(105)).toBe(249); // Poor (91-120 -> 201-300)
    expect(calculateCpcbPm25SubIndex(185)).toBe(350); // Very Poor (121-250 -> 301-400)
    expect(calculateCpcbPm25SubIndex(375)).toBe(450); // Severe (251-500 -> 401-500)
    expect(calculateCpcbPm25SubIndex(700)).toBe(500); // Capped at 500
    expect(calculateCpcbPm25SubIndex(null)).toBeNull();
  });

  it('calculates accurate PM10 sub-indices and selects dominant pollutant', () => {
    expect(calculateCpcbPm10SubIndex(50)).toBe(50);
    expect(calculateCpcbPm10SubIndex(250)).toBe(200);
    expect(calculateCpcbPm10SubIndex(430)).toBe(400);

    const pm25Dominant = computeCpcbAqiFromPollutants(180, 150);
    expect(pm25Dominant.dominantPollutant).toBe('PM2.5');
    expect(pm25Dominant.aqi).toBeGreaterThan(300);

    const pm10Dominant = computeCpcbAqiFromPollutants(20, 260);
    expect(pm10Dominant.dominantPollutant).toBe('PM10');
    expect(pm10Dominant.aqi).toBeGreaterThan(200);

    const missing = computeCpcbAqiFromPollutants(null, null);
    expect(missing.aqi).toBeNull();
    expect(missing.dominantPollutant).toBe('Unknown');
  });

  it('classifies CPCB AQI values into the exact 6 official categories plus Unavailable', () => {
    expect(classifyCpcbAqi(38)).toBe('Good');
    expect(classifyCpcbAqi(88)).toBe('Satisfactory');
    expect(classifyCpcbAqi(148)).toBe('Moderate');
    expect(classifyCpcbAqi(248)).toBe('Poor');
    expect(classifyCpcbAqi(346)).toBe('Very Poor');
    expect(classifyCpcbAqi(448)).toBe('Severe');
    expect(classifyCpcbAqi(null)).toBe('Unavailable');
    expect(classifyCpcbAqi(-5)).toBe('Unavailable');
  });

  it('evaluates LIVE, STALE, DEMO, and UNAVAILABLE freshness states accurately', () => {
    const now = Date.parse('2026-11-27T10:00:00.000Z');
    const freshLive = evaluateDataFreshness('2026-11-27T09:30:00.000Z', now, false);
    expect(freshLive.status).toBe('LIVE');
    expect(freshLive.freshnessMinutes).toBe(30);

    const staleLive = evaluateDataFreshness('2026-11-27T06:00:00.000Z', now, false);
    expect(staleLive.status).toBe('STALE');
    expect(staleLive.freshnessMinutes).toBe(240);

    const demoState = evaluateDataFreshness('2026-11-27T09:55:00.000Z', now, true);
    expect(demoState.status).toBe('DEMO');

    const unavailable = evaluateDataFreshness(null, now, false);
    expect(unavailable.status).toBe('UNAVAILABLE');
    expect(unavailable.freshnessMinutes).toBeNull();
  });
});
