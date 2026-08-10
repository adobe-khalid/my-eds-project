import { moveInstrumentation } from '../../scripts/scripts.js';
import { buildAppDownloads } from '../../scripts/utils/app-store.js';

function parseSelectedStores(field) {
  if (!field) return [];
  const items = [...field.querySelectorAll('li')].map((el) => el.textContent);
  const text = items.length ? items.join(',') : (field.textContent || '');
  return text.split(',').map((value) => value.trim()).filter(Boolean);
}

/**
 * loads and decorates the app store badges row
 * @param {Element} block The app-promo-banner block element
 */
export default function decorate(block) {
  const [titleRow, appDownloadRow] = block.children;

  const innerTitle = titleRow?.querySelector('[data-aue-prop]');
  const heading = innerTitle || titleRow;
  if (innerTitle) moveInstrumentation(titleRow, innerTitle);
  if (heading) heading.classList.add('app-promo-banner-title');

  block.replaceChildren(...(heading ? [heading] : []));

  const selectedStores = parseSelectedStores(appDownloadRow);
  return buildAppDownloads(selectedStores)
    .then((badges) => {
      badges.classList.add('app-promo-banner-badges');
      [...badges.children].forEach((link, i) => {
        link.classList.add('app-promo-banner-badge');
        if (i > 0) {
          const sep = document.createElement('div');
          sep.className = 'app-promo-banner-separator';
          badges.insertBefore(sep, link);
        }
      });
      block.append(badges);
    })
    .catch(() => {});
}
