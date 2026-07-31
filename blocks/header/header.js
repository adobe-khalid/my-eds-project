import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { getLocaleRoot } from '../../scripts/utils/sb-decorators.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';
import {
  isExpanded, setExpanded, nextPopoverId, appendLabelWithIcon, labels, resolveLabels,
} from './header-commons.js';
import { decorateBrand } from '../brand/brand.js';
import { parseSiteSelector, buildSiteSelectorTrigger } from '../site-selector/site-selector.js';
import { buildLanguageSelector } from '../language-selector/language-selector.js';
import { decorateSignIn } from '../sign-in/sign-in.js';
import { decorateResumeApplication } from '../resume-application/resume-application.js';
import { decorateSearch } from '../search/search.js';

const isDesktop = window.matchMedia('(min-width: 1024px)');

// reduced-motion disables the CSS transitions/animations this file relies on
// for cleanup timing (transitionend/animationend never fires), so those
// paths need a synchronous fallback instead - see createMobileDrillOverlay
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// prefers a locale-specific query-index.json, falling back to the site-root
// one; memoized so overlapping callers share one request
let cachedNavIndex;
function fetchNavIndex() {
  if (!cachedNavIndex) {
    cachedNavIndex = (async () => {
      const fetchIndex = (url) => fetch(url)
        .then((resp) => (resp.ok ? resp.json() : null))
        .then((json) => (json ? json.data || [] : null))
        .catch(() => null);
      const localeRoot = getLocaleRoot();
      const localeIndex = localeRoot
        ? await fetchIndex(`${localeRoot}/query-index.json`)
        : null;
      if (localeIndex && localeIndex.length) return localeIndex;
      const rootIndex = await fetchIndex('/query-index.json');
      return rootIndex || [];
    })();
  }
  return cachedNavIndex;
}

// site-wide flags (e.g. the SBG country-selector Sign In variant) are
// authored once on the locale root (home page) rather than per-page - every
// page shares this value via the already-fetched index instead of its own
// metadata, so enabling it once on the home page turns it on site-wide
function isSiteWideFlagEnabled(rows, flagName) {
  const homeRow = rows.find((row) => row.path === getLocaleRoot());
  return homeRow?.[flagName] === 'true' || homeRow?.[flagName] === true;
}

// Universal Editor produces flat <p><a></a></p> paragraphs when authors link
// text without the bullet-list toolbar button - normalize that into a real
// <ul><li> list so nav decoration can rely on that shape regardless of authoring
function normalizeNavParagraphs(wrapper) {
  if (!wrapper || wrapper.querySelector(':scope > ul')) return;
  const paragraphs = [...wrapper.querySelectorAll(':scope > p')].filter((p) => p.querySelector('a'));
  if (!paragraphs.length) return;
  const list = document.createElement('ul');
  paragraphs.forEach((p) => {
    const li = document.createElement('li');
    li.append(...p.childNodes);
    list.append(li);
    p.remove();
  });
  wrapper.append(list);
}

// the opt-in boolean has been indexed under two column names over time
// (externalLink via helix-query.yaml; isExternalLink in older indices) -
// accept either, otherwise a stale index silently drops the external
// treatment
function isExternalRow(row) {
  const flag = row.externalLink ?? row.isExternalLink;
  return flag === 'true' || flag === true;
}

// a placeholder page exists only to organize its children in the nav (no
// real content of its own) - its L2 label should stay a pure accordion
// toggle, never navigable, even once expanded (see decorateSecondaryMegaMenu)
function isPlaceholderRow(row) {
  return row.isPlaceholder === 'true' || row.isPlaceholder === true;
}

// authors may type externalLinkUrl without a scheme (e.g. "www.x.com"), which
// resolves as a relative path instead of absolute - prefix https:// when needed
function normalizeExternalUrl(url) {
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//');
  return hasScheme ? url : `https://${url}`;
}

// href for an index row: authored externalLinkUrl when opted into
// externalLink, otherwise its own page path (decorateNavList below detects
// the resulting cross-origin href on its own and adds the external treatment)
function rowHref(row) {
  return (isExternalRow(row) && row.externalLinkUrl)
    ? normalizeExternalUrl(row.externalLinkUrl)
    : row.path;
}

// builds a <ul> of an index row's direct children, in index order; rows
// opted out via hideInNav (and their descendants) are skipped entirely
function buildNavList(rows, parentPath) {
  const children = rows.filter((row) => {
    if (row.hideInNav === 'true' || row.hideInNav === true) return false;
    // parent === parentPath already implies a direct child (correct depth)
    const parent = row.path.split('/').slice(0, -1).join('/');
    return parent === parentPath;
  });
  if (!children.length) return null;

  const list = document.createElement('ul');
  children.forEach((row) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = rowHref(row);
    a.textContent = row.title || row.path;
    if (isPlaceholderRow(row)) a.dataset.navPlaceholder = 'true';
    li.append(a);
    const nested = buildNavList(rows, row.path);
    if (nested) li.append(nested);
    list.append(li);
  });
  return list;
}

