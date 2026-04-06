/**
 * Customer Preference Service
 *
 * Retrieves and resolves customer communication preferences and
 * entitlement records from the internal preference store. In production
 * this calls the Customer Profile API; here we define the interface
 * and core resolution logic.
 */

import type {
  ApiClient,
  CustomerPreferences,
  CustomerEntitlement,
  DeliveryChannel,
  ChannelPreference,
} from '../types/index.js';

export interface PreferenceServiceDeps {
  apiClient: ApiClient;
}

export interface ResolvedPreferences {
  preferences: CustomerPreferences;
  entitlement: CustomerEntitlement;
}

/**
 * Fetches and resolves customer preferences and entitlements.
 *
 * If the preference store is unavailable, returns a conservative
 * default set that blocks non-critical channels.
 */
export async function resolveCustomerPreferences(
  customerId: string,
  accountId: string,
  deps: PreferenceServiceDeps,
): Promise<ResolvedPreferences> {
  const healthy = await deps.apiClient.healthCheck();
  if (!healthy) {
    return buildConservativeDefaults(customerId, accountId);
  }

  // In a real implementation this would call the preference API.
  // For this service layer, we simulate the resolution pattern.
  const preferences = await fetchPreferences(customerId, deps);
  const entitlement = await fetchEntitlement(customerId, accountId, deps);

  return { preferences, entitlement };
}

/**
 * Merges customer preferences with any account-level overrides.
 * Account-level channel overrides take precedence.
 */
export function mergeChannelOverrides(
  preferences: ChannelPreference[],
  overrides: Partial<Record<DeliveryChannel, boolean>> | undefined,
): ChannelPreference[] {
  if (!overrides) {
    return preferences;
  }

  return preferences.map((pref) => {
    const override = overrides[pref.channel];
    if (override !== undefined) {
      return { ...pref, enabled: override };
    }
    return pref;
  });
}

/**
 * Validates that a customer preferences object has the minimum
 * required fields populated.
 */
export function validatePreferences(
  preferences: CustomerPreferences,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!preferences.customerId) {
    errors.push('customerId is required');
  }

  if (!preferences.timezone) {
    errors.push('timezone is required');
  }

  if (!preferences.channels || preferences.channels.length === 0) {
    errors.push('At least one channel preference is required');
  }

  if (preferences.quietHoursEnabled) {
    if (!preferences.quietHoursStart) {
      errors.push('quietHoursStart is required when quiet hours are enabled');
    }
    if (!preferences.quietHoursEnd) {
      errors.push('quietHoursEnd is required when quiet hours are enabled');
    }
  }

  if (preferences.channels) {
    const channels = new Set<DeliveryChannel>();
    for (const ch of preferences.channels) {
      if (channels.has(ch.channel)) {
        errors.push(`Duplicate channel preference: ${ch.channel}`);
      }
      channels.add(ch.channel);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Returns conservative default preferences used when the preference
 * store is unavailable. Only allows in_app and secure_message to
 * minimize risk of unwanted notifications.
 */
function buildConservativeDefaults(
  customerId: string,
  accountId: string,
): ResolvedPreferences {
  const preferences: CustomerPreferences = {
    customerId,
    complianceTier: 'retail',
    channels: [
      { channel: 'in_app', enabled: true, updatedAt: new Date().toISOString() },
      { channel: 'secure_message', enabled: true, updatedAt: new Date().toISOString() },
      { channel: 'email', enabled: false, updatedAt: new Date().toISOString() },
      { channel: 'sms', enabled: false, updatedAt: new Date().toISOString() },
      { channel: 'push', enabled: false, updatedAt: new Date().toISOString() },
    ],
    quietHoursEnabled: false,
    timezone: 'America/New_York',
    doNotDisturb: false,
    preferredLanguage: 'en',
  };

  const entitlement: CustomerEntitlement = {
    customerId,
    accountId,
    allowedAlertTypes: ['security_alert', 'account_alert', 'transaction_alert'],
    maxAlertsPerDay: 50,
    maxAlertsPerHour: 10,
  };

  return { preferences, entitlement };
}

async function fetchPreferences(
  customerId: string,
  _deps: PreferenceServiceDeps,
): Promise<CustomerPreferences> {
  // Placeholder: In production, calls deps.apiClient.dispatch() with
  // a preference-fetch request to the customer profile service.
  // For the orchestration layer, this demonstrates the pattern.
  void customerId;
  throw new Error('fetchPreferences must be implemented with a real API client');
}

async function fetchEntitlement(
  customerId: string,
  accountId: string,
  _deps: PreferenceServiceDeps,
): Promise<CustomerEntitlement> {
  void customerId;
  void accountId;
  throw new Error('fetchEntitlement must be implemented with a real API client');
}
