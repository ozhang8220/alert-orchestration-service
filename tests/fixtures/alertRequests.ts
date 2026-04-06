/**
 * Fixture payloads representing realistic alert requests from
 * various upstream systems. Used for integration-style tests
 * that exercise the full dispatch pipeline.
 */

import type { AlertRequest } from '../../src/types/index.js';

/** Fraud detection engine flags a suspicious wire transfer. */
export const FRAUD_WIRE_TRANSFER_ALERT: AlertRequest = {
  alertId: 'alert-fraud-wire-001',
  customerId: 'cust-7829134',
  accountId: 'acct-checking-4821',
  alertType: 'security_alert',
  severity: 'critical',
  channels: ['push', 'sms', 'email'],
  payload: {
    title: 'Urgent: Suspicious Wire Transfer',
    body: 'A wire transfer of $48,500.00 was initiated from your account ending in 4821. If you did not authorize this, please contact us immediately.',
    templateId: 'fraud_wire_v3',
    templateParams: {
      amount: '$48,500.00',
      accountSuffix: '4821',
      transactionId: 'txn-w-9981234',
    },
    deepLink: 'jpmc://alerts/fraud/txn-w-9981234',
  },
  metadata: {
    sourceSystem: 'fraud-detection-engine',
    correlationId: 'corr-fraud-001',
    traceId: 'trace-fraud-001',
    region: 'us-east-1',
    priority: 1,
  },
  requestedAt: '2025-12-15T14:30:00Z',
};

/** Monthly statement ready notification — low priority. */
export const STATEMENT_READY_ALERT: AlertRequest = {
  alertId: 'alert-stmt-001',
  customerId: 'cust-7829134',
  accountId: 'acct-checking-4821',
  alertType: 'account_alert',
  severity: 'informational',
  channels: ['email', 'in_app'],
  payload: {
    title: 'Your November Statement is Ready',
    body: 'Your monthly statement for account ending in 4821 is now available for download.',
    templateId: 'stmt_ready_v1',
    templateParams: {
      month: 'November',
      year: '2025',
      accountSuffix: '4821',
    },
  },
  metadata: {
    sourceSystem: 'statement-service',
    correlationId: 'corr-stmt-001',
    traceId: 'trace-stmt-001',
    region: 'us-east-1',
  },
  requestedAt: '2025-12-01T08:00:00Z',
};

/** Balance threshold alert — medium priority. */
export const LOW_BALANCE_ALERT: AlertRequest = {
  alertId: 'alert-bal-001',
  customerId: 'cust-1123456',
  accountId: 'acct-savings-9012',
  alertType: 'balance_threshold',
  severity: 'medium',
  channels: ['push', 'email'],
  payload: {
    title: 'Low Balance Alert',
    body: 'Your savings account ending in 9012 has dropped below your $1,000.00 threshold. Current balance: $847.33.',
    templateId: 'balance_low_v2',
    templateParams: {
      threshold: '$1,000.00',
      currentBalance: '$847.33',
      accountSuffix: '9012',
    },
  },
  metadata: {
    sourceSystem: 'balance-monitor',
    correlationId: 'corr-bal-001',
    region: 'us-east-1',
  },
  requestedAt: '2025-12-10T16:45:00Z',
};

/** Institutional client margin call — restricted channels. */
export const MARGIN_CALL_ALERT: AlertRequest = {
  alertId: 'alert-margin-001',
  customerId: 'cust-inst-5500',
  accountId: 'acct-margin-7700',
  alertType: 'margin_call_warning',
  severity: 'critical',
  channels: ['email', 'secure_message'],
  payload: {
    title: 'Margin Call Notice',
    body: 'Your margin account requires additional collateral of $125,000.00 by 4:00 PM ET today.',
    templateId: 'margin_call_v1',
    templateParams: {
      requiredAmount: '$125,000.00',
      deadline: '4:00 PM ET',
    },
  },
  metadata: {
    sourceSystem: 'margin-engine',
    correlationId: 'corr-margin-001',
    traceId: 'trace-margin-001',
    region: 'us-east-1',
    priority: 1,
  },
  requestedAt: '2025-12-12T13:00:00Z',
};
