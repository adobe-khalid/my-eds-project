/**
 * Language Selector is an authorable header block: it decorates itself
 * (default export) into a dropdown, reusing site-selector's trigger/options
 * markup and styles. header.js calls `buildLanguageSelector` directly for
 * placement (language-selector header variant only), but the block also
 * renders correctly on its own.
 */

import { readBlockItems } from '../header/header-commons.js';
import { decorateSelector } from '../site-selector/site-selector.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';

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
  if (!built) return;
  // the dropdown collapses every authored language-selector-item into one
  // trigger - replaceChildren would discard each item's data-aue-resource.
  // Keep the items in the DOM always; only hide them outside authoring, so
  // authors can still see/edit every item directly below the trigger
  if (!isAuthorEditMode()) {
    [...block.children].forEach((child) => { child.hidden = true; });
  }
  block.append(built);
}
