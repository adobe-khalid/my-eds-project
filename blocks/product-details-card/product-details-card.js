import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

const VARIATIONS = ['generic', 'single-currency', 'multi-currency'];

function getVariation(block) {
  return VARIATIONS.find((variation) => block.classList.contains(variation)) || 'generic';
}

// AEM's block export wraps a container field's own leaf fields in an extra
// div (or more) before the actual authored <p>/<a> content, and the exact
// depth isn't reliable - so instead of indexing row.children directly, this
// walks down through wrapper divs and collects the actual leaf elements
// (<p>/<a>) in document order, which is what's actually positionally stable
function leafFields(row) {
  if (!row) return [];
  const walk = (el) => {
    if (el.tagName === 'P' || el.tagName === 'A') return [el];
    const kids = [...el.children];
    if (!kids.length) return [el];
    return kids.flatMap(walk);
  };
  return walk(row);
}

function cellText(row, index) {
  return leafFields(row)[index]?.textContent.trim() || '';
}

function buildImage(field) {
  const img = field?.querySelector('img');
  if (!img) return null;
  const picture = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
  moveInstrumentation(img, picture.querySelector('img'));
  const wrapper = document.createElement('div');
  wrapper.className = 'product-details-card-image';
  wrapper.append(picture);
  return wrapper;
}

// a richtext field's row wraps its actual <p> content in an extra div (see
// leafFields above) - this drills down through single-div wrappers to reach
// that content directly, instead of carrying the wrapper into the output
function unwrapContent(field) {
  let inner = field;
  let [onlyChild] = inner.children;
  while (inner.children.length === 1 && onlyChild.tagName === 'DIV') {
    inner = onlyChild;
    [onlyChild] = inner.children;
  }
  return inner;
}

function buildIntro(field) {
  if (!field || !field.textContent.trim()) return null;
  const intro = document.createElement('div');
  intro.className = 'product-details-card-intro';
  moveInstrumentation(field, intro);
  intro.append(...unwrapContent(field).childNodes);
  return intro;
}

function buildNotice(field) {
  if (!field || !field.textContent.trim()) return null;
  const notice = document.createElement('div');
  notice.className = 'product-details-card-notice';
  moveInstrumentation(field, notice);
  notice.append(...unwrapContent(field).childNodes);
  return notice;
}

function buildAttributeItem(key, value, row) {
  if (!key && !value) return null;
  const item = document.createElement('div');
  item.className = 'product-details-card-attribute';
  if (row) moveInstrumentation(row, item);
  const dt = document.createElement('dt');
  dt.className = 'product-details-card-attribute-title';
  dt.textContent = key;
  const dd = document.createElement('dd');
  dd.className = 'product-details-card-attribute-value';
  dd.textContent = value;
  item.append(dt, dd);
  return item;
}

function buildAttributeList(items) {
  if (!items.length) return null;
  const list = document.createElement('dl');
  list.className = 'product-details-card-attribute-list';
  list.append(...items);
  return list;
}

// each single-currency attribute row is a fixed {key, value} container (see
// _product-details-card.json's attribute1..4 fields)
function buildSingleCurrencyAttributes(rows) {
  const items = rows
    .map((row) => buildAttributeItem(cellText(row, 0), cellText(row, 1), row))
    .filter(Boolean);
  const list = buildAttributeList(items);
  if (!list) return null;
  const section = document.createElement('div');
  section.className = 'product-details-card-attributes';
  section.append(list);
  return section;
}

// each currency is a repeatable "Currency Item" (see
// _product-details-card.json's product-details-card-currency model): a chip
// label cell followed by 3 fixed {label, value} attribute pairs. This is a
// proper repeatable item list rather than fixed currency1..4 containers,
// because 4 same-shaped fixed containers didn't reliably persist as 4
// separate rows - authored content kept collapsing into just the first one
function parseCurrencyGroup(row, index) {
  if (!row) return null;
  const label = cellText(row, 0);
  const pairs = [1, 2, 3].map((i) => ({
    key: cellText(row, i * 2 - 1),
    value: cellText(row, i * 2),
  }));
  if (!label && !pairs.some((pair) => pair.key || pair.value)) return null;
  return { label: label || `Currency ${index + 1}`, pairs };
}

function buildCurrencySelector(groups, onSelect) {
  const selector = document.createElement('div');
  selector.className = 'product-details-card-currency-selector';
  selector.setAttribute('role', 'radiogroup');

  const chips = groups.map((group, index) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'product-details-card-currency-chip';
    chip.setAttribute('role', 'radio');
    chip.setAttribute('aria-checked', index === 0 ? 'true' : 'false');
    chip.tabIndex = index === 0 ? 0 : -1;
    chip.textContent = group.label;
    selector.append(chip);
    return chip;
  });

  chips.forEach((chip, index) => {
    chip.addEventListener('click', () => onSelect(index));
    chip.addEventListener('keydown', (event) => {
      const delta = {
        ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1,
      }[event.key];
      if (!delta) return;
      event.preventDefault();
      const nextIndex = (index + delta + chips.length) % chips.length;
      chips[nextIndex].focus();
      onSelect(nextIndex);
    });
  });

  return { selector, chips };
}

