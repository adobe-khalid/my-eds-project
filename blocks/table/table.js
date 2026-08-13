import { moveInstrumentation } from '../../scripts/scripts.js';

// real <th> cells (from the RTE's Row Properties "header row" toggle) are
// styled directly in CSS, so any number of them are handled for free. Row 0
// only needs this "header-row" class as a fallback when the table has no
// <th> at all, for zero-effort authoring on a plain table. "noheader" is a
// manual override that suppresses header styling entirely, including for
// real <th> cells - use it after deleting row 0 if the table shouldn't
// have a header (note the field's resulting class is lowercased by the
// platform: "classes_noHeader" -> "noheader").
//
// "table-first-row" is set on row 0 unconditionally (header or not) so CSS
// can restrict the top corner-rounding to that one row - a table can have
// any number of additional header rows further down (each still getting the
// header color styling), but only the row actually touching the table's top
// edge should get rounded corners.
function markHeaderRows(table, hasHeader) {
  const hasRealHeader = table.querySelector('th') !== null;
  const [firstRow] = table.querySelectorAll('tr');
  if (firstRow) {
    firstRow.classList.add('table-first-row');
    firstRow.classList.toggle('header-row', hasHeader && !hasRealHeader);
  }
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

  markHeaderRows(table, !block.classList.contains('noheader'));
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
