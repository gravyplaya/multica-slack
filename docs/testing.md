# Testing

This document describes how to verify the Multica Slack interface, maps
each MVP acceptance criterion to a concrete command or test, and records
the offline vs. live verification paths.

## Prerequisites

- **Node.js ≥ 20.18**
- **pnpm ≥ 9** (`npm install -g pnpm` or `corepack enable`)
- No credentials are required to run the offline checks. The fixture
  suite under `docs/contracts/fixtures/` is redacted and self-contained.

## Offline verification (no backend, no credentials)

Run the full offline gate in a fresh checkout:

```bash
pnpm install
pnpm run verify:offline
```

`verify:offline` runs, in order:

| Step | Command | What it checks |
| --- | --- | --- |
| 1 | `pnpm run validate:fixtures` | Every fixture in `docs/contracts/fixtures/` parses, is listed in `manifest.json`, and has the required manifest fields. |
| 2 | `pnpm run typecheck` | `tsc --noEmit` over the project (no emit). |
| 3 | `pnpm run lint` | ESLint over the project. |
| 4 | `pnpm run test:e2e:smoke` | Fixture-backed smoke: each REST fixture round-trips through the mapper layer; each outbound WebSocket frame conforms to the `{ type, payload }` envelope. |
| 5 | `pnpm run build` | Next.js production build. |

The complete offline suite also includes the unit tests:

```bash
pnpm run test
```

## Live verification (requires a running Multica backend)

Start a local Multica backend:

```bash
cd ../multica
make selfhost   # Postgres + Redis + backend on :8080
```

Then run the live WebSocket handshake smoke test (the Phase 0 CORS gate):

```bash
pnpm run smoke:ws -- --token <jwt|PAT> --workspace <id|slug> \
  [--ws-url ws://localhost:8080/ws] [--origin http://localhost:3000]
```

For development convenience, the self-hosted backend supports the dev
verification code `MULTICA_DEV_VERIFICATION_CODE=888888`.

Live-only checks are intentionally not part of `verify:offline` because
they require credentials. Record their results separately when a backend
is available.

## Test scripts

| Script | Purpose | Backend required |
| --- | --- | --- |
| `pnpm run test` | Full vitest unit suite (mappers, client, auth, realtime, view-store, session hook). | No |
| `pnpm run test:e2e:smoke` | Offline fixture smoke (mapper round-trips + WS envelope shape). | No |
| `pnpm run validate:fixtures` | Manifest/fixture invariant checks. | No |
| `pnpm run smoke:ws` | Live `/ws` handshake (auth frame → `auth_ack`). | Yes |
| `pnpm run lint` | ESLint. | No |
| `pnpm run typecheck` | `tsc --noEmit`. | No |
| `pnpm run build` | Next.js production build. | No |
| `pnpm run verify` | validate:fixtures → typecheck → lint → test → build. | No |
| `pnpm run verify:offline` | validate:fixtures → typecheck → lint → test:e2e:smoke → build. | No |

## Test matrix — MVP acceptance criteria

Each acceptance criterion from `docs/plans/multica-slack.md` is mapped to
the command(s) or test(s) that verify it. "Unit" rows are covered by
`pnpm run test`; "Smoke" rows by `pnpm run test:e2e:smoke`; "Live" rows
require a running backend.

