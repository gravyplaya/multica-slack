"use client";

/**
 * React adapter for the SessionStore.
 *
 * The store itself is framework-agnostic (`MemorySessionStore` /
 * `BrowserSessionStore` in `session-source.ts`). This module exposes:
 *
 * 1. `SessionSourceContext` — the React context that carries the
 *    store instance created by `<Providers>`.
 * 2. `useSessionStore()` — returns the raw store. Components use it
 *    to call `set` / `clear` (sign-in, sign-out) and to subscribe
 *    to changes.
 * 3. `useSession()` — a reactive hook that returns the current
 *    `SessionState | null` and re-renders when it changes.
 *
 * The hook intentionally re-renders on every change so that a
 * top-level component can switch between the sign-in page and the
 * authenticated shell. Stage 3+ will refine this with selector hooks
 * once the auth boundary is the dominant re-render trigger.
 */

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { SessionState } from "../types";
import type { SessionStore } from "./session-source";

export const SessionSourceContext = createContext<SessionStore | null>(null);

export function useSessionStore(): SessionStore {
  const store = useContext(SessionSourceContext);
  if (!store) {
    throw new Error(
      "useSessionStore called outside <Providers>. " +
        "Wrap your tree in app/providers.tsx so a SessionStore is mounted.",
    );
  }
  return store;
}

/**
 * Reactive subscription to the session. The returned value is the
 * current `SessionState` or `null` when signed out.
 *
 * Implemented with `useSyncExternalStore` so React owns the
 * subscription lifecycle: the store is read on every render through
 * `getSnapshot`, the `subscribe` callback registers/unregisters the
 * store listener, and `getServerSnapshot` returns `null` on the
 * server (and during the first client hydration pass) so the SSR
 * frame and the first client frame agree. This avoids the React 19
 * `set-state-in-effect` lint rule and the hydration mismatch that a
 * `store.get()` inside a `useEffect` would cause: `BrowserSessionStore`
 * reads `localStorage` in its constructor, so the client's first paint
 * can otherwise return a persisted session the server never had.
 */
const SESSION_SERVER_SNAPSHOT = (): SessionState | null => null;

export function useSession(): SessionState | null {
  const store = useSessionStore();
  return useSyncExternalStore(
    // `useSyncExternalStore` passes React a no-arg `onStoreChange`; the
    // store's listener happens to forward the new value, which React
    // ignores — the snapshot is re-read via `getSnapshot` below.
    (onStoreChange) => store.subscribe(() => onStoreChange()),
    () => store.get(),
    SESSION_SERVER_SNAPSHOT,
  );
}

/**
 * Convenience provider wrapper. Mirrors the shape of
 * `app/providers.tsx` so an alternative test harness can mount the
 * session source in isolation (e.g. for component tests that want to
 * simulate sign-in without booting the rest of the providers).
 */
export function SessionSourceProvider({
  store,
  children,
}: {
  store: SessionStore;
  children: ReactNode;
}) {
  return (
    <SessionSourceContext.Provider value={store}>
      {children}
    </SessionSourceContext.Provider>
  );
}
