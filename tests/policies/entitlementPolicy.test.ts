/**
 * Tests for entitlementPolicy.
 *
 * Coverage status: GOOD — covers all five checks in evaluateEntitlementPolicy
 * plus the two helper functions. Includes boundary conditions for rate limits,
 * tier channel restrictions, channel overrides, and documents the dead-code
 * path in check #4.
 */

import { describe, it, expect } from 'vitest';
import {
  evaluateEntitlementPolicy,
  getPermittedChannelsForTier,
  isPremiumAlertType,
} from '../../src/policies/entitlementPolicy.js';
import {
  createAlertRequest,
  createCustomerEntitlement,
} from '../helpers/testFactories.js';

describe('entitlementPolicy', () => {
  describe('evaluateEntitlementPolicy', () => {
    // -----------------------------------------------------------------------
    // Happy path
    // -----------------------------------------------------------------------

    it('allows a standard retail customer with allowed alert type and counts at 0', () => {
      const alert = createAlertRequest({ alertType: 'transaction_alert' });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    // -----------------------------------------------------------------------
    // Check 1 — alert type entitlement
    // -----------------------------------------------------------------------

    it('rejects an alert type not in allowedAlertTypes', () => {
      const alert = createAlertRequest({ alertType: 'unknown_type' });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1001');
      expect(decision.reason).toContain('unknown_type');
    });

    // -----------------------------------------------------------------------
    // Check 2 — tier channel restrictions
    // -----------------------------------------------------------------------

    it('rejects institutional tier when all channels are restricted (sms, push)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'institutional', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
    });

    it('allows institutional tier when at least one channel is valid (email)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'email'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'institutional', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    it('rejects private_bank tier when only restricted channel is requested (sms)', () => {
      const alert = createAlertRequest({ channels: ['sms'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'private_bank', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
    });

    it('allows private_bank tier when push is requested (push is NOT restricted)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'private_bank', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    it('allows retail tier with any channels (no restrictions)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push', 'email'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    it('allows wealth tier with any channels (no restrictions)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push', 'email'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'wealth', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    // -----------------------------------------------------------------------
    // Check 3 — rate limits (boundary conditions)
    // -----------------------------------------------------------------------

    it('rejects when hourly count equals the hourly limit (boundary)', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerHour: 20 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 20, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1003');
      expect(decision.reason).toContain('Hourly');
    });

    it('allows when hourly count is one below the hourly limit', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerHour: 20 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 19, 0);

      expect(decision.allowed).toBe(true);
    });

    it('rejects when daily count equals the daily limit (boundary)', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerDay: 100 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 100);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1003');
      expect(decision.reason).toContain('Daily');
    });

    it('allows when daily count is one below the daily limit', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerDay: 100 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 99);

      expect(decision.allowed).toBe(true);
    });

    it('rejects when maxAlertsPerHour is 0 and count is 0 (bricked customer edge case)', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerHour: 0 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
    });

    it('rejects when hourly count exceeds the hourly limit', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement({ maxAlertsPerHour: 20 });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 25, 0);

      expect(decision.allowed).toBe(false);
    });

    // -----------------------------------------------------------------------
    // Check 4 — premium alert type (documents dead-code issue)
    // -----------------------------------------------------------------------

    it('allows premium type market_movement when it IS in allowedAlertTypes', () => {
      const alert = createAlertRequest({ alertType: 'market_movement' });
      const entitlement = createCustomerEntitlement({
        allowedAlertTypes: ['market_movement', 'transaction_alert'],
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    // Check #4's inner branch is unreachable: if a premium alert type is NOT
    // in allowedAlertTypes, check #1 already rejects it with "Customer not
    // entitled to alert type" (AOS-1001) before check #4 is ever evaluated.
    // This test documents that the rejection comes from check #1, not check #4.
    it('rejects premium type market_movement at check #1 when NOT in allowedAlertTypes (check #4 is unreachable)', () => {
      const alert = createAlertRequest({ alertType: 'market_movement' });
      const entitlement = createCustomerEntitlement({
        allowedAlertTypes: ['transaction_alert'],
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1001');
      // Verify the reason is from check #1, NOT check #4.
      // Check #1 says "Customer not entitled to alert type"
      // Check #4 would say "Premium alert type ... requires explicit entitlement"
      expect(decision.reason).toContain('Customer not entitled to alert type');
      expect(decision.reason).not.toContain('requires explicit entitlement');
    });

    // -----------------------------------------------------------------------
    // Check 5 — channel overrides
    // -----------------------------------------------------------------------

    it('rejects when all requested channels are overridden off', () => {
      const alert = createAlertRequest({ channels: ['push', 'email', 'sms'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: { push: false, email: false, sms: false },
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
      expect(decision.reason).toContain('overrides');
    });

    it('allows when not all requested channels are overridden off', () => {
      const alert = createAlertRequest({ channels: ['push', 'email'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: { push: false },
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    it('allows when channelOverrides is an empty object', () => {
      const alert = createAlertRequest({ channels: ['email'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: {},
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
    });

    it('allows when channelOverrides field is not present on entitlement', () => {
      const alert = createAlertRequest({ channels: ['email'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
    });
  });

  describe('getPermittedChannelsForTier', () => {
    it('returns all channels for retail tier', () => {
      const result = getPermittedChannelsForTier(
        ['email', 'sms', 'push', 'in_app', 'secure_message'],
        'retail',
      );
      expect(result).toEqual(['email', 'sms', 'push', 'in_app', 'secure_message']);
    });

    it('returns all channels for wealth tier', () => {
      const result = getPermittedChannelsForTier(
        ['email', 'sms', 'push', 'in_app', 'secure_message'],
        'wealth',
      );
      expect(result).toEqual(['email', 'sms', 'push', 'in_app', 'secure_message']);
    });

    it('filters out sms and push for institutional tier', () => {
      const result = getPermittedChannelsForTier(
        ['email', 'sms', 'push', 'in_app'],
        'institutional',
      );
      expect(result).toEqual(['email', 'in_app']);
    });

    it('filters out sms for private_bank tier', () => {
      const result = getPermittedChannelsForTier(
        ['email', 'sms', 'push'],
        'private_bank',
      );
      expect(result).toEqual(['email', 'push']);
    });

    it('returns empty array when all requested channels are restricted for institutional tier', () => {
      const result = getPermittedChannelsForTier(
        ['sms', 'push'],
        'institutional',
      );
      expect(result).toEqual([]);
    });
  });

  describe('isPremiumAlertType', () => {
    it('returns true for market_movement', () => {
      expect(isPremiumAlertType('market_movement')).toBe(true);
    });

    it('returns true for portfolio_rebalance', () => {
      expect(isPremiumAlertType('portfolio_rebalance')).toBe(true);
    });

    it('returns true for tax_lot_advisory', () => {
      expect(isPremiumAlertType('tax_lot_advisory')).toBe(true);
    });

    it('returns true for margin_call_warning', () => {
      expect(isPremiumAlertType('margin_call_warning')).toBe(true);
    });

    it('returns false for transaction_alert', () => {
      expect(isPremiumAlertType('transaction_alert')).toBe(false);
    });

    it('returns false for security_alert', () => {
      expect(isPremiumAlertType('security_alert')).toBe(false);
    });

    it('returns false for nonexistent_type', () => {
      expect(isPremiumAlertType('nonexistent_type')).toBe(false);
    });
  });
});
