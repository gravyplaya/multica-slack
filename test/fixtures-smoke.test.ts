/**
 * Fixture-backed offline smoke suite for the contract wire shapes.
 *
 * Stage 5 (TAV-37 Task 5.1) requires deterministic checks that do not
 * depend on a live Multica backend. This suite loads the redacted
 * fixtures under `docs/contracts/fixtures/` and round-trips each REST
 * fixture through the mapper layer (`lib/mappers.ts`), and asserts each
 * outbound WebSocket frame conforms to the `{ type, payload }` envelope
 * the realtime layer validates. It runs as part of `pnpm run
 * test:e2e:smoke` alongside the rest of the vitest suite.
 *
 * Live verification (real Multica backend) is `pnpm run smoke:ws`.
 */

import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { mapAgent, mapComment, mapIssue, mapUser, mapWorkspace } from "../lib/mappers";

const here = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(here, "..", "docs", "contracts", "fixtures");

function load(id: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(fixturesDir, `${id}.json`), "utf8"));
}

const manifest = load("manifest") as { fixtures: Array<{ id: string; kind: string }> };
const fixtureKinds = new Map(manifest.fixtures.map((f) => [f.id, f.kind]));

// Only fixtures we have mappers for; WS frames are validated by shape below.
const REST_FIXTURES: Record<string, (d: Record<string, unknown>) => unknown> = {
  "issue-response": (d) => mapIssue(d as never),
  "comment-response": (d) => mapComment(d as never),
  "agent-response": (d) => mapAgent(d as never),
  "workspace-response": (d) => mapWorkspace(d as never),
  "user-response": (d) => mapUser(d as never),
};

describe("fixture smoke (offline contract gate)", () => {
  for (const [id, mapper] of Object.entries(REST_FIXTURES)) {
    it(`fixture ${id} round-trips through the mapper without throwing`, () => {
      const data = load(id);
      const view = mapper(data);
      expect(view).toBeTypeOf("object");
      expect(view).not.toBeNull();
    });
  }

  // Outbound WS frames: the realtime validator expects { type: string, payload: object }.
  const wsOutbound = manifest.fixtures
    .filter((f) => f.kind === "ws-frame-outbound")
    .map((f) => f.id);

  for (const id of wsOutbound) {
    it(`WS outbound frame ${id} has a string type and object payload`, () => {
      const frame = load(id) as { type?: unknown; payload?: unknown };
      expect(typeof frame.type).toBe("string");
      expect(frame.type).not.toBe("");
      expect(typeof frame.payload).toBe("object");
      expect(frame.payload).not.toBeNull();
      expect(Array.isArray(frame.payload)).toBe(false);
    });
  }

  it("every fixture on disk is listed in the manifest", () => {
    const onDisk = readdirSync(fixturesDir)
      .filter((n) => n.endsWith(".json") && n !== "manifest.json")
      .map((n) => n.replace(/\.json$/, ""));
    for (const id of onDisk) {
      expect(fixtureKinds.has(id)).toBe(true);
    }
  });
});
