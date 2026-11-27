import type { NextFunction, Request, Response } from 'express';

export interface StructuredLogEntry {
  level: 'info' | 'warn' | 'error';
  event: string;
  method?: string;
  path?: string;
  statusCode?: number;
  latencyMs?: number;
  errorCode?: string;
  timestamp: string;
}

/**
 * Structured logger that intentionally excludes secrets, headers, and user message content.
 */
export function logStructured(entry: Omit<StructuredLogEntry, 'timestamp'>): void {
  const payload: StructuredLogEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
  };
  if (entry.level === 'error') {
    console.error(JSON.stringify(payload));
  } else if (entry.level === 'warn') {
    console.warn(JSON.stringify(payload));
  } else {
    console.info(JSON.stringify(payload));
  }
}

export function requestLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startedAt = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api/')) {
      logStructured({
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        event: 'api_request',
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        latencyMs: Date.now() - startedAt,
      });
    }
  });
  next();
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  return function rateLimiter(req: Request, res: Response, next: NextFunction): void {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= options.maxRequests) {
      logStructured({
        level: 'warn',
        event: 'rate_limit_exceeded',
        method: req.method,
        path: req.path,
        statusCode: 429,
      });
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and try again.',
        },
      });
      return;
    }

    timestamps.push(now);
    hits.set(key, timestamps);

    // Prevent unbounded memory growth
    if (hits.size > 1000) {
      for (const [k, list] of hits.entries()) {
        if (list.every((ts) => ts <= cutoff)) {
          hits.delete(k);
        }
      }
    }

    next();
  };
}

export function safeErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isBodyTooLarge =
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large';

  if (isBodyTooLarge) {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds the allowed size limit.',
      },
    });
    return;
  }

  const isSyntaxError = err instanceof SyntaxError && 'body' in err;
  if (isSyntaxError) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
      },
    });
    return;
  }

  logStructured({
    level: 'error',
    event: 'unhandled_api_error',
    method: req.method,
    path: req.path,
    statusCode: 500,
    errorCode: 'INTERNAL_ERROR',
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
    },
  });
}