// builds the primary-nav (top-level tabs) and secondary-nav (one list per
// tab) sections from the page index; authored trailing external links
// (#primary-nav-external, for off-site items with no indexed page) are
// appended after the index-driven tabs
async function buildNavFromIndex(externalSection) {
  const rows = await fetchNavIndex();
  // top-level items are children of the locale root (SB content is authored
  // per-language), not the site root - buildNavList recurses from there
  const localeRoot = getLocaleRoot();
  const topLevel = rows.filter((row) => {
    if (row.hideInNav === 'true' || row.hideInNav === true) return false;
    const parent = row.path.split('/').slice(0, -1).join('/');
    return parent === localeRoot;
  });

  const primaryNavSection = document.createElement('div');
  const primaryNavWrapper = document.createElement('div');
  primaryNavWrapper.className = 'default-content-wrapper';
  const primaryList = document.createElement('ul');
  primaryNavWrapper.append(primaryList);
  primaryNavSection.append(primaryNavWrapper);

  const secondaryNavSection = document.createElement('div');

  topLevel.forEach((row) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = rowHref(row);
    a.textContent = row.title || row.path;
    li.append(a);
    primaryList.append(li);

    const secondaryWrapper = document.createElement('div');
    secondaryWrapper.className = 'default-content-wrapper';
    // always append a list (empty when there are no children) so secondary
    // lists stay 1:1 with the primary tabs by index
    const secondaryList = buildNavList(rows, row.path) || document.createElement('ul');
    secondaryWrapper.append(secondaryList);
    secondaryNavSection.append(secondaryWrapper);
  });

  if (externalSection) {
    normalizeNavParagraphs(externalSection);
    externalSection.querySelectorAll(':scope > ul > li').forEach((li) => primaryList.append(li));
  }

  return { primaryNavSection, secondaryNavSection };
}

function closeOnEscape(e) {
  if (e.code === 'Escape' && !isDesktop.matches) {
    const nav = document.getElementById('nav');
    // eslint-disable-next-line no-use-before-define
    toggleMenu(nav);
    nav.querySelector('.nav-hamburger button').focus();
  }
}

function closeOnFocusLost(e) {
  const nav = e.currentTarget;
  // relatedTarget is unreliable on touch taps (some browsers report it as
  // null even when focus moved inside nav) - only close when it's definitely
  // outside nav, not merely unknown, to avoid closing under a real tap
  if (!isDesktop.matches && e.relatedTarget && !nav.contains(e.relatedTarget)) {
    // eslint-disable-next-line no-use-before-define
    toggleMenu(nav, false);
  }
}

// desktop popover triggers (search, sign-in/site/language dropdowns, mega
// menu) - each reflects its open state via aria-expanded, so one selector
// both finds what's open and dismisses it (see closeDesktopPopovers)
const SECONDARY_NAV_LINK = '.nav-secondary-link';
const POPOVER_TRIGGERS = [
  '.search-toggle',
  '.site-selector-trigger',
  SECONDARY_NAV_LINK,
];
const OPEN_POPOVER_TRIGGERS = POPOVER_TRIGGERS.map((s) => `${s}[aria-expanded="true"]`).join(', ');
const ANY_POPOVER_TRIGGER = POPOVER_TRIGGERS.join(', ');
const POPOVER_PANELS = '.search-form, .site-selector-options, .nav-accordion-flyout';

// collapses every open desktop popover, leaving `keepOpen`'s trigger alone so
// its own click handler can still toggle it (wired to Escape/outside pointerdown)
function closeDesktopPopovers(nav, keepOpen) {
  nav.querySelectorAll(OPEN_POPOVER_TRIGGERS).forEach((trigger) => {
    if (trigger === keepOpen) return;
    setExpanded(trigger, false);
    // the search toggle also drives its wrapper's expanded-state class
    trigger.closest('.search')?.classList.remove('search-active');
  });
}

