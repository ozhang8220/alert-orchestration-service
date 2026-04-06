import type { DeliveryChannel } from './alert.js';

/** Regulatory and compliance tier for the customer account. */
export type ComplianceTier = 'retail' | 'wealth' | 'institutional' | 'private_bank';

/** Communication opt-in/out preference per channel. */
export interface ChannelPreference {
  channel: DeliveryChannel;
  enabled: boolean;
  updatedAt: string; // ISO-8601
}

/**
 * Customer communication preferences retrieved from the preference store.
 */
export interface CustomerPreferences {
  customerId: string;
  complianceTier: ComplianceTier;
  channels: ChannelPreference[];
  quietHoursEnabled: boolean;
  quietHoursStart?: string; // HH:mm format, customer local time
  quietHoursEnd?: string;   // HH:mm format, customer local time
  timezone: string;          // IANA timezone
  doNotDisturb: boolean;
  preferredLanguage: string;
}

/**
 * Entitlement record describing what alert categories a customer
 * is permitted to receive, based on product and account type.
 */
export interface CustomerEntitlement {
  customerId: string;
  accountId: string;
  allowedAlertTypes: string[];
  maxAlertsPerDay: number;
  maxAlertsPerHour: number;
  channelOverrides?: Partial<Record<DeliveryChannel, boolean>>;
}