| # | Acceptance criterion | Verification path | Command / test |
| --- | --- | --- | --- |
| 1 | Developer can install and start the app | Offline | `pnpm install && pnpm run build` succeeds; `pnpm run dev` boots. |
| 2 | Both OAuth and API-key sign-in reach the same downstream session | Unit | `components/auth/auth-flow.test.ts` — "API-key and OAuth sessions have the same downstream shape"; `lib/auth/api-key.test.ts`. |
| 3 | Signed-in user can select a workspace and see issues as channels | Unit | `lib/api/client.test.ts` — workspace/issue list + `listIssues` envelope unwrap; `lib/mappers.test.ts` — issue mapper. |
| 4 | Selecting a channel shows real title/status and loads comments | Unit | `lib/mappers.test.ts` — issue + comment mappers (fixture-backed); `test/fixtures-smoke.test.ts` — fixture round-trips. |
| 5 | Post a non-empty comment, optimistic message, clean failure recovery | Unit | `lib/chat/optimistic-comments.test.ts` — insert, reconcile, rollback, duplicate suppression, blank input. |
| 6 | Live event updates issue/comment/participant without full refresh | Unit | `lib/realtime/query-updaters.test.ts` — targeted cache writes, idempotent events, cross-workspace isolation. |
| 7 | Realtime disconnects do not infinite-loop or erase loaded content | Unit | `lib/realtime/websocket-manager.test.ts` — bounded backoff, max-attempts stop, intentional-disconnect no-reconnect, status transitions. |
| 8 | Desktop and narrow viewports usable; keyboard/screen-reader primary journey | Unit | `components/auth/SignInPage.test.tsx` — hydration; `lib/auth/use-session.test.tsx` — session reactivity. A11y attributes (`aria-live`, `prefers-reduced-motion`, `role`, `aria-label`) are present in `app/globals.css` and the chat/auth/layout components; manual a11y audit recommended against a live instance. |
| 9 | No guessed API shape, unsafe token logging, fabricated presence, or unlicensed copied material | Unit | `lib/api/client.test.ts` — credential never logged/echoed; `lib/api/redact.test.ts`; `lib/mappers.test.ts` — unknown enum handling. License: `THIRD_PARTY_NOTICES.md`. |
| 10 | Lint, typecheck, tests, build have real recorded results | Offline | `pnpm run verify` (recorded in the Stage 5 handoff comment). |

### Resilience coverage (Stage 5 Task 5.1)

The issue gate calls out signed-out, expired/forbidden, malformed-data,
offline, and WebSocket-outage paths. Their coverage:

| Scenario | Test | File |
| --- | --- | --- |
| Signed-out / no credential | "omits Authorization and workspace headers on unauthenticated calls" | `lib/api/client.test.ts` |
| 401 unauthorized | "throws MulticaApiError with sanitized message on 4xx" | `lib/api/client.test.ts` |
| 403 forbidden | "classifies a 403 response as kind: 'forbidden' without leaking the body" | `lib/api/client.test.ts` |
| Malformed API key | "rejects malformed keys without leaking the credential in the error" | `lib/auth/api-key.test.ts` |
| Malformed server data (mapper) | "throws when a required field is missing", "rejects a malformed date", "flags unknown future status values" | `lib/mappers.test.ts` |
| Malformed JSON body | "surfaces a malformed JSON 2xx body as a network/parse error, not a silent success" | `lib/api/client.test.ts` |
| Offline API (DNS/TCP failure) | "offline API (DNS / TCP failure) surfaces as MulticaNetworkError, not a crash" | `lib/api/client.test.ts` |
| WebSocket malformed frame | "drops malformed JSON frames without throwing", "drops frames whose payload is not an object" | `lib/realtime/websocket-manager.test.ts` |
| WebSocket outage / reconnect | "reconnects on unclean close with bounded exponential backoff", "does not reconnect after an intentional disconnect" | `lib/realtime/websocket-manager.test.ts` |
| WebSocket auth error | "surfaces failed status on auth_error and never reconnects", "scrubs credentials out of the auth_error reason" | `lib/realtime/websocket-manager.test.ts` |

## Adding tests

- Pure module tests live alongside the module: `lib/<dir>/<name>.test.ts`.
- Component tests live alongside the component:
  `components/<dir>/<name>.test.tsx`.
- Cross-cutting smoke tests live under `test/`.
- Tests that need `window`/`localStorage`/`document` opt in with a
  `// @vitest-environment happy-dom` directive at the top of the file;
  the Node default stays clean for pure modules.
