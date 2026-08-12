import { fetchPlaceholders } from '../../scripts/placeholders.js';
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

function toggleItem(trigger, panel, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.classList.toggle('accordion-section-expanded', expanded);
}

/**
 * Moves a panel's authored blocks (untouched) into one body element. They
 * must end up as a single child here - .accordion-section-body's grid 0fr
 * collapse only governs one row, so more than one direct child would leave
 * the extras in an implicit auto-sized row that never collapses.
 * @param {Element} panel
 * @returns {Element}
 */
function buildPanelBody(panel) {
  const body = document.createElement('div');
  body.className = 'accordion-section-body';

  // divider + content share this one wrapper, for the same reason as above
  const inner = document.createElement('div');
  inner.className = 'accordion-section-inner';

  const divider = document.createElement('div');
  divider.className = 'accordion-section-divider';
  divider.setAttribute('aria-hidden', 'true');
  inner.append(divider);

  const content = document.createElement('div');
  content.className = 'accordion-section-content';
  [...panel.children].forEach((child) => {
    if (child.classList.contains('section-metadata')) return;
    content.append(child);
  });
  inner.append(content);

  body.append(inner);
  return body;
}

function decoratePanel(panel, {
  index, groupId, triggers, panels, allowMultiple, openFirst, placeholders,
}) {
  if (panel.dataset.accordionSectionDecorated === 'true') return;
  panel.dataset.accordionSectionDecorated = 'true';
  // needed for accordion-section.css - nothing else adds this class
  panel.classList.add('accordion-section');

  const title = getPanelTitle(panel, placeholders);
  const panelId = panel.id || `${groupId}-panel-${index}`;
  const headerId = `${panelId}-header`;
  const bodyId = `${panelId}-body`;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'accordion-section-trigger';
  trigger.id = headerId;
  trigger.setAttribute('aria-controls', bodyId);
  trigger.textContent = title;

  const body = buildPanelBody(panel);
  body.id = bodyId;
  body.setAttribute('aria-labelledby', headerId);

  const header = document.createElement('h3');
  header.className = 'accordion-section-header';
  header.append(trigger);

  // plain div so styles.css's `main > .section > div` rule sizes it
  const card = document.createElement('div');
  card.className = 'accordion-section-card';
  card.append(header, body);
  panel.replaceChildren(card);

  toggleItem(trigger, panel, isAuthorEditMode() || (openFirst && index === 0));

  trigger.addEventListener('click', () => {
    if (isAuthorEditMode()) return;
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';

    const othersToClose = expanded && !allowMultiple
      ? triggers.filter((t, i) => t !== trigger && panels[i]?.classList.contains('accordion-section-expanded'))
      : [];
    othersToClose.forEach((t) => toggleItem(t, panels[triggers.indexOf(t)], false));

    const openThis = () => {
      toggleItem(trigger, panel, expanded);
      if (expanded) scrollBelowHeader(trigger);
    };
    // sequence so the two don't animate over each other
    if (othersToClose.length) setTimeout(openThis, ACCORDION_TRANSITION_MS);
    else openThis();
  });

  triggers[index] = trigger;
}

/**
 * Decorates the synthetic controller block's sibling Accordion Section panels
 * (see buildAccordionSectionAutoBlocks in scripts.js).
 * @param {Element} block
 */
export default async function decorate(block) {
  const groupId = block.dataset.accordionSectionGroup;
  if (!groupId) return;

  const main = block.closest('main');
  if (!main) return;

  const panels = [...main.children].filter((el) => el.dataset.accordionSectionGroup === groupId);
  if (!panels.length) return;

  const placeholders = await fetchPlaceholders(getLocaleRoot());
  const allowMultiple = panels.some((panel) => panel.classList.contains('accordion-section-multi'));
  const openFirst = panels.some((panel) => panel.classList.contains('accordion-section-open-first'));
  const triggers = [];

  panels.forEach((panel, index) => {
    decoratePanel(panel, {
      index, groupId, triggers, panels, allowMultiple, openFirst, placeholders,
    });
  });
}
