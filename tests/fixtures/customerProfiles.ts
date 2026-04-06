/**
 * Fixture customer profiles for integration-style tests.
 */

import type { CustomerPreferences, CustomerEntitlement } from '../../src/types/index.js';

/** Standard retail customer with all channels enabled. */
export const RETAIL_CUSTOMER_PREFS: CustomerPreferences = {
  customerId: 'cust-7829134',
  complianceTier: 'retail',
  channels: [
    { channel: 'email', enabled: true, updatedAt: '2025-10-01T00:00:00Z' },
    { channel: 'push', enabled: true, updatedAt: '2025-10-01T00:00:00Z' },
    { channel: 'sms', enabled: true, updatedAt: '2025-10-01T00:00:00Z' },
    { channel: 'in_app', enabled: true, updatedAt: '2025-10-01T00:00:00Z' },
    { channel: 'secure_message', enabled: false, updatedAt: '2025-10-01T00:00:00Z' },
  ],
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  timezone: 'America/New_York',
  doNotDisturb: false,
  preferredLanguage: 'en',
};

/** Institutional client — restricted channel set. */
export const INSTITUTIONAL_CLIENT_PREFS: CustomerPreferences = {
  customerId: 'cust-inst-5500',
  complianceTier: 'institutional',
  channels: [
    { channel: 'email', enabled: true, updatedAt: '2025-09-15T00:00:00Z' },
    { channel: 'secure_message', enabled: true, updatedAt: '2025-09-15T00:00:00Z' },
    { channel: 'in_app', enabled: true, updatedAt: '2025-09-15T00:00:00Z' },
    { channel: 'push', enabled: false, updatedAt: '2025-09-15T00:00:00Z' },
    { channel: 'sms', enabled: false, updatedAt: '2025-09-15T00:00:00Z' },
  ],
  quietHoursEnabled: false,
  timezone: 'America/New_York',
  doNotDisturb: false,
  preferredLanguage: 'en',
};

/** Customer who has enabled do-not-disturb. */
export const DND_CUSTOMER_PREFS: CustomerPreferences = {
  customerId: 'cust-dnd-001',
  complianceTier: 'retail',
  channels: [
    { channel: 'email', enabled: true, updatedAt: '2025-11-01T00:00:00Z' },
    { channel: 'push', enabled: true, updatedAt: '2025-11-01T00:00:00Z' },
    { channel: 'sms', enabled: false, updatedAt: '2025-11-01T00:00:00Z' },
    { channel: 'in_app', enabled: true, updatedAt: '2025-11-01T00:00:00Z' },
    { channel: 'secure_message', enabled: false, updatedAt: '2025-11-01T00:00:00Z' },
  ],
  quietHoursEnabled: false,
  timezone: 'America/Chicago',
  doNotDisturb: true,
  preferredLanguage: 'en',
};

/** Standard retail entitlement. */
export const RETAIL_ENTITLEMENT: CustomerEntitlement = {
  customerId: 'cust-7829134',
  accountId: 'acct-checking-4821',
  allowedAlertTypes: [
    'transaction_alert',
    'security_alert',
    'account_alert',
    'balance_threshold',
    'payment_due',
  ],
  maxAlertsPerDay: 100,
  maxAlertsPerHour: 20,
};

/** Institutional entitlement with premium alert types. */
export const INSTITUTIONAL_ENTITLEMENT: CustomerEntitlement = {
  customerId: 'cust-inst-5500',
  accountId: 'acct-margin-7700',
  allowedAlertTypes: [
    'transaction_alert',
    'security_alert',
    'account_alert',
    'margin_call_warning',
    'market_movement',
    'portfolio_rebalance',
  ],
  maxAlertsPerDay: 200,
  maxAlertsPerHour: 50,
};
