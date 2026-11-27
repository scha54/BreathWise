import { GoogleGenAI, Type } from '@google/genai';
import {
  StructuredAssistantResponseSchema,
  type DecisionRecommendation,
  type NormalizedContext,
  type StructuredAssistantResponse,
} from '../../src/domain/types.ts';
import { logStructured } from '../middleware/security.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 2;

export interface AssistantRequestContext {
  question: string;
  normalizedContext: NormalizedContext;
  deterministicRecommendations: DecisionRecommendation[];
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface GeminiValidationResult {
  valid: boolean;
  data?: StructuredAssistantResponse;
  error?: string;
}

export function validateStructuredAiResponse(rawText: string): GeminiValidationResult {
  if (!rawText || typeof rawText !== 'string') {
    return { valid: false, error: 'Empty response text from Gemini.' };
  }
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '');
    const parsed = JSON.parse(cleaned) as unknown;
    const checked = StructuredAssistantResponseSchema.safeParse(parsed);
    if (!checked.success) {
      return {
        valid: false,
        error: `Schema validation failed: ${checked.error.issues[0]?.message ?? 'Invalid fields'}`,
      };
    }
    return { valid: true, data: checked.data };
  } catch {
    return { valid: false, error: 'Response was not valid JSON.' };
  }
}

