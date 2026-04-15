/**
 * Simple in-memory rate limiter for API endpoints
 * In production, use Redis for distributed rate limiting
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now();
  rateLimitStore.forEach((entry, key) => {
    if (entry.resetAt < now) {
      rateLimitStore.delete(key);
    }
  });
}, 60000); // Clean up every minute

export interface RateLimitConfig {
  maxRequests: number;    // Maximum number of requests
  windowMs: number;       // Time window in milliseconds
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Check if a request is allowed based on rate limit
 * @param identifier - Unique identifier for the client (e.g., IP, user ID)
 * @param config - Rate limit configuration
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const key = identifier;

  let entry = rateLimitStore.get(key);

  // If no entry or window expired, create new entry
  if (!entry || entry.resetAt < now) {
    entry = {
      count: 1,
      resetAt: now + config.windowMs,
    };
    rateLimitStore.set(key, entry);
    return {
      allowed: true,
      remaining: config.maxRequests - 1,
      resetAt: entry.resetAt,
    };
  }

  // Check if limit exceeded
  if (entry.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: entry.resetAt,
    };
  }

  // Increment counter
  entry.count += 1;
  rateLimitStore.set(key, entry);

  return {
    allowed: true,
    remaining: config.maxRequests - entry.count,
    resetAt: entry.resetAt,
  };
}

/**
 * Get client identifier from request headers
 * Uses X-Forwarded-For if behind proxy, otherwise falls back to a default
 */
export function getClientIdentifier(request: Request, userId?: string): string {
  // Prefer user ID for authenticated requests
  if (userId) {
    return `user:${userId}`;
  }

  // Use IP address
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return `ip:${forwardedFor.split(',')[0].trim()}`;
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return `ip:${realIp}`;
  }

  // Fallback
  return 'ip:unknown';
}

// Predefined rate limit configurations
export const RATE_LIMITS = {
  // General API - 100 requests per minute
  api: {
    maxRequests: 100,
    windowMs: 60 * 1000,
  },

  // Authentication - 10 attempts per minute
  auth: {
    maxRequests: 10,
    windowMs: 60 * 1000,
  },

  // Sending messages - 30 per minute
  messages: {
    maxRequests: 30,
    windowMs: 60 * 1000,
  },

  // Creating requests/responses - 10 per hour
  createContent: {
    maxRequests: 10,
    windowMs: 60 * 60 * 1000,
  },

  // Newsletter subscription - 5 per hour
  newsletter: {
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  },

  // Reviews - 5 per hour
  reviews: {
    maxRequests: 5,
    windowMs: 60 * 60 * 1000,
  },

  // Password reset - 3 per hour
  passwordReset: {
    maxRequests: 3,
    windowMs: 60 * 60 * 1000,
  },

  // AI endpoints - 30 per hour per user (prevent OpenAI cost abuse)
  ai: {
    maxRequests: 30,
    windowMs: 60 * 60 * 1000,
  },
} as const;

/**
 * Create rate limit error response
 */
export function createRateLimitResponse(result: RateLimitResult) {
  const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);

  return new Response(
    JSON.stringify({
      error: 'Too many requests. Please try again later.',
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'X-RateLimit-Remaining': result.remaining.toString(),
        'X-RateLimit-Reset': result.resetAt.toString(),
        'Retry-After': retryAfter.toString(),
      },
    }
  );
}

/**
 * Rate limit middleware helper
 * Returns null if allowed, or a Response if rate limited
 */
export function rateLimit(
  request: Request,
  config: RateLimitConfig,
  userId?: string
): Response | null {
  const identifier = getClientIdentifier(request, userId);
  const result = checkRateLimit(identifier, config);

  if (!result.allowed) {
    return createRateLimitResponse(result);
  }

  return null;
}
