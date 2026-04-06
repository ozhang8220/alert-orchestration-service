/**
 * Retry policy with exponential backoff and full jitter.
 *
 * Used by upstream gateway calls to handle transient failures
 * without overwhelming downstream services.
 */

export interface RetryOptions {
  /** Maximum number of retry attempts (not counting the initial call). */
  maxRetries: number;
  /** Base delay in milliseconds before the first retry. */
  baseDelayMs: number;
  /** Maximum delay cap in milliseconds. */
  maxDelayMs: number;
  /** Called when a retry is scheduled. Used for audit/observability. */
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}

const DEFAULT_OPTIONS: RetryOptions = {
  maxRetries: 3,
  baseDelayMs: 200,
  maxDelayMs: 5000,
};

/**
 * Calculates the delay for a given retry attempt using exponential
 * backoff with full jitter: delay = random(0, min(cap, base * 2^attempt)).
 */
export function calculateBackoffDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
): number {
  if (attempt < 0) {
    throw new Error('Attempt number must be non-negative');
  }
  const exponentialDelay = baseDelayMs * Math.pow(2, attempt);
  const cappedDelay = Math.min(exponentialDelay, maxDelayMs);
  return Math.floor(Math.random() * cappedDelay);
}

/**
 * Determines whether an error is transient and eligible for retry.
 * Network errors and 5xx-class responses are retryable; 4xx are not.
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Network-level failures
    if (
      message.includes('econnreset') ||
      message.includes('econnrefused') ||
      message.includes('etimedout') ||
      message.includes('socket hang up') ||
      message.includes('network error')
    ) {
      return true;
    }

    // HTTP status-based classification
    if ('statusCode' in error) {
      const status = (error as Error & { statusCode: number }).statusCode;
      if (status === 429) return true;        // rate limited
      if (status >= 500 && status < 600) return true; // server error
      if (status >= 400 && status < 500) return false; // client error
    }
  }

  return false;
}

/**
 * Executes an async operation with retry logic.
 *
 * On each failure the policy checks `isRetryableError` to decide whether
 * to retry. Non-retryable errors are re-thrown immediately. If all retries
 * are exhausted, the last error is thrown.
 */
export async function executeWithRetry<T>(
  operation: () => Promise<T>,
  options: Partial<RetryOptions> = {},
): Promise<T> {
  const opts: RetryOptions = { ...DEFAULT_OPTIONS, ...options };
  let lastError: unknown;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (attempt === opts.maxRetries) {
        break;
      }

      if (!isRetryableError(error)) {
        throw error;
      }

      const delay = calculateBackoffDelay(attempt, opts.baseDelayMs, opts.maxDelayMs);
      opts.onRetry?.(attempt + 1, delay, error);

      await sleep(delay);
    }
  }

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
