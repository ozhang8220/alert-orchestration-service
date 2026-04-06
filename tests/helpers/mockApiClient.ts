/**
 * Shared mock API client for service-layer tests.
 *
 * Usage:
 *   const { client, dispatch, healthCheck } = createMockApiClient();
 *   dispatch.mockResolvedValue(createGatewaySuccessResponse());
 *
 * The returned `client` satisfies the ApiClient interface and can be
 * injected into any service dependency struct.
 */

import type { ApiClient, GatewayDispatchRequest, GatewayDispatchResponse } from '../../src/types/index.js';
import { vi, type Mock } from 'vitest';

export interface MockApiClient {
  client: ApiClient;
  dispatch: Mock<(request: GatewayDispatchRequest) => Promise<GatewayDispatchResponse>>;
  healthCheck: Mock<() => Promise<boolean>>;
}

export function createMockApiClient(): MockApiClient {
  const dispatch = vi.fn<(request: GatewayDispatchRequest) => Promise<GatewayDispatchResponse>>();
  const healthCheck = vi.fn<() => Promise<boolean>>();

  // Default: healthy and accepting
  healthCheck.mockResolvedValue(true);

  const client: ApiClient = {
    dispatch,
    healthCheck,
  };

  return { client, dispatch, healthCheck };
}
