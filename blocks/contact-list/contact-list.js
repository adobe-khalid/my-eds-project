import { moveInstrumentation } from '../../scripts/scripts.js';

function getText(field) {
  if (!field) return '';
  return field.textContent.replace(/\s+/g, ' ').trim();
}

// a field's own instrumentation can land directly on the leaf content
// element rather than on a wrapping cell, so this checks both before
// assuming a wrapper needs to be searched into further (see
// buttons-list-carousel.js's findIcon/getContentRoot for the same idea)
function findTag(field, tag) {
  if (!field) return null;
  return field.matches?.(tag) ? field : field.querySelector(tag);
}

// AEM wraps a field cell's actual content in an extra div before the real
// authored markup - this drills down through single-child-div wrappers to
// reach it directly (see product-details-card.js for the same pattern)
function unwrap(field) {
  let inner = field;
  let [onlyChild] = inner.children;
  while (inner.children.length === 1 && onlyChild.tagName === 'DIV') {
    inner = onlyChild;
    [onlyChild] = inner.children;
  }
  return inner;
}

function buildAdditionalInfo(nodes) {
  if (!nodes.length) return null;
  const el = document.createElement('div');
  el.className = 'contact-list-additional-info';
  el.append(...nodes);
  return el;
}

// authors reuse the same label/value pair for a phone number or an email
// address - the href (and whether it's a link at all) is inferred from the
// shape of the value rather than an extra "type" field to author
function toHref(value) {
  if (value.includes('@')) return `mailto:${value}`;
  const digits = value.replace(/[^\d+]/g, '');
  if (digits.replace(/\D/g, '').length >= 6) return `tel:${digits}`;
  return null;
}

// "content_contactMethods" (a multi container) renders each entry's
// label/value as flat siblings separated by <hr> elements (a leading and
// trailing <hr> bookend the whole list too), rather than as a <ul>/<li> per
// entry - see buttons-list-carousel.js's splitCardGroups() for the same shape
function splitMultiGroups(nodes) {
  const groups = [];
  let current = [];
  nodes.forEach((node) => {
    if (node.tagName === 'HR') {
      if (current.length) groups.push(current);
      current = [];
    } else {
      current.push(node);
    }
  });
  if (current.length) groups.push(current);
  return groups;
}

function buildContactMethodRow([labelField, valueField]) {
  const labelText = getText(labelField);
  const valueText = getText(valueField);
  if (!valueText) return null;

  const li = document.createElement('li');
  li.className = 'contact-list-info-row';

  if (labelText) {
    const label = document.createElement('span');
    label.className = 'contact-list-label';
    label.textContent = labelText;
    moveInstrumentation(labelField, label);
    li.append(label);
  }

  const href = toHref(valueText);
  const value = document.createElement(href ? 'a' : 'span');
  value.className = 'contact-list-value';
  if (href) value.href = href;
  value.textContent = valueText;
  moveInstrumentation(valueField, value);
  li.append(value);

  return li;
}

/**
 * Builds one entry from an authored "Contact List Item" row.
 * @param {Element} row
 * @returns {Element} an <li class="contact-list-item">
 */
function buildCard(row) {
  const li = document.createElement('li');
  li.className = 'contact-list-item';
  moveInstrumentation(row, li);

  // fetchFromContentFragment, reference and title each get their own cell,
  // but content_additionalInfo/content_contactMethods collapse into one
  // shared trailing cell - fields sharing a name prefix (the "content_"
  // here) are exported as a single cell, not one each, so there's no
  // separate cell to look these up in individually (see contact-tile.js)
  const [fetchCell, referenceCell, titleCell, contentCell] = row.children;
  const useContentFragment = getText(fetchCell).toLowerCase() === 'true';

  if (useContentFragment) {
    const link = findTag(referenceCell, 'a');
    if (link) li.append(link);
    else li.classList.add('contact-list-item-empty');
    return li;
  }

  const heading = findTag(titleCell, 'h2, h3, h4, p');
  if (heading) heading.classList.add('contact-list-title');

  // within the shared cell: the additional-info paragraphs come first,
  // then the contact-methods groups starting at the first <hr>
  const nodes = contentCell ? [...unwrap(contentCell).children] : [];
  const hrIndex = nodes.findIndex((node) => node.tagName === 'HR');
  const infoNodes = nodes.slice(0, hrIndex === -1 ? nodes.length : hrIndex);
  const methodNodes = hrIndex === -1 ? [] : nodes.slice(hrIndex);

  const additionalInfo = buildAdditionalInfo(infoNodes);

  if (heading) li.append(heading);
  if (additionalInfo) li.append(additionalInfo);

  const infoRows = splitMultiGroups(methodNodes)
    .map(buildContactMethodRow)
    .filter(Boolean);
  if (infoRows.length) {
    const list = document.createElement('ul');
    list.className = 'contact-list-info';
    list.append(...infoRows);
    li.append(list);
  }

  if (!li.children.length) li.classList.add('contact-list-item-empty');
  return li;
}

/**
 * loads and decorates the contact list block
 * @param {Element} block The contact-list block element
 */
export default function decorate(block) {
  const list = document.createElement('ul');
  list.className = 'contact-list-items';
  list.append(...[...block.children].map(buildCard));
  block.replaceChildren(list);
}
