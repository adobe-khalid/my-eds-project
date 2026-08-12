import { moveInstrumentation } from '../../scripts/scripts.js';

// the RTE's own "Header cell" toggle (Cell Properties) doesn't actually
// convert anything in the DOM in this environment - it's inert - so a real
// <th>/<td> distinction isn't available to detect a header from. Instead,
// the "classes_noHeader" boolean field (unchecked by default, so the first
// row is the header with zero authoring required) is the one authored
// signal that reliably persists, unlike deleting a row which leaves no
// trace to tell "never had a header" apart from "header was just removed"
function markHeaderRows(table, hasHeader) {
  const [firstRow] = table.querySelectorAll('tr');
  if (firstRow) firstRow.classList.toggle('header-row', hasHeader);
}

// striping runs across header and data rows alike (per design, a header row
// isn't a distinct color, only bolder type) - done in JS rather than CSS
// :nth-child() so it isn't affected by which optional rows exist
function shadeRows(table) {
  [...table.querySelectorAll('tr')].forEach((row, index) => {
    row.classList.toggle('table-row-shaded', index % 2 === 1);
  });
}

// exposed as a CSS custom property so the table's own width (and therefore
// exactly when horizontal scroll kicks in) is driven by the real column
// count, rather than an indirect per-cell min-width that table-layout:auto
// isn't guaranteed to honor once content gets short enough
function columnCount(table) {
  return [...table.rows].reduce((max, row) => {
    const count = [...row.cells].reduce((sum, cell) => sum + (cell.colSpan || 1), 0);
    return Math.max(max, count);
  }, 1);
}

function buildFullWidthText(field, className) {
  const text = field?.textContent.trim();
  if (!text) return null;
  const element = document.createElement('div');
  element.className = className;
  moveInstrumentation(field, element);
  element.textContent = text;
  return element;
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const [titleField, tableRow, footerField] = block.children;

  const table = tableRow?.querySelector('table');
  if (!table) return;

  markHeaderRows(table, !block.classList.contains('noHeader'));
  shadeRows(table);
  table.style.setProperty('--table-columns', columnCount(table));
  moveInstrumentation(tableRow, table);

  const title = buildFullWidthText(titleField, 'table-title');
  const footer = buildFullWidthText(footerField, 'table-footer');

  table.classList.toggle('table-rounded-top', !title);
  table.classList.toggle('table-rounded-bottom', !footer);

  const scroller = document.createElement('div');
  scroller.className = 'table-scroller';
  scroller.append(table);

  block.replaceChildren(...[title, scroller, footer].filter(Boolean));
}
