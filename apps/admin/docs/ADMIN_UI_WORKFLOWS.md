# Admin UI workflows

The default view is read-only. Page headers contain just the title, meaningful count badges, and relevant actions; generic explanatory subtitles are omitted. Premium benefits, token packs, individual settings and support reviews open in accessible modal dialogs only after an explicit Edit action, with the saved summary still visible behind the modal. Escape, Close, and Cancel discard the unsaved draft; while saving, dismissal is disabled. Cancel discards the draft; Save uses the existing protected server action and returns to the refreshed overview. Settings provides a separate pencil action for free chat allowance, each AI feature, and every calorie override. Each opens a focused modal and saves only that configuration slice; array/map updates read the latest server settings before merging the selected entry. Clearing a numeric override restores its engine default. The support ticket list is a compact table with status filtering, pagination, read-only View (message, attachments, timeline, review note), and Edit review modals. The exercise catalogue has searchable primary/secondary muscle dropdowns with multiple selections, and a separate read-only View action; create/edit groups basics, logging, media, and how-to steps. The changes do not alter the backend contracts or existing exercise content.

The admin-specific Vercel Web Design Guidelines and React Best Practices are vendored under `apps/admin/.agents/skills/`, pinned in their README. No runtime dependency was added.

## Local verification

Build the shared packages and run TypeScript, lint, and production build:

```sh
pnpm --filter @fitness/admin... --if-present run build
pnpm --filter @fitness/admin typecheck
pnpm --filter @fitness/admin lint
```

An isolated browser smoke test uses a mock backend, not the production API. It exercises login, all seven top-level routes, read-only states, edit/cancel/save behavior, and desktop/mobile overflow. It also checks that an exercise description edit preserves step and image payloads. With Playwright available, run:

```sh
node apps/admin/tests/ui-smoke.mjs
```

For an isolated Playwright install (no monorepo dependency change):

```sh
npm install --prefix /tmp/fitness-admin-ui-test playwright
/tmp/fitness-admin-ui-test/node_modules/.bin/playwright install chromium
PLAYWRIGHT_MODULE=/tmp/fitness-admin-ui-test/node_modules/playwright/index.mjs \
  node apps/admin/tests/ui-smoke.mjs
```

Set `CHROMIUM_PATH` to an existing compatible Chromium executable if desired. An optional `SMOKE_SCREENSHOT_DIR` directory captures mock-data desktop and mobile screenshots for visual review. Test writes are accepted exclusively by the mock server on loopback; no production credentials, records or notification sends are needed.

## UI component conventions

The app uses the official shadcn/ui new-york-v4 registry components under `src/components/ui` (installed from [shadcn/ui registry](https://ui.shadcn.com), using individual Radix packages and the existing admin palette). Use Button, Input, Textarea, Label, NativeSelect, Checkbox, Table, Card, Badge, Dialog, Popover and Tooltip for new UI. Shared TableAction provides icon-only actions with accessible names and hover/focus tooltips. Shared AdminDialog preserves explicit Save/Cancel, busy dismissal and focus restoration. Use `ADMIN_SMOKE_PRODUCTION=1` after building the admin to exercise the production bundle against the isolated mock API.
