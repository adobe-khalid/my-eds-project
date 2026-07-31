/**
 * Site Selector is an authorable header block: it decorates itself (default
 * export) into a country trigger, per the standard EDS block contract.
 * header.js calls `parseSiteSelector`/`buildSiteSelectorTrigger` directly for
 * placement, but the block also renders correctly on its own. Also owns the
 * country-picker panel/modal, reused by the SBG Sign In "country selector"
 * variant via `openCountryPicker`.
 */

import {
  isExpanded, setExpanded, nextPopoverId, readBlockItems, labels,
} from '../header/header-commons.js';

// normalizes a reference (asset) field cell into an <img> - local media
// renders as an <img>, an external DAM asset as an <a> to the asset URL
function flagImage(cell) {
  if (!cell) return null;
  const img = cell.querySelector('img');
  if (img) return img;
  const asset = cell.querySelector('a[href]');
  if (!asset) return null;
  const built = document.createElement('img');
  built.src = asset.getAttribute('href');
  built.loading = 'lazy';
  built.alt = '';
  return built;
}

// trigger/picker only clone this flag <img> for a decorative render - strip
// any data-aue-*/data-richtext-* so Universal Editor doesn't see the same
// resource twice (the real one stays in its original, hidden row)
function cloneFlag(img) {
  const clone = img.cloneNode(true);
  [...clone.attributes].forEach(({ nodeName }) => {
    if (nodeName.startsWith('data-aue-') || nodeName.startsWith('data-richtext-')) clone.removeAttribute(nodeName);
  });
  return clone;
}

// parses the authored site-selector block into the country picker's data.
// The markup doesn't carry the component type, so a "Region" heading (text
// only) and a "Country" (link and/or flag) are told apart structurally, and
// each country attaches to the most recent region
export function parseSiteSelector(block) {
  const regions = [];
  let current = null;
  readBlockItems(block, ['label', 'flag', 'link']).forEach(({ fields, cells, item }) => {
    if (!item.querySelector('a, img, picture')) {
      current = { name: fields.label, countries: [] };
      regions.push(current);
      return;
    }
    if (!current) {
      current = { name: '', countries: [] };
      regions.push(current);
    }
    current.countries.push({
      label: fields.label,
      href: cells.link?.querySelector('a')?.getAttribute('href') || '#',
      flag: flagImage(cells.flag),
    });
  });
  return regions;
}

// builds the country-picker panel: a title, a live-filtering search box, and
// one grid of countries per region - typing filters by name and hides
// regions that end up empty, showing a status message when nothing matches
function buildSiteSelectorPanel(regions, { title, searchPlaceholder }) {
  const panel = document.createElement('div');
  panel.className = 'site-selector-panel';

  const heading = document.createElement('h2');
  heading.className = 'site-selector-title';
  heading.id = nextPopoverId('site-selector-title');
  heading.textContent = title;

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
  input.autofocus = true;
  search.append(input);

  const regionsWrap = document.createElement('div');
  regionsWrap.className = 'site-selector-regions';
  regions.forEach((region) => {
    if (!region.countries.length) return;
    const section = document.createElement('section');
    section.className = 'site-selector-region';
    if (region.name) {
      const regionTitle = document.createElement('h3');
      regionTitle.className = 'site-selector-region-title';
      regionTitle.textContent = region.name;
      section.append(regionTitle);
    }
    const list = document.createElement('ul');
    list.className = 'site-selector-countries';
    region.countries.forEach((country) => {
      const li = document.createElement('li');
      li.className = 'site-selector-country';
      li.dataset.name = country.label.toLowerCase();
      const link = document.createElement('a');
      link.className = 'site-selector-country-link';
      link.href = country.href;
      link.target = '_blank';
      link.rel = 'noopener';
      if (country.flag) {
        const flag = cloneFlag(country.flag);
        flag.className = 'site-selector-flag';
        flag.alt = ''; // decorative - the country name text is the link's label
        link.append(flag);
      }
      const name = document.createElement('span');
      name.className = 'site-selector-country-name';
      name.textContent = country.label;
      link.append(name);
      li.append(link);
      list.append(li);
    });
    section.append(list);
    regionsWrap.append(section);
  });

  const noResults = document.createElement('p');
  noResults.className = 'site-selector-no-results';
  noResults.setAttribute('role', 'status'); // announce the empty-result state
  noResults.hidden = true;
  noResults.textContent = labels.noCountriesMatch;

  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    let anyVisible = false;
    regionsWrap.querySelectorAll('.site-selector-region').forEach((regionEl) => {
      let regionVisible = false;
      regionEl.querySelectorAll('.site-selector-country').forEach((countryLi) => {
        const match = !query || countryLi.dataset.name.includes(query);
        countryLi.hidden = !match;
        if (match) regionVisible = true;
      });
      regionEl.hidden = !regionVisible;
      if (regionVisible) anyVisible = true;
    });
    noResults.hidden = anyVisible;
  });

  panel.append(heading, search, regionsWrap, noResults);
  return panel;
}

