import { moveInstrumentation } from '../../scripts/scripts.js';

export default function decorate(block) {
  const [titleRow, descriptionRow] = block.children;

  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) heading.classList.add('page-title-headline');

  const description = descriptionRow?.querySelector(':scope > div > div') || descriptionRow?.querySelector(':scope > div');
  if (description) {
    moveInstrumentation(descriptionRow, description);
    description.classList.add('page-title-description');
    /* Add entrance style class if the block has the 'page-title-entrance' class */
    if (block.classList.contains('page-title-entrance')) description.classList.add('type-entrance');
  }

  block.replaceChildren(...[heading, description].filter(Boolean));
}
