# Standard Bank – AEM Edge Delivery Services

This repository contains the **Standard Bank** website built using **Adobe Experience Manager (AEM) Edge Delivery Services** with the **Universal Editor** authoring experience.

The project follows Adobe Edge Delivery Services best practices with a focus on:
- High performance and Lighthouse optimization
- Block-based development
- Universal Editor authoring
- Reusable component architecture
- Content-first development

## Environments

- Preview: https://main--{repo}--{owner}.aem.page/
- Live: https://main--{repo}--{owner}.aem.live/

---

# Documentation

Before contributing to this project, please review the documentation below. These resources cover project architecture, authoring, development workflow, content modeling, performance, and best practices.

## Project Documentation

| Document | Description |
|----------|-------------|
| **README.md** | Project setup, installation, and developer guide |
| **AGENTS.md** | **Source of truth** for coding standards, architecture, loading strategy, performance guidelines, and development practices |
| **CLAUDE.md** | Claude Code-specific repo notes not covered elsewhere; defers to AGENTS.md on any conflict |

## Adobe Edge Delivery Services

- https://www.aem.live/docs/
- https://www.aem.live/docs/aem-authoring
- https://www.aem.live/developer/ue-tutorial
- https://www.aem.live/developer/component-model-definitions
- https://www.aem.live/developer/authoring-path-mapping
- https://www.aem.live/developer/block-collection

## Development Best Practices

- https://www.aem.live/docs/dev-collab-and-good-practices
- https://www.aem.live/docs/davidsmodel
- https://www.aem.live/docs/go-live-checklist
- https://www.aem.live/developer/keeping-it-100

## Universal Editor

- https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/universal-editor/introduction

## Development Tools

- AEM Boilerplate: https://github.com/adobe-rnd/aem-boilerplate
- ESLint Plugin for Edge Delivery Services: https://github.com/adobe-rnd/eslint-plugin-xwalk

> **Note:** Before implementing new blocks, content models, architecture changes, or performance optimizations, consult the relevant documentation above. If there is ever a conflict between this README and **AGENTS.md**, **AGENTS.md** takes precedence.

---

# Project Structure

```
+-- blocks/                     # Reusable content blocks
    +-- {blockname}/            # Individual block directory
        +-- {blockname}.js      # Block's JavaScript
        +-- {blockname}.css     # Block's styles
        +-- _{blockname}.json   # Block definitions, models and filters for Universal Editor
+-- styles/                     # Global styles and CSS
    +-- styles.css              # Critical global styling for LCP
    +-- lazy-styles.css         # Below-the-fold styling
    +-- fonts.css               # Font definitions
+-- scripts/                    # JavaScript libraries and utilities
    +-- aem.js                  # Core AEM library for Edge Delivery page decoration logic (NEVER MODIFY THIS FILE)
    +-- scripts.js              # Global JavaScript utilities, main entry point for page decoration
    +-- delayed.js              # Delayed functionality (analytics, martech, etc.)
    +-- editor-support.js       # Universal Editor enhancements
+-- models/                     # Component definitions, models and filters for default content, pages, sections, etc.
+-- fonts/                      # Web fonts
+-- icons/                      # SVG icons
+-- head.html                   # Global HTML head content
+-- 404.html                    # Custom 404 page
+-- component-definitions.json  # Aggregated component definitions
+-- component-models.json       # Aggregated component models
+-- component-filters.json      # Aggregated component filters
```

## Prerequisites

- Node.js 20 or newer
- AEM Cloud Service release 2026.4 or newer

## Installation

```sh
npm install
```

## Available Scripts

### Install dependencies

```sh
npm install
```

### Start local development

```sh
npm run start
```

### Lint the project

```sh
npm run lint
```

### Regenerate component definitions

Run this whenever you add or modify a `_{blockname}.json` file.

```sh
npm run build:json
```

---

# Developer Guidelines

The authoritative coding conventions and architecture notes for this repository live in **AGENTS.md**. If anything in this README conflicts with AGENTS.md, **AGENTS.md always wins**.

The guidelines below complement AGENTS.md with practical implementation details and links to Adobe documentation.

## Git & Pull Requests

- Never push directly to `main`; it is branch protected.
- Keep pull requests focused on a single change.
- Every PR description must include:
  - A feature preview URL (`https://{branch}--{repo}--{owner}.aem.page/{path}`).
  - The Figma design URL for the change.
  - A link to the story's acceptance criteria (ticket or sheet).
