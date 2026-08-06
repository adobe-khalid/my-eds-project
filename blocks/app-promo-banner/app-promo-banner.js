import { moveInstrumentation } from '../../scripts/scripts.js';

/**
 * loads and decorates the app store badges row
 * @param {Element} block The app-promo-banner block element
 */
export default function decorate(block) {
  const [titleRow, ...itemRows] = block.children;

  const innerTitle = titleRow?.querySelector('[data-aue-prop]');
  const heading = innerTitle || titleRow;
  if (innerTitle) moveInstrumentation(titleRow, innerTitle);
  if (heading) heading.classList.add('app-promo-banner-title');

  const badges = document.createElement('div');
  badges.className = 'app-promo-banner-badges';

  itemRows.forEach((row) => {
    const link = row?.querySelector('a');
    if (!link) return;
    moveInstrumentation(row, link);

    const img = row?.querySelector('img');
    if (img) {
      const alt = row?.querySelector('p:nth-of-type(2)')?.textContent.trim();
      if (alt) img.alt = alt;
      link.textContent = '';
      link.append(img);
    }

    const target = row?.querySelector('p:last-child')?.textContent.trim();
    if (target) link.setAttribute('target', target);

    link.className = 'app-promo-banner-badge';
    if (badges.children.length > 0) {
      const sep = document.createElement('div');
      sep.className = 'app-promo-banner-separator';
      badges.append(sep);
    }

    badges.append(link);
  });

  block.replaceChildren(...(heading ? [heading] : []), badges);
}
