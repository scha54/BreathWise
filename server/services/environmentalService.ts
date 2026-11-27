import {
  classifyCpcbAqi,
  computeCpcbAqiFromPollutants,
  evaluateDataFreshness,
} from '../../src/domain/aqi.ts';
import {
  INDIAN_CITY_PRESETS,
  buildDemoEnvironmentalSnapshot,
} from '../../src/domain/demoData.ts';
import type {
  DemoScenarioId,
  EnvironmentalSnapshot,
  HourlyAqiPoint,
} from '../../src/domain/types.ts';
import { logStructured } from '../middleware/security.ts';

export interface EnvironmentalQuery {
  mode: 'demo' | 'live';
  scenarioId?: DemoScenarioId;
  city: string;
  locality: string;
}

export interface EnvironmentalDataProvider {
  readonly providerName: string;
  fetchSnapshot(query: EnvironmentalQuery): Promise<EnvironmentalSnapshot>;
}

interface CacheEntry {
  snapshot: EnvironmentalSnapshot;
  expiresAtMs: number;
}

const LIVE_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const liveCache = new Map<string, CacheEntry>();

function windDegreesToCompass(deg: number | null): string | null {
  if (deg === null || !Number.isFinite(deg)) return null;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx] ?? 'N';
}

export class DemoEnvironmentalProvider implements EnvironmentalDataProvider {
  readonly providerName = 'BreatheWise Demo Dataset';

  async fetchSnapshot(query: EnvironmentalQuery): Promise<EnvironmentalSnapshot> {
    const scenario: DemoScenarioId = query.scenarioId ?? 'severe';
    return buildDemoEnvironmentalSnapshot(scenario, {
      city: query.city,
      locality: query.locality,
    });
  }
}

/**
 * Live adapter using public Open-Meteo Air Quality + Weather endpoints.
 * Converts PM2.5 / PM10 concentrations to India CPCB NAQI scale.
 * Never silently falls back to demo data: returns UNAVAILABLE when offline or unsupported.
 */
export class OpenMeteoEnvironmentalProvider implements EnvironmentalDataProvider {
  readonly providerName = 'Open-Meteo Air Quality & Weather (CPCB NAQI mapped)';

