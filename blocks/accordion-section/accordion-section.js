import { fetchPlaceholders } from '../../scripts/placeholders.js';
import { loadCSS } from '../../scripts/aem.js';
import {
  getLocaleRoot, isAuthorEditMode, scrollBelowHeader, ACCORDION_TRANSITION_MS,
} from '../../scripts/utils/sb-decorators.js';

/**
 * Reads a panel's title from its "accordionHeading" field (_accordion-section.json),
 * falling back to the live authored DOM node inside the Universal Editor canvas,
 * where the platform's data-accordionheading promotion doesn't happen.
 * @param {Element} panel
 * @param {Object} placeholders
 * @returns {string}
 */
function getPanelTitle(panel, placeholders) {
  const promoted = panel.dataset.accordionheading?.trim();
  if (promoted) return promoted;
  const authored = panel.querySelector('[data-aue-prop="accordionHeading"]')?.textContent.trim();
  return authored || placeholders.accordionSection || 'Accordion item';
}

function toggleItem(trigger, gridPanel, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  gridPanel.classList.toggle('accordion-panel-expanded', expanded);
}

// Reuses blocks/accordion/accordion.css's own structure and class names -
// .accordion-panel (grid collapse) > .accordion-panel-body (opacity fade,
// its one child) > divider + content.
function buildGridPanel(panel) {
  const gridPanel = document.createElement('div');
  gridPanel.className = 'accordion-panel';

  const bodyWrapper = document.createElement('div');
  bodyWrapper.className = 'accordion-panel-body';

  const divider = document.createElement('div');
  divider.className = 'accordion-panel-divider';
  divider.setAttribute('aria-hidden', 'true');
  bodyWrapper.append(divider);

  const content = document.createElement('div');
  content.className = 'accordion-panel-content';
  [...panel.children].forEach((child) => {
    if (child.classList.contains('section-metadata')) return;
    content.append(child);
  });
  bodyWrapper.append(content);

  gridPanel.append(bodyWrapper);
  return gridPanel;
}

function decoratePanel(panel, {
  index, groupId, triggers, gridPanels, allowMultiple, openFirst, placeholders,
}) {
  if (panel.dataset.accordionSectionDecorated === 'true') return;
  panel.dataset.accordionSectionDecorated = 'true';
  // reuses blocks/accordion/accordion.css's .accordion rules unchanged
  panel.classList.add('accordion');

  const title = getPanelTitle(panel, placeholders);
  const panelId = panel.id || `${groupId}-panel-${index}`;
  const headerId = `${panelId}-header`;
  const bodyId = `${panelId}-body`;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'accordion-trigger';
  trigger.id = headerId;
  trigger.setAttribute('aria-controls', bodyId);
  trigger.textContent = title;

  const gridPanel = buildGridPanel(panel);
  gridPanel.id = bodyId;
  gridPanel.setAttribute('aria-labelledby', headerId);

  const header = document.createElement('h3');
  header.className = 'accordion-header';
  header.append(trigger);

  // plain div so styles.css's `main > .section > div` rule sizes it
  const card = document.createElement('div');
  card.className = 'accordion-item';
  card.append(header, gridPanel);
  panel.replaceChildren(card);

  toggleItem(trigger, gridPanel, openFirst && index === 0);

  trigger.addEventListener('click', () => {
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';

    const othersToClose = expanded && !allowMultiple
      ? triggers.filter((t, i) => t !== trigger && gridPanels[i]?.classList.contains('accordion-panel-expanded'))
      : [];
    othersToClose.forEach((t) => toggleItem(t, gridPanels[triggers.indexOf(t)], false));

    const openThis = () => {
      toggleItem(trigger, gridPanel, expanded);
      if (expanded) scrollBelowHeader(trigger);
    };
    // sequence so the two don't animate over each other
    if (othersToClose.length) setTimeout(openThis, ACCORDION_TRANSITION_MS);
    else openThis();
  });

  triggers[index] = trigger;
  gridPanels[index] = gridPanel;
}

/**
 * Decorates the synthetic controller block's sibling Accordion Section panels
 * (see buildAccordionSectionAutoBlocks in scripts.js). In the Universal
 * Editor canvas, panels are left untouched as plain stacked sections instead
 * - checked here rather than earlier in scripts.js, which runs too early to
 * reliably detect the canvas (see the comment on buildAutoBlocks there).
 * @param {Element} block
 */
export default async function decorate(block) {
  if (isAuthorEditMode()) return;

  const groupId = block.dataset.accordionSectionGroup;
  if (!groupId) return;

  const main = block.closest('main');
  if (!main) return;

  const panels = [...main.children].filter((el) => el.dataset.accordionSectionGroup === groupId);
  if (!panels.length) return;

  const [placeholders] = await Promise.all([
    fetchPlaceholders(getLocaleRoot()),
    // reuses blocks/accordion's own styles - see the "accordion" class added above
    loadCSS(`${window.hlx.codeBasePath}/blocks/accordion/accordion.css`),
  ]);
  const allowMultiple = panels.some((panel) => panel.classList.contains('accordion-section-multi'));
  const openFirst = panels.some((panel) => panel.classList.contains('accordion-section-open-first'));
  const triggers = [];
  const gridPanels = [];

  panels.forEach((panel, index) => {
    decoratePanel(panel, {
      index, groupId, triggers, gridPanels, allowMultiple, openFirst, placeholders,
    });
  });
}
