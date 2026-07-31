import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { getLocaleRoot } from '../../scripts/utils/sb-decorators.js';

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  // load footer as fragment
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta ? new URL(footerMeta, window.location).pathname : `${getLocaleRoot()}/footer`;
  const fragment = await loadFragment(footerPath);

  // gracefully degrade if the footer fragment is missing (e.g. not yet
  // published) rather than throwing on a null fragment
  if (!fragment) {
    // eslint-disable-next-line no-console
    console.warn(`footer: fragment not found at ${footerPath}`);
    return;
  }

  // decorate footer DOM
  block.textContent = '';
  const footer = document.createElement('div');
  while (fragment.firstElementChild) footer.append(fragment.firstElementChild);

  block.append(footer);
}
