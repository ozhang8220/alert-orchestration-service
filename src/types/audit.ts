import type { AlertSeverity, AlertStatus, DeliveryChannel } from './alert.js';

/** Types of audit events emitted by the dispatch pipeline. */
export type AuditEventType =
  | 'ALERT_RECEIVED'
  | 'POLICY_CHECK_PASSED'
  | 'POLICY_CHECK_FAILED'
  | 'PREFERENCE_RESOLVED'
  | 'DISPATCH_ATTEMPTED'
  | 'DISPATCH_SUCCEEDED'
  | 'DISPATCH_FAILED'
  | 'ALERT_SUPPRESSED'
  | 'RETRY_SCHEDULED'
  | 'ENTITLEMENT_DENIED';

/**
 * Structured audit event for compliance and operational logging.
 * All dispatch decisions are recorded for regulatory review.
 */
export interface AuditEvent {
  eventId: string;
  eventType: AuditEventType;
  timestamp: string; // ISO-8601
  alertId: string;
  customerId: string;
  accountId: string;
  channel: DeliveryChannel | null;
  severity: AlertSeverity;
  status: AlertStatus;
  resultCode: string;
  details: Record<string, unknown>;
  correlationId: string;
  sourceSystem: string;
}
