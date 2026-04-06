/**
 * Test factories for constructing domain objects with sensible defaults.
 *
 * Usage:
 *   const alert = createAlertRequest({ severity: 'critical' });
 *   const prefs = createCustomerPreferences({ doNotDisturb: true });
 *
 * All factories return deep copies so tests can safely mutate results.
 */

import type {
  AlertRequest,
  AlertPayload,
  AlertMetadata,
  CustomerPreferences,
  CustomerEntitlement,
  ChannelPreference,
  DeliveryChannel,
  AlertSeverity,
  ComplianceTier,
  GatewayDispatchResponse,
} from '../../src/types/index.js';

let idCounter = 0;
function nextId(prefix: string): string {
  return `${prefix}-${++idCounter}-${Date.now()}`;
}

/** Reset the ID counter between test suites if needed. */
export function resetIdCounter(): void {
  idCounter = 0;
}

// ---------------------------------------------------------------------------
// Alert factories
// ---------------------------------------------------------------------------

export function createAlertPayload(
  overrides: Partial<AlertPayload> = {},
): AlertPayload {
  return {
    title: 'Suspicious Transaction Detected',
    body: 'A transaction of $2,450.00 was flagged for review on your account ending in 4821.',
    templateId: 'txn_fraud_alert_v2',
    templateParams: {
      amount: '$2,450.00',
      accountSuffix: '4821',
    },
    ...overrides,
  };
}

export function createAlertMetadata(
  overrides: Partial<AlertMetadata> = {},
): AlertMetadata {
  return {
    sourceSystem: 'fraud-detection-engine',
    correlationId: nextId('corr'),
    traceId: nextId('trace'),
    region: 'us-east-1',
    ...overrides,
  };
}

export function createAlertRequest(
  overrides: Partial<AlertRequest> = {},
): AlertRequest {
  return {
    alertId: nextId('alert'),
    customerId: nextId('cust'),
    accountId: nextId('acct'),
    alertType: 'transaction_alert',
    severity: 'high' as AlertSeverity,
    channels: ['push', 'email', 'sms'] as DeliveryChannel[],
    payload: createAlertPayload(overrides.payload),
    metadata: createAlertMetadata(overrides.metadata),
    requestedAt: new Date().toISOString(),
    ...overrides,
    // Ensure nested objects are properly merged
    ...(overrides.payload ? { payload: { ...createAlertPayload(), ...overrides.payload } } : {}),
    ...(overrides.metadata ? { metadata: { ...createAlertMetadata(), ...overrides.metadata } } : {}),
  };
}

// ---------------------------------------------------------------------------
// Customer preference factories
// ---------------------------------------------------------------------------

export function createChannelPreference(
  channel: DeliveryChannel,
  enabled: boolean = true,
): ChannelPreference {
  return {
    channel,
    enabled,
    updatedAt: '2025-11-15T10:30:00Z',
  };
}

export function createCustomerPreferences(
  overrides: Partial<CustomerPreferences> = {},
): CustomerPreferences {
  return {
    customerId: nextId('cust'),
    complianceTier: 'retail' as ComplianceTier,
    channels: [
      createChannelPreference('email', true),
      createChannelPreference('push', true),
      createChannelPreference('sms', true),
      createChannelPreference('in_app', true),
      createChannelPreference('secure_message', false),
    ],
    quietHoursEnabled: false,
    timezone: 'America/New_York',
    doNotDisturb: false,
    preferredLanguage: 'en',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Entitlement factories
// ---------------------------------------------------------------------------

export function createCustomerEntitlement(
  overrides: Partial<CustomerEntitlement> = {},
): CustomerEntitlement {
  return {
    customerId: nextId('cust'),
    accountId: nextId('acct'),
    allowedAlertTypes: [
      'transaction_alert',
      'security_alert',
      'account_alert',
      'balance_threshold',
      'payment_due',
    ],
    maxAlertsPerDay: 100,
    maxAlertsPerHour: 20,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Gateway response factories
// ---------------------------------------------------------------------------

export function createGatewaySuccessResponse(
  overrides: Partial<GatewayDispatchResponse> = {},
): GatewayDispatchResponse {
  return {
    requestId: nextId('gw-req'),
    accepted: true,
    gatewayMessageId: nextId('gw-msg'),
    ...overrides,
  };
}

export function createGatewayErrorResponse(
  errorCode: string = 'GW_INTERNAL_ERROR',
  overrides: Partial<GatewayDispatchResponse> = {},
): GatewayDispatchResponse {
  return {
    requestId: nextId('gw-req'),
    accepted: false,
    errorCode,
    errorMessage: `Gateway error: ${errorCode}`,
    retryable: errorCode !== 'GW_REJECTED',
    ...overrides,
  };
}
