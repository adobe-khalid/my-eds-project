/**
 * Site Selector Region is one authored group of countries within the country
 * picker (see blocks/site-selector): a Region name + repeatable Country
 * rows, authored as its own top-level block, one instance per region -
 * Universal Editor only reliably supports a single level of block nesting,
 * so Region isn't nested inside the Site Selector block itself. The
 * parsing/building lives in header-commons.js, shared with site-selector.js
 * without the two blocks importing each other directly.
 */

import { parseSiteSelectorRegion, buildSiteSelectorRegionSection } from '../header/header-commons.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';

export default function decorate(block) {
  const rows = [...block.children];
  // Universal Editor replays an edit by swapping in fresh raw markup and
  // re-running this decorate() (see scripts/editor-support.js); its own
  // loadBlock() only logs a thrown error to the console, it never re-hides
  // the raw rows for us - build the replacement defensively so a bad/edge
  // case in one country can't leave the whole region's raw authoring markup
  // (unstyled images, literal placeholder hrefs) exposed on the page
  let section;
  try {
    const region = parseSiteSelectorRegion(block);
    section = buildSiteSelectorRegionSection(region, { instrument: isAuthorEditMode() });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('site-selector-region: failed to decorate', error);
  }
  // replaceChildren would discard each row's data-aue-resource - the section
  // above already moved every row's real instrumentation when instrumented,
  // so hiding (not removing) the now-redundant rows loses nothing editable
  rows.forEach((row) => { row.hidden = true; });
  if (section) block.append(section);
}
