import express from 'express';
import { z } from 'zod';
import { buildNormalizedContext } from '../src/domain/contextEngine.ts';
import {
  evaluateCommuteOptions,
  evaluateDecisions,
  generateDailyBreathePlan,
  generateIndoorCoachGuidance,
} from '../src/domain/decisionEngine.ts';
import {
  EMISSION_FACTOR_CATALOG,
  calculateActionImpact,
} from '../src/domain/impactCalculator.ts';
import {
  HouseholdProfileInputSchema,
  type DemoScenarioId,
  type EnvironmentalSnapshot,
  type ImpactActionType,
} from '../src/domain/types.ts';
import {
  createRateLimiter,
  requestLoggerMiddleware,
  safeErrorHandler,
} from './middleware/security.ts';
import { environmentalService } from './services/environmentalService.ts';
import {
  GeminiServiceError,
  generateGroundedAssistantResponse,
} from './services/geminiService.ts';

const AirQualityQuerySchema = z.object({
  mode: z.enum(['demo', 'live']).default('demo'),
  scenario: z
    .enum(['good', 'moderate', 'poor', 'very_poor', 'severe', 'unavailable'])
    .optional(),
  city: z.string().trim().min(1).max(80).default('New Delhi'),
  locality: z.string().trim().min(1).max(100).default('Dwarka Sector 10'),
});

const EnvironmentalSnapshotInputSchema = z.object({
  location: z.object({
    city: z.string().min(1).max(80),
    locality: z.string().min(1).max(100),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
  }),
  aqi: z.number().min(0).max(1000).nullable(),
  category: z.enum([
    'Good',
    'Satisfactory',
    'Moderate',
    'Poor',
    'Very Poor',
    'Severe',
    'Unavailable',
  ]),
  dominantPollutant: z.enum(['PM2.5', 'PM10', 'Unknown']),
  pm25: z.number().min(0).max(2000).nullable(),
  pm10: z.number().min(0).max(3000).nullable(),
  temperatureC: z.number().min(-40).max(65).nullable(),
  humidityPercent: z.number().min(0).max(100).nullable(),
  windSpeedKmh: z.number().min(0).max(250).nullable(),
  windDirection: z.string().max(20).nullable(),
  source: z.string().min(1).max(160),
  averagingPeriod: z.string().min(1).max(120),
  observationTimestamp: z.string().nullable(),
  retrievalTimestamp: z.string(),
  freshnessMinutes: z.number().min(0).nullable(),
  dataQuality: z.enum(['LIVE', 'STALE', 'DEMO', 'UNAVAILABLE']),
  isDemo: z.boolean(),
  scenarioId: z
    .enum(['good', 'moderate', 'poor', 'very_poor', 'severe', 'unavailable'])
    .optional(),
  hourlyTrend: z
    .array(
      z.object({
        hour: z.string(),
        aqi: z.number(),
        pm25: z.number(),
        pm10: z.number(),
      })
    )
    .max(48),
  advisoryNote: z.string().max(400).optional(),
});

const DecisionRequestSchema = z.object({
  profile: HouseholdProfileInputSchema,
  environment: EnvironmentalSnapshotInputSchema,
  hour24: z.number().int().min(0).max(23).optional(),
});

const AssistantRequestSchema = z.object({
  question: z.string().trim().min(2).max(800),
  profile: HouseholdProfileInputSchema,
  environment: EnvironmentalSnapshotInputSchema,
  conversationHistory: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1200),
      })
    )
    .max(12)
    .optional(),
});

const ImpactCalcRequestSchema = z.object({
  actionType: z.enum(Object.keys(EMISSION_FACTOR_CATALOG) as [ImpactActionType, ...ImpactActionType[]]),
  quantity: z.number().positive().max(500),
});

export function createApiApp(options?: {
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));
  app.use(requestLoggerMiddleware);

  const generalApiLimiter = createRateLimiter({
    windowMs: options?.rateLimitWindowMs ?? 60_000,
    maxRequests: options?.rateLimitMax ?? 120,
  });

  const assistantLimiter = createRateLimiter({
    windowMs: options?.rateLimitWindowMs ?? 60_000,
    maxRequests: Math.min(options?.rateLimitMax ?? 25, 25),
  });

  app.use('/api', generalApiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'BreatheWise API',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/air-quality', async (req, res, next) => {
    try {
      const parsed = AirQualityQuerySchema.safeParse({
        mode: req.query.mode,
        scenario: req.query.scenario,
        city: req.query.city,
        locality: req.query.locality,
      });

      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'INVALID_QUERY',
            message: 'Invalid air quality query parameters.',
            details: parsed.error.issues.map((i) => i.message),
          },
        });
        return;
      }

      const snapshot = await environmentalService.getSnapshot({
        mode: parsed.data.mode,
        scenarioId: parsed.data.scenario as DemoScenarioId | undefined,
        city: parsed.data.city,
        locality: parsed.data.locality,
      });

      res.json({ snapshot });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/decisions', (req, res) => {
    const parsed = DecisionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Please provide a valid household profile and environmental snapshot.',
          details: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
        },
      });
      return;
    }

    const context = buildNormalizedContext(
      parsed.data.profile,
      parsed.data.environment as EnvironmentalSnapshot,
      parsed.data.hour24
    );

    res.json({
      context,
      recommendations: evaluateDecisions(context),
      dailyPlan: generateDailyBreathePlan(context),
      indoorCoach: generateIndoorCoachGuidance(context),
      commuteOptions: evaluateCommuteOptions(context),
    });
  });

  app.post('/api/assistant', assistantLimiter, async (req, res) => {
    const parsed = AssistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Please enter a valid question (2–800 characters) with active household context.',
          details: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
        },
      });
      return;
    }

    const normalizedContext = buildNormalizedContext(
      parsed.data.profile,
      parsed.data.environment as EnvironmentalSnapshot
    );
    const deterministicRecommendations = evaluateDecisions(normalizedContext);

    try {
      const assistantResponse = await generateGroundedAssistantResponse({
        question: parsed.data.question,
        normalizedContext,
        deterministicRecommendations,
        conversationHistory: parsed.data.conversationHistory,
      });

      res.json({
        response: assistantResponse,
        deterministicBacking: deterministicRecommendations.slice(0, 3),
        contextSummary: normalizedContext.contextSummary,
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: {
            code: err.code,
            message: err.message,
          },
          deterministicBacking: deterministicRecommendations.slice(0, 3),
          contextSummary: normalizedContext.contextSummary,
        });
        return;
      }

      res.status(502).json({
        error: {
          code: 'ASSISTANT_ERROR',
          message:
            'Could not reach the AI advisor right now. Deterministic recommendations remain available below.',
        },
        deterministicBacking: deterministicRecommendations.slice(0, 3),
        contextSummary: normalizedContext.contextSummary,
      });
    }
  });

  app.post('/api/impact/calculate', (req, res) => {
    const parsed = ImpactCalcRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Please specify a valid action type and positive quantity.',
        },
      });
      return;
    }

    const calculation = calculateActionImpact(parsed.data.actionType, parsed.data.quantity);
    res.json({ calculation });
  });

  app.use(safeErrorHandler);

  return app;
}
