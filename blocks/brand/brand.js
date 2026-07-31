/**
 * Brand is an authorable header block: it decorates itself into a home link
 * (shield + wordmark) via its default export, per the standard EDS block
 * contract. It's normally authored in the nav fragment (Universal Editor),
 * where blocks/header/header.js additionally calls the named `decorateBrand`
 * export directly to place the result in its own layout position - but the
 * block also renders correctly if authored/previewed on its own.
 */

// decorates the brand into a single home link wrapping shield + wordmark;
// source is either the .brand block (reference fields) or, pre-migration,
// two authored Image components - a reference renders as <img> for local
// media but as <a> to the asset for external DAM assets, so both are handled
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
      img.alt = '';
      images.push(img);
    }
  });
  // accessible name = the block's text-only field (no image/link), if present
  const nameRow = [...section.children]
    .find((row) => row.textContent.trim() && !row.querySelector('img, picture, a'));
  const brandLink = document.createElement('a');
  brandLink.className = 'brand-link';
  brandLink.href = '/';
  if (nameRow) brandLink.setAttribute('aria-label', nameRow.textContent.trim());
  if (images[0]) {
    images[0].className = 'brand-shield';
    brandLink.append(images[0]);
  }
  if (images[1]) {
    images[1].className = 'brand-wordmark';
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
