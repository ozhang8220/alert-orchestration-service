/**
 * Upstream Gateway Service
 *
 * Wraps the external notification delivery API with retry logic,
 * error mapping, circuit breaker awareness, and audit event generation.
 *
 * This is the boundary between the orchestration service and the
 * third-party or internal notification delivery infrastructure.
 */

import type {
  ApiClient,
  AlertRequest,
  DeliveryChannel,
  GatewayDispatchRequest,
  GatewayDispatchResponse,
  AuditEvent,
  AuditEventType,
} from '../types/index.js';
import { executeWithRetry, type RetryOptions } from '../utils/retryPolicy.js';
import {
  mapGatewayErrorToResultCode,
  getResultCode,
} from '../utils/resultCodeMapper.js';

export interface GatewayServiceDeps {
  apiClient: ApiClient;
  retryOptions?: Partial<RetryOptions>;
  onAuditEvent?: (event: AuditEvent) => void;
}

export interface GatewayDispatchResult {
  success: boolean;
  resultCode: string;
  gatewayMessageId: string | null;
  attempts: number;
  auditEvents: AuditEvent[];
}

/**
 * Dispatches an alert through the upstream notification gateway.
 *
 * Applies retry logic for transient failures and maps all gateway
 * responses into internal result codes. Generates audit events
 * for each attempt and the final outcome.
 */
export async function dispatchThroughGateway(
  alert: AlertRequest,
  channel: DeliveryChannel,
  deps: GatewayServiceDeps,
): Promise<GatewayDispatchResult> {
  const auditEvents: AuditEvent[] = [];
  let attempts = 0;

  const request = buildGatewayRequest(alert, channel);

  // Emit dispatch-attempted audit event
  auditEvents.push(
    buildAuditEvent('DISPATCH_ATTEMPTED', alert, channel, 'AOS-0000', {
      gatewayRequestId: request.requestId,
    }),
  );
  deps.onAuditEvent?.(auditEvents[auditEvents.length - 1]);

  try {
    const response = await executeWithRetry(
      async () => {
        attempts++;
        return deps.apiClient.dispatch(request);
      },
      {
        ...deps.retryOptions,
        onRetry: (attempt, delayMs, error) => {
          const retryEvent = buildAuditEvent(
            'RETRY_SCHEDULED',
            alert,
            channel,
            'AOS-3002',
            { attempt, delayMs, error: String(error) },
          );
          auditEvents.push(retryEvent);
          deps.onAuditEvent?.(retryEvent);
          deps.retryOptions?.onRetry?.(attempt, delayMs, error);
        },
      },
    );

    if (response.accepted) {
      const successEvent = buildAuditEvent(
        'DISPATCH_SUCCEEDED',
        alert,
        channel,
        'AOS-0000',
        { gatewayMessageId: response.gatewayMessageId },
      );
      auditEvents.push(successEvent);
      deps.onAuditEvent?.(successEvent);

      return {
        success: true,
        resultCode: 'AOS-0000',
        gatewayMessageId: response.gatewayMessageId ?? null,
        attempts,
        auditEvents,
      };
    }

    // Gateway explicitly rejected
    const resultCode = mapGatewayErrorToResultCode(response.errorCode);
    const failEvent = buildAuditEvent(
      'DISPATCH_FAILED',
      alert,
      channel,
      resultCode,
      {
        gatewayErrorCode: response.errorCode,
        gatewayErrorMessage: response.errorMessage,
      },
    );
    auditEvents.push(failEvent);
    deps.onAuditEvent?.(failEvent);

    return {
      success: false,
      resultCode,
      gatewayMessageId: null,
      attempts,
      auditEvents,
    };
  } catch (error) {
    // All retries exhausted or non-retryable error
    const resultCode = mapGatewayErrorToResultCode(
      error instanceof Error && 'errorCode' in error
        ? (error as Error & { errorCode: string }).errorCode
        : undefined,
    );
    const failEvent = buildAuditEvent(
      'DISPATCH_FAILED',
      alert,
      channel,
      resultCode,
      { error: error instanceof Error ? error.message : String(error) },
    );
    auditEvents.push(failEvent);
    deps.onAuditEvent?.(failEvent);

    return {
      success: false,
      resultCode,
      gatewayMessageId: null,
      attempts,
      auditEvents,
    };
  }
}

/**
 * Builds the gateway dispatch request from an alert and selected channel.
 */
function buildGatewayRequest(
  alert: AlertRequest,
  channel: DeliveryChannel,
): GatewayDispatchRequest {
  return {
    requestId: `gw-${alert.alertId}-${Date.now()}`,
    recipientId: alert.customerId,
    channel,
    payload: alert.payload,
    priority: mapSeverityToPriority(alert.severity),
    idempotencyKey: `${alert.alertId}-${channel}`,
  };
}

function mapSeverityToPriority(severity: string): number {
  const priorities: Record<string, number> = {
    critical: 1,
    high: 2,
    medium: 3,
    low: 4,
    informational: 5,
  };
  return priorities[severity] ?? 3;
}

function buildAuditEvent(
  eventType: AuditEventType,
  alert: AlertRequest,
  channel: DeliveryChannel | null,
  resultCode: string,
  details: Record<string, unknown>,
): AuditEvent {
  return {
    eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    eventType,
    timestamp: new Date().toISOString(),
    alertId: alert.alertId,
    customerId: alert.customerId,
    accountId: alert.accountId,
    channel,
    severity: alert.severity,
    status: resultCode === 'AOS-0000' ? 'dispatched' : 'failed',
    resultCode,
    details,
    correlationId: alert.metadata.correlationId,
    sourceSystem: alert.metadata.sourceSystem,
  };
}

/**
 * Performs a health check against the upstream gateway.
 * Used by readiness probes and circuit breaker logic.
 */
export async function checkGatewayHealth(
  deps: GatewayServiceDeps,
): Promise<{ healthy: boolean; latencyMs: number }> {
  const start = Date.now();
  try {
    const healthy = await deps.apiClient.healthCheck();
    return { healthy, latencyMs: Date.now() - start };
  } catch {
    return { healthy: false, latencyMs: Date.now() - start };
  }
}
