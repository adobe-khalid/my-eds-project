/**
 * Search is an authorable header block: it decorates itself (default export)
 * into a toggle + expanding search bar. header.js calls `decorateSearch`
 * directly for placement, but the block also renders correctly on its own.
 */

import {
  isExpanded, setExpanded, nextPopoverId, labels,
} from '../header/header-commons.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';

// self-decorates, then is read again by header.js for placement - cache per
// block so the second call doesn't re-read block.children, now including
// the appended widget from the first call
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
  if (!built) return;
  // built is a fresh widget derived from the authored field values, not the
  // original elements. Keep the fields in the DOM always; only hide them
  // outside authoring, so authors can still see/edit them directly
  if (!isAuthorEditMode()) {
    [...block.children].forEach((child) => { child.hidden = true; });
  }
  block.append(built);
}
