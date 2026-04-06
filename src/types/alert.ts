/** Severity levels for customer alerts. */
export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low' | 'informational';

/** Delivery channels supported by the dispatch system. */
export type DeliveryChannel = 'sms' | 'email' | 'push' | 'in_app' | 'secure_message';

/** Current processing state of an alert. */
export type AlertStatus =
  | 'pending'
  | 'dispatched'
  | 'delivered'
  | 'suppressed'
  | 'failed'
  | 'expired';

/**
 * Represents a customer alert request entering the orchestration pipeline.
 * Upstream services submit these via the internal message bus.
 */
export interface AlertRequest {
  alertId: string;
  customerId: string;
  accountId: string;
  alertType: string;
  severity: AlertSeverity;
  channels: DeliveryChannel[];
  payload: AlertPayload;
  metadata: AlertMetadata;
  requestedAt: string; // ISO-8601
}

export interface AlertPayload {
  title: string;
  body: string;
  templateId?: string;
  templateParams?: Record<string, string>;
  deepLink?: string;
}

export interface AlertMetadata {
  sourceSystem: string;
  correlationId: string;
  traceId?: string;
  region: string;
  priority?: number;
}

/**
 * Result of processing an alert through the dispatch pipeline.
 */
export interface DispatchResult {
  alertId: string;
  status: AlertStatus;
  channel: DeliveryChannel | null;
  resultCode: string;
  message: string;
  dispatchedAt: string | null;
  auditEventId: string | null;
}
