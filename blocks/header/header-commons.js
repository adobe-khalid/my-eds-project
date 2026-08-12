/*
 * Shared primitives for header.js and the authorable header blocks it places
 * (brand, search, site-selector, site-selector-button, language-selector,
 * sign-in, resume-application). Keeping these here lets those blocks import
 * them without importing each other (circular imports).
 */

import { moveInstrumentation } from '../../scripts/scripts.js';

// single source of truth for the aria-expanded string <-> boolean conversion
export function isExpanded(el) {
  return el.getAttribute('aria-expanded') === 'true';
}

export function setExpanded(el, expanded) {
  el.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

// document-unique id generator for wiring a trigger's `aria-controls` to the
// panel it discloses (screen readers need an idref to the controlled region)
let popoverSeq = 0;
export function nextPopoverId(prefix) {
  popoverSeq += 1;
  return `${prefix}-${popoverSeq}`;
}

// normalizes a reference (asset) field cell into an <img> - local media
// renders as an <img>, an external DAM asset as an <a> to the asset URL.
// Shared by site-selector (country flags) and site-selector-button (its own
// trigger icon)
export function flagImage(cell) {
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

// trigger/picker only clone a flag <img> for a decorative render - strips
// any data-aue-*/data-richtext-* so Universal Editor doesn't see the same
// resource twice (the real one stays in its original, hidden row)
export function cloneFlag(img) {
  const clone = img.cloneNode(true);
  [...clone.attributes].forEach(({ nodeName }) => {
    if (nodeName.startsWith('data-aue-') || nodeName.startsWith('data-richtext-')) clone.removeAttribute(nodeName);
  });
  return clone;
}

// appends a <span> text label plus an optional trailing icon <span> using
// textContent, so an authored title containing <, >, or & is set as text and
// never parsed as markup (unlike interpolating it into innerHTML)
export function appendLabelWithIcon(el, text, iconClass) {
  const label = document.createElement('span');
  label.textContent = text;
  el.append(label);
  if (iconClass) {
    const icon = document.createElement('span');
    icon.className = `icon-mask ${iconClass}`;
    icon.setAttribute('aria-hidden', 'true');
    el.append(icon);
  }
}

// user-facing header strings, resolved from placeholders.json in decorate()
// (via resolveLabels) with English fallbacks (see CLAUDE.md: no hardcoded
// user-facing text). Module-level is safe since the header is a single
// site-wide instance and every importer shares this one object.
export const labels = {
  openNav: 'Open navigation',
  closeNav: 'Close navigation',
  primaryNav: 'Primary navigation',
  home: 'Home',
  noCountriesMatch: 'No countries match your search.',
  closeSearch: 'Close search',
  closeMenu: 'Close menu',
  search: 'Search',
  siteSelectorSearchPlaceholder: 'Start typing the country name',
  opensInNewWindow: 'Opens in a new window',
  // the resume-application trigger's own fixed button label - distinct from
  // that block's authored Title field, which is the drawer's heading instead
  resumeApplication: 'Resume Application',
};

// overlays authored placeholder strings onto the label store, keeping the
// English fallback for any key that isn't authored
export function resolveLabels(placeholders) {
  Object.keys(labels).forEach((key) => {
    if (placeholders[key]) labels[key] = placeholders[key];
  });
}

// each of these blocks decorates itself AND is re-read by header.js for
// placement - caching per block element avoids re-reading block.children
// after self-decoration has already replaced it with the rendered widget
const blockItemsCache = new WeakMap();

// reads a repeatable-item block's rows into records, mapping cells to the
// given field names by position - each record exposes field text, field
// cells (for image/link fields), the item's first link, and the item itself.
// `skip` drops the block's own leading field rows (e.g. an authored Title)
// that precede the repeatable items, so they aren't misread as one
export function readBlockItems(block, fieldNames, skip = 0) {
  if (!block) return [];
  if (blockItemsCache.has(block)) return blockItemsCache.get(block);
  const items = [...block.children].slice(skip).map((item) => {
    const cells = [...item.children];
    const fields = {};
    const cellByName = {};
    fieldNames.forEach((name, i) => {
      fields[name] = cells[i]?.textContent.trim() || '';
      cellByName[name] = cells[i] || null;
    });
    return {
      fields, cells: cellByName, link: item.querySelector('a'), item,
    };
  });
  blockItemsCache.set(block, items);
  return items;
}

// opens content as a right-side drawer via the modal block, loaded lazily
// so modal code isn't pulled in until a drawer is actually opened
export async function openHeaderDrawer(content, label) {
  const { openModal } = await import(`${window.hlx.codeBasePath}/blocks/modal/modal.js`);
  openModal({
    content, direction: 'right', classes: ['header-drawer', 'modal-light-backdrop'], attributes: { 'aria-label': label },
  });
}

// parses a drawer block's authored items (blocks/sign-in, blocks/resume-application
// - fields: kind, label, link, badge) into plain objects. `skip` drops the
// block's own leading Title row (see readBlockItems). Also keeps a
// reference to each item's own row element and label field element, so
// buildDrawerAccordion can move their real data-aue-* instrumentation onto
// the built elements instead of losing it
export function parseDrawerItems(block, skip = 0) {
  return readBlockItems(block, ['kind', 'label', 'link', 'badge'], skip).map(({
    fields, cells, link, item,
  }) => {
    const kindText = fields.kind.toLowerCase();
    let kind = 'link';
    if (kindText.includes('channel')) kind = 'channel';
    else if (kindText.includes('button')) kind = 'button';
    return {
      kind,
      label: fields.label,
      href: link?.getAttribute('href') || '',
      badge: fields.badge,
      itemEl: item,
      labelEl: cells.label?.querySelector('[data-aue-prop]') || cells.label,
      badgeEl: cells.badge?.querySelector('[data-aue-prop]') || cells.badge,
    };
  });
}

// builds a multi-open accordion from a drawer block's parsed items: each
// "channel" starts a collapsible section, the button/link items after it
// become that section's CTAs/links. The channel matching activeChannelLabel
// (case-insensitive) opens by default, else the first one does - unless
// `expandAll` (set by the inline authoring preview, see
// buildDrawerAuthoringPreview) opens every channel at once, so authors can
// see/edit everything without expanding each one. Also moves each row's real
// data-aue-* instrumentation onto the built elements where available (a
// no-op when there's none, e.g. items/labels with nothing to move), so the
// preview stays directly editable
export function buildDrawerAccordion(items, activeChannelLabel, { expandAll = false } = {}) {
  const accordion = document.createElement('div');
  accordion.className = 'nav-drawer-accordion';
  let buttons = null;
  let links = null;

  const channelLabels = items.filter((item) => item.kind === 'channel').map((item) => item.label);
  const matchedLabel = activeChannelLabel
    && channelLabels.find(
      (label) => label.trim().toLowerCase() === activeChannelLabel.trim().toLowerCase(),
    );

  // `channel` is a parsed item ({label, itemEl, labelEl}) for a real
  // authored channel, or a synthetic {label: ''} for items that appear
  // before any authored channel
  const addChannel = (channel) => {
    const open = expandAll
      || (matchedLabel ? channel.label === matchedLabel : !accordion.children.length);
    const section = document.createElement('section');
    section.className = 'nav-drawer-channel';
    if (channel.itemEl) moveInstrumentation(channel.itemEl, section);
    const panelId = nextPopoverId('nav-drawer-panel');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-drawer-channel-toggle';
    setExpanded(toggle, open);
    toggle.setAttribute('aria-controls', panelId);
    toggle.innerHTML = '<span class="nav-drawer-channel-title"></span><span class="icon-mask nav-drawer-channel-arrow"></span>';
    const title = toggle.querySelector('.nav-drawer-channel-title');
    title.textContent = channel.label;
    if (channel.labelEl) moveInstrumentation(channel.labelEl, title);

    // same CSS grid-rows accordion track as the mega-menu flyout in header.js
    const panel = document.createElement('div');
    panel.className = 'nav-drawer-channel-panel';
    panel.id = panelId;
    const panelContent = document.createElement('div');
    panelContent.className = 'nav-drawer-channel-panel-content';
    buttons = document.createElement('div');
    buttons.className = 'nav-drawer-buttons';
    links = document.createElement('div');
    links.className = 'nav-drawer-links';
    panelContent.append(buttons, links);
    panel.append(panelContent);

    toggle.addEventListener('click', () => {
      setExpanded(toggle, !isExpanded(toggle));
    });
    section.append(toggle, panel);
    accordion.append(section);
  };

  items.forEach((item) => {
    if (item.kind === 'channel') {
      addChannel(item);
      return;
    }
    if (!buttons) addChannel({ label: '' }); // items before any channel get an untitled one
    const link = document.createElement('a');
    link.href = item.href || '#';
    link.className = item.kind === 'button' ? 'button primary nav-drawer-button' : 'nav-drawer-link';
    if (item.itemEl) moveInstrumentation(item.itemEl, link);
    // its own span (not link.textContent directly) so the item's own
    // data-aue-resource (on `link`) and the label field's own data-aue-prop
    // (on this span) never collide on the same element
    const labelSpan = document.createElement('span');
    labelSpan.textContent = item.label;
    if (item.labelEl) moveInstrumentation(item.labelEl, labelSpan);
    link.append(labelSpan);
    if (item.badge) {
      const badge = document.createElement('span');
      badge.className = 'nav-drawer-badge';
      badge.textContent = item.badge;
      if (item.badgeEl) moveInstrumentation(item.badgeEl, badge);
      link.append(badge);
    }
    (item.kind === 'button' ? buttons : links).append(link);
  });

  return accordion;
}

// a Site Selector Region's own Label row (see its _site-selector-region.json),
// ahead of its repeatable Country rows - keeps the row's data-aue-prop
// element so real instrumentation can move onto the rendered heading
function parseRegionLabel(block) {
  const row = block?.children[0];
  return {
    text: row?.textContent.trim() || '',
    labelEl: row && (row.querySelector('[data-aue-prop]') || row),
  };
}

// parses a Region block's Label row plus its repeatable Country rows.
// Regions aren't deduped or merged by name - two Region blocks both labeled
// "Africa" render as two separate groups; authors wanting one group author
// one Region block
export function parseSiteSelectorRegion(block) {
  const { text: name, labelEl } = parseRegionLabel(block);
  const countries = readBlockItems(block, ['label', 'flag', 'link'], 1).map(({ fields, cells, item }) => ({
    label: fields.label,
    href: cells.link?.querySelector('a')?.getAttribute('href') || '#',
    flag: flagImage(cells.flag),
    itemEl: item,
    labelEl: cells.label?.querySelector('[data-aue-prop]') || cells.label,
    linkEl: cells.link?.querySelector('[data-aue-prop]') || cells.link,
  }));
  return {
    name, countries, labelEl,
  };
}

// builds one region's rendered section: a heading + its country list.
// `instrument` moves each row's real data-aue-* instrumentation onto the
// built elements for a live editable preview - on in author edit mode
// (site-selector-region's own decorate()), off for cross-page fetched data
// with no canvas to instrument (site-selector's buildSiteSelectorPanel).
// Deliberately never touches the block's own resource-level data-aue-* -
// unlike a country/channel row (a child the block owns and fully replaces),
// the block element itself is never swapped, only redecorated in place, and
// Universal Editor's own re-decoration (see scripts/editor-support.js)
// finds "which block to re-render" via `.closest('.block[data-aue-resource]')` -
// moving that resource marker off the real block element onto this <section>
// breaks every future in-canvas edit to anything inside it until a reload
export function buildSiteSelectorRegionSection(region, { instrument = false } = {}) {
  const section = document.createElement('section');
  section.className = 'site-selector-region-content';
  if (region.name) {
    const heading = document.createElement('h3');
    heading.className = 'site-selector-region-title';
    heading.textContent = region.name;
    if (instrument && region.labelEl) moveInstrumentation(region.labelEl, heading);
    section.append(heading);
  }
  const list = document.createElement('ul');
  list.className = 'site-selector-countries';
  region.countries.forEach((country) => {
    const li = document.createElement('li');
    li.className = 'site-selector-country';
    li.dataset.name = country.label.toLowerCase();
    if (instrument && country.itemEl) moveInstrumentation(country.itemEl, li);
    const link = document.createElement('a');
    link.className = 'site-selector-country-link';
    link.href = country.href;
    link.target = '_blank';
    link.rel = 'noopener';
    // without this, Universal Editor has no in-canvas element tied to the
    // Link field's own data-aue-prop, so editing it (while instrumented)
    // desyncs the editor's selection/overlay from the DOM until a full reload
    if (instrument && country.linkEl) moveInstrumentation(country.linkEl, link);
    if (country.flag) {
      // instrumenting reuses the real, still-editable <img> directly
      // (moving it here, not cloning) instead of a decorative copy
      const flag = instrument ? country.flag : cloneFlag(country.flag);
      flag.className = 'site-selector-flag';
      flag.alt = ''; // decorative - the country name text is the link's label
      link.append(flag);
    }
    const name = document.createElement('span');
    name.className = 'site-selector-country-name';
    name.textContent = country.label;
    if (instrument && country.labelEl) moveInstrumentation(country.labelEl, name);
    link.append(name);
    // visible flag/name alone doesn't tell screen-reader users this leaves
    // the site in a new tab - textContent (not innerHTML) so it's never
    // parsed as markup
    const newWindowNote = document.createElement('span');
    newWindowNote.className = 'sr-only';
    newWindowNote.textContent = ` (${labels.opensInNewWindow})`;
    link.append(newWindowNote);
    li.append(link);
    list.append(li);
  });
  section.append(list);
  return section;
}

// builds a live, directly-editable preview of a drawer block's accordion,
// shown inline below the trigger only in Universal Editor's edit mode (see
// isAuthorEditMode) instead of only reachable by opening the drawer - shared
// by sign-in and resume-application. `skip` drops the block's own leading
// Title row (see readBlockItems). Every channel is expanded (expandAll), so
// authors see/edit all of them at once instead of one at a time
export function buildDrawerAuthoringPreview(block, activeChannelLabel, skip = 0) {
  if (!block || !block.children.length) return null;
  const items = parseDrawerItems(block, skip);
  const preview = buildDrawerAccordion(items, activeChannelLabel, { expandAll: true });
  preview.classList.add('nav-drawer-authoring-preview');
  return preview;
}

// builds a drawer trigger that opens its authored block's items as a
// right-side drawer accordion; shared by sign-in and resume-application.
// Items are parsed immediately, not lazily at click time, since the caller
// may hide/replace the block's DOM right after this returns. `skip` drops
// the block's own leading Title row (see readBlockItems); `titleEl`, if
// given, is that row's own data-aue-prop element, moved onto the trigger's
// rendered label so the title stays directly editable too
export function decorateDrawerTrigger(block, {
  className, icon, label, activeChannelLabel, skip = 0, titleEl,
}) {
  if (!block || !block.children.length) return null;
  const items = parseDrawerItems(block, skip);
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = className;
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = `<span class="icon-mask ${icon}"></span><span class="${className}-label"></span>`;
  const labelEl = trigger.querySelector(`.${className}-label`);
  labelEl.textContent = label;
  if (titleEl) moveInstrumentation(titleEl, labelEl);
  trigger.addEventListener('click', () => {
    openHeaderDrawer(buildDrawerAccordion(items, activeChannelLabel), label);
  });
  return trigger;
}