// toggles the mobile/tablet slide-out menu; forceExpanded, when not null,
// forces the target state ("pretend currently expanded" then flip)
function toggleMenu(nav, forceExpanded = null) {
  const expanded = forceExpanded !== null ? !forceExpanded : isExpanded(nav);
  const button = nav.querySelector('.nav-hamburger button');
  document.body.style.overflowY = (expanded || isDesktop.matches) ? '' : 'hidden';
  setExpanded(nav, !expanded);
  button.setAttribute('aria-label', expanded ? labels.openNav : labels.closeNav);
  // clear any mid-drill-down state on close, so it can't linger past a
  // viewport-resize close and force .nav-secondary-sections hidden at desktop
  if (expanded) nav.classList.remove('nav-mobile-drill-active');

  if (!expanded || isDesktop.matches) {
    window.addEventListener('keydown', closeOnEscape);
    nav.addEventListener('focusout', closeOnFocusLost);
  } else {
    window.removeEventListener('keydown', closeOnEscape);
    nav.removeEventListener('focusout', closeOnFocusLost);
  }
}

// reads a nav <li>'s direct link and (optional) nested <ul> - the shape
// shared by every nav list item across this file
function getItemParts(li) {
  return {
    link: li.querySelector(':scope > a'),
    childList: li.querySelector(':scope > ul'),
  };
}

// clones a source nav anchor's href + trimmed label into a fresh <a> with the
// given class - reused for the accordion flyout's L3 leaf rows and L4 links
function createNavLink(anchor, className) {
  const link = document.createElement('a');
  link.className = className;
  link.href = anchor.href;
  link.textContent = anchor.textContent.trim();
  return link;
}

// applies the external-link treatment (link-out icon, new tab) to an anchor
// whose href resolves cross-origin; returns whether it did. Shared by
// decorateNavList (desktop lists) and the mobile drill-down builders below -
// those build fresh <a> elements rather than reusing/cloning the ones
// decorateNavList mutates, so they need to apply this independently instead
// of inheriting attributes that were never copied over
function markExternalLink(a) {
  // <a> resolves href to absolute, exposing .origin directly
  if (a.origin === window.location.origin) return false;
  a.classList.add('nav-external-link');
  a.target = '_blank';
  a.rel = 'noopener';
  const icon = document.createElement('span');
  icon.className = 'icon-mask icon-link-out';
  icon.setAttribute('aria-hidden', 'true');
  a.append(icon);
  // visible icon alone doesn't tell screen-reader users this link leaves the
  // site in a new tab - textContent (not innerHTML) so it's never parsed as markup
  const newWindowNote = document.createElement('span');
  newWindowNote.className = 'sr-only';
  newWindowNote.textContent = ` (${labels.opensInNewWindow})`;
  a.append(newWindowNote);
  return true;
}

// flags external links (link-out icon, new tab) and marks the item matching
// the current page with nav-current (the Figma "active" primary label pill)
function decorateNavList(navSection) {
  if (!navSection) return;
  const wrappers = [...navSection.querySelectorAll(':scope .default-content-wrapper')];
  wrappers.forEach((wrapper) => {
    normalizeNavParagraphs(wrapper);
    wrapper.querySelectorAll(':scope > ul > li').forEach((item) => {
      item.querySelectorAll(':scope > a[href]').forEach((a) => {
        if (!markExternalLink(a) && a.pathname === window.location.pathname) {
          item.classList.add('nav-current');
        }
      });
    });
  });
}

// the primary-nav item whose path prefixes the current path - shared by
// decoratePrimaryTabs (desktop active tab) and getActivePrimaryLabel (which
// sign-in channel to expand by default)
function findActivePrimaryItem(items) {
  const { pathname } = window.location;
  return items.find((item) => {
    const a = item.querySelector('a');
    if (!a?.getAttribute('href')) return false;
    const path = a.pathname; // <a> resolves href to an absolute pathname
    return pathname === path || pathname.startsWith(`${path}/`);
  }) || null;
}

// wires up the desktop primary-nav tabs: the tab whose path prefixes the
// current path is marked active (falling back to the first tab) and its
// secondary list revealed; secondary lists stay 1:1 with tabs by index
function decoratePrimaryTabs(primaryNavSection, secondaryNavSection) {
  if (!primaryNavSection) return;
  const items = [...primaryNavSection.querySelectorAll(':scope .default-content-wrapper > ul > li')];
  if (!items.length) return;

  const secondaryLists = secondaryNavSection
    ? [...secondaryNavSection.querySelectorAll(':scope .default-content-wrapper > ul')]
    : [];

  const matched = findActivePrimaryItem(items);
  const activeIndex = matched ? items.indexOf(matched) : 0;

  items.forEach((item, i) => item.classList.toggle('nav-current', i === activeIndex));
  secondaryLists.forEach((list, i) => {
    list.classList.toggle('nav-secondary-list-hidden', i !== activeIndex);
  });
}

