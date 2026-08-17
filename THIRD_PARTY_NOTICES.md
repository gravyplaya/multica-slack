# Third-Party Notices

## Multica Slack Interface

Copyright © 2026 Multica contributors.

This application is a client of the open-source Multica platform
([github.com/multica-ai/multica](https://github.com/multica-ai/multica)).
It is licensed under the same terms as the Multica project unless a
separate LICENSE file at the repository root states otherwise.

## Buzz — visual and interaction reference

The visual and interaction language of the Multica Slack interface was
inspired by **Buzz** (`block/buzz`), licensed under the Apache License,
Version 2.0.

**How Buzz was used:** Buzz served as a reference for the compact,
dark workspace aesthetic, channel navigation, message timeline density,
and participant-presence patterns. The design tokens, layout, and
components in this repository were **independently recreated** for the
Multica domain (issues → channels, comments → messages, agents/members →
participants).

**What was NOT copied:** No source code, Rust/Tauri shell, Nostr relay
implementation, cryptographic identity code, event-kind definitions,
assets, or distinctive components from Buzz were copied into this
repository. Buzz's Apache-2.0 `NOTICE` obligations apply only to copied
material; none was copied.

Per Apache 2.0 §4(b), independent recreation does not require retaining
the upstream notice, but attribution as inspiration is recorded here in
good faith. This use does not imply endorsement of the Multica Slack
interface by the Buzz authors.

The Apache License, Version 2.0 text is available at
[https://www.apache.org/licenses/LICENSE-2.0](https://www.apache.org/licenses/LICENSE-2.0).

## Open-source dependencies

This project depends on the following open-source packages. Each
retains its own license; the licenses are included in the installed
`node_modules/<package>/LICENSE` files and are not reproduced in full
here. All are permissive (MIT, Apache-2.0, or ISC).

### Runtime dependencies

| Package | License |
| --- | --- |
| `@tanstack/react-query` | MIT |
| `clsx` | MIT |
| `date-fns` | MIT |
| `lucide-react` | ISC |
| `next` | MIT |
| `react` | MIT |
| `react-dom` | MIT |
| `tailwind-merge` | MIT |
| `zustand` | MIT |

### Development dependencies

| Package | License |
| --- | --- |
| `@tailwindcss/postcss` | MIT |
| `@testing-library/dom` | MIT |
| `@testing-library/jest-dom` | MIT |
| `@testing-library/react` | MIT |
| `@testing-library/user-event` | MIT |
| `@types/node` | MIT |
| `@types/react` | MIT |
| `@types/react-dom` | MIT |
| `@vitest/coverage-v8` | MIT |
| `eslint` | MIT |
| `eslint-config-next` | MIT |
| `happy-dom` | MIT |
| `jsdom` | MIT |
| `postcss` | MIT |
| `tailwindcss` | MIT |
| `typescript` | Apache-2.0 |
| `vitest` | MIT |

## Maintainer note

Before distributing any copied Buzz source, asset, or distinctive
component (rather than independently recreated equivalents), retain the
Apache 2.0 license text and the required attribution/notice per §4(b),
and mark modified files per §4(a). This repository currently contains
no copied Buzz material.