// opens the country picker via the (lazily imported) modal block. Site
// Selector opens it as a full-width modal; the SBG Sign In "country
// selector" variant reuses the same panel as a right-side .header-drawer -
// both share this builder, differing only in `modalOptions`.
export async function openCountryPicker(regions, modalOptions) {
  const { openModal } = await import(`${window.hlx.codeBasePath}/blocks/modal/modal.js`);
  const panel = buildSiteSelectorPanel(regions, {
    title: labels.siteSelectorTitle,
    searchPlaceholder: labels.siteSelectorSearchPlaceholder,
  });
  openModal({
    content: panel,
    attributes: { 'aria-labelledby': panel.querySelector('.site-selector-title').id },
    ...modalOptions,
  });
}

// builds the header's site-selector trigger showing the current (first
// authored) country's flag + name, opening the country-picker modal on click
export function buildSiteSelectorTrigger(regions) {
  const [current] = regions.flatMap((region) => region.countries);
  if (!current) return null;

  const selector = document.createElement('div');
  selector.className = 'site-selector';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'site-selector-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');
  if (current.flag) {
    const flag = cloneFlag(current.flag);
    flag.className = 'site-selector-flag';
    flag.alt = ''; // decorative - the country name text labels the trigger
    trigger.append(flag);
  } else {
    // full-color icon (gradients), so it renders as a real <img> rather than
    // through .icon-mask (which flattens to a single currentcolor)
    const worldIcon = document.createElement('img');
    worldIcon.src = '/icons/flag-world.svg';
    worldIcon.loading = 'lazy';
    worldIcon.className = 'site-selector-flag';
    worldIcon.alt = ''; // decorative - the country name text labels the trigger
    trigger.append(worldIcon);
  }
  const label = document.createElement('span');
  label.className = 'site-selector-label';
  label.textContent = current.label;
  const chevron = document.createElement('span');
  chevron.className = 'icon-mask icon-arrow-solid-down';
  chevron.setAttribute('aria-hidden', 'true');
  trigger.append(label, chevron);
  trigger.addEventListener('click', () => openCountryPicker(regions, {
    direction: 'top',
    size: 'full-width',
    classes: ['site-selector-modal'],
  }));
  selector.append(trigger);
  return selector;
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

export default function decorate(block) {
  const regions = parseSiteSelector(block);
  const built = buildSiteSelectorTrigger(regions);
  if (!built) return;
  // many authored region/country rows collapse into this one trigger, so
  // there's no 1:1 element to moveInstrumentation() onto - instead of
  // replaceChildren (which would discard every row's data-aue-resource and
  // make Universal Editor lose track of them entirely, the "region and
  // country both disappear" symptom), keep the authored rows in the DOM,
  // just visually hidden, so they stay selectable/editable/reorderable
  [...block.children].forEach((child) => { child.hidden = true; });
  block.append(built);
}