// the chip group is its own cell in the same 2-column attribute grid as the
// currency's attributes (see the layout comment on buildMultiCurrencyArea),
// with an authored title above it just like every other attribute's title
function buildChipCell(title, selector) {
  const item = document.createElement('div');
  item.className = 'product-details-card-attribute';
  const dt = document.createElement('dt');
  dt.className = 'product-details-card-attribute-title';
  dt.textContent = title;
  const dd = document.createElement('dd');
  dd.className = 'product-details-card-attribute-value';
  dd.append(selector);
  item.append(dt, dd);
  return item;
}

// currency-chip selector + a switchable attribute list (client-side only, no
// reload, scoped to this card's own DOM refs so multiple cards on one page
// never cross-wire their chips), defaulted to the first currency. Layout is
// a 2-column grid: [chips, attribute 1] / [attribute 2, attribute 3] - the
// chip cell stays put while switching currencies re-renders only the 3
// attribute cells next to/below it
function buildMultiCurrencyArea(chipsLabelText, currencyRows) {
  const groups = currencyRows.map((row, index) => parseCurrencyGroup(row, index)).filter(Boolean);
  if (!groups.length) return null;

  const list = document.createElement('dl');
  list.className = 'product-details-card-attribute-list';

  const renderAt = (activeIndex, chipCell) => {
    const items = groups[activeIndex].pairs
      .map(({ key, value }) => buildAttributeItem(key, value))
      .filter(Boolean);
    list.replaceChildren(chipCell, ...items);
  };

  const { selector, chips } = buildCurrencySelector(groups, (index) => {
    chips.forEach((chip, i) => {
      chip.setAttribute('aria-checked', i === index ? 'true' : 'false');
      chip.tabIndex = i === index ? 0 : -1;
    });
    renderAt(index, list.firstElementChild);
  });
  const chipCell = buildChipCell(chipsLabelText, selector);
  renderAt(0, chipCell);

  const section = document.createElement('div');
  section.className = 'product-details-card-attributes';
  section.append(list);
  return [section];
}

function buildCta(row, style) {
  if (!row) return null;
  const link = row.querySelector('a');
  const textLeaf = leafFields(row).find((leaf) => leaf !== link && !leaf.contains(link));
  const linkText = textLeaf?.textContent.trim() || link?.textContent.trim();

  const cta = document.createElement(link ? 'a' : 'div');
  cta.className = `button ${style}`;
  moveInstrumentation(row, cta);
  if (link) {
    moveInstrumentation(link, cta);
    cta.href = link.href;
  }
  cta.textContent = linkText || cta.textContent;
  cta.title = cta.title || linkText || '';
  if (link && row.classList.contains(`${style}Newtab`)) {
    cta.target = '_blank';
    cta.rel = 'noopener';
  }
  return cta;
}

export default function decorate(block) {
  const variation = getVariation(block);
  const [
    imageField, introField,
    attribute1Row, attribute2Row, attribute3Row, attribute4Row,
    noticeField,
    ...rest
  ] = [...block.children];

  // primaryCta/secondaryCta and the repeatable currency items can't be told
  // apart by position: a CTA whose link was never authored contributes no
  // row at all (same for currency items before any are added), so either
  // one can shift into where the other seems to be. A CTA row always has a
  // real <a> (from the link picker); a currency item never does - so rows
  // are identified by that shape instead of by counting from either end
  const [primaryCtaRow, secondaryCtaRow] = rest.filter((row) => row.querySelector('a'));
  const [currencyChipsLabelField, ...currencyRows] = rest.filter((row) => !row.querySelector('a'));

  const image = buildImage(imageField);
  const intro = buildIntro(introField);

  const body = document.createElement('div');
  body.className = 'product-details-card-body';
  if (intro) body.append(intro);

  if (variation === 'single-currency') {
    const attributes = buildSingleCurrencyAttributes(
      [attribute1Row, attribute2Row, attribute3Row, attribute4Row],
    );
    if (attributes) body.append(attributes);
  } else if (variation === 'multi-currency') {
    const chipsLabelText = currencyChipsLabelField?.textContent.trim() || '';
    const area = buildMultiCurrencyArea(chipsLabelText, currencyRows);
    if (area) body.append(...area);
  }

  if (variation === 'single-currency' || variation === 'multi-currency') {
    const notice = buildNotice(noticeField);
    if (notice) body.append(notice);
  }

  const ctas = [
    buildCta(primaryCtaRow, 'primary'),
    buildCta(secondaryCtaRow, 'secondary'),
  ].filter(Boolean);
  if (ctas.length) {
    const group = document.createElement('div');
    group.className = 'product-details-card-ctas';
    group.append(...ctas);
    body.append(group);
  }

  block.replaceChildren(...(image ? [image] : []), body);
}