// the current page's primary-nav label (e.g. "Personal"), used to pick which
// sign-in channel accordion (see buildDrawerAccordion) opens by default
function getActivePrimaryLabel(primaryNavSection) {
  if (!primaryNavSection) return null;
  const items = [...primaryNavSection.querySelectorAll(':scope .default-content-wrapper > ul > li')];
  return findActivePrimaryItem(items)?.querySelector('a')?.textContent.trim() || null;
}

// builds the desktop accordion flyout mega menu: L3 categories divided by
// hairlines, a leaf is a plain blue link, a category with children is an
// accordion revealing its L4 page links (only one open at a time) - only
// L3 -> L4 is shown, deeper descendants collapse to their landing-page link
function buildAccordionFlyout(list) {
  const flyout = document.createElement('div');
  flyout.className = 'nav-accordion-flyout';

  const rows = [...list.querySelectorAll(':scope > li')].map((li) => {
    const { link: a, childList } = getItemParts(li);
    if (!a) return null;

    if (!childList) return createNavLink(a, 'nav-accordion-link');

    // wrapper groups trigger + panel as one flex item so the card's row gap
    // applies between categories, not between a trigger and its own panel
    const row = document.createElement('div');
    const panelId = nextPopoverId('nav-accordion-panel');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'nav-accordion-trigger';
    setExpanded(trigger, false);
    trigger.setAttribute('aria-controls', panelId);
    appendLabelWithIcon(trigger, a.textContent.trim(), 'icon-chevron-down');

    // the panel is the CSS grid-rows accordion track (see header.css); its
    // content lives in a separate inner element so the track can animate
    // 0fr -> 1fr independent of the content's own layout
    const panel = document.createElement('div');
    panel.className = 'nav-accordion-panel';
    panel.id = panelId;
    const panelContent = document.createElement('div');
    panelContent.className = 'nav-accordion-panel-content';
    [...childList.querySelectorAll(':scope > li')].forEach((childLi) => {
      const { link: childLink } = getItemParts(childLi);
      if (childLink) panelContent.append(createNavLink(childLink, 'nav-accordion-page-link'));
    });
    panel.append(panelContent);

    trigger.addEventListener('click', () => {
      const willOpen = !isExpanded(trigger);
      // only one L3 category open at a time within the card
      flyout.querySelectorAll('.nav-accordion-trigger').forEach((t) => setExpanded(t, false));
      setExpanded(trigger, willOpen);
    });
    row.append(trigger, panel);
    return row;
  }).filter(Boolean);

  rows.forEach((row, i) => {
    flyout.append(row);
    if (i < rows.length - 1) flyout.append(document.createElement('hr'));
  });

  return flyout;
}

// wires up secondary-nav's accordion flyout mega menu: clicking an item with
// a nested list opens the flyout on desktop, or drills into the shared
// mobile overlay on mobile/tablet. A second click on an already-open label
// navigates through to its own L2 page - unless the page is a placeholder
// (see isPlaceholderRow), in which case the label is a pure accordion toggle
// and a second click just collapses the flyout again
function decorateSecondaryMegaMenu(nav, secondaryNavSection, drillOverlay) {
  if (!secondaryNavSection) return;
  const items = [...secondaryNavSection.querySelectorAll(':scope .default-content-wrapper > ul > li')];

  items.forEach((item) => {
    const { link, childList } = getItemParts(item);
    if (!link) return;
    // lets CSS/JS target every L2 link (including plain leaf links like
    // "Contact Us", which never get a flyout below) without the fragile
    // .nav-secondary-sections .default-content-wrapper > ul > li > a chain
    link.classList.add('nav-secondary-link');
    if (!childList) return;

    const drillIndicator = document.createElement('span');
    drillIndicator.className = 'icon-mask icon-chevron-right nav-secondary-drill-indicator';
    drillIndicator.setAttribute('aria-hidden', 'true');
    link.append(drillIndicator);
    link.setAttribute('aria-haspopup', 'true');
    const isPlaceholder = link.dataset.navPlaceholder === 'true';

    // a real <button>, not a <span> inside `link` - interactive elements
    // can't nest inside an <a> (invalid HTML, unreachable by keyboard), so
    // this is a sibling of `link` within `item` instead, positioned over the
    // open pill via CSS (see .nav-secondary-close-indicator in header.css)
    const closeIndicator = document.createElement('button');
    closeIndicator.type = 'button';
    closeIndicator.className = 'icon-mask icon-close nav-secondary-close-indicator';
    closeIndicator.setAttribute('aria-label', labels.closeMenu);
    item.append(closeIndicator);

    closeIndicator.addEventListener('click', () => {
      setExpanded(link, false);
      // this button hides itself the instant it collapses the flyout (see
      // header.css's :has() rule) - without moving focus back to `link`,
      // a keyboard/AT user focused on it would be dropped to <body>
      link.focus();
    });

    let flyout;
    link.addEventListener('click', (e) => {
      if (isDesktop.matches) {
        const alreadyOpen = isExpanded(link);
        if (alreadyOpen && !isPlaceholder) return; // real page: let the click navigate through
        e.preventDefault();
        if (alreadyOpen && isPlaceholder) {
          setExpanded(link, false);
          return;
        }
        if (!flyout) {
          // built lazily on first open; wire aria-controls only once it
          // exists so the idref never dangles
          flyout = buildAccordionFlyout(childList);
          flyout.id = nextPopoverId('nav-flyout');
          link.setAttribute('aria-controls', flyout.id);
          item.append(flyout);
        }
        // one popover open at a time - collapse every other trigger (L2
        // siblings, search, site-selector) before opening this one
        closeDesktopPopovers(nav, link);
        setExpanded(link, true);
        // on keyboard activation (Enter fires a click with detail 0), move
        // focus into the flyout; mouse users keep their pointer context
        if (e.detail === 0) flyout.querySelector('a, button')?.focus();
      } else {
        e.preventDefault();
        drillOverlay.open(link.textContent.trim(), childList);
      }
    });
  });
}

