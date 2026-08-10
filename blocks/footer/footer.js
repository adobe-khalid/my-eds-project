import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { getLocaleRoot, isLocalhost, isAuthorMode } from '../../scripts/utils/sb-decorators.js';
import loadEdgeFragment from '../../scripts/utils/load-edge-fragment.js';

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  // load footer as fragment, served via an edge function/CDN route - except
  // on localhost, where that edge function isn't reachable, so fall back to
  // the regular content-tree fragment loader there
  const footerMeta = getMetadata('footer');
  const isLocal = isLocalhost() || isAuthorMode();
  const footerPath = isLocal ? `${getLocaleRoot()}/footer` : footerMeta;
  const fragment = await (isLocal ? loadFragment(footerPath) : loadEdgeFragment(footerPath));

  // gracefully degrade if the footer fragment is missing (e.g. not yet
  // published) rather than throwing on a null fragment
  if (!fragment) {
    // eslint-disable-next-line no-console
    console.warn(`footer: fragment not found at ${footerPath}`);
    return;
  }

  // decorate footer DOM
  const sections = [...fragment.children];
  sections.forEach((section) => section.classList.add('footer-container'));

  const secondSection = sections[1];
  if (secondSection) {
    const wrapper = document.createElement('div');
    wrapper.className = 'footer-links-content';
    wrapper.append(...secondSection.childNodes);
    secondSection.append(wrapper);
  }

  sections.at(-1)?.classList.add('legal-line');

  block.replaceChildren(...sections);
}
