// @vitest-environment happy-dom

/**
 * Regression test for the `useSession()` reactive hook (Stage 5).
 *
 * Stage 4's follow-up switched the hook from a `useState` + `useEffect`
 * (which tripped the React 19 `set-state-in-effect` lint rule and could
 * desync the SSR frame from the first client frame) to
 * `useSyncExternalStore`. This test pins the reactive update path that
 * the SignInPage hydration test does not reach:
 *
 *  1. After `store.set(...)`, consumers re-render with the new session.
 *  2. After `store.clear()`, consumers re-render back to `null`.
 *
 * The SSR-side `getServerSnapshot => null` contract (first hydration
 * frame is `null`) is already exercised by the SignInPage hydration
 * test in `components/auth/SignInPage.test.tsx`; we don't duplicate it
 * here. A plain `render()` uses `getSnapshot` directly, so the first
 * paint reflects the current store value — which is the correct
 * non-hydration behavior.
 */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

import {
  SessionSourceProvider,
  useSession,
} from "./use-session";
import { MemorySessionStore } from "./session-source";
import type { SessionState, UserView } from "../types";

function makeSession(overrides: Partial<SessionState> = {}): SessionState {
  return {
    source: "api-key",
    backendOrigin: "http://localhost:8080",
    token: "mul_test-token-value",
    user: null,
    ...overrides,
  };
}

const USER: UserView = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Sample User",
  email: "user@example.test",
  avatarUrl: null,
};

function Probe() {
  const session = useSession();
  return (
    <div data-testid="probe">
      {session ? `signed-in:${session.user?.name ?? "unknown"}` : "signed-out"}
    </div>
  );
}

describe("useSession (useSyncExternalStore)", () => {
  afterEach(() => cleanup());

  it("renders signed-out when the store is empty", () => {
    const store = new MemorySessionStore();

    render(
      <SessionSourceProvider store={store}>
        <Probe />
      </SessionSourceProvider>,
    );

    expect(screen.getByTestId("probe").textContent).toBe("signed-out");
  });

  it("re-renders with the session after the store updates", async () => {
    const store = new MemorySessionStore();
    render(
      <SessionSourceProvider store={store}>
        <Probe />
      </SessionSourceProvider>,
    );

    expect(screen.getByTestId("probe").textContent).toBe("signed-out");

    store.set({ ...makeSession(), user: USER });

    await waitFor(() => {
      expect(screen.getByTestId("probe").textContent).toBe(
        "signed-in:Sample User",
      );
    });
  });

  it("re-renders back to signed-out after the store clears", async () => {
    const store = new MemorySessionStore();
    store.set({ ...makeSession(), user: USER });

    render(
      <SessionSourceProvider store={store}>
        <Probe />
      </SessionSourceProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("probe").textContent).toBe(
        "signed-in:Sample User",
      );
    });

    store.clear();

    await waitFor(() => {
      expect(screen.getByTestId("probe").textContent).toBe("signed-out");
    });
  });
});
