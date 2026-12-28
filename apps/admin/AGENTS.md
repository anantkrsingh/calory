<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Admin interface

Use the scoped `.agents/skills/web-design-guidelines/SKILL.md` and `.agents/skills/react-best-practices/SKILL.md` when changing admin screens. Saved records should be read-only by default; open edit/create forms in the shared modal dialog, not inline sections that replace the overview. Keep summaries visible behind the modal, close on successful save or cancel, and restore focus to the opener. Use compact dropdowns for enumerated fields; multi-valued fields use searchable multi-select dropdowns that preserve all selected values. Keep page headers to the title, concise count badges (when meaningful), and actions; avoid generic explanatory text at the top. Preserve accessibility, responsive layouts, existing mutations, and server-side authentication.

Use the locally vendored shadcn/ui components in `src/components/ui` for all reusable admin controls, cards, badges, tables, menus and dialogs. Table row actions use icon-only `TableAction` buttons/links with meaningful accessible names and hover/focus tooltips. Do not add text labels to action icons or recreate raw UI primitives.

Settings is a read-only list of individual editable values: each AI feature, calorie override and free chat allowance has its own edit action and focused modal. Do not wrap unrelated settings in a single bulk-edit form.

In settings tables, use shared columns for labels, values, statuses, and actions. Keep value, badge, and action vertically centered on the same row. Use section rows in one grouped table instead of stretching unequal cards and leaving unused blank rows.
