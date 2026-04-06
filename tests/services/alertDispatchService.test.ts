/**
 * Tests for alertDispatchService — the main orchestration entry point.
 *
 * Coverage status: MODERATE — covers the happy path and a couple of
 * rejection scenarios. Could be deepened with more edge cases around
 * validation, audit event flow, and error handling.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processAlertRequest, validateAlertRequest } from '../../src/services/alertDispatchService.js';
import { createMockApiClient } from '../helpers/mockApiClient.js';
import {
  createAlertRequest,
  createCustomerPreferences,
  createCustomerEntitlement,
  createGatewaySuccessResponse,
} from '../helpers/testFactories.js';
import type { AlertDispatchDeps } from '../../src/services/alertDispatchService.js';

describe('alertDispatchService', () => {
  let mockClient: ReturnType<typeof createMockApiClient>;
  let deps: AlertDispatchDeps;

  beforeEach(() => {
    mockClient = createMockApiClient();
    deps = {
      gateway: {
        apiClient: mockClient.client,
        retryOptions: { maxRetries: 0, baseDelayMs: 1, maxDelayMs: 1 },
      },
      resolvePreferences: vi.fn().mockResolvedValue({
        preferences: createCustomerPreferences(),
        entitlement: createCustomerEntitlement(),
      }),
      getAlertCounts: vi.fn().mockResolvedValue({ hourly: 0, daily: 0 }),
      onAuditEvent: vi.fn(),
    };
  });

  describe('processAlertRequest', () => {
    it('dispatches successfully through the full pipeline', async () => {
      const alert = createAlertRequest();
      mockClient.dispatch.mockResolvedValue(createGatewaySuccessResponse());

      const result = await processAlertRequest(alert, deps);

      expect(result.status).toBe('dispatched');
      expect(result.resultCode).toBe('AOS-0000');
      expect(result.channel).not.toBeNull();
      expect(result.dispatchedAt).not.toBeNull();
    });

    it('returns suppressed when entitlement check fails', async () => {
      const alert = createAlertRequest({ alertType: 'unknown_type' });
      const entitlement = createCustomerEntitlement({
        allowedAlertTypes: ['transaction_alert'], // does not include 'unknown_type'
      });
      (deps.resolvePreferences as ReturnType<typeof vi.fn>).mockResolvedValue({
        preferences: createCustomerPreferences(),
        entitlement,
      });

      const result = await processAlertRequest(alert, deps);

      expect(result.status).toBe('suppressed');
      expect(result.resultCode).toBe('AOS-1001');
    });

    it('returns failed when preference resolution throws', async () => {
      const alert = createAlertRequest();
      (deps.resolvePreferences as ReturnType<typeof vi.fn>).mockRejectedValue(
        new Error('Preference service unavailable'),
      );

      const result = await processAlertRequest(alert, deps);

      expect(result.status).toBe('failed');
      expect(result.resultCode).toBe('AOS-4002');
    });

    // NOTE: Missing test for validation failure path
    // NOTE: Missing test for communication policy suppression
    // NOTE: Missing test for gateway failure after policy checks pass
    // NOTE: Missing test for audit event emission at each pipeline stage
  });

  describe('validateAlertRequest', () => {
    it('returns no errors for a valid alert', () => {
      const alert = createAlertRequest();
      const errors = validateAlertRequest(alert);
      expect(errors).toHaveLength(0);
    });

    it('returns error when alertId is missing', () => {
      const alert = createAlertRequest({ alertId: '' });
      const errors = validateAlertRequest(alert);
      expect(errors).toContain('alertId is required');
    });

    // NOTE: Missing tests for other required fields
    // NOTE: Missing tests for nested payload/metadata validation
  });
});
