import { moveInstrumentation } from '../../scripts/scripts.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';
import { getLocaleRoot, isAuthorEditMode, scrollBelowHeader } from '../../scripts/utils/sb-decorators.js';
import { loadFragment } from '../fragment/fragment.js';

let accordionSeq = 0;
function nextId(prefix) {
  accordionSeq += 1;
  return `${prefix}-${accordionSeq}`;
}

// An Accordion Item row always has 3 cells (title, body, bodyFragment - see
// _accordion.json's "accordion-item" model), while the block's own title/
// description rows have 1. data-aue-model is authoring-only and stripped
// from published HTML, so this can't rely on it (see tabs.js for the same fix).
const ITEM_FIELD_COUNT = 3;
function isAccordionItemRow(row) {
  return row.children.length === ITEM_FIELD_COUNT;
}

function parseAccordionItem(row) {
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

// Copies (not moves) so UE resolves panel clicks to the Item, not the parent block.
function copyResourceInstrumentation(from, to) {
  RESOURCE_ATTRS.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value !== null) to.setAttribute(attr, value);
  });
}

// title+titleType is rendered by the platform as an actual heading tag
// directly on titleRow (see AGENTS.md discussion in get-app.js/page-title.js);
// reuse it rather than rebuilding a new element from raw text.
function buildBlockTitle(titleRow) {
  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (!heading) return null;
  moveInstrumentation(titleRow, heading);
  heading.classList.add('accordion-title');
  return heading;
}

function toggleItem(trigger, panel, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.classList.toggle('accordion-panel-expanded', expanded);
}

// The V2 variant needs a divider line above a padded/rounded content box,
// while V1 is flush text - both live inside one .accordion-panel-body (the
// sole grid child .accordion-panel needs for its 0fr/1fr collapse animation)
// so the divider can be toggled purely by CSS without an extra grid row.
function buildPanelBody(bodyCell) {
  const bodyWrapper = document.createElement('div');
  bodyWrapper.className = 'accordion-panel-body';

  const divider = document.createElement('div');
  divider.className = 'accordion-panel-divider';
  divider.setAttribute('aria-hidden', 'true');
  bodyWrapper.append(divider);

  if (bodyCell) {
    bodyCell.classList.add('accordion-panel-content');
    bodyWrapper.append(bodyCell);
  }
  return bodyWrapper;
}

async function loadPanelFragment(bodyWrapper, fragmentHref) {
  if (!fragmentHref) return;
  const fragment = await loadFragment(fragmentHref);
  if (!fragment) return;
  const content = document.createElement('div');
  content.className = 'accordion-panel-content';
  content.append(...fragment.childNodes);
  const existing = bodyWrapper.querySelector('.accordion-panel-content');
  if (existing) existing.replaceWith(content);
  else bodyWrapper.append(content);
}

export default async function decorate(block) {
  const placeholders = await fetchPlaceholders(getLocaleRoot());
  const rows = [...block.children];
  const itemRows = rows.filter(isAccordionItemRow);
  const [titleRow, descriptionRow] = rows.filter((row) => !itemRows.includes(row));
  const items = itemRows.map(parseAccordionItem);

  const titleEl = buildBlockTitle(titleRow);

  const description = descriptionRow?.querySelector(':scope > div > div') || descriptionRow?.querySelector(':scope > div');
  if (description) {
    moveInstrumentation(descriptionRow, description);
    description.classList.add('accordion-description');
  }

  const openFirstPanel = block.classList.contains('open-first-panel');
  const allowMultiple = block.classList.contains('accordion-multi');
  const showAll = isAuthorEditMode();

  const list = document.createElement('div');
  list.className = 'accordion-list';
  list.setAttribute('aria-label', placeholders.accordion || 'Accordion');

  const triggers = [];
  const panels = [];

  items.forEach((item, i) => {
    const headerId = nextId('accordion-header');
    const panelId = nextId('accordion-panel');

    const panel = document.createElement('div');
    panel.className = 'accordion-panel';
    panel.id = panelId;
    panel.setAttribute('aria-labelledby', headerId);
    if (item.itemEl) {
      copyResourceInstrumentation(item.itemEl, panel);
      // Distinguishes trigger vs panel in the UE content tree.
      panel.setAttribute('data-aue-label', item.title ? `Accordion Panel - ${item.title}` : 'Accordion Panel');
    }
    const bodyWrapper = buildPanelBody(item.bodyCell);
    panel.append(bodyWrapper);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'accordion-trigger';
    trigger.id = headerId;
    trigger.setAttribute('aria-controls', panelId);
    const label = document.createElement('span');
    label.className = 'accordion-trigger-label';
    label.textContent = item.title;
    if (item.titleEl) moveInstrumentation(item.titleEl, label);
    trigger.append(label);
    if (item.itemEl) moveInstrumentation(item.itemEl, trigger);

    triggers.push(trigger);
    panels.push(panel);

    toggleItem(trigger, panel, showAll || (openFirstPanel && i === 0));

    trigger.addEventListener('click', () => {
      if (isAuthorEditMode()) return;
      const expanded = trigger.getAttribute('aria-expanded') !== 'true';
      if (expanded && !allowMultiple) {
        triggers.forEach((t, j) => {
          if (t !== trigger) toggleItem(t, panels[j], false);
        });
      }
      toggleItem(trigger, panel, expanded);
      if (expanded) scrollBelowHeader(trigger);
    });

    const header = document.createElement('h3');
    header.className = 'accordion-header';
    header.append(trigger);

    const wrapper = document.createElement('div');
    wrapper.className = 'accordion-item';
    wrapper.append(header, panel);
    list.append(wrapper);

    loadPanelFragment(bodyWrapper, item.fragmentHref);
  });

  block.replaceChildren(...(titleEl ? [titleEl] : []), ...(description ? [description] : []), list);
}