  async fetchSnapshot(query: EnvironmentalQuery): Promise<EnvironmentalSnapshot> {
    const cityKey = `${query.city.toLowerCase()}::${query.locality.toLowerCase()}`;
    const cached = liveCache.get(cityKey);
    if (cached && cached.expiresAtMs > Date.now()) {
      return cached.snapshot;
    }

    const preset = INDIAN_CITY_PRESETS.find(
      (p) => p.city.toLowerCase() === query.city.trim().toLowerCase()
    );
    const nowIso = new Date().toISOString();

    if (!preset) {
      return {
        location: { city: query.city, locality: query.locality },
        aqi: null,
        category: 'Unavailable',
        dominantPollutant: 'Unknown',
        pm25: null,
        pm10: null,
        temperatureC: null,
        humidityPercent: null,
        windSpeedKmh: null,
        windDirection: null,
        source: 'Live City Coordinates Unavailable',
        averagingPeriod: '24-hr equivalent (CPCB NAQI)',
        observationTimestamp: null,
        retrievalTimestamp: nowIso,
        freshnessMinutes: null,
        dataQuality: 'UNAVAILABLE',
        isDemo: false,
        hourlyTrend: [],
        advisoryNote: `Live monitoring coordinates are not preconfigured for "${query.city}". Switch to a supported Indian metro or Demo Mode, or check CPCB Sameer directly.`,
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const aqUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
      aqUrl.searchParams.set('latitude', String(preset.latitude));
      aqUrl.searchParams.set('longitude', String(preset.longitude));
      aqUrl.searchParams.set('current', 'pm10,pm2_5');
      aqUrl.searchParams.set('hourly', 'pm10,pm2_5');
      aqUrl.searchParams.set('forecast_days', '1');
      aqUrl.searchParams.set('timezone', 'auto');

      const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
      weatherUrl.searchParams.set('latitude', String(preset.latitude));
      weatherUrl.searchParams.set('longitude', String(preset.longitude));
      weatherUrl.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m'
      );
      weatherUrl.searchParams.set('timezone', 'auto');

      const [aqRes, weatherRes] = await Promise.all([
        fetch(aqUrl.toString(), { signal: controller.signal }),
        fetch(weatherUrl.toString(), { signal: controller.signal }),
      ]);

      if (!aqRes.ok) {
        throw new Error(`AQ provider HTTP ${aqRes.status}`);
      }

      const aqJson = (await aqRes.json()) as {
        current?: { time?: string; pm2_5?: number; pm10?: number };
        hourly?: { time?: string[]; pm2_5?: (number | null)[]; pm10?: (number | null)[] };
      };
      const weatherJson = weatherRes.ok
        ? ((await weatherRes.json()) as {
            current?: {
              temperature_2m?: number;
              relative_humidity_2m?: number;
              wind_speed_10m?: number;
              wind_direction_10m?: number;
            };
          })
        : {};

      const pm25 = typeof aqJson.current?.pm2_5 === 'number' ? Math.round(aqJson.current.pm2_5) : null;
      const pm10 = typeof aqJson.current?.pm10 === 'number' ? Math.round(aqJson.current.pm10) : null;
      const { aqi, dominantPollutant } = computeCpcbAqiFromPollutants(pm25, pm10);
      const category = classifyCpcbAqi(aqi);

      const obsTimeRaw = aqJson.current?.time ? `${aqJson.current.time}:00Z` : nowIso;
      const freshness = evaluateDataFreshness(obsTimeRaw, Date.now(), false);

      // Build 6-point daytime trend if hourly data exists
      const hourlyTrend: HourlyAqiPoint[] = [];
      const times = aqJson.hourly?.time ?? [];
      const h25 = aqJson.hourly?.pm2_5 ?? [];
      const h10 = aqJson.hourly?.pm10 ?? [];
      const sampleHours = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];

      for (const targetHour of sampleHours) {
        const idx = times.findIndex((t) => t.endsWith(`T${targetHour}`));
        if (idx >= 0) {
          const val25 = typeof h25[idx] === 'number' ? Math.round(h25[idx] as number) : pm25 ?? 0;
          const val10 = typeof h10[idx] === 'number' ? Math.round(h10[idx] as number) : pm10 ?? 0;
          const computed = computeCpcbAqiFromPollutants(val25, val10);
          hourlyTrend.push({
            hour: targetHour,
            pm25: val25,
            pm10: val10,
            aqi: computed.aqi ?? 0,
          });
        }
      }

      const snapshot: EnvironmentalSnapshot = {
        location: {
          city: preset.city,
          locality: query.locality,
          latitude: preset.latitude,
          longitude: preset.longitude,
        },
        aqi,
        category,
        dominantPollutant,
        pm25,
        pm10,
        temperatureC:
          typeof weatherJson.current?.temperature_2m === 'number'
            ? Math.round(weatherJson.current.temperature_2m)
            : null,
        humidityPercent:
          typeof weatherJson.current?.relative_humidity_2m === 'number'
            ? Math.round(weatherJson.current.relative_humidity_2m)
            : null,
        windSpeedKmh:
          typeof weatherJson.current?.wind_speed_10m === 'number'
            ? Math.round(weatherJson.current.wind_speed_10m)
            : null,
        windDirection: windDegreesToCompass(weatherJson.current?.wind_direction_10m ?? null),
        source: this.providerName,
        averagingPeriod: 'Current hourly model concentration mapped to CPCB NAQI scale',
        observationTimestamp: obsTimeRaw,
        retrievalTimestamp: nowIso,
        freshnessMinutes: freshness.freshnessMinutes,
        dataQuality: aqi === null ? 'UNAVAILABLE' : freshness.status,
        isDemo: false,
        hourlyTrend,
        advisoryNote:
          'Live atmospheric model feed mapped to India CPCB NAQI breakpoints. For statutory regulatory readings, cross-check with CPCB Sameer.',
      };

      liveCache.set(cityKey, {
        snapshot,
        expiresAtMs: Date.now() + LIVE_CACHE_TTL_MS,
      });

      return snapshot;
    } catch {
      logStructured({
        level: 'warn',
        event: 'live_aq_provider_unavailable',
        errorCode: 'PROVIDER_UNAVAILABLE',
      });
      return {
        location: { city: query.city, locality: query.locality },
        aqi: null,
        category: 'Unavailable',
        dominantPollutant: 'Unknown',
        pm25: null,
        pm10: null,
        temperatureC: null,
        humidityPercent: null,
        windSpeedKmh: null,
        windDirection: null,
        source: 'Live Provider Unavailable (No Data Fabricated)',
        averagingPeriod: 'N/A',
        observationTimestamp: null,
        retrievalTimestamp: nowIso,
        freshnessMinutes: null,
        dataQuality: 'UNAVAILABLE',
        isDemo: false,
        hourlyTrend: [],
        advisoryNote:
          'Could not reach live monitoring provider within timeout. BreatheWise does not substitute simulated readings for live data. Check CPCB Sameer or switch explicitly to Demo Mode.',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class EnvironmentalService {
  private demoProvider: EnvironmentalDataProvider;
  private liveProvider: EnvironmentalDataProvider;

  constructor(
    demoProvider: EnvironmentalDataProvider = new DemoEnvironmentalProvider(),
    liveProvider: EnvironmentalDataProvider = new OpenMeteoEnvironmentalProvider()
  ) {
    this.demoProvider = demoProvider;
    this.liveProvider = liveProvider;
  }

  async getSnapshot(query: EnvironmentalQuery): Promise<EnvironmentalSnapshot> {
    if (query.mode === 'demo') {
      return this.demoProvider.fetchSnapshot(query);
    }
    return this.liveProvider.fetchSnapshot(query);
  }
}

export const environmentalService = new EnvironmentalService();
