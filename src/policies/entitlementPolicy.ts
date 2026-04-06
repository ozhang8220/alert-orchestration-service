/**
 * Entitlement policy engine.
 *
 * Validates that a customer is permitted to receive a given alert
 * based on their entitlement record, rate limits, and compliance tier.
 */

import type {
  AlertRequest,
  CustomerEntitlement,
  ComplianceTier,
  DeliveryChannel,
} from '../types/index.js';

export interface EntitlementDecision {
  allowed: boolean;
  reason: string;
  resultCode: string;
}

/**
 * Channel restrictions by compliance tier.
 *
 * Some channels are restricted for certain customer types due to
 * regulatory requirements (e.g., institutional clients may not
 * receive SMS alerts).
 */
const TIER_CHANNEL_RESTRICTIONS: Record<ComplianceTier, Set<DeliveryChannel>> = {
  retail: new Set(),
  wealth: new Set(),
  institutional: new Set(['sms', 'push']),
  private_bank: new Set(['sms']),
};

/**
 * Alert types that require explicit opt-in and are not included
 * in standard entitlement bundles.
 */
const PREMIUM_ALERT_TYPES = new Set([
  'market_movement',
  'portfolio_rebalance',
  'tax_lot_advisory',
  'margin_call_warning',
]);

/**
 * Evaluates whether the customer's entitlements allow this alert.
 *
 * Checks in order:
 * 1. Alert type is in the customer's allowed list
 * 2. Requested channels comply with tier restrictions
 * 3. Rate limits (hourly and daily) are not exceeded
 * 4. Premium alert types have explicit entitlement
 */
export function evaluateEntitlementPolicy(
  alert: AlertRequest,
  entitlement: CustomerEntitlement,
  complianceTier: ComplianceTier,
  currentHourAlertCount: number,
  currentDayAlertCount: number,
): EntitlementDecision {
  // 1. Check alert type entitlement
  if (!entitlement.allowedAlertTypes.includes(alert.alertType)) {
    return {
      allowed: false,
      reason: `Customer not entitled to alert type: ${alert.alertType}`,
      resultCode: 'AOS-1001',
    };
  }

  // 2. Check tier-based channel restrictions
  const tierRestrictions = TIER_CHANNEL_RESTRICTIONS[complianceTier];
  const hasValidChannel = alert.channels.some(
    (ch) => !tierRestrictions.has(ch),
  );

  if (!hasValidChannel) {
    return {
      allowed: false,
      reason: `No requested channels are permitted for ${complianceTier} tier`,
      resultCode: 'AOS-1002',
    };
  }

  // 3. Rate limit checks
  if (currentHourAlertCount >= entitlement.maxAlertsPerHour) {
    return {
      allowed: false,
      reason: `Hourly alert limit reached (${entitlement.maxAlertsPerHour}/hr)`,
      resultCode: 'AOS-1003',
    };
  }

  if (currentDayAlertCount >= entitlement.maxAlertsPerDay) {
    return {
      allowed: false,
      reason: `Daily alert limit reached (${entitlement.maxAlertsPerDay}/day)`,
      resultCode: 'AOS-1003',
    };
  }

  // 4. Premium alert type check
  if (PREMIUM_ALERT_TYPES.has(alert.alertType)) {
    if (!entitlement.allowedAlertTypes.includes(alert.alertType)) {
      return {
        allowed: false,
        reason: `Premium alert type "${alert.alertType}" requires explicit entitlement`,
        resultCode: 'AOS-1001',
      };
    }
  }

  // 5. Channel-level overrides from entitlement
  if (entitlement.channelOverrides) {
    const allOverriddenOff = alert.channels.every((ch) => {
      const override = entitlement.channelOverrides?.[ch];
      return override === false;
    });

    if (allOverriddenOff) {
      return {
        allowed: false,
        reason: 'All requested channels disabled by entitlement overrides',
        resultCode: 'AOS-1002',
      };
    }
  }

  return {
    allowed: true,
    reason: 'Entitlement check passed',
    resultCode: 'AOS-0000',
  };
}

/**
 * Returns the list of channels that are permitted for the given
 * compliance tier after applying tier restrictions.
 */
export function getPermittedChannelsForTier(
  requestedChannels: DeliveryChannel[],
  complianceTier: ComplianceTier,
): DeliveryChannel[] {
  const restrictions = TIER_CHANNEL_RESTRICTIONS[complianceTier];
  return requestedChannels.filter((ch) => !restrictions.has(ch));
}

/**
 * Checks whether an alert type is classified as premium.
 */
export function isPremiumAlertType(alertType: string): boolean {
  return PREMIUM_ALERT_TYPES.has(alertType);
}
