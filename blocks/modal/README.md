# Modal

A reusable modal/dialog helper built on the native `<dialog>` element, with a backdrop, a
directional slide-in/out animation, and focus trapping/restoration handled natively by the
browser via `showModal()`/`close()`.

This is **not a traditional authorable block** — there's no `_modal.json` and no `decorate()`
that runs on authored content. Instead:

- Any link pointing to a `/modals/...` path is automatically intercepted and opened as a modal
  (see `autolinkModals` in `scripts/scripts.js`), loading that path as a fragment.
- Any other block can import `openModal()` (or the lower-level `createModal()`) directly and
  open a modal programmatically with arbitrary content.

`blocks/modal/modal.css` is loaded on demand the first time a modal opens (via the standard
`buildBlock`/`decorateBlock`/`loadBlock` pipeline), not eagerly on every page.

## Authoring (no code)

Any link whose `href` contains `/modals/` opens as a modal automatically — no JS needed. This
works for any authored link, including ones added from a rich text (RTE) field, since
`autolinkModals` intercepts the click at the page level regardless of where the link came from:

```html
<a href="/modals/contact">Contact us</a>
```

Clicking that link loads `/modals/contact` as a fragment and shows it in a modal instead of
navigating to it. The target page (`/modals/contact` in this example) is authored like any
other page — its content becomes the modal's body.

To control how that modal opens (direction, size, extra classes — see Options below), add them
as query params on the link itself, since authors can't set JS options directly:

```html
<a href="/modals/contact?direction=right&size=full-width&classes=my-custom-modal">Contact us</a>
```

`autolinkModals` (`scripts/scripts.js`) strips these params before fetching the fragment, so they
never reach the actual page request. `classes` accepts a comma-separated list for multiple
classes (e.g. `classes=foo,bar`).

## Usage (from a block's JS)

```js
import { openModal } from '../modal/modal.js';

// fragment URL (string shorthand — same as autolinkModals uses for /modals/ links)
openModal('/modals/contact');

// options object
openModal({
  content: '<h2>Hello</h2><p>Some HTML content.</p>',
  direction: 'right',
  size: 'full-width',
  classes: 'my-custom-modal',
  attributes: { 'aria-label': 'Example modal', id: 'example-modal' },
});
```

`openModal()` is `async` — `await` it if you need to know once the modal has been built and
`showModal()` has been called (it doesn't wait for the open animation to finish).

### Options

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `fragmentUrl` | `string` | — | Path to a fragment (e.g. a page under `/modals/`) to load and show. Fetched and decorated once per path and cached — repeat opens of the same path reuse the cached result instead of re-fetching. Takes priority over `content` if both are given. |
| `content` | `string \| Element` | — | Literal HTML string or a DOM element to show, used when no `fragmentUrl` is given. |
| `direction` | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'` | Edge the dialog slides in from. Closing always reverses the same animation back out (there's only one CSS transition, toggled by adding/removing a class — the browser doesn't need separate open/close animations). |
| `size` | `'content-width' \| 'full-width'` | `'content-width'` | `content-width` caps the dialog at `--content-max-width` (1200px), centered. `full-width` spans edge-to-edge. |
| `classes` | `string \| string[]` | — | Extra class(es) added to the `<dialog>` element, e.g. to scope your own CSS overrides. Also where variation classes like `modal-light-backdrop` (see Backdrop below) are opted into. |
| `attributes` | `Object` | — | Extra attributes set on the `<dialog>` element (e.g. `aria-label`, `id`, `data-*`). Don't pass `class` here — use `classes` instead, since this would overwrite the direction/size classes. |

### Backdrop

The default backdrop is `rgba(0, 0, 0, 0.8)`. Pass `modal-light-backdrop` in `classes` to get the
lighter `rgba(255, 255, 255, 0.5)` variant instead — used by the header drawers (Sign In, Resume
Application) so the header stays legible behind them (see `openHeaderDrawer` in
`blocks/header/header-commons.js`).

Passing a plain string instead of an options object (`openModal('/modals/contact')`) is
shorthand for `openModal({ fragmentUrl: '/modals/contact' })`.

## Behavior

- **Closing**: triggered by the close button, clicking outside the dialog, or Escape — all three
  animate the same slide-out transition before the dialog actually closes and is removed from
  the DOM.
- **Focus**: trapped inside the dialog while open (native `showModal()` behavior) and restored
  to whatever triggered the modal once it closes.
- **Reduced motion**: `prefers-reduced-motion: reduce` disables the slide/fade transitions;
  the modal opens/closes instantly instead.
- **Fragment caching**: each distinct `fragmentUrl` is only fetched and decorated once per page
  load — later opens of the same path clone the cached content rather than re-fetching. Since
  cloning doesn't carry over JS event listeners, a fragment containing an interactive block that
  attaches its own listeners directly to elements (tabs, carousels, form validation, etc.) would
  lose that behavior on repeat opens. Static content (text, images, links, buttons) is unaffected.
