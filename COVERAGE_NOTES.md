# Coverage Notes

> Internal notes for the Alerts Platform team on current test coverage status, conventions, and improvement priorities.

## Testing Conventions

- **Framework**: Vitest with `globals: true` so `describe`/`it`/`expect` don't need imports (though explicit imports work too)
- **File layout**: Tests mirror `src/` under `tests/` (e.g., `src/policies/communicationPolicy.ts` → `tests/policies/communicationPolicy.test.ts`)
- **Test structure**: Nested `describe` blocks per exported function, `it` blocks per behavior
- **Sample data**: Prefer `testFactories.ts` helpers over inline object construction — keeps tests focused on behavior, not setup
- **Mocking**: External API calls are mocked via `createMockApiClient()` from `tests/helpers/mockApiClient.ts`
- **Fixtures**: Realistic full payloads in `tests/fixtures/` for integration-style tests
- **Coverage command**: `npm run test:coverage` (V8 provider, outputs text + lcov)

---

## Demo Targets — Prioritized

### 1. `src/policies/entitlementPolicy.ts` — **Strongest demo target**

**Why**: Pure business-logic module with zero tests. Rich branching: alert-type entitlement checks, compliance-tier channel restrictions, hourly and daily rate limits, premium alert type validation, and channel-level override logic. Every branch is independently testable without mocks.

**What to demonstrate**:
- Agent inspects the module and identifies 5+ distinct decision branches
- Agent writes tests using existing `testFactories.ts` conventions
- Agent covers: allowed/denied alert types, tier restrictions for institutional/private_bank, rate limit boundaries (at limit, over limit), premium alert types, and channel override combinations
- High branch-coverage impact from a single file

---

### 2. `src/services/upstreamGateway.ts` — **Second-best target**

**Why**: Service-layer module with mocks, retry logic, error mapping, and audit event generation. Existing tests only cover happy-path dispatch and basic health check. Significant untested surface: retry behavior on transient failures, audit event callback propagation, error-to-result-code mapping when retries are exhausted, and unhealthy gateway scenarios.

**What to demonstrate**:
- Agent recognizes existing test patterns (mock setup, `beforeEach` structure) and extends them
- Agent adds tests for: retry on transient error then success, retry exhaustion, `onAuditEvent` callback called per attempt, different gateway error code mappings, health check failure path
- Shows the agent can work with mock-heavy service tests

---

### 3. `tests/utils/retryPolicy.test.ts` — **Shallow tests worth improving**

**Why**: Tests exist but are too shallow. `calculateBackoffDelay` only checks range bounds, not the exponential growth pattern or the negative-attempt guard. `isRetryableError` doesn't test HTTP status code classification (429, 5xx, 4xx). `executeWithRetry` doesn't test non-retryable error fast-fail, retry exhaustion, or `onRetry` callback.

**What to demonstrate**:
- Agent reads existing tests, identifies gaps in branch coverage
- Agent adds targeted tests for: negative attempt error, status-code-based retry classification, non-retryable error immediately re-thrown, all retries exhausted throws last error, `onRetry` called with correct attempt number and delay
- Shows the agent can deepen existing test suites, not just generate from scratch

---

### 4. Lower-Priority Targets

#### `src/utils/resultCodeMapper.ts`
Already has decent coverage across the main mapping functions. Remaining gaps (unknown gateway codes, `mapHttpStatusToResultCode` for 408/504, edge cases in `getResultCodesByCategory`) are real but low-value — the functions are simple lookup tables with minimal branching. An agent should recognize these as diminishing-returns targets.

#### `src/services/customerPreferenceService.ts`
Contains mostly interface definitions and a conservative-defaults builder. The interesting logic (`mergeChannelOverrides`, `validatePreferences`) is testable, but the module's real implementation depends on a live API client that isn't wired up. Testing the validation and merge logic is reasonable, but it's not as high-impact as the policy or gateway modules. An agent exercising good judgment would deprioritize this.

---

## Current Coverage Summary

| Module | Statements | Branches | Notes |
|--------|-----------|----------|-------|
| `communicationPolicy.ts` | ~75% | ~65% | Good foundation, quiet-hours time mocking needed |
| `entitlementPolicy.ts` | 0% | 0% | **No tests — top priority** |
| `retryPolicy.ts` | ~50% | ~35% | Tests exist but shallow |
| `resultCodeMapper.ts` | ~70% | ~60% | Decent, low-priority gaps |
| `upstreamGateway.ts` | ~40% | ~25% | Happy path only — needs depth |
| `alertDispatchService.ts` | ~45% | ~30% | Moderate, orchestration paths untested |
| `customerPreferenceService.ts` | ~30% | ~20% | Low priority — mostly interface/defaults |
