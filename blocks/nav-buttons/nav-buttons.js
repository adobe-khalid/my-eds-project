import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

function createItem(row) {
  const fields = [...row.children];
  const iconField = fields.find((field) => field.querySelector('img'));
  const linkField = fields.find((field) => field.querySelector('a'));
  const textField = fields.find((field) => field !== iconField && field !== linkField);

  const link = linkField?.querySelector('a');
  const textEl = textField?.querySelector('h2, h3, h4, p');
  const text = (textEl || textField)?.textContent.trim();

  const item = document.createElement(link ? 'a' : 'div');
  item.className = 'nav-buttons-item';
  moveInstrumentation(row, item);
  if (link) moveInstrumentation(link, item);

  if (link) {
    item.href = link.href;
    item.title = link.title || text || '';
    if (row.classList.contains('newtab')) {
      item.target = '_blank';
      item.rel = 'noopener';
    }
  }

  const icon = iconField?.querySelector('img');
  if (icon) {
    const optimizedIcon = createOptimizedPicture(icon.src, icon.alt, false, [{ width: '96' }]).querySelector('img');
    const iconMask = document.createElement('span');
    iconMask.className = 'nav-buttons-icon';
    iconMask.setAttribute('aria-hidden', 'true');
    iconMask.style.setProperty('--nav-buttons-icon-src', `url("${optimizedIcon.src}")`);
    moveInstrumentation(icon, iconMask);
    item.append(iconMask);
  }

  if (textEl) {
    textEl.classList.add('nav-buttons-text');
    item.append(textEl);
  } else if (text) {
    const label = document.createElement('span');
    label.className = 'nav-buttons-text';
    label.textContent = text;
    moveInstrumentation(textField, label);
    item.append(label);
  }

  return item;
}

export default function decorate(block) {
  const items = document.createElement('div');
  items.className = 'nav-buttons-items';
  [...block.children].forEach((row) => items.append(createItem(row)));
  block.replaceChildren(items);
}
