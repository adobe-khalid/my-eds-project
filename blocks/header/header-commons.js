/*
 * Shared primitives for the header block (header.js) and the authorable
 * header blocks it places (brand, search, site-selector, language-selector,
 * sign-in, resume-application). Each of those blocks self-decorates using
 * these helpers; header.js also imports each block's named export(s)
 * directly to re-render them with header-only context not available to a
 * standalone instance. Keeping these here lets those blocks import them
 * without importing each other (circular imports).
 */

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

// user-facing header strings, resolved from placeholders.json in the header's
// decorate() (via resolveLabels) with English fallbacks (see CLAUDE.md: no
// hardcoded user-facing text). The header is a single site-wide instance, so a
// module-level store is safe - resolveLabels runs before any event handler
// that reads it can fire, and every importer shares this one object reference.
export const labels = {
  openNav: 'Open navigation',
  closeNav: 'Close navigation',
  primaryNav: 'Primary navigation',
  home: 'Home',
  noCountriesMatch: 'No countries match your search.',
  closeSearch: 'Close search',
  closeMenu: 'Close menu',
  search: 'Search',
  signIn: 'Sign in',
  resumeApplication: 'Resume application',
  siteSelectorTitle: 'Choose your country or region',
  siteSelectorSearchPlaceholder: 'Start typing the country name',
  opensInNewWindow: 'Opens in a new window',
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
// given field names by position (model order) - each record exposes field
// text, field cells (for image/link fields), the item's first link, and
// the item itself
export function readBlockItems(block, fieldNames) {
  if (!block) return [];
  if (blockItemsCache.has(block)) return blockItemsCache.get(block);
  const items = [...block.children].map((item) => {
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
async function openHeaderDrawer(content, label) {
  const { openModal } = await import(`${window.hlx.codeBasePath}/blocks/modal/modal.js`);
  openModal({
    content, direction: 'right', classes: ['header-drawer'], attributes: { 'aria-label': label },
  });
}

// parses a drawer block's authored items (blocks/sign-in, blocks/resume-application
// - fields: kind, label, link, badge) into plain objects
function parseDrawerItems(block) {
  return readBlockItems(block, ['kind', 'label', 'link', 'badge']).map(({ fields, link }) => {
    const kindText = fields.kind.toLowerCase();
    let kind = 'link';
    if (kindText.includes('channel')) kind = 'channel';
    else if (kindText.includes('button')) kind = 'button';
    return {
      kind,
      label: fields.label,
      href: link?.getAttribute('href') || '',
      badge: fields.badge,
    };
  });
}

// builds a multi-open accordion from a drawer block's already-parsed items
// (see parseDrawerItems): each "channel" item starts a collapsible section,
// the button/link items after it become that section's CTAs/links. The
// channel matching activeChannelLabel (e.g. the current page's primary-nav
// section, case-insensitive) opens by default; with no match (or no label
// given) the first channel does instead
function buildDrawerAccordion(items, activeChannelLabel) {
  const accordion = document.createElement('div');
  accordion.className = 'nav-drawer-accordion';
  let buttons = null;
  let links = null;

  const channelLabels = items.filter((item) => item.kind === 'channel').map((item) => item.label);
  const matchedLabel = activeChannelLabel
    && channelLabels.find(
      (label) => label.trim().toLowerCase() === activeChannelLabel.trim().toLowerCase(),
    );

  const addChannel = (label) => {
    const open = matchedLabel ? label === matchedLabel : !accordion.children.length;
    const section = document.createElement('section');
    section.className = 'nav-drawer-channel';
    const panelId = nextPopoverId('nav-drawer-panel');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-drawer-channel-toggle';
    setExpanded(toggle, open);
    toggle.setAttribute('aria-controls', panelId);
    toggle.innerHTML = '<span class="nav-drawer-channel-title"></span><span class="icon-mask nav-drawer-channel-arrow"></span>';
    toggle.querySelector('.nav-drawer-channel-title').textContent = label;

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
      addChannel(item.label);
      return;
    }
    if (!buttons) addChannel(''); // items before any channel get an untitled one
    const link = document.createElement('a');
    link.href = item.href || '#';
    link.className = item.kind === 'button' ? 'button primary nav-drawer-button' : 'nav-drawer-link';
    link.textContent = item.label;
    if (item.badge) {
      const badge = document.createElement('span');
      badge.className = 'nav-drawer-badge';
      badge.textContent = item.badge;
      link.append(badge);
    }
    (item.kind === 'button' ? buttons : links).append(link);
  });

  return accordion;
}

// builds a drawer trigger that opens its authored block's items as a
// right-side drawer accordion; shared by sign-in and resume-application.
// Items are parsed immediately, not lazily at click time, so the caller can
// safely replace/discard the block's DOM right after this returns.
export function decorateDrawerTrigger(block, {
  className, icon, label, activeChannelLabel,
}) {
  if (!block || !block.children.length) return null;
  const items = parseDrawerItems(block);
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = className;
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = `<span class="icon-mask ${icon}"></span><span class="${className}-label"></span>`;
  trigger.querySelector(`.${className}-label`).textContent = label;
  trigger.addEventListener('click', () => {
    openHeaderDrawer(buildDrawerAccordion(items, activeChannelLabel), label);
  });
  return trigger;
}
