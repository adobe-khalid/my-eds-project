/**
 * Search is an authorable header block: it decorates itself (default export)
 * into a toggle + expanding search bar, per the standard EDS block contract.
 * It's normally authored in the nav fragment (Universal Editor), where
 * blocks/header/header.js additionally calls the named `decorateSearch`
 * export directly to place the result in its own layout position - but the
 * block also renders correctly if authored/previewed on its own.
 */

import {
  isExpanded, setExpanded, nextPopoverId, labels,
} from '../header/header-commons.js';

// this block self-decorates (default export) and is then read again directly
// by header.js for placement - cache the parsed authored fields per block
// element so the second call doesn't re-read block.children, which the first
// call has by then already replaced with the rendered toggle + form
const parsedCache = new WeakMap();
function parseSearchBlock(block) {
  if (parsedCache.has(block)) return parsedCache.get(block);
  const action = block.querySelector('a')?.getAttribute('href') || '';
  const labelRow = [...block.children]
    .find((row) => row.textContent.trim() && !row.querySelector('a'));
  const label = labelRow?.textContent.trim() || labels.search;
  const parsed = { action, label };
  parsedCache.set(block, parsed);
  return parsed;
}

// builds the search toggle + expanding search bar; submitting navigates to
// `<action>?q=<query>` where action is the authored results-page URL
export function decorateSearch(block) {
  if (!block) return null;
  const { action, label } = parseSearchBlock(block);

  const searchWrapper = document.createElement('div');
  searchWrapper.className = 'search';
  const formId = nextPopoverId('search-form');

  const searchButton = document.createElement('button');
  searchButton.type = 'button';
  searchButton.className = 'search-toggle';
  searchButton.setAttribute('aria-label', label);
  setExpanded(searchButton, false);
  searchButton.setAttribute('aria-controls', formId);
  searchButton.innerHTML = '<span class="icon-mask icon-search"></span><span class="search-label"></span>';
  searchButton.querySelector('.search-label').textContent = label;

  const searchForm = document.createElement('form');
  searchForm.className = 'search-form';
  searchForm.id = formId;
  searchForm.setAttribute('role', 'search');
  searchForm.innerHTML = `
    <input type="search" name="q" class="search-input">
    <button type="button" class="search-close">
      <span class="icon-mask icon-close"></span>
    </button>`;
  const input = searchForm.querySelector('input');
  input.setAttribute('placeholder', label);
  input.setAttribute('aria-label', label);
  searchForm.querySelector('.search-close').setAttribute('aria-label', labels.closeSearch);

  searchButton.addEventListener('click', () => {
    const open = !isExpanded(searchButton);
    setExpanded(searchButton, open);
    searchWrapper.classList.toggle('search-active', open);
    if (open) input.focus();
  });
  searchForm.querySelector('.search-close').addEventListener('click', () => {
    setExpanded(searchButton, false);
    searchWrapper.classList.remove('search-active');
    searchButton.focus();
  });
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query || !action) return;
    const url = new URL(action, window.location.origin);
    url.searchParams.set('q', query);
    window.location.assign(url.href);
  });

  searchWrapper.append(searchButton, searchForm);
  return searchWrapper;
}

export default function decorate(block) {
  const built = decorateSearch(block);
  if (built) block.replaceChildren(built);
}
