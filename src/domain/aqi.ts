import type { AqiCategory, DataQualityStatus } from './types.ts';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

/**
 * Official India CPCB National Air Quality Index (NAQI) Breakpoints
 * Averaging period: 24-hour average for PM2.5 and PM10 (in µg/m³).
 * Reference: Central Pollution Control Board (CPCB), Ministry of Environment, Forest and Climate Change, Govt. of India.
 */
const CPCB_PM25_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 31, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 61, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 91, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 121, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 251, cHigh: 500, iLow: 401, iHigh: 500 },
];

const CPCB_PM10_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 51, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 101, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 251, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 351, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 431, cHigh: 600, iLow: 401, iHigh: 500 },
];

function interpolateSubIndex(concentration: number, table: Breakpoint[]): number {
  if (!Number.isFinite(concentration) || concentration < 0) {
    return 0;
  }
  const rounded = Math.round(concentration);
  for (const bp of table) {
    if (rounded >= bp.cLow && rounded <= bp.cHigh) {
      const ratio = (rounded - bp.cLow) / Math.max(1, bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  // Above upper breakpoint range -> cap at 500 per CPCB scale display
  return 500;
}

export function calculateCpcbPm25SubIndex(pm25UgM3: number | null): number | null {
  if (pm25UgM3 === null || !Number.isFinite(pm25UgM3) || pm25UgM3 < 0) {
    return null;
  }
  return interpolateSubIndex(pm25UgM3, CPCB_PM25_BREAKPOINTS);
}

export function calculateCpcbPm10SubIndex(pm10UgM3: number | null): number | null {
  if (pm10UgM3 === null || !Number.isFinite(pm10UgM3) || pm10UgM3 < 0) {
    return null;
  }
  return interpolateSubIndex(pm10UgM3, CPCB_PM10_BREAKPOINTS);
}

export function computeCpcbAqiFromPollutants(
  pm25: number | null,
  pm10: number | null
): { aqi: number | null; dominantPollutant: 'PM2.5' | 'PM10' | 'Unknown' } {
  const i25 = calculateCpcbPm25SubIndex(pm25);
  const i10 = calculateCpcbPm10SubIndex(pm10);

  if (i25 === null && i10 === null) {
    return { aqi: null, dominantPollutant: 'Unknown' };
  }
  if (i25 !== null && i10 === null) {
    return { aqi: i25, dominantPollutant: 'PM2.5' };
  }
  if (i25 === null && i10 !== null) {
    return { aqi: i10, dominantPollutant: 'PM10' };
  }
  const sub25 = i25 as number;
  const sub10 = i10 as number;
  if (sub25 >= sub10) {
    return { aqi: sub25, dominantPollutant: 'PM2.5' };
  }
  return { aqi: sub10, dominantPollutant: 'PM10' };
}

export function classifyCpcbAqi(aqi: number | null): AqiCategory {
  if (aqi === null || !Number.isFinite(aqi) || aqi < 0) {
    return 'Unavailable';
  }
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

export interface AqiVisualMeta {
  category: AqiCategory;
  rangeLabel: string;
  plainMeaning: string;
  accentHex: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
  severityRank: number;
}

export const CPCB_CATEGORY_META: Record<AqiCategory, AqiVisualMeta> = {
  Good: {
    category: 'Good',
    rangeLabel: '0 – 50 CPCB AQI',
    plainMeaning:
      'Air quality poses minimal risk for most people. Low risk does not mean zero risk near heavy traffic, so normal sensible habits still help.',
    accentHex: '#15803D',
    textClass: 'text-[#15803D]',
    surfaceClass: 'bg-[#F0FDF4]',
    borderClass: 'border-[#BBF7D0]',
    severityRank: 1,
  },
  Satisfactory: {
    category: 'Satisfactory',
    rangeLabel: '51 – 100 CPCB AQI',
    plainMeaning:
      'Acceptable air quality for everyday routines. People with heightened respiratory sensitivity may notice minor irritation near busy roads.',
    accentHex: '#4D7C0F',
    textClass: 'text-[#3F6212]',
    surfaceClass: 'bg-[#F7FEE7]',
    borderClass: 'border-[#D9F99D]',
    severityRank: 2,
  },
  Moderate: {
    category: 'Moderate',
    rangeLabel: '101 – 200 CPCB AQI',
    plainMeaning:
      'Fine particulate levels are noticeable. Children, older adults, and sensitive individuals may experience discomfort during extended outdoor exertion.',
    accentHex: '#B45309',
    textClass: 'text-[#92400E]',
    surfaceClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
    severityRank: 3,
  },
  Poor: {
    category: 'Poor',
    rangeLabel: '201 – 300 CPCB AQI',
    plainMeaning:
      'Elevated pollution levels that can cause breathing discomfort on prolonged exposure. Reducing strenuous outdoor activity and controlling indoor smoke is advisable.',
    accentHex: '#C2410C',
    textClass: 'text-[#9A3412]',
    surfaceClass: 'bg-[#FFF7ED]',
    borderClass: 'border-[#FED7AA]',
    severityRank: 4,
  },
  'Very Poor': {
    category: 'Very Poor',
    rangeLabel: '301 – 400 CPCB AQI',
    plainMeaning:
      'Heavy particulate accumulation. Prolonged outdoor time increases respiratory strain, especially for children, seniors, and outdoor commuters.',
    accentHex: '#B91C1C',
    textClass: 'text-[#991B1B]',
    surfaceClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
    severityRank: 5,
  },
  Severe: {
    category: 'Severe',
    rangeLabel: '401 – 500 CPCB AQI',
    plainMeaning:
      'Hazardous winter smog / severe particulate episode. Avoid strenuous outdoor activity, protect vulnerable family members, and focus on indoor exposure reduction.',
    accentHex: '#7F1D1D',
    textClass: 'text-[#7F1D1D]',
    surfaceClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FCA5A5]',
    severityRank: 6,
  },
  Unavailable: {
    category: 'Unavailable',
    rangeLabel: 'No verified reading',
    plainMeaning:
      'Live monitoring data could not be retrieved right now. BreatheWise does not estimate or fabricate AQI numbers; follow precautionary guidance and verify via CPCB or SAFAR.',
    accentHex: '#475569',
    textClass: 'text-[#334155]',
    surfaceClass: 'bg-[#F8FAFC]',
    borderClass: 'border-[#CBD5E1]',
    severityRank: 0,
  },
};

export function evaluateDataFreshness(
  observationTimestamp: string | null,
  referenceNowMs: number = Date.now(),
  isDemo: boolean = false
): { freshnessMinutes: number | null; status: DataQualityStatus } {
  if (!observationTimestamp) {
    return { freshnessMinutes: null, status: 'UNAVAILABLE' };
  }
  const obsMs = Date.parse(observationTimestamp);
  if (Number.isNaN(obsMs)) {
    return { freshnessMinutes: null, status: 'UNAVAILABLE' };
  }
  const diffMinutes = Math.max(0, Math.round((referenceNowMs - obsMs) / 60_000));
  if (isDemo) {
    return { freshnessMinutes: diffMinutes, status: 'DEMO' };
  }
  // Readings older than 120 minutes are flagged STALE per air-quality freshness standards
  if (diffMinutes > 120) {
    return { freshnessMinutes: diffMinutes, status: 'STALE' };
  }
  return { freshnessMinutes: diffMinutes, status: 'LIVE' };
}
