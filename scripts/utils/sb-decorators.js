// the project's two responsive breakpoints (see AGENTS.md/README's CSS
// Guidelines) - shared here so a block's viewport-reactive JS can't drift
// from what its own CSS media queries use (as happened before this existed)
export const TABLET_BREAKPOINT = 768;
export const DESKTOP_BREAKPOINT = 1024;

// query strings, exported so callers needing to react to a boundary being
// crossed (not just a one-off check) can attach their own
// matchMedia(...).addEventListener('change', ...)
export const MOBILE_MEDIA_QUERY = `(max-width: ${TABLET_BREAKPOINT - 1}px)`;
export const TABLET_MEDIA_QUERY = `(min-width: ${TABLET_BREAKPOINT}px) and (max-width: ${DESKTOP_BREAKPOINT - 1}px)`;
export const DESKTOP_MEDIA_QUERY = `(min-width: ${DESKTOP_BREAKPOINT}px)`;

export const isMobile = () => window.matchMedia(MOBILE_MEDIA_QUERY).matches;
export const isTablet = () => window.matchMedia(TABLET_MEDIA_QUERY).matches;
export const isDesktop = () => window.matchMedia(DESKTOP_MEDIA_QUERY).matches;

/**
 * Sanitizes a string for use as an element id.
 * @param {string} name The unsanitized string
 * @returns {string} The id
 */
