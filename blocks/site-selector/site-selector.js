/**
 * Site Selector is the country-picker's Title, authored once on its own page
 * (e.g. /modals/site-selector) alongside one or more Site Selector Region
 * blocks, and fetched from there by whatever trigger opens the picker (see
 * blocks/site-selector-button and blocks/sign-in).
 */

import {
  isExpanded, setExpanded, nextPopoverId, labels,
  parseSiteSelectorRegion, buildSiteSelectorRegionSection,
} from '../header/header-commons.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { loadCSS } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { isAuthorMode } from '../../scripts/utils/sb-decorators.js';

// the block's own Title row (see _site-selector.json) - keeps its
// data-aue-prop element so real instrumentation can move onto the rendered
// heading
export function parseSiteSelectorTitle(block) {
  const row = block?.children[0];
  return {
    text: row?.textContent.trim() || 'Choose your country or region',
    titleEl: row && (row.querySelector('[data-aue-prop]') || row),
  };
}

// builds a live-filtering search box: typing filters every
// .site-selector-country under `getScope()` by its dataset.name, hiding a
// region's whole .site-selector-region-content section when none of its
// countries match, and showing a "no results" message when nothing does.
// `getScope` is called fresh on every keystroke rather than the matching
// sections/countries being captured once up front - shared by the modal
// panel below (scope = its own just-built regionsWrap) and the inline
// on-page picker (decorate() - scope = the enclosing section, since sibling
// Site Selector Region blocks render independently and may still be
// decorating when this is wired up)
function buildSiteSelectorSearch(getScope, { searchPlaceholder, autofocus = false }) {
  const search = document.createElement('div');
  search.className = 'site-selector-search';
  search.setAttribute('role', 'search');
  // own mask (not header nav's .icon-search) since the modal renders under <main>
  search.innerHTML = '<span class="site-selector-search-icon" aria-hidden="true"></span>';
  const input = document.createElement('input');
  input.type = 'search';
  input.className = 'site-selector-search-input';
  input.placeholder = searchPlaceholder;
  input.setAttribute('aria-label', searchPlaceholder);
  if (autofocus) input.autofocus = true;
  search.append(input);

  const noResults = document.createElement('p');
  noResults.className = 'site-selector-no-results';
  noResults.setAttribute('role', 'status'); // announce the empty-result state
  noResults.hidden = true;
  noResults.textContent = labels.noCountriesMatch;

  input.addEventListener('input', () => {
    const scope = getScope();
    if (!scope) return;
    const query = input.value.trim().toLowerCase();
    let anyVisible = false;
    scope.querySelectorAll('.site-selector-region-content').forEach((section) => {
      let regionVisible = false;
      section.querySelectorAll('.site-selector-country').forEach((countryLi) => {
        const match = !query || countryLi.dataset.name.includes(query);
        countryLi.hidden = !match;
        if (match) regionVisible = true;
      });
      section.hidden = !regionVisible;
      if (regionVisible) anyVisible = true;
    });
    noResults.hidden = anyVisible;
  });

  return { search, noResults };
}

// builds the country-picker panel: a title, a live-filtering search box, and
// one grid of countries per region. `instrument` moves each row's real
// data-aue-* instrumentation onto the built elements instead of cloning it,
// for the inline authoring preview - see decorate()
function buildSiteSelectorPanel(regions, { title, searchPlaceholder, instrument = false }) {
  const panel = document.createElement('div');
  panel.className = 'site-selector-panel';

  const heading = document.createElement('h2');
  heading.className = 'site-selector-title';
  heading.id = nextPopoverId('site-selector-title');
  heading.textContent = title.text;
  if (title.titleEl) moveInstrumentation(title.titleEl, heading);

  const regionsWrap = document.createElement('div');
  regionsWrap.className = 'site-selector-regions';
  regions.filter((region) => region.countries.length).forEach((region) => {
    regionsWrap.append(buildSiteSelectorRegionSection(region, { instrument }));
  });

  // only for the modal/drawer popup, where focusing it on open is expected -
  // the instrumented preview sits inline in the page and must not steal focus
  const { search, noResults } = buildSiteSelectorSearch(() => regionsWrap, {
    searchPlaceholder,
    autofocus: !instrument,
  });

  panel.append(heading, search, regionsWrap, noResults);
  return panel;
}

// loads another page's own Title block plus every sibling Region block
// authored alongside it (e.g. /modals/site-selector). Cached by path since
// multiple triggers may point at the same page - except in author mode,
// where a stale cache would otherwise keep showing pre-edit content until
// this tab is fully reloaded
const siteSelectorContentCache = new Map();
export function loadSiteSelectorContent(path) {
  if (!path) return Promise.resolve(null);
  if (isAuthorMode() || !siteSelectorContentCache.has(path)) {
    siteSelectorContentCache.set(path, (async () => {
      const main = await loadFragment(path);
      // data-block-name, not the block's own class - a class selector could
      // also match a block's own rendered content, not just the block itself
      const titleBlock = main?.querySelector('[data-block-name="site-selector"]');
      if (!titleBlock) return null;
      const regions = [...main.querySelectorAll('[data-block-name="site-selector-region"]')]
        .map(parseSiteSelectorRegion);
      return { regions, title: parseSiteSelectorTitle(titleBlock) };
    })());
  }
  return siteSelectorContentCache.get(path);
}

