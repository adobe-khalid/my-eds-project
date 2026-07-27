import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

function createItem(row) {
  const fields = [...row.children];
  const [titleField, descriptionField] = fields.slice(-2);
  const leadingFields = fields.slice(0, -2);
  const imageField = leadingFields.find((field) => field.querySelector('img'));
  const linkField = leadingFields.find((field) => field.querySelector('a'));

  const link = linkField?.querySelector('a');
  const item = document.createElement(link ? 'a' : 'div');
  item.className = 'buttons-horizontal-item';
  moveInstrumentation(row, item);
  if (link) moveInstrumentation(link, item);

  const titleP = titleField?.querySelector('p');
  if (link) {
    item.href = link.href;
    item.title = link.title || titleP?.textContent.trim() || '';
  }

  const image = imageField?.querySelector('img');
  if (image) {
    const picture = createOptimizedPicture(image.src, image.alt, false, [{ width: '750' }]);
    moveInstrumentation(image, picture.querySelector('img'));
    picture.className = 'buttons-horizontal-image';
    item.append(picture);
  }

  const descriptionP = descriptionField?.querySelector('p');
  const content = document.createElement('div');
  content.className = 'buttons-horizontal-item-content';
  if (titleP) {
    titleP.classList.add('buttons-horizontal-item-title', 'type-module-subtitle');
    content.append(titleP);
  }

  if (descriptionP) {
    descriptionP.classList.add('buttons-horizontal-item-description', 'type-body');
    content.append(descriptionP);
  }

  if (content.children.length) item.append(content);

  return item;
}

export default function decorate(block) {
  const [titleRow, descriptionRow, ...itemRows] = block.children;
  const intro = document.createElement('div');
  intro.className = 'buttons-horizontal-intro';

  const itemData = itemRows.map((row) => createItem(row));

  const heading = titleRow?.querySelector('h2, h3, h4');
  if (heading) {
    heading.classList.add('buttons-horizontal-title', 'type-module-title');
    intro.append(heading);
  }

  const descriptionP = descriptionRow?.querySelector('p');
  if (descriptionP) {
    descriptionP.classList.add('buttons-horizontal-description', 'type-body');
    intro.append(descriptionP);
  }

  const items = document.createElement('div');
  items.className = 'buttons-horizontal-items';
  itemData.forEach((item) => items.append(item));

  block.replaceChildren(...(intro.children.length ? [intro] : []), items);
}
