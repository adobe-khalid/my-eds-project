import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const [titleRow, descriptionRow, linkRow] = block.children;
  const elements = [];

  const title = titleRow?.querySelector('p, h1, h2, h3, h4, h5, h6');
  if (title) {
    moveInstrumentation(titleRow, title);
    title.classList.add('ctas-title');
    if (block.classList.contains('text-center')) {
      title.classList.add('type-module-subtitle');
    } else {
      title.classList.add('type-module-title');
    }
    elements.push(title);
  }

  const description = descriptionRow?.querySelector(':scope > div > div') || descriptionRow?.querySelector(':scope > div');
  if (description) {
    moveInstrumentation(descriptionRow, description);
    description.classList.add('ctas-description', 'type-body');
    elements.push(description);
  }

  const linkCell = linkRow?.querySelector(':scope > div');
  const link = linkCell?.querySelector('a');
  const [, targetP, linkStyleP, buttonSizeP] = linkCell ? [...linkCell.querySelectorAll('p')] : [];
  const target = targetP?.textContent.trim();
  const linkStyle = linkStyleP?.textContent.trim();
  const buttonSize = buttonSizeP.textContent.trim();
  if (linkStyle === 'link') {
    block.classList.add('button-link');
    title.classList.add('type-module-subtitle');
    title.classList.remove('type-module-title');
  }

  if (link) {
    moveInstrumentation(linkRow, link);
    link.classList.add('button', linkStyle || 'primary', buttonSize);
    if (target === '_blank') {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    elements.push(link);
  }

  block.replaceChildren(...elements);
}
