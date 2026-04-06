/**
 * Tests for upstreamGateway service.
 *
 * Coverage status: BASIC — tests the happy path dispatch flow but
 * does not exercise retry behavior, error mapping, audit event
 * generation, or health check scenarios in depth.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dispatchThroughGateway, checkGatewayHealth } from '../../src/services/upstreamGateway.js';
import { createMockApiClient } from '../helpers/mockApiClient.js';
import {
  createAlertRequest,
  createGatewaySuccessResponse,
  createGatewayErrorResponse,
} from '../helpers/testFactories.js';
import type { GatewayServiceDeps } from '../../src/services/upstreamGateway.js';

describe('upstreamGateway', () => {
  let mockClient: ReturnType<typeof createMockApiClient>;
  let deps: GatewayServiceDeps;

  beforeEach(() => {
    mockClient = createMockApiClient();
    deps = {
      apiClient: mockClient.client,
      retryOptions: {
        maxRetries: 2,
        baseDelayMs: 1,
        maxDelayMs: 1,
      },
    };
  });

  describe('dispatchThroughGateway', () => {
    it('returns success when gateway accepts the request', async () => {
      const alert = createAlertRequest();
      const successResponse = createGatewaySuccessResponse();
      mockClient.dispatch.mockResolvedValue(successResponse);

      const result = await dispatchThroughGateway(alert, 'email', deps);

      expect(result.success).toBe(true);
      expect(result.resultCode).toBe('AOS-0000');
      expect(result.gatewayMessageId).toBe(successResponse.gatewayMessageId);
      expect(result.attempts).toBe(1);
    });

    it('returns failure with mapped result code when gateway rejects', async () => {
      const alert = createAlertRequest();
      mockClient.dispatch.mockResolvedValue(
        createGatewayErrorResponse('GW_REJECTED'),
      );

      const result = await dispatchThroughGateway(alert, 'sms', deps);

      expect(result.success).toBe(false);
      expect(result.resultCode).toBe('AOS-3001');
      expect(result.gatewayMessageId).toBeNull();
    });

    it('generates audit events for dispatch attempts', async () => {
      const alert = createAlertRequest();
      mockClient.dispatch.mockResolvedValue(createGatewaySuccessResponse());

      const result = await dispatchThroughGateway(alert, 'push', deps);

      expect(result.auditEvents.length).toBeGreaterThanOrEqual(2);
      expect(result.auditEvents[0].eventType).toBe('DISPATCH_ATTEMPTED');
    });

    // NOTE: Missing test for retry behavior on transient errors
    // NOTE: Missing test for onAuditEvent callback propagation
    // NOTE: Missing test for error thrown after all retries exhausted
    // NOTE: Missing test for different error code mappings
  });

  describe('checkGatewayHealth', () => {
    it('returns healthy status when gateway responds', async () => {
      mockClient.healthCheck.mockResolvedValue(true);

      const result = await checkGatewayHealth(deps);

      expect(result.healthy).toBe(true);
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    // NOTE: Missing test for unhealthy gateway
    // NOTE: Missing test for health check throwing an error
  });
});
