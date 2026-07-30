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
 * Standard Bank content is authored per-language under a locale folder
 * (`/content/ghana/ghana-bank/en/...`, delivered as `/en/...`). This derives
 * the current page's locale segment (the first path segment), falling back
 * to the default locale for locale-less paths (e.g. the site root or the
 * 404 page).
 * @returns {string} the locale segment (e.g. `en`)
 */
export function getLocale() {
  const [, locale] = window.location.pathname.split('/');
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
 * @param {string} [path] path to the query-index.json endpoint
 * @returns {Promise<Array<Object>>} the index rows (the sheet's `data` array)
 */
export function fetchQueryIndex(path = '/query-index.json') {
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
