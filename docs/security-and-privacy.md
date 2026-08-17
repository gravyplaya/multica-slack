# Security and Privacy

This document describes the security and privacy posture of the Multica
Slack interface for the first milestone, including workspace isolation,
credential storage, content rendering policy, the API-key threat model,
and known limitations.

## Workspace isolation

- The app talks to exactly one Multica backend origin per session, set by
  `NEXT_PUBLIC_MULTICA_API`. The session store is keyed by a fingerprint
  of the backend origin (see `lib/api/redact.ts → credentialFingerprint`),
  so two deployments (e.g. self-hosted + cloud) coexist in the same browser
  without colliding.
- Every request carries the active workspace via the
  `X-Workspace-Slug` (or `X-Workspace-Id`) header, sourced from the
  current session. The server enforces issue/comment visibility per
  workspace and per user; the client never decides visibility.
- React Query keys include the credential fingerprint and workspace id so
  caches never cross sessions or workspaces. Realtime cache updaters are
  workspace-scoped (`lib/realtime/query-updaters.ts` is tested for
  cross-workspace isolation).
- Changing the selected workspace does not refetch unrelated queries —
  cache keys are partitioned by workspace.

## Authentication storage

Two equivalent sign-in paths produce one downstream `SessionState`:

1. **OAuth / email-code** — `POST /auth/send-code` →
   `POST /auth/verify-code`. The backend sets an HttpOnly
   `multica_auth` session cookie + a CSRF cookie. The credential is
   held entirely by the browser's cookie jar; the app never reads or
   stores the cookie value.
2. **Direct API key** — paste a Multica personal access token
   (prefix `mul_`) issued from `/api/tokens`.

### Where credentials live

| Path | Storage | Lifetime | Sent where |
| --- | --- | --- | --- |
| OAuth | HttpOnly cookie (browser-managed) | Server session | Automatically by the browser (credentials: `include`). |
| API key | `localStorage`, keyed by backend-origin fingerprint (`lib/auth/session-source.ts`) | Until explicit sign-out | `Authorization: Bearer <key>` to the REST API; first WebSocket frame. |

Hard rules enforced in code and tests:

- The credential is **never logged**. `lib/api/redact.ts` redacts any
  `mul_…`/`Bearer …` substring from error messages and `toString()`.
- The credential is **never serialised into React Query keys** — only
  its fingerprint is (`credentialFingerprint`).
- The credential is **never sent to telemetry or any origin other than
  the configured Multica backend**. The client drops caller-supplied
  attempts to override `Authorization`, `Cookie`, and the workspace
  headers (`lib/api/client.test.ts → "drops caller-supplied attempts to
  overwrite reserved headers"`).
- Public auth endpoints (`/auth/send-code`, `/auth/verify-code`,
  `/auth/logout`) never carry the session credential on the wire even
  when a session exists.
- Sign-out clears the key from storage (`signOutAndClearApiKey`); the
  API-key path does not persist the credential past explicit sign-out.

### API-key threat model

- The API key lives in the user's browser `localStorage` for the session.
  Anyone with device access can use it until sign-out.
- The server's audit log attributes activity to the **API key identity**,
  not to an interactive login — this is surfaced once per first use via
  the "Heads up." reminder on the sign-in screen.
- A malformed vs. unauthorized key is indistinguishable to the user: the
  API-key form surfaces the server error without disclosing which
  (`lib/auth/api-key.test.ts → "rejects malformed keys without leaking
  the credential in the error"`).
- The API key works for the `/ws` handshake: it is sent as the first
  WebSocket frame (`buildWebSocketAuthFrame`). There is no separate
  event-channel mechanism for API keys.

## Content rendering

- User-provided content (issue titles, comment bodies) is rendered as
  **text, never as raw HTML**. There is no `dangerouslySetInnerHTML` in
  the codebase; the message composer and message list render strings
  through React's text-escaping.
- Error messages shown to the user pass through `sanitizeMessage`
  (clamped to one line, ≤240 chars) and `redactCredential` before
  reaching the UI, so a server response that echoes a credential cannot
  leak.
- The client refuses to keep raw response bodies on `MulticaApiError`;
  `toString()` only prints the name + redacted message + request id.

## Accessibility

- `aria-live="polite"` regions announce connection status
  (`components/realtime/ConnectionIndicator.tsx`), channel list changes
  (`components/layout/Sidebar.tsx`), and new messages
  (`components/chat/MessageList.tsx`) without stealing focus.
- `role="status"` marks the connection indicator and activity notices.
- `role="note"` marks the API-key threat-model reminder on the sign-in
  page.
- `sr-only` labels provide accessible names for the channel search, the
  message input, and the connection status.
- `@media (prefers-reduced-motion: reduce)` in `app/globals.css` collapses
  all animations/transitions to ~instant for users who request reduced
  motion.
- Focus-visible styles are present on interactive controls.
- Known limitation: a full screen-reader / keyboard audit against a live
  Multica instance is recommended; the current unit tests assert
  hydration and the presence of the a11y primitives but not a complete
  SR pass over the primary journey.

## Realtime resilience

- The WebSocket manager uses bounded exponential backoff with jitter and
  stops after `maxAttempts` — no infinite reconnect loop
  (`lib/realtime/websocket-manager.test.ts`).
- An intentional `disconnect()` suppresses further reconnects.
- A failed auth frame surfaces `failed` status and never reconnects;
  the auth-error reason is scrubbed of credentials before publishing.
- Disconnects do not erase loaded content: the query cache is the source
  of truth; realtime events only update/invalidate it. The connection
  indicator is a subtle status dot that does not block loaded views.

## Known limitations (first milestone)

- **Workspace picker:** the first milestone assumes one active workspace
  per session; multi-workspace switching is supported at the store level
  but not fully exercised in the UI.
- **Attachments / reactions rendering:** the mappers and query updaters
  support attachments and reactions, but full media rendering in the
  message timeline is deferred to a later milestone.
- **Server-side session validation on focus:** the client does not
  re-validate the session when the tab regains focus beyond React Query's
  `refetchInterval`. A 401 on a backgrounded tab is handled as a network
  error and surfaces the sign-in page on the next user action.
- **CSRF:** the OAuth path relies on the backend's CSRF cookie; the
  API-key path has no CSRF surface because it is bearer-token only.
- **No credential rotation UI:** API keys are issued/revoked in the
  Multica backend's `/api/tokens`, not in this app.

## Reporting a security issue

This is a client of the open-source Multica backend. Report security
issues upstream via [github.com/multica-ai/multica](https://github.com/multica-ai/multica)
security policy. Do not open public issues for credential-handling bugs.