// builds a single mobile drill row: a plain link for a leaf item, or a
// button that calls onDrill(title, childList) to descend one level
function buildDrillItem(li, onDrill) {
  const { link: a, childList } = getItemParts(li);
  if (!a) return null;
  const row = document.createElement(childList ? 'button' : 'a');
  row.className = 'nav-mobile-drill-item';
  if (childList) {
    row.type = 'button';
    appendLabelWithIcon(row, a.textContent.trim(), 'icon-arrow-solid-right');
    row.addEventListener('click', () => onDrill(a.textContent.trim(), childList));
  } else {
    row.href = a.href;
    appendLabelWithIcon(row, a.textContent.trim());
    // this builds a fresh <a>, not a clone of the (possibly already-
    // decorated) source anchor, so external links need marking again here
    markExternalLink(row);
  }
  return row;
}

// reusable mobile/tablet drill-down takeover: a back row + the current
// level's rows, with a navigation stack so "back" steps up one level at a
// time and closes (restoring the drawer's normal content) once it empties -
// shared by the primary-nav drill panel and secondary-nav's mega menu
function createMobileDrillOverlay(nav) {
  const overlay = document.createElement('div');
  overlay.className = 'nav-mobile-drill-overlay';

  const backLabel = document.createElement('span');
  const backRow = document.createElement('button');
  backRow.type = 'button';
  backRow.className = 'nav-mobile-back';
  backRow.append(document.createElement('span'), backLabel);
  backRow.firstElementChild.className = 'icon-mask icon-chevron-left';
  backRow.firstElementChild.setAttribute('aria-hidden', 'true');

  // clips each level's list while off-screen mid-slide (header.css)
  const stage = document.createElement('div');
  stage.className = 'nav-mobile-drill-stage';
  overlay.append(backRow, stage);

  const stack = [];
  let currentList = null;

  const render = (direction) => {
    const current = stack[stack.length - 1];
    backLabel.textContent = current.title;

    const isFirst = !currentList;
    currentList?.remove();

    const list = document.createElement('div');
    list.className = 'nav-mobile-drill-list';
    current.list.querySelectorAll(':scope > li').forEach((li) => {
      const row = buildDrillItem(li, (title, childList) => {
        stack.push({ title, list: childList });
        render('forward');
      });
      if (row) list.append(row);
    });
    currentList = list;

    if (prefersReducedMotion || isFirst) {
      stage.append(list);
      // the element the user just activated either got removed from the DOM
      // (drilling in/back replaces currentList) or is now hidden behind this
      // overlay (the initial open()) - land focus on backRow, the stable
      // "you are here" control for whichever level is now showing, so
      // keyboard/AT users aren't dropped or left on a hidden element
      backRow.focus();
      return;
    }

    // starts off-screen, then dropping the enter-class next frame
    // transitions it to translateX(0) - sliding into view
    list.classList.add(direction === 'back' ? 'nav-mobile-drill-enter-right' : 'nav-mobile-drill-enter-left');
    stage.append(list);
    // eslint-disable-next-line no-void
    void list.offsetWidth;
    list.classList.remove('nav-mobile-drill-enter-right', 'nav-mobile-drill-enter-left');
    backRow.focus();
  };

  backRow.addEventListener('click', () => {
    stack.pop();
    if (stack.length) {
      render('back');
      return;
    }
    // reduced motion skips the transition/cleanup below - transitionend
    // would never fire
    nav.classList.remove('nav-mobile-drill-active');
    // backRow itself is about to go visibility:hidden with the rest of this
    // overlay - move focus to the now-revealed panel's active tab instead of
    // letting it drop to <body>
    nav.querySelector('.nav-mobile-tab[aria-selected="true"]')?.focus();
    if (prefersReducedMotion) return;
    overlay.classList.add('nav-mobile-drill-closing');
    overlay.addEventListener('transitionend', function onClosed(e) {
      if (e.target !== overlay || e.propertyName !== 'transform') return;
      overlay.removeEventListener('transitionend', onClosed);
      overlay.classList.remove('nav-mobile-drill-closing');
    });
  });

  const open = (title, rootList) => {
    stack.length = 0;
    stack.push({ title, list: rootList });
    render('forward');
    nav.classList.add('nav-mobile-drill-active');
  };

  return { element: overlay, open };
}

