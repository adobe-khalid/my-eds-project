import { moveInstrumentation } from '../../scripts/scripts.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';
import {
  getLocaleRoot, isAuthorEditMode, MOBILE_MEDIA_QUERY, scrollBelowHeader,
} from '../../scripts/utils/sb-decorators.js';
import {
  isTablistView, selectTablistItem, applyAccordion, applyDropdownMode,
  bindKeyboardNav, findActiveIndex, moveIndicator,
} from '../../scripts/utils/tablist.js';
import { loadFragment } from '../fragment/fragment.js';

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
