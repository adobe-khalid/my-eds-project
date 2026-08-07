// eslint-disable-next-line import/no-cycle
import { decorateMain } from '../scripts.js';
import { loadSections } from '../aem.js';

/**
 * Loads a fragment served by an edge function/CDN route rather than
 * directly from the content tree, sending the current page's origin as the
 * Referer header. Unlike fragment.js's loadFragment(), the response is
 * already pre-built plain HTML, so this fetches `path` as-is (no
 * `.plain.html` suffixing).
 *
 * A script can't set the Referer header directly (fetch forbids it), so this
 * relies on the `referrer`/`referrerPolicy` fetch options instead - `origin`
 * sends just the scheme+hostname, never omitted regardless of the page's own
 * referrer-policy meta tag.
 * @param {string} path Path (or absolute URL) to the edge fragment
 * @returns {Promise<HTMLElement|null>} The root element of the fragment
 */
export default async function loadEdgeFragment(path) {
  if (!path) return null;
  const resp = await fetch(path, {
    referrer: window.location.origin,
    referrerPolicy: 'origin',
  });
  if (!resp.ok) return null;

  const main = document.createElement('main');
  main.innerHTML = await resp.text();

  decorateMain(main);
  await loadSections(main);
  return main;
}