// builds the mobile/tablet drawer's primary-nav drill-down: a tab strip of
// top-level primary items plus a panel showing "Home" + the selected tab's
// children. A tab's children come from secondaryNavSection by index (the
// same convention decoratePrimaryTabs uses for desktop), not the primary
// item's own nested list. Built from a clone of the primary nav (see
// decorate()) so it doesn't interfere with desktop's separate flat tab list.
function buildMobileDrilldown(primaryNavClone, secondaryNavSection, drillOverlay) {
  const drilldown = document.createElement('div');
  drilldown.className = 'nav-mobile-drilldown';
  if (!primaryNavClone) return drilldown;

  const wrapper = primaryNavClone.querySelector('.default-content-wrapper');
  if (wrapper) normalizeNavParagraphs(wrapper);
  const items = [...(wrapper?.querySelectorAll(':scope > ul > li') || [])];
  if (!items.length) return drilldown;

  const secondaryLists = secondaryNavSection
    ? [...secondaryNavSection.querySelectorAll(':scope .default-content-wrapper > ul')]
    : [];
  const perTab = secondaryLists.length > 1;

  const tabs = document.createElement('div');
  tabs.className = 'nav-mobile-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', labels.primaryNav);

  const panel = document.createElement('div');
  panel.className = 'nav-mobile-panel';
  panel.setAttribute('role', 'tabpanel');
  panel.id = nextPopoverId('nav-mobile-panel');

  const renderPanel = (item, index) => {
    panel.textContent = '';
    const home = document.createElement('a');
    home.className = 'nav-mobile-home';
    home.href = item.querySelector(':scope > a')?.href || '#';
    home.textContent = labels.home;
    panel.append(home);

    const list = perTab ? secondaryLists[index] : secondaryLists[0];
    (list ? [...list.querySelectorAll(':scope > li')] : []).forEach((child) => {
      const row = buildDrillItem(child, (title, childList) => drillOverlay.open(title, childList));
      if (row) panel.append(row);
    });
  };

  // ARIA tabs pattern: roving tabindex (only the selected tab is tabbable)
  // with arrow/Home/End key navigation; the single panel is relabelled per
  // tab. tabButtons only holds *selectable* tabs (external items are plain
  // links, see below, and are skipped here) - each button's true `items`/
  // `secondaryLists` index is read back from its dataset rather than assumed
  // to equal its position in this array, since the two can now differ
  const tabButtons = [];
  const selectTab = (itemIndex) => {
    tabButtons.forEach((t) => {
      const selected = Number(t.dataset.itemIndex) === itemIndex;
      t.setAttribute('aria-selected', selected ? 'true' : 'false');
      t.setAttribute('tabindex', selected ? '0' : '-1');
    });
    const activeTab = tabButtons.find((t) => Number(t.dataset.itemIndex) === itemIndex);
    if (activeTab) panel.setAttribute('aria-labelledby', activeTab.id);
    renderPanel(items[itemIndex], itemIndex);
  };

  items.forEach((item, i) => {
    const a = item.querySelector(':scope > a');
    const label = a?.textContent.trim() || item.textContent.trim();

    // an external L1 item (e.g. an authored #primary-nav-external entry) has
    // no matching secondaryLists entry (only index-driven rows get one - see
    // buildNavFromIndex), so it can't be a selectable tab; render it as a
    // real link instead so it's actually reachable/navigable on mobile
    if (a && a.origin !== window.location.origin) {
      const link = document.createElement('a');
      link.className = 'nav-mobile-tab nav-mobile-tab-external';
      link.href = a.href;
      appendLabelWithIcon(link, label);
      markExternalLink(link);
      tabs.append(link);
      return;
    }

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'nav-mobile-tab';
    tab.id = nextPopoverId('nav-mobile-tab');
    tab.dataset.itemIndex = String(i);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.textContent = label;
    tab.addEventListener('click', () => selectTab(i));
    tab.addEventListener('keydown', (e) => {
      const n = tabButtons.length;
      const pos = tabButtons.indexOf(tab);
      let nextPos = pos;
      if (e.key === 'ArrowRight') nextPos = (pos + 1) % n;
      else if (e.key === 'ArrowLeft') nextPos = (pos - 1 + n) % n;
      else if (e.key === 'Home') nextPos = 0;
      else if (e.key === 'End') nextPos = n - 1;
      else return;
      e.preventDefault();
      const nextTab = tabButtons[nextPos];
      selectTab(Number(nextTab.dataset.itemIndex));
      nextTab.focus();
    });
    tabButtons.push(tab);
    tabs.append(tab);
  });

  // a tablist's DOM children are normally all expected to be role="tab", but
  // the external-item link above is a plain navigable link, not a tab - it
  // has to stay interleaved in the visual tab strip in authored order, so
  // aria-owns (rather than moving it out of the DOM) tells AT which children
  // are the actual owned tabs without touching layout
  if (tabButtons.length) {
    tabs.setAttribute('aria-owns', tabButtons.map((t) => t.id).join(' '));
    selectTab(Number(tabButtons[0].dataset.itemIndex));
  }
  drilldown.append(tabs, panel);
  return drilldown;
}

