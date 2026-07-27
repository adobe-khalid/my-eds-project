import { moveInstrumentation } from '../../scripts/scripts.js';

function createButton(row) {
  // link/linkText/linkTitle collapse into a single <a>; "classes" on an item (unlike
  // on a block) renders as its own cell of plain comma-separated text, not a class
  const fields = [...row.children];
  const linkField = fields.find((field) => field.querySelector('a'));
  const classesField = fields.find((field) => field !== linkField);

  const link = linkField?.querySelector('a');
  // always return an element so empty/new items stay selectable in the editor
  const el = link || document.createElement('div');
  el.classList.add('button');

  const classesText = classesField?.textContent.trim();
  if (classesText) {
    classesText.split(',').forEach((c) => {
      const cls = c.trim();
      if (cls) el.classList.add(cls);
    });
  }

  moveInstrumentation(row, el);

  return el;
}

export default function decorate(block) {
  const buttons = [...block.children].map((row) => createButton(row));
  block.replaceChildren(...buttons);
}
