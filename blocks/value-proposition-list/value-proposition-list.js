import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

function createItem(row) {
  const li = document.createElement('li');
  li.className = 'value-proposition-list-item';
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

export default function decorate(block) {
  const [titleRow, ...itemRows] = block.children;

  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    moveInstrumentation(titleRow, heading);
    heading.classList.add('value-proposition-list-title', 'type-module-title');
  }

  const ul = document.createElement('ul');
  ul.className = 'value-proposition-list-items';
  itemRows.forEach((row) => ul.append(createItem(row)));

  block.replaceChildren(...(heading ? [heading] : []), ul);
}
