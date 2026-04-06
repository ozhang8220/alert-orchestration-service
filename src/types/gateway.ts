import type { DeliveryChannel, AlertPayload } from './alert.js';

/**
 * Request shape sent to the upstream notification gateway.
 */
export interface GatewayDispatchRequest {
  requestId: string;
  recipientId: string;
  channel: DeliveryChannel;
  payload: AlertPayload;
  priority: number;
  idempotencyKey: string;
}

/**
 * Response from the upstream notification gateway.
 */
export interface GatewayDispatchResponse {
  requestId: string;
  accepted: boolean;
  gatewayMessageId?: string;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
}

/**
 * Abstraction over the upstream notification delivery API.
 */
export interface ApiClient {
  dispatch(request: GatewayDispatchRequest): Promise<GatewayDispatchResponse>;
  healthCheck(): Promise<boolean>;
}
