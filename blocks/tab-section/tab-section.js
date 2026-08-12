import { fetchPlaceholders } from '../../scripts/placeholders.js';
import { loadSection, loadCSS } from '../../scripts/aem.js';
import {
  getLocaleRoot, isAuthorEditMode, MOBILE_MEDIA_QUERY, scrollBelowHeader,
} from '../../scripts/utils/sb-decorators.js';
import {
  isTablistView, selectTablistItem, applyAccordion, applyDropdownMode,
  bindKeyboardNav, findActiveIndex, moveIndicator,
} from '../../scripts/utils/tablist.js';

let tabSectionSeq = 0;
function nextId(prefix) {
  tabSectionSeq += 1;
  return `${prefix}-${tabSectionSeq}`;
}

/**
 * Reads a panel's title from its "tabHeading" field (_tab-section.json),
 * falling back to the live authored DOM node inside the Universal Editor
 * canvas, where the platform's data-tabheading promotion doesn't happen.
 * @param {Element} panel
 * @param {Object} placeholders
 * @returns {string}
 */
function getPanelTitle(panel, placeholders) {
  const promoted = panel.dataset.tabheading?.trim();
  if (promoted) return promoted;
  const authored = panel.querySelector('[data-aue-prop="tabHeading"]')?.textContent.trim();
  return authored || placeholders.tabSection || 'Tab item';
}

// Empty tab trigger + panel shell - content is filled in by fillTabPanel.
function buildTabShell(title) {
  const tabId = nextId('tab-section-tab');
  const panelId = nextId('tab-section-panel');

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'tabs-trigger';
  trigger.id = tabId;
  trigger.setAttribute('aria-controls', panelId);
  const label = document.createElement('span');
  label.className = 'tabs-trigger-label';
  label.textContent = title;
  trigger.append(label);

  const panel = document.createElement('div');
  panel.className = 'tabs-panel';
  panel.id = panelId;
  panel.setAttribute('aria-labelledby', tabId);
  panel.tabIndex = 0;

  const body = document.createElement('div');
  body.className = 'tabs-panel-body';
  panel.append(body);

  return { trigger, panel, body };
}

// Moves a source panel's blocks into its tab panel body, then hides the
// now-empty source section (kept in the DOM for Universal Editor).
async function fillTabPanel(sourcePanel, body) {
  await loadSection(sourcePanel);
  [...sourcePanel.children].forEach((child) => {
    if (child.classList.contains('section-metadata')) return;
    body.append(child);
  });
  sourcePanel.hidden = true;
}

/**
 * Decorates the synthetic controller block's sibling Tab Section panels,
 * assembling their content into a real tabs UI mirroring blocks/tabs.
 * Checked here, not in scripts.js's buildAutoBlocks, since that runs too
 * early to reliably detect the Universal Editor canvas (see comment there).
 * @param {Element} block
 */
export default async function decorate(block) {
  if (isAuthorEditMode()) return;

  const groupId = block.dataset.tabSectionGroup;
  if (!groupId) return;

  const main = block.closest('main');
  if (!main) return;

  const panels = [...main.children].filter((el) => el.dataset.tabSectionGroup === groupId);
  if (!panels.length) return;

  const [placeholders] = await Promise.all([
    fetchPlaceholders(getLocaleRoot()),
    // reuses blocks/tabs's own styles - see the "tabs" class added below
    loadCSS(`${window.hlx.codeBasePath}/blocks/tabs/tabs.css`),
  ]);
  const titles = panels.map((panel) => getPanelTitle(panel, placeholders));

  const isUnderline = panels.some((panel) => panel.classList.contains('tabs-v2'));
  const useMobileDropdown = panels.some((panel) => panel.classList.contains('tabs-mobile-dropdown'));
  const bgNeutral = panels.some((panel) => panel.classList.contains('tabs-bg-neutral'));
  // Style lives on each panel; tabs.css's variant rules key off the controller
  block.classList.add('tabs');
  if (isUnderline) block.classList.add('tabs-v2');
  if (bgNeutral) block.classList.add('tabs-bg-neutral');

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
  const tabPanels = [];
  let firstPanelReady;

  panels.forEach((sourcePanel, i) => {
    const { trigger, panel, body } = buildTabShell(titles[i]);
    trigger.style.order = i * 2;
    panel.style.order = i * 2 + 1;
    list.append(trigger);
    panelsWrap.append(panel);
    triggers.push(trigger);
    tabPanels.push(panel);

    trigger.addEventListener('click', () => {
      if (isTablistView()) {
        selectTablistItem(list, triggers, tabPanels, i, indicator);
      } else if (!useMobileDropdown) {
        applyAccordion(list, triggers, tabPanels, i);
      }
      scrollBelowHeader(trigger);
    });

    const panelReady = fillTabPanel(sourcePanel, body);
    // Panel 0 is always initially visible, so await its content to avoid CLS.
    if (i === 0) firstPanelReady = panelReady;
  });

  if (indicator) list.append(indicator);
  bindKeyboardNav(list, triggers, tabPanels, indicator);

  const card = document.createElement('div');
  card.className = 'tabs-frame';
  card.append(list, panelsWrap);

  await firstPanelReady;

  block.append(card);
  block.classList.add('tab-section-ready');

  const dropdownCtx = {
    triggers,
    panels: tabPanels,
    items: titles.map((title) => ({ title })),
    list,
    card,
    placeholders,
    dropdownState: {},
  };

  if (isTablistView()) {
    selectTablistItem(list, triggers, tabPanels, 0, indicator);
  } else if (useMobileDropdown) {
    await applyDropdownMode(dropdownCtx, 0);
  } else {
    applyAccordion(list, triggers, tabPanels, 0);
  }

  window.matchMedia(MOBILE_MEDIA_QUERY).addEventListener('change', (e) => {
    if (!e.matches) {
      list.classList.remove('tabs-list-hidden');
      dropdownCtx.dropdownState.instance?.element.classList.add('tabs-dropdown-hidden');
      selectTablistItem(list, triggers, tabPanels, findActiveIndex(triggers, 'aria-expanded'), indicator);
    } else if (useMobileDropdown) {
      applyDropdownMode(dropdownCtx, findActiveIndex(triggers, 'aria-selected'));
    } else {
      applyAccordion(list, triggers, tabPanels, findActiveIndex(triggers, 'aria-selected'));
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
