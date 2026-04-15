/**
 * @jest-environment node
 */

import {
  checkRateLimit,
  getClientIdentifier,
  RATE_LIMITS,
} from '@/lib/rate-limit';

describe('checkRateLimit', () => {
  it('allows first request', () => {
    const result = checkRateLimit('test-first-' + Date.now(), {
      maxRequests: 5,
      windowMs: 60000,
    });
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  it('tracks request count', () => {
    const id = 'test-count-' + Date.now();
    const config = { maxRequests: 3, windowMs: 60000 };

    const r1 = checkRateLimit(id, config);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = checkRateLimit(id, config);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = checkRateLimit(id, config);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);
  });

  it('blocks after limit exceeded', () => {
    const id = 'test-block-' + Date.now();
    const config = { maxRequests: 2, windowMs: 60000 };

    checkRateLimit(id, config);
    checkRateLimit(id, config);

    const r3 = checkRateLimit(id, config);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it('resets after window expires', () => {
    const id = 'test-reset-' + Date.now();
    const config = { maxRequests: 1, windowMs: 1 }; // 1ms window

    checkRateLimit(id, config);

    // Wait for window to expire
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        const result = checkRateLimit(id, config);
        expect(result.allowed).toBe(true);
        resolve();
      }, 10);
    });
  });

  it('includes resetAt timestamp', () => {
    const id = 'test-reset-at-' + Date.now();
    const config = { maxRequests: 5, windowMs: 60000 };

    const result = checkRateLimit(id, config);
    expect(result.resetAt).toBeGreaterThan(Date.now());
  });
});

describe('getClientIdentifier', () => {
  it('returns user ID when provided', () => {
    const request = new Request('http://localhost/api/test');
    expect(getClientIdentifier(request, 'user-123')).toBe('user:user-123');
  });

  it('uses x-forwarded-for header', () => {
    const request = new Request('http://localhost/api/test', {
      headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
    });
    expect(getClientIdentifier(request)).toBe('ip:1.2.3.4');
  });

  it('uses x-real-ip header as fallback', () => {
    const request = new Request('http://localhost/api/test', {
      headers: { 'x-real-ip': '10.0.0.1' },
    });
    expect(getClientIdentifier(request)).toBe('ip:10.0.0.1');
  });

  it('returns unknown when no identifiers available', () => {
    const request = new Request('http://localhost/api/test');
    expect(getClientIdentifier(request)).toBe('ip:unknown');
  });

  it('prefers user ID over IP', () => {
    const request = new Request('http://localhost/api/test', {
      headers: { 'x-forwarded-for': '1.2.3.4' },
    });
    expect(getClientIdentifier(request, 'user-456')).toBe('user:user-456');
  });
});

describe('RATE_LIMITS', () => {
  it('has predefined configs', () => {
    expect(RATE_LIMITS.api).toBeDefined();
    expect(RATE_LIMITS.auth).toBeDefined();
    expect(RATE_LIMITS.messages).toBeDefined();
    expect(RATE_LIMITS.createContent).toBeDefined();
    expect(RATE_LIMITS.newsletter).toBeDefined();
    expect(RATE_LIMITS.reviews).toBeDefined();
    expect(RATE_LIMITS.passwordReset).toBeDefined();
  });

  it('auth has lower limit than API', () => {
    expect(RATE_LIMITS.auth.maxRequests).toBeLessThan(RATE_LIMITS.api.maxRequests);
  });

  it('password reset has the lowest limit', () => {
    expect(RATE_LIMITS.passwordReset.maxRequests).toBe(3);
  });
});