function toId(name) {
  return typeof name === 'string'
    ? name
      .toLowerCase()
      .replace(/[^0-9a-z]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    : '';
}

// Locale used when a path has no locale segment (e.g. the bare site root `/`).
// SB content is authored per-language, English is the default.
export const DEFAULT_LOCALE = 'en';

/**
 * Normalizes `window.location.pathname` to the clean, delivery-shaped path
 * (e.g. `/en/foo`) regardless of environment. On the raw AEM author
 * instance's own render, the path is instead the JCR content path
 * (`/content/{tenant}/{site}/en/foo.html`) - this codebase is shared across
 * multiple sites/tenants, so rather than hardcode any one site's tenant/site
 * segment names, it detects that shape structurally (AEM content paths
 * always start with a literal `content` segment, followed by exactly the
 * tenant and site segments) and strips those 3 segments, plus a trailing
 * `.html`/`.htm` suffix when present. No-op on the aem.page/aem.live
 * delivery domain, localhost, or Universal Editor's canvas (which proxies
 * the delivery-shaped markup), since none of those start with `/content/`.
 * @returns {string} the normalized pathname
 */
export function getPagePath() {
  const { pathname } = window.location;
  const segments = pathname.split('/');
  const path = segments[1] === 'content'
    ? `/${segments.slice(4).join('/')}` || '/'
    : pathname;
  return path.replace(/\.html?$/, '');
}

/**
 * Standard Bank content is authored per-language under a locale folder
 * (delivered as `/en/...`). This derives the current page's locale segment
 * (the first path segment), falling back to the default locale for
 * locale-less paths (e.g. the site root or the 404 page).
 * @returns {string} the locale segment (e.g. `en`)
 */
export function getLocale() {
  const [, locale] = getPagePath().split('/');
  return locale || DEFAULT_LOCALE;
}

/**
 * Site-wide fragments like nav and footer live at `/<locale>/nav` and
 * `/<locale>/footer` rather than at the site root the boilerplate assumes,
 * so this builds that locale-rooted path from `getLocale()` for the
 * header/footer to resolve their fragments there.
 * @returns {string} the leading locale segment path (e.g. `/en`)
 */
export function getLocaleRoot() {
  return `/${getLocale()}`;
}

/**
 * Redirects the bare site root (`/`) to the default-locale home (`/en`), since
 * SB content is authored per-language and there is no page at the site root.
 * Uses `replace` so it doesn't add a history entry, and preserves any query and
 * hash. No-op on every other path.
 * @returns {boolean} whether a redirect was triggered (so callers can bail out
 *   of further page-load work)
 */
export function redirectRootToLocale() {
  if (window.location.pathname !== '/') return false;
  const { search, hash } = window.location;
  window.location.replace(`/${DEFAULT_LOCALE}${search}${hash}`);
  return true;
}

const queryIndexesByPath = {};

/**
 * Fetches and caches a `query-index.json` response, keyed by path, so blocks
 * that each need the page index (breadcrumbs, header nav, etc.) share a
 * single network request instead of every block fetching it independently.
 * A missing sheet or a failed fetch resolves to `[]`.
 * @param {string} [path] path to the query-index.json endpoint, defaulting
 *   to the current locale's index rather than the site root
 * @returns {Promise<Array<Object>>} the index rows (the sheet's `data` array)
 */
export function fetchQueryIndex(path = `${getLocaleRoot()}/query-index.json`) {
  if (!queryIndexesByPath[path]) {
    queryIndexesByPath[path] = fetch(path)
      .then((resp) => (resp.ok ? resp.json() : { data: [] }))
      .then((json) => json.data || [])
      .catch(() => []);
  }
  return queryIndexesByPath[path];
}

/**
 * Promotes the authored section id (set via section metadata as
 * `data-id` by decorateSections) to an actual `id` attribute so
 * sections can be targeted by CSS and deep-linked to with a URL hash.
 * @param {Element} main The container element
 */
export function decorateSectionIds(main) {
  main.querySelectorAll(':scope > div.section[data-id]').forEach((section) => {
    const id = toId(section.dataset.id);
    if (id) section.id = id;
    delete section.dataset.id;
  });
}

/* ** Gets the language of the page.
 * @returns {string} The language of the page
 */
export function getLang() {
  return document.documentElement.lang || 'en';
}

// true when running the local dev server (npx aem up), as opposed to a real
// aem.page/aem.live/author deployment - some environment-only integrations
// (e.g. edge functions) aren't reachable from a local checkout
export const isLocalhost = () => window.location.hostname.includes('localhost');

// true on the AEM author instance, in both edit and preview - false on
// aem.page/aem.live delivery or localhost
export const isAuthorMode = () => window.hlx?.runmode === 'author';

// true specifically inside Universal Editor's edit canvas (an iframe) - as
// opposed to a logged-in author just previewing the page directly
export const isAuthorEditMode = () => isAuthorMode() && window.parent !== window;

// true when an author previews the page directly, not through Universal
// Editor's edit canvas
export const isAuthorPreviewMode = () => isAuthorMode() && window.parent === window;

// gap kept between the header and the repositioned trigger, so it doesn't
// end up flush against the header - and a short delay before scrolling, so
// it doesn't fire while the click's own expand/collapse layout is still settling
const SCROLL_BELOW_HEADER_BUFFER = 50;
const SCROLL_BELOW_HEADER_DELAY = 250;

/**
 * Scrolls smoothly so `el`'s top edge lands just below the fixed site header
 * (see `--nav-height` in styles.css) plus a small buffer, regardless of its
 * current position. Meant for accordion/tab trigger clicks, where expanding/
 * collapsing a panel changes page height below the trigger - repositioning
 * it keeps the clicked item in a stable, visible spot instead of drifting
 * under the header or jumping around as content above/below it resizes.
 * @param {Element} el
 */
export function scrollBelowHeader(el) {
  setTimeout(() => {
    // header itself collapses to 0 height - its only child, .nav-wrapper, is
    // the one actually position:fixed (see header.css)
    const headerHeight = document.querySelector('header .nav-wrapper')?.getBoundingClientRect().height || 0;
    const { top } = el.getBoundingClientRect();
    window.scrollBy({ top: top - headerHeight - SCROLL_BELOW_HEADER_BUFFER, behavior: 'smooth' });
  }, SCROLL_BELOW_HEADER_DELAY);
}
