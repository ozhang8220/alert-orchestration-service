/**
 * Maps upstream gateway error codes and HTTP failures into
 * internal result codes used throughout the dispatch pipeline.
 *
 * Internal codes follow the format: AOS-XXXX
 *   AOS-0000: success
 *   AOS-1xxx: policy / entitlement rejections
 *   AOS-2xxx: preference / suppression outcomes
 *   AOS-3xxx: gateway / delivery failures
 *   AOS-4xxx: internal / unexpected errors
 */

export interface ResultCode {
  code: string;
  category: 'success' | 'policy_rejection' | 'suppression' | 'delivery_failure' | 'internal_error';
  message: string;
  retryable: boolean;
}

const RESULT_CODE_MAP: Record<string, ResultCode> = {
  // Success
  'AOS-0000': {
    code: 'AOS-0000',
    category: 'success',
    message: 'Alert dispatched successfully',
    retryable: false,
  },

  // Policy rejections
  'AOS-1001': {
    code: 'AOS-1001',
    category: 'policy_rejection',
    message: 'Customer not entitled to this alert type',
    retryable: false,
  },
  'AOS-1002': {
    code: 'AOS-1002',
    category: 'policy_rejection',
    message: 'Channel not permitted for compliance tier',
    retryable: false,
  },
  'AOS-1003': {
    code: 'AOS-1003',
    category: 'policy_rejection',
    message: 'Rate limit exceeded for customer',
    retryable: false,
  },
  'AOS-1004': {
    code: 'AOS-1004',
    category: 'policy_rejection',
    message: 'Alert type blocked by regulatory hold',
    retryable: false,
  },

  // Suppression
  'AOS-2001': {
    code: 'AOS-2001',
    category: 'suppression',
    message: 'Suppressed due to customer quiet hours',
    retryable: false,
  },
  'AOS-2002': {
    code: 'AOS-2002',
    category: 'suppression',
    message: 'Suppressed due to do-not-disturb preference',
    retryable: false,
  },
  'AOS-2003': {
    code: 'AOS-2003',
    category: 'suppression',
    message: 'Channel disabled by customer preference',
    retryable: false,
  },
  'AOS-2004': {
    code: 'AOS-2004',
    category: 'suppression',
    message: 'Duplicate alert suppressed within dedup window',
    retryable: false,
  },

  // Delivery failures
  'AOS-3001': {
    code: 'AOS-3001',
    category: 'delivery_failure',
    message: 'Gateway rejected the dispatch request',
    retryable: false,
  },
  'AOS-3002': {
    code: 'AOS-3002',
    category: 'delivery_failure',
    message: 'Gateway timeout during dispatch',
    retryable: true,
  },
  'AOS-3003': {
    code: 'AOS-3003',
    category: 'delivery_failure',
    message: 'Gateway rate limit exceeded',
    retryable: true,
  },
  'AOS-3004': {
    code: 'AOS-3004',
    category: 'delivery_failure',
    message: 'Gateway internal server error',
    retryable: true,
  },
  'AOS-3005': {
    code: 'AOS-3005',
    category: 'delivery_failure',
    message: 'All delivery channels exhausted',
    retryable: false,
  },

  // Internal errors
  'AOS-4001': {
    code: 'AOS-4001',
    category: 'internal_error',
    message: 'Unexpected internal error during dispatch',
    retryable: true,
  },
  'AOS-4002': {
    code: 'AOS-4002',
    category: 'internal_error',
    message: 'Preference service unavailable',
    retryable: true,
  },
  'AOS-4003': {
    code: 'AOS-4003',
    category: 'internal_error',
    message: 'Entitlement service unavailable',
    retryable: true,
  },
};

/**
 * Returns the internal result code descriptor for a given code string.
 * Falls back to AOS-4001 (unexpected internal error) for unknown codes.
 */
export function getResultCode(code: string): ResultCode {
  return RESULT_CODE_MAP[code] ?? RESULT_CODE_MAP['AOS-4001'];
}

/**
 * Maps an upstream gateway error code to the appropriate internal result code.
 *
 * Gateway error codes follow their own scheme; this function translates
 * them into AOS-prefixed codes for consistent internal handling.
 */
export function mapGatewayErrorToResultCode(gatewayErrorCode: string | undefined): string {
  if (!gatewayErrorCode) {
    return 'AOS-4001';
  }

  const mapping: Record<string, string> = {
    'GW_REJECTED':       'AOS-3001',
    'GW_TIMEOUT':        'AOS-3002',
    'GW_RATE_LIMITED':   'AOS-3003',
    'GW_INTERNAL_ERROR': 'AOS-3004',
    'GW_INVALID_RECIPIENT': 'AOS-3001',
    'GW_CHANNEL_UNAVAILABLE': 'AOS-3005',
  };

  return mapping[gatewayErrorCode] ?? 'AOS-4001';
}

/**
 * Maps an HTTP status code from the gateway response to an internal result code.
 */
export function mapHttpStatusToResultCode(statusCode: number): string {
  if (statusCode >= 200 && statusCode < 300) {
    return 'AOS-0000';
  }
  if (statusCode === 429) {
    return 'AOS-3003';
  }
  if (statusCode === 408 || statusCode === 504) {
    return 'AOS-3002';
  }
  if (statusCode >= 500) {
    return 'AOS-3004';
  }
  if (statusCode >= 400) {
    return 'AOS-3001';
  }
  return 'AOS-4001';
}

/**
 * Determines whether a result code indicates a retryable outcome.
 */
export function isRetryableResultCode(code: string): boolean {
  const result = RESULT_CODE_MAP[code];
  return result?.retryable ?? false;
}

/**
 * Returns all result codes belonging to a given category.
 */
export function getResultCodesByCategory(
  category: ResultCode['category'],
): ResultCode[] {
  return Object.values(RESULT_CODE_MAP).filter((rc) => rc.category === category);
}
