/**
 * Tests for entitlementPolicy.
 *
 * Coverage status: GOOD — comprehensive tests covering alert type checks,
 * tier-based channel restrictions, rate limits, premium alert types,
 * channel overrides, and the happy path.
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
    it('denies alert when alert type is not in allowed list (AOS-1001)', () => {
      const alert = createAlertRequest({ alertType: 'wire_transfer' });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1001');
      expect(decision.reason).toContain('wire_transfer');
    });

    it('denies institutional tier with only sms+push channels (AOS-1002)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'institutional', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
    });

    it('denies private_bank tier with only sms channel (AOS-1002)', () => {
      const alert = createAlertRequest({ channels: ['sms'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'private_bank', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
    });

    it('allows retail tier with sms+push channels (no restrictions)', () => {
      const alert = createAlertRequest({ channels: ['sms', 'push'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('allows institutional tier with email+sms (email is not restricted)', () => {
      const alert = createAlertRequest({ channels: ['email', 'sms'] });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'institutional', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('denies when hourly rate limit is at exactly maxAlertsPerHour (AOS-1003)', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 20, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1003');
      expect(decision.reason).toContain('Hourly');
    });

    it('allows when hourly rate limit is one below max', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 19, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('denies when daily rate limit is at exactly maxAlertsPerDay (AOS-1003)', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 100);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1003');
      expect(decision.reason).toContain('Daily');
    });

    it('allows when daily rate limit is one below max', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 99);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('allows premium alert type when explicitly included in entitlement', () => {
      const alert = createAlertRequest({ alertType: 'market_movement' });
      const entitlement = createCustomerEntitlement({
        allowedAlertTypes: [
          'transaction_alert',
          'security_alert',
          'account_alert',
          'balance_threshold',
          'payment_due',
          'market_movement',
        ],
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('denies premium alert type without entitlement via branch 1 (AOS-1001)', () => {
      // NOTE: Branch 4 (lines 103-111) is unreachable dead code because
      // branch 1 (line 63) already catches the case where the alert type
      // is not in allowedAlertTypes, which is the same condition branch 4
      // checks for premium types.
      const alert = createAlertRequest({ alertType: 'market_movement' });
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1001');
      expect(decision.reason).toContain('Customer not entitled to alert type');
    });

    it('denies when all requested channels are disabled by channelOverrides (AOS-1002)', () => {
      const alert = createAlertRequest({ channels: ['email', 'sms'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: { email: false, sms: false },
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(false);
      expect(decision.resultCode).toBe('AOS-1002');
      expect(decision.reason).toContain('overrides');
    });

    it('allows when some channels are overridden off but at least one remains', () => {
      const alert = createAlertRequest({ channels: ['email', 'sms', 'push'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: { email: false, sms: false, push: true },
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('allows when channelOverrides are present but none set to false', () => {
      const alert = createAlertRequest({ channels: ['email', 'sms'] });
      const entitlement = createCustomerEntitlement({
        channelOverrides: { email: true, sms: true },
      });

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.resultCode).toBe('AOS-0000');
    });

    it('allows happy path — all checks pass with defaults', () => {
      const alert = createAlertRequest();
      const entitlement = createCustomerEntitlement();

      const decision = evaluateEntitlementPolicy(alert, entitlement, 'retail', 0, 0);

      expect(decision.allowed).toBe(true);
      expect(decision.reason).toBe('Entitlement check passed');
      expect(decision.resultCode).toBe('AOS-0000');
    });
  });

  describe('getPermittedChannelsForTier', () => {
    it('returns all channels for retail tier (no restrictions)', () => {
      const result = getPermittedChannelsForTier(['email', 'push', 'sms', 'in_app'], 'retail');
      expect(result).toEqual(['email', 'push', 'sms', 'in_app']);
    });

    it('removes sms and push for institutional tier', () => {
      const result = getPermittedChannelsForTier(['email', 'push', 'sms', 'in_app'], 'institutional');
      expect(result).toEqual(['email', 'in_app']);
    });

    it('removes sms for private_bank tier', () => {
      const result = getPermittedChannelsForTier(['email', 'push', 'sms'], 'private_bank');
      expect(result).toEqual(['email', 'push']);
    });

    it('returns all channels for wealth tier (no restrictions)', () => {
      const result = getPermittedChannelsForTier(['email', 'sms'], 'wealth');
      expect(result).toEqual(['email', 'sms']);
    });

    it('returns empty array for empty channel list', () => {
      const result = getPermittedChannelsForTier([], 'retail');
      expect(result).toEqual([]);
    });
  });

  describe('isPremiumAlertType', () => {
    it.each([
      'market_movement',
      'portfolio_rebalance',
      'tax_lot_advisory',
      'margin_call_warning',
    ])('returns true for premium type "%s"', (alertType) => {
      expect(isPremiumAlertType(alertType)).toBe(true);
    });

    it.each([
      'transaction_alert',
      'security_alert',
      'account_alert',
      'balance_threshold',
      'payment_due',
    ])('returns false for standard type "%s"', (alertType) => {
      expect(isPremiumAlertType(alertType)).toBe(false);
    });
  });
});