- Discuss significant architecture or content model changes with maintainers before implementation.
- Ensure `npm run lint` passes before opening a PR.
- Require at least one approval before merging.
- PR authors are responsible for merging after approval.
- Do not push commits to another developer's branch unless invited.
- Prefer small, incremental PRs over long-lived feature branches.
- Keep dependencies up to date (Renovate is configured).

## Creating a Block

Every block lives in its own directory:

```
blocks/{blockname}/
├── {blockname}.js
├── {blockname}.css
└── _{blockname}.json
```

After adding or updating a block model:

```sh
npm run build:json
npm run lint
```

**Worked example:** `blocks/nav-buttons/` is a project-specific block that follows the full pattern below — a block (`nav-buttons`) with one repeatable child item (`nav-buttons-item`). Read `_nav-buttons.json`, `nav-buttons.js`, and `nav-buttons.css` together as the reference for a new block.

### Universal Editor Models

Each `_blockname.json` contains:

- **definitions** – one entry for the block itself (`resourceType: .../block`, pointing at a `filter`), plus one per repeatable child item (`resourceType: .../block/item`, pointing at a `model`). In `_nav-buttons.json`, that's the `nav-buttons` block definition and the `nav-buttons-item` item definition.
- **models** – the authorable fields for each item, keyed by the `id` referenced from `definitions`. `_nav-buttons.json`'s `nav-buttons-item` model mixes field types: `icon` (`reference`), `text` (`text`), `textType` (`select`, for the heading tag), `link` (`aem-content`), and `classes_newtab` (`boolean`, grouped under `classes` via the `_`-prefix convention so it counts as one authoring cell, per `eslint-plugin-xwalk`'s `max-cells` rule).
- **filters** – restricts which item components are allowed inside the block, keyed by the `id` referenced from the block's `template.filter`. `_nav-buttons.json`'s `nav-buttons` filter only allows `nav-buttons-item`.

When designing models:

- Model content before writing code.
- Keep authoring simple.
- Only expose fields authors actually need.
- Follow Adobe's Content Modeling and David's Model guidance.

## CSS Guidelines

- Scope all selectors to the block.
- Use the block name as the root selector.
- Avoid deep selectors.
- Avoid `!important`.
- Prefer mobile-first styling.
- Use only `min-width` breakpoints.
- Standard breakpoints:
  - `768px`
  - `1024px`
- Use design tokens from `styles/styles.css`.
- Do not introduce CSS frameworks without team approval.
- Keep formatting-only changes in separate PRs.

See `blocks/nav-buttons/nav-buttons.css`: every selector nests under `.nav-buttons`, breakpoints are `min-width` media queries nested inside the selector they affect (not written as separate top-level blocks), and `&:hover`/`&:focus-visible` states nest under the element they style.

## JavaScript Guidelines

- Every block exports a default `decorate(block)` function.
- Transform authored markup into semantic HTML.
- Handle optional content safely.
- Use `moveInstrumentation()` when replacing DOM nodes.
- Use `createOptimizedPicture()` for images.
- Never modify `scripts/aem.js`.
- Load third-party libraries lazily.
- Keep `head.html` minimal.
- Follow the eager/lazy/delayed loading strategy described in AGENTS.md.

See `blocks/nav-buttons/nav-buttons.js`: it builds either an `<a>` or a `<div>` per item depending on whether a link was authored, calls `createOptimizedPicture()` for the icon, and calls `moveInstrumentation()` separately for the row, the link, the icon, and the text field, so each authored piece stays independently editable in Universal Editor.

## Content Modeling

- Prefer default content before creating a custom block.
- Keep authoring simple.
- Avoid nested blocks.
- Avoid storing HTML, CSS, or JSON in authored content.
- Use metadata for configuration.
- Reserve alt text for accessibility.
- Reference the Adobe Block Collection before building new blocks.

## Accessibility

WCAG 2.1 AA compliance is a must for every block and page, not just a good-to-have.

- Follow a correct, sequential heading hierarchy.
- Provide meaningful `alt` text for every image.
- Ensure sufficient color contrast against the design tokens in use.
- Maintain a minimum tap-target size for links/buttons/icons (at least 24×24px; prefer 44×44px for primary actions).
- Verify keyboard navigation and screen reader behavior before merging.

## Performance & Go Live

Aim for a Lighthouse score of **100** whenever possible.

Before go-live verify:

- Analytics implementation
- Sitemap generation
- Redirect rules
- Canonical URLs
- Favicon
- Feature preview validation
- Lighthouse performance

After go-live:

- Re-run Lighthouse on production.
- Monitor Search Console.
- Monitor 404s and indexing.
- Verify analytics data collection.
