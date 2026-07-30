# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

See @AGENTS.md for authoritative setup commands, coding conventions, content-modeling rules, and the three-phase (eager/lazy/delayed) page-loading architecture. If anything here or in README.md ever conflicts with AGENTS.md, AGENTS.md wins.

See @README.md for the block-creation walkthrough (using `blocks/cards` as the worked example) and git/PR collaboration practices (branch/PR conventions, CSS/JS specifics, content-modeling do's and don'ts) that complement AGENTS.md without duplicating it.

## Notes specific to this codebase (not covered in AGENTS.md/README.md)

- There is no test suite configured. CI (`.github/workflows/main.yaml`) only runs `npm run lint` on push.
- Editing any `models/_*.json` or `blocks/*/_*.json` requires running `npm run build:json` to regenerate `component-definition.json`, `component-models.json`, and `component-filters.json`. The pre-commit hook (`.husky/pre-commit.mjs`) does this automatically and re-stages the aggregated files whenever a partial model file (`_*.json`) is staged — you don't need to run it by hand before committing, but do run it (and `npm run lint`) while iterating locally.
- `scripts/utils/sb-decorators.js` holds project-specific (Standard Bank) page-decoration helpers, e.g. `decorateSectionIds()`, which promotes an authored section's `data-id` metadata into a real `id` attribute so sections can be deep-linked with a URL hash. Add further site-specific decoration logic here rather than inline in `scripts/scripts.js`.
- Links to any path containing `/modals/` are intercepted globally in `scripts/scripts.js` (`autolinkModals`) and opened via `blocks/modal/modal.js`'s `openModal()` instead of navigating — reuse this convention for modal content rather than writing a custom click handler in a block.
- `buildAutoBlocks()` in `scripts/scripts.js` is currently a stub (`// TODO: add auto block, if needed`) — implement synthetic/auto-blocking logic there if a future block needs to be created automatically from content patterns rather than authored explicitly.
- This site is multi-language, so never hardcode a user-facing string in JS or HTML — this includes visible text/labels (e.g. "Home"), and non-visible but still user-facing text like `aria-label`, `alt`, `title`, and placeholder attributes (e.g. `aria-label="Close"`). Source these from `/<locale>/placeholders.json` via `fetchPlaceholders(prefix)` (`scripts/placeholders.js`) instead, keyed by the placeholder's `Key` column (camelCased, e.g. `Home` → `placeholders.home`, `Close` → `placeholders.close`). Always provide a sensible English fallback (`placeholders.home || 'Home'`) since a page's `placeholders.json` may not exist or may not yet have that key authored. See `blocks/breadcrumb/breadcrumb.js` for the pattern.
