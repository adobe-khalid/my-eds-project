import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { isTablet, TABLET_MEDIA_QUERY } from '../../scripts/utils/sb-decorators.js';

function createItem(row) {
  const li = document.createElement('li');
  li.className = 'value-proposition-list-item';
  moveInstrumentation(row, li);

  const [titleDiv, summaryDiv, imageDiv, imageAltDiv] = row.children;

  const heading = titleDiv?.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (heading) {
    moveInstrumentation(titleDiv, heading);
    heading.classList.add('value-proposition-list-item-title', 'type-module-subtitle');
    li.append(heading);
  }

  // summary is a richtext field - it may hold several paragraphs, lists,
  // etc., so the whole cell is used as-is (not just its first <p>) to keep
  // every authored element rendered and inline-editable
  if (summaryDiv?.textContent.trim()) {
    summaryDiv.classList.add('value-proposition-list-item-summary', 'type-body');
    li.append(summaryDiv);
  }

  const image = imageDiv?.querySelector('img');
  if (image) {
    const imageAlt = imageAltDiv?.querySelector('p')?.textContent.trim();
    if (imageAlt) image.alt = imageAlt;
    const div = document.createElement('div');
    div.className = 'value-proposition-list-item-image-container';
    const picture = createOptimizedPicture(image.src, image.alt, false, [{ width: '750' }]);
    moveInstrumentation(image, picture.querySelector('img'));
    div.append(picture);
    picture.className = 'value-proposition-list-item-image';
    li.append(div);
  }

  return li;
}

// mobile and desktop alternate colorway per item (odd = neutral, even =
// accent); tablet instead pairs them up (white, blue, blue, white, ...), so
// this re-applies whenever the viewport crosses in or out of that range
function applyColorways(items) {
  const tablet = isTablet();
  items.forEach((item, i) => {
    const position = i + 1;
    const neutral = tablet ? [1, 0].includes(position % 4) : position % 2 === 1;
    item.classList.remove('colorway-neutral', 'colorway-accent-1');
    item.classList.add(neutral ? 'colorway-neutral' : 'colorway-accent-1');
  });
}

function decorateCarouselDots(scroller, items, dotsList) {
  const dots = items.map((item, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'value-proposition-list-dot';
    dot.setAttribute('aria-label', `${'Go to slide'} ${i + 1}`);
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

  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (heading) {
    moveInstrumentation(titleRow, heading);
    heading.classList.add('value-proposition-list-title', 'type-module-title');
  }

  const ul = document.createElement('ul');
  ul.className = 'value-proposition-list-items';
  const items = itemRows.map((row) => createItem(row));
  items.forEach((item) => ul.append(item));

  const dotsList = document.createElement('div');
  dotsList.className = 'value-proposition-list-dots';

  block.replaceChildren(...(heading ? [heading] : []), ul, dotsList);
  decorateCarouselDots(ul, items, dotsList);

  applyColorways(items);
  window.matchMedia(TABLET_MEDIA_QUERY).addEventListener('change', () => applyColorways(items));
}
