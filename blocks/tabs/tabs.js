import { moveInstrumentation } from '../../scripts/scripts.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';
import {
  getLocaleRoot, isAuthorEditMode, isMobile, MOBILE_MEDIA_QUERY, scrollBelowHeader,
} from '../../scripts/utils/sb-decorators.js';
import { loadFragment } from '../fragment/fragment.js';

// isTablet() is bounded to 768-1023px and excludes desktop; tabs need >=768px.
const isTablistView = () => !isMobile();

let tabsSeq = 0;
function nextId(prefix) {
  tabsSeq += 1;
  return `${prefix}-${tabsSeq}`;
}

function parseTabItem(row) {
  const [titleCell, bodyCell, fragmentCell] = row.children;
  return {
    title: titleCell?.textContent.trim() || '',
    titleEl: titleCell?.querySelector('[data-aue-prop]') || titleCell,
    bodyCell,
    fragmentHref: fragmentCell?.querySelector('a[href]')?.getAttribute('href') || '',
    itemEl: row,
  };
}

const RESOURCE_ATTRS = ['data-aue-resource', 'data-aue-behavior', 'data-aue-type', 'data-aue-model', 'data-aue-label', 'data-aue-filter'];

// Lets UE resolve panel clicks to the Tab item, not the parent block.
function copyResourceInstrumentation(from, to) {
  RESOURCE_ATTRS.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value !== null) to.setAttribute(attr, value);
  });
}

// data-aue-model is authoring-only and stripped from published HTML, so use
// cell count instead: Tab items have 3 cells, the title row has 1.
const TAB_ITEM_FIELD_COUNT = 3;
function isTabItemRow(row) {
  return row.children.length === TAB_ITEM_FIELD_COUNT;
}

// title+titleType is rendered by the platform as an actual heading tag
// directly on titleRow (see accordion.js/get-app.js/page-title.js); reuse
// it rather than rebuilding a new element from raw text.
function buildBlockTitle(titleRow) {
  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (!heading) return null;
  moveInstrumentation(titleRow, heading);
  heading.classList.add('tabs-title');
  return heading;
}

function moveIndicator(indicator, trigger) {
  if (!indicator || !trigger) return;
  indicator.style.transform = `translateX(${trigger.offsetLeft}px)`;
  indicator.style.width = `${trigger.offsetWidth}px`;
}

function findActiveIndex(triggers, attr) {
  return Math.max(triggers.findIndex((t) => t.getAttribute(attr) === 'true'), 0);
}

function selectTablistItem(list, triggers, panels, index, indicator) {
  const showAll = isAuthorEditMode();
  list.setAttribute('role', 'tablist');
  triggers.forEach((trigger, i) => {
    const active = i === index;
    trigger.setAttribute('role', 'tab');
    trigger.setAttribute('aria-selected', String(active));
    trigger.removeAttribute('aria-expanded');
    trigger.tabIndex = active ? 0 : -1;
  });
  panels.forEach((panel, i) => {
    panel.setAttribute('role', 'tabpanel');
    panel.inert = showAll ? false : i !== index;
    panel.classList.remove('tabs-panel-expanded');
  });
  moveIndicator(indicator, triggers[index]);
}

function toggleAccordionItem(trigger, panel, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.classList.toggle('tabs-panel-expanded', expanded);
}

function applyAccordion(list, triggers, panels, activeIndex) {
  const showAll = isAuthorEditMode();
  list.removeAttribute('role');
  triggers.forEach((trigger) => {
    trigger.removeAttribute('role');
    trigger.removeAttribute('aria-selected');
    trigger.tabIndex = 0;
  });
  panels.forEach((panel, i) => {
    panel.removeAttribute('role');
    panel.inert = false;
    toggleAccordionItem(triggers[i], panel, showAll || i === activeIndex);
  });
}

let dropdownModulePromise;
function loadDropdownModule() {
  if (!dropdownModulePromise) {
    dropdownModulePromise = import('../dropdown/dropdown.js').then((mod) => mod.default);
  }
  return dropdownModulePromise;
}

// Mobile dropdown: swaps the trigger row for blocks/dropdown, loaded on
// demand. Panels toggle via .tabs-panel-expanded, same as the accordion.
async function applyDropdownMode(ctx, activeIndex) {
  const {
    triggers, panels, items, list, card, placeholders, dropdownState,
  } = ctx;
  const showAll = isAuthorEditMode();

  triggers.forEach((trigger) => {
    trigger.removeAttribute('role');
    trigger.removeAttribute('aria-selected');
    trigger.removeAttribute('aria-expanded');
  });
  panels.forEach((panel, i) => {
    panel.removeAttribute('role');
    panel.inert = false;
    panel.classList.toggle('tabs-panel-expanded', showAll || i === activeIndex);
  });

  list.classList.add('tabs-list-hidden');
  list.removeAttribute('role');

  if (dropdownState.instance) {
    dropdownState.instance.element.classList.remove('tabs-dropdown-hidden');
    dropdownState.instance.setSelected(activeIndex);
    return;
  }

  const createDropdown = await loadDropdownModule();
  dropdownState.instance = await createDropdown({
    placeholder: placeholders.selectTab || 'Select a tab',
    options: items.map((item) => ({ label: item.title })),
    selectedIndex: activeIndex,
    onChange: (index) => {
      panels.forEach((panel, i) => {
        panel.classList.toggle('tabs-panel-expanded', i === index);
      });
    },
  });
  dropdownState.instance.element.classList.add('tabs-dropdown');
  // outside .tabs-frame, below .tabs-title (card is already attached)
  card.before(dropdownState.instance.element);
}

