import { getLocaleRoot, getPagePath, fetchQueryIndex } from '../../scripts/utils/sb-decorators.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';

/**
 * Falls back to a humanized label ("Products And Services") when a path
 * segment has no matching query-index row - a structural/placeholder path
 * with no real page behind it.
 * @param {string} segment A single path segment (e.g. "products-and-services")
 * @returns {string}
 */
function humanize(segment) {
  return segment
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Builds the ancestor trail for the current page (the current page itself is
 * never shown). The first path segment after the locale root (e.g. "blocks"
 * in `/en/blocks/...`) is always labeled "Home" (from the locale's
 * placeholders.json "home" key, so it's translatable), regardless of its
 * authored title, since it's the site's primary-menu landing page. Every
 * further ancestor's title is resolved from the query index when a matching
 * page exists there; ancestors with no indexed page are structural
 * placeholders (no link, and a humanized fallback label). Pages with no
 * ancestors (i.e. the primary-menu page itself) have no breadcrumb at all.
 * @returns {Promise<{
 *   crumbs: Array<{path: string, label: string, clickable: boolean}>,
 *   placeholders: object,
 * }>}
 */
async function buildCrumbs(localeRoot, ancestorSegments) {
  const [rows, placeholders] = await Promise.all([
    fetchQueryIndex(),
    fetchPlaceholders(localeRoot),
  ]);
  const byPath = new Map(rows.map((row) => [row.path, row]));

  const crumbs = ancestorSegments.map((segment, i) => {
    const path = `${localeRoot}/${ancestorSegments.slice(0, i + 1).join('/')}`;
    if (i === 0) return { path, label: placeholders.home || 'Home', clickable: true };
    const row = byPath.get(path);
    return { path, label: row?.title || humanize(segment), clickable: Boolean(row) };
  });

  return { crumbs, placeholders };
}

export default async function decorate(block) {
  // synchronous (no fetch) so a hidden breadcrumb never paints, avoiding CLS
  const localeRoot = getLocaleRoot();
  const segments = getPagePath()
    .slice(localeRoot.length)
    .split('/')
    .filter(Boolean);
  const ancestorSegments = segments.slice(0, -1);

  if (!ancestorSegments.length) {
    block.style.display = 'none';
    return;
  }

  const { crumbs, placeholders } = await buildCrumbs(localeRoot, ancestorSegments);

  const list = document.createElement('ol');
  list.className = 'breadcrumb-list';

  crumbs.forEach((crumb) => {
    const li = document.createElement('li');
    li.className = 'breadcrumb-item';

    const leadingChevron = document.createElement('span');
    leadingChevron.className = 'breadcrumb-icon breadcrumb-icon-left';
    leadingChevron.setAttribute('aria-hidden', 'true');
    li.append(leadingChevron);

    if (crumb.clickable) {
      const a = document.createElement('a');
      a.href = crumb.path;
      a.textContent = crumb.label;
      li.append(a);
    } else {
      const span = document.createElement('span');
      span.className = 'breadcrumb-placeholder';
      span.textContent = crumb.label;
      li.append(span);
    }

    const trailingChevron = document.createElement('span');
    trailingChevron.className = 'breadcrumb-icon breadcrumb-icon-right';
    trailingChevron.setAttribute('aria-hidden', 'true');
    li.append(trailingChevron);

    list.append(li);
  });

  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', placeholders.breadcrumb || 'Breadcrumb');
  nav.append(list);
  block.replaceChildren(nav);
}