const SYSTEM_INSTRUCTION = `You are BreatheWise, a calm, practical, evidence-based environmental and family clean-air advisor.

CORE RULES (STRICT):
1. NEVER fabricate air quality measurements, PM2.5/PM10 numbers, weather readings, or scientific citations. Use ONLY the verified environmental context and deterministic decision-engine findings provided in the prompt.
2. If environmental data is marked UNAVAILABLE, state that clearly and advise checking official CPCB Sameer or SAFAR India feeds—do not invent numbers.
3. NEVER provide medical diagnoses, guaranteed health outcomes, or fear-based language.
4. EMERGENCY SAFETY: If the user mentions acute breathing difficulty, severe wheezing, chest pain, blue lips, or an asthma emergency, populate emergencyNotice directing them to seek immediate emergency medical care (e.g., call 112 / 108 in India or visit the nearest emergency department).
5. RESPECT HOUSEHOLD CONSTRAINTS: If the household has a limited budget or no air purifier, focus on zero-cost and low-cost source control (kitchen exhaust, wet mopping, no indoor incense/coils, smart ventilation timing). Never repeatedly recommend expensive purifiers.
6. SCIENTIFIC HONESTY: Do not claim indoor houseplants meaningfully replace HEPA filtration, do not advise sealing rooms tightly while gas/LPG stoves or heaters are burning, and do not claim individual actions measurably change neighbourhood AQI on their own.
7. PLAIN LANGUAGE: Keep explanations concise, warm, and jargon-free so any parent or family member can act immediately.
8. Return ONLY JSON matching the configured responseSchema.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: 'Concise 2–3 sentence conversational summary directly answering the user question using their household context.',
    },
    emergencyNotice: {
      type: Type.STRING,
      nullable: true,
      description: 'Populated ONLY if the user mentions acute breathing distress or medical emergency symptoms; otherwise null.',
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['critical', 'high', 'medium', 'low'] },
          category: { type: Type.STRING },
          action: { type: Type.STRING },
          rationale: { type: Type.STRING },
          context_factors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommended_time: { type: Type.STRING },
          expected_benefit: { type: Type.STRING },
          cost_level: { type: Type.STRING, enum: ['free', 'low', 'medium', 'high'] },
          assumptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          supporting_data: { type: Type.STRING },
        },
        required: [
          'title',
          'priority',
          'category',
          'action',
          'rationale',
          'context_factors',
          'recommended_time',
          'expected_benefit',
          'cost_level',
          'assumptions',
          'limitations',
          'supporting_data',
        ],
      },
    },
    followUpSuggestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 3 helpful follow-up questions tailored to this household.',
    },
  },
  required: ['summary', 'recommendations', 'followUpSuggestions'],
};

function buildBoundedPrompt(input: AssistantRequestContext): string {
  const { normalizedContext, deterministicRecommendations, question, conversationHistory } = input;
  const env = normalizedContext.environment;
  const prof = normalizedContext.profile;

  const historySnippet = (conversationHistory ?? [])
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'BreatheWise'}: ${m.content.slice(0, 300)}`)
    .join('\n');

  const compactRecs = deterministicRecommendations.slice(0, 5).map((r) => ({
    title: r.title,
    priority: r.priority,
    category: r.category,
    action: r.action,
    costLevel: r.costLevel,
    supportingData: r.supportingData,
  }));

  return [
    '=== VERIFIED ENVIRONMENTAL SNAPSHOT ===',
    JSON.stringify({
      location: env.location,
      dataQuality: env.dataQuality,
      isDemo: env.isDemo,
      aqi: env.aqi,
      category: env.category,
      dominantPollutant: env.dominantPollutant,
      pm25: env.pm25,
      pm10: env.pm10,
      temperatureC: env.temperatureC,
      humidityPercent: env.humidityPercent,
      windSpeedKmh: env.windSpeedKmh,
      source: env.source,
      saferOutdoorWindow: normalizedContext.saferOutdoorWindow,
    }),
    '',
    '=== NORMALIZED HOUSEHOLD CONTEXT ===',
    JSON.stringify({
      summary: normalizedContext.contextSummary,
      timeOfDay: normalizedContext.timeOfDay,
      riskTier: normalizedContext.riskTier,
      vulnerabilityLevel: normalizedContext.vulnerabilityLevel,
      vulnerabilityFactors: normalizedContext.vulnerabilityFactors,
      activeConstraints: normalizedContext.activeConstraints,
      languagePreference: prof.preferences.language,
      hasAirPurifier: prof.resources.hasAirPurifier,
      budgetLevel: prof.resources.budgetLevel,
      commuteMode: prof.lifestyle.commuteMode,
      commuteDistanceKm: prof.lifestyle.commuteDistanceKm,
      exerciseHabit: prof.lifestyle.exerciseHabit,
      cookingFuel: prof.lifestyle.cookingFuel,
      hasKitchenExhaust: prof.lifestyle.hasKitchenExhaust,
    }),
    '',
    '=== DETERMINISTIC DECISION ENGINE OUTPUTS (GROUND TRUTH) ===',
    JSON.stringify(compactRecs),
    historySnippet ? `\n=== RECENT CONVERSATION ===\n${historySnippet}` : '',
    '',
    '=== USER QUESTION ===',
    question.trim().slice(0, 800),
    '',
    'Produce 1 to 3 practical, context-grounded recommendations in the required JSON schema. Cite only the verified supporting data above.',
  ].join('\n');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export class GeminiServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode: number = 502) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export async function generateGroundedAssistantResponse(
  input: AssistantRequestContext
): Promise<StructuredAssistantResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'GEMINI_NOT_CONFIGURED',
      'Gemini API key is not configured on the server. Deterministic BreatheWise recommendations remain available below.',
      503
    );
  }

  const prompt = buildBoundedPrompt(input);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        REQUEST_TIMEOUT_MS
      );

      const rawText = response.text ?? '';
      const validation = validateStructuredAiResponse(rawText);
      if (validation.valid && validation.data) {
        return validation.data;
      }

      logStructured({
        level: 'warn',
        event: 'gemini_schema_validation_failed',
        errorCode: 'INVALID_AI_SCHEMA',
      });
      throw new GeminiServiceError(
        'INVALID_AI_SCHEMA',
        'The AI advisor returned an unexpected format. Please try again or review the verified rule-based guidance below.',
        502
      );
    } catch (err) {
      lastError = err;
      if (err instanceof GeminiServiceError && err.code === 'INVALID_AI_SCHEMA') {
        if (attempt === MAX_RETRIES) throw err;
      }

      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        throw new GeminiServiceError(
          'GEMINI_AUTH_ERROR',
          'Gemini API authentication failed. Please check the API key configured in Settings > Secrets.',
          503
        );
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        throw new GeminiServiceError(
          'GEMINI_QUOTA_EXCEEDED',
          'Gemini API rate limit reached. Please try again in a moment, or rely on the deterministic BreatheWise recommendations below.',
          429
        );
      }
      if (attempt < MAX_RETRIES) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  const isTimeout = lastError instanceof Error && lastError.message === 'GEMINI_TIMEOUT';
  logStructured({
    level: 'error',
    event: 'gemini_call_failed',
    errorCode: isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_UNAVAILABLE',
  });

  throw new GeminiServiceError(
    isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_UNAVAILABLE',
    isTimeout
      ? 'The AI advisor took too long to respond. Deterministic BreatheWise recommendations remain active below.'
      : 'The AI advisor is temporarily unavailable. Deterministic BreatheWise recommendations remain active below.',
    isTimeout ? 504 : 502
  );
}