// opens the country picker via the (lazily imported) modal block.
// site-selector-button opens it as a full-width modal; the SBG Sign In
// variant reuses the same panel as a right-side .header-drawer instead -
// both share this builder, differing only in `modalOptions`. Loads its own
// CSS explicitly since the trigger calling this may be on a page with no
// Site Selector block of its own to load it as a side effect
export async function openCountryPicker(regions, title, modalOptions) {
  const [{ openModal }] = await Promise.all([
    import(`${window.hlx.codeBasePath}/blocks/modal/modal.js`),
    loadCSS(`${window.hlx.codeBasePath}/blocks/site-selector/site-selector.css`),
    loadCSS(`${window.hlx.codeBasePath}/blocks/site-selector-region/site-selector-region.css`),
  ]);
  const panel = buildSiteSelectorPanel(regions, {
    title,
    searchPlaceholder: labels.siteSelectorSearchPlaceholder,
  });
  openModal({
    content: panel,
    attributes: { 'aria-labelledby': panel.querySelector('.site-selector-title').id },
    ...modalOptions,
  });
}

// builds a site/language dropdown: first item is the active option, the rest
// become flyout options. `placeholder` (language selector) renders radio
// inputs that only update the trigger label, not real links - non-functional
// for now. Site selector uses the modal trigger above instead.
export function decorateSelector(list, { placeholder = false } = {}) {
  const selector = document.createElement('div');
  selector.className = placeholder ? 'site-selector language-selector' : 'site-selector';

  const options = [...list.querySelectorAll(':scope > li')];
  const firstLink = options[0]?.querySelector('a');

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'site-selector-trigger';
  setExpanded(trigger, false);
  const label = firstLink ? firstLink.textContent.trim() : list.textContent.trim();
  const icon = placeholder ? 'icon-globe' : 'icon-flag';
  // build with textContent (not innerHTML) so an authored label containing
  // <, >, or & is set as text, never parsed as markup
  const leadingIcon = document.createElement('span');
  leadingIcon.className = `icon-mask ${icon}`;
  const labelSpan = document.createElement('span');
  labelSpan.className = 'site-selector-label';
  labelSpan.textContent = label;
  const trailingIcon = document.createElement('span');
  trailingIcon.className = 'icon-mask icon-arrow-solid-down';
  trigger.append(leadingIcon, labelSpan, trailingIcon);
  selector.append(trigger);

  if (options.length > 1) {
    const optionsList = document.createElement('ul');
    optionsList.className = 'site-selector-options';
    optionsList.id = nextPopoverId('site-selector-options');
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-controls', optionsList.id);
    options.forEach((li, i) => {
      const a = li.querySelector('a') || li;
      const clone = document.createElement('li');
      if (placeholder) {
        const optionId = `language-option-${i}`;
        const radioLabel = document.createElement('label');
        radioLabel.className = 'language-option';
        radioLabel.htmlFor = optionId;
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'language';
        radio.id = optionId;
        radio.checked = i === 0;
        radioLabel.append(radio, document.createTextNode(a.textContent.trim()));
        radioLabel.addEventListener('click', () => {
          trigger.querySelector('.site-selector-label').textContent = a.textContent.trim();
        });
        clone.append(radioLabel);
      } else {
        const link = document.createElement('a');
        link.href = a.href || '#';
        link.textContent = a.textContent.trim();
        clone.append(link);
      }
      optionsList.append(clone);
    });
    selector.append(optionsList);
    trigger.addEventListener('click', () => setExpanded(trigger, !isExpanded(trigger)));
  } else {
    trigger.disabled = true;
  }

  return selector;
}

// this page is visited directly (as well as fetched as a fragment - see
// loadSiteSelectorContent), so it renders a live heading + search box; each
// sibling Region block already renders its own section independently (see
// blocks/site-selector-region), so rebuilding those here would just
// duplicate them on the page - the search box's scope is the enclosing
// section so it can filter countries in those sibling sections instead
export default function decorate(block) {
  const { text, titleEl } = parseSiteSelectorTitle(block);
  const rows = [...block.children];
  const heading = document.createElement('h2');
  heading.className = 'site-selector-title';
  heading.textContent = text;
  if (titleEl) moveInstrumentation(titleEl, heading);
  // replaceChildren would discard the row's data-aue-resource - its real
  // instrumentation was already relocated onto the heading above, so hiding
  // (not removing) the now-redundant row loses nothing editable
  rows.forEach((row) => { row.hidden = true; });
  // each block (this one and every sibling Region) renders inside its own
  // '{blockname}-wrapper' div - .section is their nearest shared ancestor
  const { search, noResults } = buildSiteSelectorSearch(() => block.closest('.section'), {
    searchPlaceholder: labels.siteSelectorSearchPlaceholder,
  });
  block.append(heading, search, noResults);
}
