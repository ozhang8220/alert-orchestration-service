/**
 * Communication policy engine.
 *
 * Evaluates whether an alert is permitted to be sent to a customer
 * based on their preferences, quiet-hours configuration, and the
 * alert's severity level. Critical and high-severity alerts may
 * override certain suppression rules.
 */

import type {
  AlertRequest,
  CustomerPreferences,
  DeliveryChannel,
  AlertSeverity,
} from '../types/index.js';

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
  resultCode: string;
  /** The channel selected for delivery, if allowed. */
  selectedChannel: DeliveryChannel | null;
}

/** Severity levels that bypass quiet-hours suppression. */
const QUIET_HOURS_BYPASS_SEVERITIES: Set<AlertSeverity> = new Set([
  'critical',
]);

/** Channels available for critical alerts even when preferences are restricted. */
const CRITICAL_FALLBACK_CHANNELS: DeliveryChannel[] = ['push', 'in_app'];

/**
 * Evaluates the full communication policy for a given alert and customer.
 *
 * Checks are applied in order:
 * 1. Do-not-disturb hard block (only critical can bypass)
 * 2. Quiet hours suppression (critical bypasses)
 * 3. Channel preference filtering
 * 4. Channel selection from remaining eligible channels
 */
export function evaluateCommunicationPolicy(
  alert: AlertRequest,
  preferences: CustomerPreferences,
): PolicyDecision {
  // 1. Do-not-disturb check
  if (preferences.doNotDisturb) {
    if (alert.severity === 'critical') {
      // Critical alerts use fallback channels even during DND
      const fallback = selectFallbackChannel(CRITICAL_FALLBACK_CHANNELS);
      return {
        allowed: true,
        reason: 'Critical alert overrides do-not-disturb via fallback channel',
        resultCode: 'AOS-0000',
        selectedChannel: fallback,
      };
    }
    return {
      allowed: false,
      reason: 'Customer has enabled do-not-disturb',
      resultCode: 'AOS-2002',
      selectedChannel: null,
    };
  }

  // 2. Quiet hours check
  if (isWithinQuietHours(preferences)) {
    if (QUIET_HOURS_BYPASS_SEVERITIES.has(alert.severity)) {
      const fallback = selectFallbackChannel(CRITICAL_FALLBACK_CHANNELS);
      return {
        allowed: true,
        reason: 'Critical alert bypasses quiet hours via fallback channel',
        resultCode: 'AOS-0000',
        selectedChannel: fallback,
      };
    }
    return {
      allowed: false,
      reason: 'Alert suppressed during customer quiet hours',
      resultCode: 'AOS-2001',
      selectedChannel: null,
    };
  }

  // 3. Filter requested channels against customer preferences
  const enabledChannels = getEnabledChannels(preferences);
  const eligibleChannels = alert.channels.filter((ch) =>
    enabledChannels.has(ch),
  );

  if (eligibleChannels.length === 0) {
    // If all requested channels are disabled but alert is critical,
    // try fallback channels
    if (alert.severity === 'critical') {
      const fallback = selectFallbackChannel(CRITICAL_FALLBACK_CHANNELS);
      return {
        allowed: true,
        reason: 'Critical alert routed to fallback channel; preferred channels disabled',
        resultCode: 'AOS-0000',
        selectedChannel: fallback,
      };
    }
    return {
      allowed: false,
      reason: 'All requested channels disabled by customer preference',
      resultCode: 'AOS-2003',
      selectedChannel: null,
    };
  }

  // 4. Select the highest-priority eligible channel
  const selected = selectPreferredChannel(eligibleChannels, alert.severity);

  return {
    allowed: true,
    reason: 'Alert permitted by communication policy',
    resultCode: 'AOS-0000',
    selectedChannel: selected,
  };
}

/**
 * Determines whether the current time falls within the customer's
 * configured quiet hours window.
 */
export function isWithinQuietHours(preferences: CustomerPreferences): boolean {
  if (!preferences.quietHoursEnabled) {
    return false;
  }
  if (!preferences.quietHoursStart || !preferences.quietHoursEnd) {
    return false;
  }

  const now = getCurrentTimeInTimezone(preferences.timezone);
  const currentMinutes = now.hours * 60 + now.minutes;
  const startMinutes = parseTimeToMinutes(preferences.quietHoursStart);
  const endMinutes = parseTimeToMinutes(preferences.quietHoursEnd);

  // Handle overnight windows (e.g., 22:00 - 07:00)
  if (startMinutes > endMinutes) {
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

/**
 * Returns the set of channels the customer has explicitly enabled.
 */
function getEnabledChannels(
  preferences: CustomerPreferences,
): Set<DeliveryChannel> {
  const enabled = new Set<DeliveryChannel>();
  for (const pref of preferences.channels) {
    if (pref.enabled) {
      enabled.add(pref.channel);
    }
  }
  return enabled;
}

/**
 * Selects the preferred delivery channel from eligible options.
 *
 * Priority order varies by severity:
 * - critical/high: push > sms > email > in_app > secure_message
 * - medium/low/informational: email > in_app > push > sms > secure_message
 */
export function selectPreferredChannel(
  eligible: DeliveryChannel[],
  severity: AlertSeverity,
): DeliveryChannel {
  const priorityOrder: DeliveryChannel[] =
    severity === 'critical' || severity === 'high'
      ? ['push', 'sms', 'email', 'in_app', 'secure_message']
      : ['email', 'in_app', 'push', 'sms', 'secure_message'];

  for (const channel of priorityOrder) {
    if (eligible.includes(channel)) {
      return channel;
    }
  }

  // Should not reach here if eligible is non-empty, but return first as safety
  return eligible[0];
}

function selectFallbackChannel(fallbacks: DeliveryChannel[]): DeliveryChannel {
  return fallbacks[0];
}

/**
 * Parses an HH:mm time string into total minutes since midnight.
 */
export function parseTimeToMinutes(time: string): number {
  const [hoursStr, minutesStr] = time.split(':');
  const hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);

  if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error(`Invalid time format: ${time}`);
  }

  return hours * 60 + minutes;
}

/**
 * Returns the current time in the specified timezone.
 * Extracted for testability — tests can mock this function.
 */
export function getCurrentTimeInTimezone(
  timezone: string,
): { hours: number; minutes: number } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hours = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
  const minutes = parseInt(parts.find((p) => p.type === 'minute')?.value ?? '0', 10);
  return { hours, minutes };
}
