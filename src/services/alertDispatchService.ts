/**
 * Alert Dispatch Service
 *
 * Top-level orchestrator that coordinates the full alert dispatch pipeline:
 * 1. Validate the incoming alert request
 * 2. Resolve customer preferences and entitlements
 * 3. Evaluate entitlement policy
 * 4. Evaluate communication policy (channel selection, quiet hours, DND)
 * 5. Dispatch through the upstream gateway
 * 6. Generate audit trail
 *
 * This is the primary entry point for processing alert requests.
 */

import type {
  AlertRequest,
  DispatchResult,
  AuditEvent,
  CustomerPreferences,
  CustomerEntitlement,
} from '../types/index.js';
import { evaluateCommunicationPolicy } from '../policies/communicationPolicy.js';
import { evaluateEntitlementPolicy } from '../policies/entitlementPolicy.js';
import { dispatchThroughGateway, type GatewayServiceDeps } from './upstreamGateway.js';
import { getResultCode } from '../utils/resultCodeMapper.js';

export interface AlertDispatchDeps {
  gateway: GatewayServiceDeps;
  resolvePreferences: (
    customerId: string,
    accountId: string,
  ) => Promise<{ preferences: CustomerPreferences; entitlement: CustomerEntitlement }>;
  getAlertCounts: (
    customerId: string,
  ) => Promise<{ hourly: number; daily: number }>;
  onAuditEvent?: (event: AuditEvent) => void;
}

/**
 * Processes an alert request through the full dispatch pipeline.
 */
export async function processAlertRequest(
  alert: AlertRequest,
  deps: AlertDispatchDeps,
): Promise<DispatchResult> {
  // Step 1: Validate the request
  const validationErrors = validateAlertRequest(alert);
  if (validationErrors.length > 0) {
    return buildResult(alert, 'failed', 'AOS-4001', null, null, {
      validationErrors,
    });
  }

  // Step 2: Resolve customer preferences
  let preferences: CustomerPreferences;
  let entitlement: CustomerEntitlement;
  try {
    const resolved = await deps.resolvePreferences(
      alert.customerId,
      alert.accountId,
    );
    preferences = resolved.preferences;
    entitlement = resolved.entitlement;

    emitAuditEvent(deps, 'PREFERENCE_RESOLVED', alert, null, 'AOS-0000', {
      complianceTier: preferences.complianceTier,
    });
  } catch (error) {
    emitAuditEvent(deps, 'DISPATCH_FAILED', alert, null, 'AOS-4002', {
      error: error instanceof Error ? error.message : String(error),
    });
    return buildResult(alert, 'failed', 'AOS-4002', null, null);
  }

  // Step 3: Evaluate entitlement policy
  const alertCounts = await deps.getAlertCounts(alert.customerId);
  const entitlementDecision = evaluateEntitlementPolicy(
    alert,
    entitlement,
    preferences.complianceTier,
    alertCounts.hourly,
    alertCounts.daily,
  );

  if (!entitlementDecision.allowed) {
    emitAuditEvent(
      deps,
      'ENTITLEMENT_DENIED',
      alert,
      null,
      entitlementDecision.resultCode,
      { reason: entitlementDecision.reason },
    );
    return buildResult(
      alert,
      'suppressed',
      entitlementDecision.resultCode,
      null,
      null,
    );
  }

  emitAuditEvent(deps, 'POLICY_CHECK_PASSED', alert, null, 'AOS-0000', {
    check: 'entitlement',
  });

  // Step 4: Evaluate communication policy
  const commDecision = evaluateCommunicationPolicy(alert, preferences);

  if (!commDecision.allowed) {
    emitAuditEvent(
      deps,
      'ALERT_SUPPRESSED',
      alert,
      commDecision.selectedChannel,
      commDecision.resultCode,
      { reason: commDecision.reason },
    );
    return buildResult(
      alert,
      'suppressed',
      commDecision.resultCode,
      commDecision.selectedChannel,
      null,
    );
  }

  emitAuditEvent(deps, 'POLICY_CHECK_PASSED', alert, commDecision.selectedChannel, 'AOS-0000', {
    check: 'communication',
    selectedChannel: commDecision.selectedChannel,
  });

  // Step 5: Dispatch through gateway
  const gatewayResult = await dispatchThroughGateway(
    alert,
    commDecision.selectedChannel!,
    deps.gateway,
  );

  // Forward all gateway audit events
  for (const event of gatewayResult.auditEvents) {
    deps.onAuditEvent?.(event);
  }

  if (gatewayResult.success) {
    return buildResult(
      alert,
      'dispatched',
      'AOS-0000',
      commDecision.selectedChannel,
      gatewayResult.auditEvents[gatewayResult.auditEvents.length - 1]?.eventId ?? null,
    );
  }

  return buildResult(
    alert,
    'failed',
    gatewayResult.resultCode,
    commDecision.selectedChannel,
    null,
  );
}

/**
 * Validates the structure of an incoming alert request.
 */
export function validateAlertRequest(alert: AlertRequest): string[] {
  const errors: string[] = [];

  if (!alert.alertId) {
    errors.push('alertId is required');
  }

  if (!alert.customerId) {
    errors.push('customerId is required');
  }

  if (!alert.accountId) {
    errors.push('accountId is required');
  }

  if (!alert.alertType) {
    errors.push('alertType is required');
  }

  if (!alert.channels || alert.channels.length === 0) {
    errors.push('At least one delivery channel is required');
  }

  if (!alert.payload) {
    errors.push('payload is required');
  } else {
    if (!alert.payload.title) {
      errors.push('payload.title is required');
    }
    if (!alert.payload.body) {
      errors.push('payload.body is required');
    }
  }

  if (!alert.metadata) {
    errors.push('metadata is required');
  } else {
    if (!alert.metadata.sourceSystem) {
      errors.push('metadata.sourceSystem is required');
    }
    if (!alert.metadata.correlationId) {
      errors.push('metadata.correlationId is required');
    }
    if (!alert.metadata.region) {
      errors.push('metadata.region is required');
    }
  }

  if (!alert.severity) {
    errors.push('severity is required');
  }

  if (!alert.requestedAt) {
    errors.push('requestedAt is required');
  }

  return errors;
}

function buildResult(
  alert: AlertRequest,
  status: DispatchResult['status'],
  resultCode: string,
  channel: DispatchResult['channel'],
  auditEventId: string | null,
  details?: Record<string, unknown>,
): DispatchResult {
  const resultInfo = getResultCode(resultCode);
  return {
    alertId: alert.alertId,
    status,
    channel,
    resultCode,
    message: resultInfo.message,
    dispatchedAt: status === 'dispatched' ? new Date().toISOString() : null,
    auditEventId,
  };
}

function emitAuditEvent(
  deps: AlertDispatchDeps,
  eventType: AuditEvent['eventType'],
  alert: AlertRequest,
  channel: AuditEvent['channel'],
  resultCode: string,
  details: Record<string, unknown>,
): void {
  if (!deps.onAuditEvent) return;

  deps.onAuditEvent({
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
  });
}
