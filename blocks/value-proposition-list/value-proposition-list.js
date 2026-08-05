import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';

function createItem(row, index) {
  const li = document.createElement('li');
  li.className = 'value-proposition-list-item';
  li.classList.add(index % 2 === 0 ? 'colorway-neutral' : 'colorway-primary');
  moveInstrumentation(row, li);

  const [titleDiv, summaryDiv, imageDiv] = row.children;

  const heading = titleDiv?.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    moveInstrumentation(titleDiv, heading);
    heading.classList.add('value-proposition-list-item-title', 'type-module-subtitle');
    li.append(heading);
  }

  const summary = summaryDiv?.querySelector('p');
  if (summary) {
    moveInstrumentation(summaryDiv, summary);
    summary.classList.add('value-proposition-list-item-summary', 'type-body');
    li.append(summary);
  }

  const image = imageDiv?.querySelector('img');
  if (image) {
    const picture = createOptimizedPicture(image.src, image.alt, false, [{ width: '750' }]);
    moveInstrumentation(image, picture.querySelector('img'));
    picture.className = 'value-proposition-list-item-image';
    li.append(picture);
  }

  return li;
}

/**
 * Builds the mobile carousel's pagination dots and keeps them in sync with
 * the current scroll-snapped item via IntersectionObserver. Harmless at
 * tablet/desktop, where the dots are hidden and the items list isn't
 * scrollable, so every item stays "active" at once.
 */
function decorateCarouselDots(scroller, items, dotsList, placeholders) {
  const dots = items.map((item, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'value-proposition-list-dot';
    dot.setAttribute('aria-label', `${placeholders.goToSlide || 'Go to slide'} ${i + 1}`);
    dot.addEventListener('click', () => {
      item.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    });
    dotsList.append(dot);
    return dot;
  });

  if (!dots.length) return;
  dots[0].setAttribute('aria-current', 'true');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const i = items.indexOf(entry.target);
      if (i === -1) return;
      if (entry.isIntersecting) dots[i].setAttribute('aria-current', 'true');
      else dots[i].removeAttribute('aria-current');
    });
  }, { root: scroller, threshold: 0.6 });

  items.forEach((item) => observer.observe(item));
}

export default function decorate(block) {
  const [titleRow, ...itemRows] = block.children;

  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    moveInstrumentation(titleRow, heading);
    heading.classList.add('value-proposition-list-title', 'type-module-title');
  }

  const ul = document.createElement('ul');
  ul.className = 'value-proposition-list-items';
  const items = itemRows.map((row, i) => createItem(row, i));
  items.forEach((item) => ul.append(item));

  const dotsList = document.createElement('div');
  dotsList.className = 'value-proposition-list-dots';

  block.replaceChildren(...(heading ? [heading] : []), ul, dotsList);

  return fetchPlaceholders().then((placeholders) => {
    decorateCarouselDots(ul, items, dotsList, placeholders);
  });
}
