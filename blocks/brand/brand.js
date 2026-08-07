/**
 * Brand is an authorable header block: it decorates itself into a home link
 * (shield + wordmark) via its default export. header.js calls `decorateBrand`
 * directly for placement, but the block also renders correctly on its own.
 */

import { labels } from '../header/header-commons.js';

// wraps shield + wordmark in a home link; source is either the .brand block
// (reference fields) or, pre-migration, two Image components - a reference
// renders as <img> for local media or <a> for an external DAM asset
export function decorateBrand(section) {
  if (!section) return null;
  // idempotent: this block self-decorates (default export) and is then read
  // again directly by header.js for placement - on the second call, section
  // already holds the built brand-link, not the original authored fields
  if (section.classList.contains('brand') && section.querySelector(':scope > .brand-link')) {
    return section;
  }
  const images = [];
  [...section.querySelectorAll('img, a[href]')].forEach((el) => {
    if (images.length >= 2) return;
    if (el.tagName === 'IMG') {
      images.push(el);
    } else if (!el.querySelector('img')) {
      // asset-URL link (external DAM reference) - build an <img> from its href
      const img = document.createElement('img');
      img.src = el.getAttribute('href');
      img.loading = 'lazy';
      images.push(img);
    }
  });
  // accessible name = the block's text-only field (no image/link), if present
  const nameRow = [...section.children]
    .find((row) => row.textContent.trim() && !row.querySelector('img, picture, a'));
  const brandLink = document.createElement('a');
  brandLink.className = 'brand-link';
  brandLink.href = '/';
  // always set - falls back to the "Home" placeholder if no accessible name
  // was authored, so the link is never left without one
  brandLink.setAttribute('aria-label', nameRow ? nameRow.textContent.trim() : labels.home);
  if (images[0]) {
    images[0].className = 'brand-shield';
    // decorative - the aria-label above already carries the link's accessible
    // name, so a redundant/authored asset alt here would be announced twice
    images[0].alt = '';
    brandLink.append(images[0]);
  }
  if (images[1]) {
    images[1].className = 'brand-wordmark';
    images[1].alt = '';
    brandLink.append(images[1]);
  }
  section.className = 'brand';
  section.textContent = '';
  section.append(brandLink);
  return section;
}

export default function decorate(block) {
  decorateBrand(block);
}
