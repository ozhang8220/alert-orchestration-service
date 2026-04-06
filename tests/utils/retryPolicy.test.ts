/**
 * Tests for retryPolicy utility.
 *
 * Coverage status: SHALLOW — only tests happy paths.
 * Missing: edge cases for calculateBackoffDelay, detailed
 * isRetryableError scenarios, retry exhaustion, non-retryable
 * error fast-fail, and onRetry callback behavior.
 */

import { describe, it, expect, vi } from 'vitest';
import {
  calculateBackoffDelay,
  isRetryableError,
  executeWithRetry,
} from '../../src/utils/retryPolicy.js';

describe('retryPolicy', () => {
  describe('calculateBackoffDelay', () => {
    it('returns a value between 0 and the capped delay', () => {
      const delay = calculateBackoffDelay(0, 200, 5000);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(200); // base * 2^0 = 200
    });

    it('respects the max delay cap', () => {
      const delay = calculateBackoffDelay(10, 200, 5000);
      expect(delay).toBeLessThanOrEqual(5000);
    });

    // NOTE: Missing test for negative attempt number
    // NOTE: Missing test for attempt=0 boundary
    // NOTE: Missing test to verify exponential growth pattern
  });

  describe('isRetryableError', () => {
    it('returns true for ECONNRESET errors', () => {
      expect(isRetryableError(new Error('ECONNRESET'))).toBe(true);
    });

    it('returns true for timeout errors', () => {
      expect(isRetryableError(new Error('ETIMEDOUT'))).toBe(true);
    });

    it('returns false for non-Error values', () => {
      expect(isRetryableError('some string')).toBe(false);
    });

    // NOTE: Missing tests for statusCode-based classification (429, 5xx, 4xx)
    // NOTE: Missing tests for other network error messages
  });

  describe('executeWithRetry', () => {
    it('returns the result on first successful attempt', async () => {
      const operation = vi.fn().mockResolvedValue('success');
      const result = await executeWithRetry(operation);
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('retries on transient failure then succeeds', async () => {
      const operation = vi
        .fn()
        .mockRejectedValueOnce(new Error('ECONNRESET'))
        .mockResolvedValue('recovered');

      const result = await executeWithRetry(operation, {
        baseDelayMs: 1,
        maxDelayMs: 1,
      });

      expect(result).toBe('recovered');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    // NOTE: Missing test for non-retryable error fast-fail
    // NOTE: Missing test for retry exhaustion (all retries fail)
    // NOTE: Missing test for onRetry callback invocation
    // NOTE: Missing test for maxRetries=0 behavior
  });
});
