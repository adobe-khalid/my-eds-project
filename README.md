# Your Project's Title...
Your project's description...

## Environments
- Preview: https://main--{repo}--{owner}.aem.page/
- Live: https://main--{repo}--{owner}.aem.live/

## Documentation

Before using the aem-boilerplate, we recommend you to go through the documentation on [www.aem.live](https://www.aem.live/docs/), more specifically:
1. [AEM Authoring](https://www.aem.live/docs/aem-authoring)
2. [Universal Editor Tutorial](https://www.aem.live/developer/ue-tutorial)
3. [Component Model Definitions](https://www.aem.live/developer/component-model-definitions)
4. [Authoring Path Mapping](https://www.aem.live/developer/authoring-path-mapping)

## Project Structure

```
+-- blocks/                     # Reusable content blocks
    +-- {blockname}/              - Individual block directory
        +-- {blockname}.js          # Block's JavaScript
        +-- {blockname}.css         # Block's styles
        +-- _{blockname}.json       # Block's component definitions, models and filters for Universal Editor
+-- styles/                     # Global styles and CSS
    +-- styles.css                  # Minimal global styling and layout for your website required for LCP
    +-- lazy-styles.css             # Additional global styling and layout for below the fold/post LCP content
    +-- fonts.css                   # Font definitions
+-- scripts/                    # JavaScript libraries and utilities
    +-- aem.js                      # Core AEM Library for Edge Delivery page decoration logic (NEVER MODIFY THIS FILE)
    +-- scripts.js                  # Global JavaScript utilities, main entry point for page decoration
    +-- delayed.js                  # Delayed functionality such as martech loading
    +-- editor-support.js           # JavaScript functions used to enhance the WYSIWYG authoring experience in Universal Editor
+-- models/                     # Folder containing component definitions, models and filters for default content, pages, sections etc.
+-- fonts/                      # Web fonts
+-- icons/                      # SVG icons
+-- head.html                   # Global HTML head content
+-- 404.html                    # Custom 404 page
+-- component-definitions.json  # Aggregate of component definitions from each block and the models/ folder
+-- component-models.json       # Aggregate of component models from each block and the models/ folder
+-- component-filters.json      # Aggregate of component filters from each block and the models/ folder
```

## Prerequisites

- nodejs 20 or newer
- AEM Cloud Service release 2026.4 or newer

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## Developer Guidelines

The authoritative coding conventions and architecture notes for this repo live in [AGENTS.md](AGENTS.md) — if anything below ever conflicts with it, AGENTS.md wins. The guidelines below add a practical walkthrough (block creation) and collaboration practices that complement it, sourced from [aem.live's Development Collaboration and Good Practices](https://www.aem.live/docs/dev-collab-and-good-practices), [David's Model](https://www.aem.live/docs/davidsmodel), and the [Go-Live Checklist](https://www.aem.live/docs/go-live-checklist).

### Git & Pull Requests
- Never push directly to `main`; `main` is branch-protected.
- Keep PRs scoped to a single change, and include a feature-preview URL (`https://{branch}--{repo}--{owner}.aem.page/{path}`) reviewers can test against.
- Talk to codebase maintainers before starting on a new block or content model, especially for AI-assisted changes with broad impact.
- Don't submit PRs with linting errors, and don't change lint config without team buy-in.
- Require at least one review approval; the PR author merges after approval, and only after confirming with a maintainer.
- Treat branches as owned by their creator — don't push to someone else's branch uninvited.
- Prefer small, frequent PRs (trunk-based) over long-lived branches with large diffs.
- Keep dependencies current (Renovate is already configured via `.renovaterc.json`).

### Creating a Block

Every block lives in its own folder under `blocks/` with three files:

```
blocks/{blockname}/
+-- {blockname}.js     # default-exported decorate(block) function
+-- {blockname}.css    # styles scoped to .{blockname}
+-- _{blockname}.json  # Universal Editor component definition/model/filter
```

After adding or editing a `_{blockname}.json`, run `npm run build:json` to regenerate the aggregated `component-definition.json`, `component-models.json`, and `component-filters.json`, then `npm run lint` to validate it against the [eslint-plugin-xwalk](https://github.com/adobe-rnd/eslint-plugin-xwalk) rules.

**Universal Editor model (`_{blockname}.json`)** — see `blocks/cards/_cards.json` for a full example:
- `definitions`: one entry for the block itself (`resourceType: core/franklin/components/block/v1/block`), plus one per repeatable child item (`.../block/item`), each pointing at a `model` id via `template.model` and, for the block itself, a `filter` id via `template.filter`.
- `models`: the authorable fields for each item (e.g. `reference` for an asset, `richtext`/`text` for copy, `select`/`boolean` for options), keyed by the `id` referenced from `definitions`.
- `filters`: restricts which item components are allowed inside the block, keyed by the `id` referenced from the block's `template.filter`.
- Follow [Content Modeling](https://www.aem.live/developer/component-model-definitions) and [David's Model](https://www.aem.live/docs/davidsmodel): decide the authored content structure first, keep it simple to fill in from Word/Google Docs, and don't add fields authors won't realistically use.

### CSS
- Scope every selector to its block/component; don't rely on ancestor combinators reaching outside it. Root selector is the block name (`.cards { }`), never bare tag/utility selectors like `.item-list`.
- Prefix block-private classes/variables with the block name; don't prefix classes meant to be authored/reused globally.
- Avoid the `-container`/`-wrapper` suffixes on block classes — those are reserved for the section/block wrapper elements AEM generates automatically.
- Keep selectors simple — add a class in the DOM rather than writing a deep or complex selector.
- Avoid `!important` outside rare, isolated cases.
- Mobile-first: write base styles without a media query, then layer in `min-width` breakpoints only (never mix with `max-width`). This project uses `768px` (tablet) and `1024px` (desktop) as its breakpoints — see `styles/styles.css`.
- Use the design tokens from `styles/styles.css` (`var(--text-color)`, `var(--body-font-family)`, `var(--heading-font-size-l)`, etc.) instead of hardcoded colors/fonts/sizes so blocks stay on the shared design system.
- No CSS preprocessors or frameworks (Sass, PostCSS, Tailwind, etc.) without team agreement — native CSS only.
- Keep formatting/reordering changes in dedicated PRs, separate from functional changes.

### JavaScript
- Every block's `{blockname}.js` has a single default export, `decorate(block)`, called once per block instance during page decoration — see `blocks/cards/cards.js` for a compact example.
- `block` is the raw authored markup (one child `div` per authored row, containing one `div` per field/column); transform it in place with DOM APIs into the final semantic structure. Don't assume every optional field is present.
- Call `moveInstrumentation(from, to)` (from `scripts/scripts.js`) whenever you replace or rewrap an authored element, so the Universal Editor's `data-aue-*`/`data-richtext-*` attributes move with it — skip this and authors lose in-context editing/reordering for that field.
- Use `createOptimizedPicture()` (from `scripts/aem.js`) for images the block renders itself, so they get the same responsive/optimized `<picture>` markup as the rest of the page.
- No JS frameworks without team approval — they tend to work against Edge Delivery Services' performance model.
- Never modify `scripts/aem.js`; project-specific logic belongs in `scripts/scripts.js`, `scripts/delayed.js`, or block files.
- Load third-party libraries lazily (`loadScript()`, `IntersectionObserver`) instead of via `<head>` — keep `head.html` minimal, with no marketing/third-party scripts or inline styles.
- Follow the three-phase (eager/lazy/delayed) loading model described in AGENTS.md — most third-party/martech code belongs in `scripts/delayed.js`.
- Don't add a build/minification step for its own sake; it adds complexity without a measurable performance win for block-based code.

### Content Modeling
- Prefer default (non-block) content where authors can use it; only reach for a block when its structure genuinely needs one — blocks are less pleasant to author than plain rich text.
- Avoid nested blocks and excessive rows/columns; keep block tables simple to author in Word/Google Docs.
- Don't put HTML, CSS, or JSON into authored content — that always signals a content-modeling mistake and belongs in code instead.
- Reserve alt-text for accessibility, not as a hidden configuration mechanism; use metadata/section-metadata name-value pairs for configuration instead.
- Model new blocks after the [Block Collection](https://www.aem.live/developer/block-collection) reference designs where a similar pattern already exists.

### Performance & Go-Live
- Target a Lighthouse score of 100 (mobile & desktop) on every PR's preview URL before merging — see `keeping-it-100` in AGENTS.md.
- Before go-live: confirm analytics/martech fire correctly, sitemap and redirects are in place, canonical URLs return 2xx, and a favicon is set.
- After go-live: re-check the Lighthouse score on production, and monitor Search Console coverage and 404s.
