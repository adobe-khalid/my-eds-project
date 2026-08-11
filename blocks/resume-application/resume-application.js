/**
 * Resume Application is an authorable header block: it decorates itself
 * (default export) into a trigger button that opens a right-side drawer with
 * an authored Title (heading), Description (rich text) and a list of
 * Secondary Link items. header.js calls `decorateResumeApplication` directly
 * for placement, but the block also renders correctly on its own.
 */

import { moveInstrumentation } from '../../scripts/scripts.js';
import { openHeaderDrawer, readBlockItems, labels } from '../header/header-commons.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';

// a richtext field's row wraps its authored <p> content in an extra div -
// same convention as product-details-card.js's unwrapContent
function unwrapContent(field) {
  let inner = field;
  let [onlyChild] = inner.children;
  while (inner.children.length === 1 && onlyChild.tagName === 'DIV') {
    inner = onlyChild;
    [onlyChild] = inner.children;
  }
  return inner;
}

// builds the drawer's content: the block's own Title + Description rows
// (see _resume-application.json), followed by its repeatable Secondary Link
// rows. `instrument` moves each field's real data-aue-* instrumentation onto
// the built elements - only true for the one inline authoring preview so it
// stays directly editable; the click-triggered drawer gets a decorative
// clone of the description instead, since only one DOM location can own the
// real rich-text nodes at a time
function buildResumeApplicationPanel(block, { instrument = false } = {}) {
  const [titleRow, descriptionRow] = block.children;
  const panel = document.createElement('div');
  panel.className = 'resume-application-panel';

  const titleText = titleRow?.textContent.trim();
  if (titleText) {
    const heading = document.createElement('h2');
    heading.className = 'resume-application-title';
    heading.textContent = titleText;
    if (instrument) moveInstrumentation(titleRow.querySelector('[data-aue-prop]') || titleRow, heading);
    panel.append(heading);
  }

  if (descriptionRow?.textContent.trim()) {
    const description = document.createElement('div');
    description.className = 'resume-application-description';
    const content = unwrapContent(descriptionRow);
    if (instrument) {
      moveInstrumentation(descriptionRow.querySelector('[data-aue-prop]') || descriptionRow, description);
      description.append(...content.childNodes);
    } else {
      [...content.childNodes].forEach((node) => description.append(node.cloneNode(true)));
    }
    panel.append(description);
  }

  const links = document.createElement('div');
  links.className = 'nav-drawer-links resume-application-links';
  readBlockItems(block, ['label', 'link'], 2).forEach(({
    fields, cells, link, item,
  }) => {
    if (!fields.label && !link) return;
    const a = document.createElement('a');
    a.href = link?.getAttribute('href') || '#';
    a.className = 'nav-drawer-link';
    const labelSpan = document.createElement('span');
    labelSpan.textContent = fields.label;
    if (instrument) {
      moveInstrumentation(item, a);
      const labelEl = cells.label?.querySelector('[data-aue-prop]') || cells.label;
      if (labelEl) moveInstrumentation(labelEl, labelSpan);
    }
    a.append(labelSpan);
    links.append(a);
  });
  // reuses sign-in's drawer panel-content card look (see header.css) instead
  // of introducing a resume-application-specific one
  const panelContent = document.createElement('div');
  panelContent.className = 'nav-drawer-channel-panel-content';
  panelContent.append(links);
  panel.append(panelContent);

  return panel;
}

// builds the header's Resume Application trigger button, opening the
// authored panel as a right-side drawer on click. The button's own label is
// a fixed UI string (labels.resumeApplication), distinct from the block's
// authored Title field, which is the drawer's heading instead
export function decorateResumeApplication(block) {
  if (!block || !block.children.length) return null;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'resume-application';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = '<span class="icon-mask icon-document"></span><span class="resume-application-label"></span>';
  trigger.querySelector('.resume-application-label').textContent = labels.resumeApplication;
  trigger.addEventListener('click', () => {
    openHeaderDrawer(buildResumeApplicationPanel(block), labels.resumeApplication);
  });
  return trigger;
}

export default function decorate(block) {
  const built = decorateResumeApplication(block);
  if (!built) return;
  const rows = [...block.children];
  // while authoring, this moves each row's real instrumentation onto the
  // preview first, so nothing editable is lost by hiding the now-redundant
  // rows below - just relocated
  const preview = isAuthorEditMode()
    ? buildResumeApplicationPanel(block, { instrument: true })
    : null;
  rows.forEach((row) => { row.hidden = true; });
  block.append(built);
  if (preview) block.append(preview);
}