// builds the site + language selector container; the language selector only
// renders for the "language-selector" header variant (see decorate())
function decorateSiteSelector(siteSelectorRegions, languageBlock, {
  includeLanguage = false,
} = {}) {
  const container = document.createElement('div');
  container.className = 'nav-tools-selectors';

  const site = buildSiteSelectorTrigger(siteSelectorRegions);
  if (site) container.append(site);

  if (includeLanguage) {
    const language = buildLanguageSelector(languageBlock);
    if (language) container.append(language);
  }
  return container;
}

/**
 * loads and decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // the header is a single site-wide block auto-injected on every page (see
  // loadHeader in aem.js), not an authored block instance, so variants are
  // exposed as page metadata (Page Properties) instead of block variant
  // classes; the language selector is one such per-page variant. AEM
  // lowercases page-property names when exporting them as <meta> tags, so
  // this must be read in lowercase too - getMetadata() does an exact-case
  // match against the real attribute
  const showLanguageSelector = getMetadata('showlanguageselector') === 'true';

  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : `${getLocaleRoot()}/nav`;
  // kick off the page-index and i18n fetches now so they overlap the
  // nav-fragment load; both are memoized, so downstream callers reuse them
  const navIndexPromise = fetchNavIndex();
  const placeholdersPromise = fetchPlaceholders(getLocaleRoot());
  const fragment = await loadFragment(navPath);

  if (!fragment) {
    // eslint-disable-next-line no-console
    console.warn(`header: nav fragment not found at ${navPath}`);
    return;
  }

  const navIndexRows = await navIndexPromise;
  const showCountrySelectorSignIn = isSiteWideFlagEnabled(navIndexRows, 'showCountrySelectorSignIn');

  // resolve i18n strings into the shared label store before wiring any
  // handlers; each key falls back to its English default if unauthored
  resolveLabels(await placeholdersPromise);

  block.textContent = '';
  const nav = document.createElement('nav');
  nav.id = 'nav';
  while (fragment.firstElementChild) nav.append(fragment.firstElementChild);

  // brand, site/language, sign-in, and resume-application are all authored
  // blocks located by class anywhere in the nav fragment; primary/secondary
  // nav are derived from the page index instead (see buildNavFromIndex).
  // Grabbed before nav is cleared below - brand keeps a legacy fallback
  // (authored images in the first section) for pre-migration content.
  const brandSection = nav.querySelector('.brand')
    || nav.querySelector(':scope > #brand')
    || nav.children[0];
  const primaryNavExternalSection = nav.querySelector(':scope > #primary-nav-external');
  const siteSelectorBlock = nav.querySelector('.site-selector');
  // parsed once and shared by decorateSiteSelector (header dropdown) and
  // decorateSignIn (SBG's country-selector variant), so the block is only
  // ever read once regardless of how many places reuse its country data
  const siteSelectorRegions = parseSiteSelector(siteSelectorBlock);
  const languageSelectorBlock = nav.querySelector('.language-selector');
  const signInBlock = nav.querySelector('.sign-in');
  const searchBlock = nav.querySelector('.search');
  const resumeApplicationBlock = nav.querySelector('.resume-application');
  const {
    primaryNavSection,
    secondaryNavSection,
  } = await buildNavFromIndex(primaryNavExternalSection);
  nav.textContent = '';

  const primaryRow = document.createElement('div');
  primaryRow.className = 'nav-primary-row';
  // full-bleed row; actual content lives in this inner div, capped/centered
  // at the Figma frame width (see .nav-primary-row-inner in header.css)
  const primaryRowInner = document.createElement('div');
  primaryRowInner.className = 'nav-primary-row-inner';
  primaryRow.append(primaryRowInner);

  const hamburger = document.createElement('div');
  hamburger.className = 'nav-hamburger';
  hamburger.innerHTML = '<button type="button" aria-controls="nav"><span class="nav-hamburger-icon" aria-hidden="true"></span></button>';
  hamburger.querySelector('button').setAttribute('aria-label', labels.openNav);
  hamburger.addEventListener('click', () => toggleMenu(nav));
  primaryRowInner.append(hamburger);

  const brand = decorateBrand(brandSection);
  if (brand) primaryRowInner.append(brand);

  // clone before decorateNavList below mutates the original for desktop's
  // flat-list treatment (see buildMobileDrilldown)
  const drillOverlay = createMobileDrillOverlay(nav);
  const mobileDrilldown = buildMobileDrilldown(
    primaryNavSection?.cloneNode(true),
    secondaryNavSection,
    drillOverlay,
  );

  if (primaryNavSection) {
    primaryNavSection.className = 'nav-primary-sections';
    decorateNavList(primaryNavSection);
    primaryRowInner.append(primaryNavSection);
  }

  primaryRowInner.append(mobileDrilldown);
  primaryRowInner.append(decorateSiteSelector(siteSelectorRegions, languageSelectorBlock, {
    includeLanguage: showLanguageSelector,
  }));
  nav.append(primaryRow);

  const secondaryRow = document.createElement('div');
  secondaryRow.className = 'nav-secondary-row';
  const secondaryRowInner = document.createElement('div');
  secondaryRowInner.className = 'nav-secondary-row-inner';
  secondaryRow.append(secondaryRowInner);

  if (secondaryNavSection) {
    secondaryNavSection.className = 'nav-secondary-sections';
    decorateNavList(secondaryNavSection);
    secondaryRowInner.append(secondaryNavSection);
  }

  const tools = document.createElement('div');
  tools.className = 'nav-secondary-tools';
  const searchCta = decorateSearch(searchBlock);
  const signInCta = decorateSignIn(signInBlock, siteSelectorRegions, {
    useCountrySelector: showCountrySelectorSignIn,
    activeChannelLabel: getActivePrimaryLabel(primaryNavSection),
  });
  const resumeApplicationCta = decorateResumeApplication(resumeApplicationBlock);
  if (searchCta) tools.append(searchCta);
  if (signInCta) tools.append(signInCta);
  if (resumeApplicationCta) tools.append(resumeApplicationCta);
  secondaryRowInner.append(tools);
  nav.append(secondaryRow);

  decoratePrimaryTabs(primaryNavSection, secondaryNavSection);
  decorateSecondaryMegaMenu(nav, secondaryNavSection, drillOverlay);
  nav.append(drillOverlay.element);

  setExpanded(nav, false);
  toggleMenu(nav, false);
  isDesktop.addEventListener('change', () => toggleMenu(nav, false));

  // dismiss desktop popovers on Escape or an outside click - the per-trigger
  // handlers only toggle their own popover, so without this a click
  // elsewhere would leave them open
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || !isDesktop.matches) return;
    const open = nav.querySelector(OPEN_POPOVER_TRIGGERS);
    if (!open) return;
    closeDesktopPopovers(nav);
    open.focus();
  });
  document.addEventListener('pointerdown', (e) => {
    if (!isDesktop.matches || !(e.target instanceof Element)) return;
    if (!nav.querySelector(OPEN_POPOVER_TRIGGERS)) return;
    // a click inside an open panel (e.g. a flyout link) leaves it open; a
    // click on a trigger is left for that trigger's own handler to toggle
    if (e.target.closest(POPOVER_PANELS)) return;
    const trigger = e.target.closest(ANY_POPOVER_TRIGGER);
    // a click on a DIFFERENT L2 trigger already collapses every other L2
    // sibling itself (see decorateSecondaryMegaMenu) right before opening -
    // this global closer racing to flip the same siblings first was
    // observed to make the newly-clicked one fail to open, so leave L2-to-L2
    // switching entirely to that handler; still dismiss search/site-selector
    if (trigger?.matches(SECONDARY_NAV_LINK)) return;
    closeDesktopPopovers(nav, trigger);
  });

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.append(navWrapper);
}
