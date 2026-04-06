/**
 * Tests for resultCodeMapper utility.
 *
 * Coverage status: DECENT — covers main mapping functions
 * but misses some edge cases around unknown codes and
 * category filtering.
 */

import { describe, it, expect } from 'vitest';
import {
  getResultCode,
  mapGatewayErrorToResultCode,
  mapHttpStatusToResultCode,
  isRetryableResultCode,
  getResultCodesByCategory,
} from '../../src/utils/resultCodeMapper.js';

describe('resultCodeMapper', () => {
  describe('getResultCode', () => {
    it('returns the correct result code for a known code', () => {
      const result = getResultCode('AOS-0000');
      expect(result.code).toBe('AOS-0000');
      expect(result.category).toBe('success');
      expect(result.message).toBe('Alert dispatched successfully');
    });

    it('returns the correct result for a policy rejection code', () => {
      const result = getResultCode('AOS-1001');
      expect(result.code).toBe('AOS-1001');
      expect(result.category).toBe('policy_rejection');
    });

    it('falls back to AOS-4001 for unknown codes', () => {
      const result = getResultCode('AOS-9999');
      expect(result.code).toBe('AOS-4001');
      expect(result.category).toBe('internal_error');
    });
  });

  describe('mapGatewayErrorToResultCode', () => {
    it('maps GW_REJECTED to AOS-3001', () => {
      expect(mapGatewayErrorToResultCode('GW_REJECTED')).toBe('AOS-3001');
    });

    it('maps GW_TIMEOUT to AOS-3002', () => {
      expect(mapGatewayErrorToResultCode('GW_TIMEOUT')).toBe('AOS-3002');
    });

    it('maps GW_RATE_LIMITED to AOS-3003', () => {
      expect(mapGatewayErrorToResultCode('GW_RATE_LIMITED')).toBe('AOS-3003');
    });

    it('maps GW_INTERNAL_ERROR to AOS-3004', () => {
      expect(mapGatewayErrorToResultCode('GW_INTERNAL_ERROR')).toBe('AOS-3004');
    });

    // NOTE: Missing test for undefined/null input
    // NOTE: Missing test for unknown gateway error codes
    // NOTE: Missing test for GW_INVALID_RECIPIENT and GW_CHANNEL_UNAVAILABLE
  });

  describe('mapHttpStatusToResultCode', () => {
    it('maps 200 to success', () => {
      expect(mapHttpStatusToResultCode(200)).toBe('AOS-0000');
    });

    it('maps 500 to gateway server error', () => {
      expect(mapHttpStatusToResultCode(500)).toBe('AOS-3004');
    });

    it('maps 429 to rate limit', () => {
      expect(mapHttpStatusToResultCode(429)).toBe('AOS-3003');
    });

    // NOTE: Missing tests for 408, 504, other 4xx codes, and 2xx range
  });

  describe('isRetryableResultCode', () => {
    it('returns false for success code', () => {
      expect(isRetryableResultCode('AOS-0000')).toBe(false);
    });

    it('returns true for gateway timeout', () => {
      expect(isRetryableResultCode('AOS-3002')).toBe(true);
    });

    it('returns false for policy rejection', () => {
      expect(isRetryableResultCode('AOS-1001')).toBe(false);
    });
  });

  describe('getResultCodesByCategory', () => {
    it('returns all success codes', () => {
      const results = getResultCodesByCategory('success');
      expect(results.length).toBeGreaterThan(0);
      expect(results.every((r) => r.category === 'success')).toBe(true);
    });

    it('returns all delivery failure codes', () => {
      const results = getResultCodesByCategory('delivery_failure');
      expect(results.length).toBeGreaterThan(0);
      expect(results.every((r) => r.category === 'delivery_failure')).toBe(true);
    });
  });
});
