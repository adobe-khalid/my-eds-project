import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const [titleEl, ...items] = block.children;
  const links = document.createElement('ul');
  items.forEach((item) => {
    const link = item.querySelector('a');
    const target = item.querySelector('p:last-child')?.textContent.trim();
    link.setAttribute('target', target);
    link.classList.add('cta-link');
    const li = document.createElement('li');
    li.append(link);
    moveInstrumentation(item, li);
    links.append(li);
  });
  block.innerHTML = `
  <div class= "footer-links-title">${titleEl.innerHTML}</div>
  <div class= "footer-links-items">${links.outerHTML}</div>
  `;
}
