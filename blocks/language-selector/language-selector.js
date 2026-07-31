/**
 * Language Selector is an authorable header block: it decorates itself
 * (default export) into a dropdown, per the standard EDS block contract. It's
 * normally authored in the nav fragment (Universal Editor), where
 * blocks/header/header.js additionally calls the named `buildLanguageSelector`
 * export directly to place the result in its own layout position (only for
 * the language-selector header variant) - but the block also renders
 * correctly if authored/previewed on its own. Renders as a dropdown reusing
 * the site-selector's trigger/options markup and styles (see
 * blocks/site-selector).
 */

import { readBlockItems } from '../header/header-commons.js';
import { decorateSelector } from '../site-selector/site-selector.js';

// converts an authored language-selector block into the <ul> of options
// decorateSelector expects (first item = active)
function blockItemsToList(block) {
  const list = document.createElement('ul');
  readBlockItems(block, ['label']).forEach(({ fields, link, item }) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.textContent = fields.label || item.textContent.trim();
    a.href = link?.href || '#';
    li.append(a);
    list.append(li);
  });
  return list;
}

// builds the language selector dropdown from the authored block, or returns
// null when the block has no items so the header can skip appending it
export function buildLanguageSelector(block) {
  const list = blockItemsToList(block);
  if (!list.children.length) return null;
  return decorateSelector(list, { placeholder: true });
}

export default function decorate(block) {
  const built = buildLanguageSelector(block);
  if (built) block.replaceChildren(built);
}
