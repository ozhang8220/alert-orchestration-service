# Alert Orchestration Service

> **Internal service** — Customer alert dispatch and notification orchestration for Chase Consumer & Community Banking.

[![Build](https://img.shields.io/badge/build-passing-brightgreen)]()
[![Coverage](https://img.shields.io/badge/coverage-~65%25-yellow)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)]()

## Overview

The Alert Orchestration Service (AOS) is the central pipeline for evaluating, routing, and dispatching customer-facing alerts across multiple delivery channels. It sits between upstream event producers (fraud detection, balance monitors, statement services) and the downstream notification delivery gateway.

### Responsibilities

- **Preference resolution** — Fetch and apply customer communication preferences (channel opt-in/out, language, quiet hours)
- **Entitlement enforcement** — Verify the customer's account type and product tier allow the requested alert category
- **Communication policy** — Apply quiet hours, do-not-disturb, and severity-based routing rules
- **Channel selection** — Choose the optimal delivery channel based on severity, preferences, and compliance tier
- **Gateway dispatch** — Send the alert through the upstream notification gateway with retry and error handling
- **Audit trail** — Emit structured audit events at every decision point for regulatory compliance

### Architecture

```
┌──────────────┐     ┌─────────────────────┐     ┌──────────────────┐
│  Upstream     │────▶│  Alert Orchestration │────▶│  Notification    │
│  Producers    │     │  Service (AOS)       │     │  Gateway         │
└──────────────┘     └─────────────────────┘     └──────────────────┘
                            │
                     ┌──────┴──────┐
                     │  Customer   │
                     │  Profile    │
                     │  Service    │
                     └─────────────┘
```

## Project Structure

```
src/
├── services/
│   ├── alertDispatchService.ts    # Main orchestration pipeline
│   ├── customerPreferenceService.ts # Preference resolution logic
│   └── upstreamGateway.ts         # Gateway dispatch with retry
├── policies/
│   ├── communicationPolicy.ts     # Quiet hours, DND, channel selection
│   └── entitlementPolicy.ts       # Entitlement and rate-limit checks
├── utils/
│   ├── resultCodeMapper.ts        # Internal result code mapping
│   └── retryPolicy.ts            # Exponential backoff with jitter
└── types/
    ├── alert.ts
    ├── audit.ts
    ├── customer.ts
    ├── gateway.ts
    └── index.ts

tests/
├── services/
│   ├── alertDispatchService.test.ts
│   └── upstreamGateway.test.ts
├── policies/
│   ├── communicationPolicy.test.ts
│   └── entitlementPolicy.test.ts   # (stub — no tests yet)
├── utils/
│   ├── resultCodeMapper.test.ts
│   └── retryPolicy.test.ts
├── helpers/
│   ├── testFactories.ts           # Object factories with defaults
│   └── mockApiClient.ts           # Shared mock API client
└── fixtures/
    ├── alertRequests.ts           # Realistic alert payloads
    └── customerProfiles.ts        # Customer preference fixtures
```

## Getting Started

### Prerequisites

- Node.js >= 20
- npm

### Install

```bash
npm install
```

### Build

```bash
npm run build
```

### Test

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

## Testing Conventions

- **Framework**: [Vitest](https://vitest.dev/)
- **File naming**: `*.test.ts` suffix, mirroring `src/` structure under `tests/`
- **Structure**: Nested `describe` / `it` blocks grouped by function or behavior
- **Factories**: Use `tests/helpers/testFactories.ts` for sample data — prefer factories over inline object literals
- **Mocking**: Use `tests/helpers/mockApiClient.ts` for API client mocks via `createMockApiClient()`
- **Fixtures**: Large example payloads live in `tests/fixtures/`
- **Coverage target**: 80%+ statements / 70%+ branches (current: ~65% / ~50%)

## Internal Result Codes

All dispatch outcomes are mapped to `AOS-XXXX` codes:

| Range | Category | Example |
|-------|----------|---------|
| `AOS-0xxx` | Success | `AOS-0000` — Dispatched successfully |
| `AOS-1xxx` | Policy rejection | `AOS-1001` — Not entitled to alert type |
| `AOS-2xxx` | Suppression | `AOS-2001` — Quiet hours suppression |
| `AOS-3xxx` | Delivery failure | `AOS-3002` — Gateway timeout |
| `AOS-4xxx` | Internal error | `AOS-4001` — Unexpected internal error |

## Team

Owned by **Consumer Alerts Platform** — #alerts-platform on Slack.
