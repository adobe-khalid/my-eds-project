import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const [titleRow, ...itemRows] = block.children;

  const title = document.createElement('p');
  title.className = 'footer-links-title';
  title.textContent = titleRow.textContent.trim();
  moveInstrumentation(titleRow, title);

  const list = document.createElement('ul');
  list.className = 'footer-links-items';
  itemRows.forEach((item) => {
    const link = item.querySelector('a');
    const target = item.querySelector('p:last-child')?.textContent.trim();
    link.setAttribute('target', target);
    link.classList.add('cta-link');
    const li = document.createElement('li');
    li.append(link);
    moveInstrumentation(item, li);
    list.append(li);
  });

  block.replaceChildren(title, list);
}