function bindKeyboardNav(list, triggers, panels, indicator) {
  list.addEventListener('keydown', (e) => {
    if (!isTablistView()) return;
    const current = triggers.indexOf(document.activeElement);
    if (current === -1) return;
    let next;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % triggers.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (current - 1 + triggers.length) % triggers.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = triggers.length - 1;
    else return;
    e.preventDefault();
    selectTablistItem(list, triggers, panels, next, indicator);
    triggers[next].focus();
  });
}

async function loadPanelFragment(panel, fragmentHref) {
  if (!fragmentHref) return;
  const fragment = await loadFragment(fragmentHref);
  if (!fragment) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'tabs-panel-body';
  wrapper.append(...fragment.childNodes);
  panel.replaceChildren(wrapper);
}

export default async function decorate(block) {
  const placeholders = await fetchPlaceholders(getLocaleRoot());
  const rows = [...block.children];
  const itemRows = rows.filter(isTabItemRow);
  const [titleRow, descriptionRow] = rows.filter((row) => !itemRows.includes(row));
  const titleEl = buildBlockTitle(titleRow);
  const description = descriptionRow?.querySelector(':scope > div > div') || descriptionRow?.querySelector(':scope > div');
  if (description) {
    moveInstrumentation(descriptionRow, description);
    description.classList.add('tabs-description');
  }
  const items = itemRows.map(parseTabItem);
  const isUnderline = block.classList.contains('tabs-v2');
  const useMobileDropdown = block.classList.contains('tabs-mobile-dropdown');
  const dropdownState = {};

  const list = document.createElement('div');
  list.className = 'tabs-list';
  list.setAttribute('aria-label', placeholders.tabs || 'Tabs');

  const indicator = isUnderline ? document.createElement('span') : null;
  if (indicator) {
    indicator.className = 'tabs-indicator';
    indicator.setAttribute('aria-hidden', 'true');
  }

  const panelsWrap = document.createElement('div');
  panelsWrap.className = 'tabs-panels';

  const triggers = [];
  const panels = [];
  let firstPanelReady;

  items.forEach((item, i) => {
    const tabId = nextId('tabs-tab');
    const panelId = nextId('tabs-panel');

    const panel = document.createElement('div');
    panel.className = 'tabs-panel';
    panel.id = panelId;
    panel.setAttribute('aria-labelledby', tabId);
    panel.tabIndex = 0;
    panel.style.order = i * 2 + 1;
    if (item.itemEl) {
      copyResourceInstrumentation(item.itemEl, panel);
      // Distinguishes trigger vs panel in the UE content tree.
      panel.setAttribute('data-aue-label', item.title ? `Tab Panel - ${item.title}` : 'Tab Panel');
    }
    if (item.bodyCell) {
      item.bodyCell.classList.add('tabs-panel-body');
      panel.append(item.bodyCell);
    }
    panelsWrap.append(panel);
    panels.push(panel);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'tabs-trigger';
    trigger.id = tabId;
    trigger.setAttribute('aria-controls', panelId);
    trigger.style.order = i * 2;
    const label = document.createElement('span');
    label.className = 'tabs-trigger-label';
    label.textContent = item.title;
    if (item.titleEl) moveInstrumentation(item.titleEl, label);
    trigger.append(label);
    if (item.itemEl) moveInstrumentation(item.itemEl, trigger);
    list.append(trigger);
    triggers.push(trigger);

    trigger.addEventListener('click', () => {
      if (isAuthorEditMode()) return;
      if (isTablistView()) {
        selectTablistItem(list, triggers, panels, i, indicator);
      } else if (!useMobileDropdown) {
        applyAccordion(list, triggers, panels, i);
      }
      scrollBelowHeader(trigger);
    });

    const fragmentReady = loadPanelFragment(panel, item.fragmentHref);
    // Panel 0 is always initially visible, so await its fragment to avoid CLS.
    if (i === 0) firstPanelReady = fragmentReady;
  });

  if (indicator) list.append(indicator);
  bindKeyboardNav(list, triggers, panels, indicator);

  const card = document.createElement('div');
  card.className = 'tabs-frame';
  card.append(list, panelsWrap);

  await firstPanelReady;

  // attached before mode-branching so applyDropdownMode's card.before() works
  block.replaceChildren(...(titleEl ? [titleEl] : []), ...(description ? [description] : []), card);

  const dropdownCtx = {
    triggers, panels, items, list, card, placeholders, dropdownState,
  };

  if (isTablistView()) {
    selectTablistItem(list, triggers, panels, 0, indicator);
  } else if (useMobileDropdown) {
    await applyDropdownMode(dropdownCtx, 0);
  } else {
    applyAccordion(list, triggers, panels, 0);
  }

  window.matchMedia(MOBILE_MEDIA_QUERY).addEventListener('change', (e) => {
    if (!e.matches) {
      list.classList.remove('tabs-list-hidden');
      dropdownState.instance?.element.classList.add('tabs-dropdown-hidden');
      selectTablistItem(list, triggers, panels, findActiveIndex(triggers, 'aria-expanded'), indicator);
    } else if (useMobileDropdown) {
      applyDropdownMode(dropdownCtx, findActiveIndex(triggers, 'aria-selected'));
    } else {
      applyAccordion(list, triggers, panels, findActiveIndex(triggers, 'aria-selected'));
    }
  });

  if (indicator) {
    const observer = new ResizeObserver(() => {
      if (!isTablistView()) return;
      moveIndicator(indicator, triggers.find((t) => t.getAttribute('aria-selected') === 'true'));
    });
    triggers.forEach((trigger) => observer.observe(trigger));
  }
}
