/**
 * Site Selector Button is an authorable header block: it decorates itself
 * (default export) into a trigger button, per the standard EDS block
 * contract. header.js calls `parseSiteSelectorButton`/`buildSiteSelectorButton`
 * directly for placement, but the block also renders correctly on its own.
 * Its authored Link field points at a separate page (e.g.
 * /modals/site-selector) authoring the actual region/country list - see
 * blocks/site-selector - fetched on click via `loadSiteSelectorContent`.
 */

import { flagImage } from '../header/header-commons.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { openCountryPicker, loadSiteSelectorContent } from '../site-selector/site-selector.js';

// the block's three authored fields (see _site-selector-button.json) always
// render as fixed rows, in model order: Label, Icon, Link. Keeps the label
// row's own data-aue-prop element so its real instrumentation can move onto
// wherever the label text ends up being rendered (buildSiteSelectorButton)
export function parseSiteSelectorButton(block) {
  if (!block) return null;
  const [labelRow, iconRow, linkRow] = block.children;
  return {
    label: labelRow?.textContent.trim() || '',
    labelEl: labelRow && (labelRow.querySelector('[data-aue-prop]') || labelRow),
    icon: flagImage(iconRow),
    href: linkRow?.querySelector('a[href]')?.getAttribute('href') || '',
  };
}

// builds the trigger button: an icon (authored, or a generic globe fallback)
// + label + chevron, opening the country picker modal on click by fetching
// the linked Site Selector page's content on demand
export function buildSiteSelectorButton(parsed) {
  const {
    label, labelEl, icon, href,
  } = parsed || {};
  if (!label && !href) return null;

  const selector = document.createElement('div');
  selector.className = 'site-selector';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'site-selector-trigger';
  trigger.setAttribute('aria-haspopup', 'dialog');

  // the real authored <img> (not a clone) so its data-aue-* instrumentation
  // moves with it and stays selectable/editable in Universal Editor - mirrors
  // labelEl below
  const flag = icon || document.createElement('img');
  if (!icon) {
    // full-color icon (gradients), so it renders as a real <img> rather than
    // through .icon-mask (which flattens to a single currentcolor)
    flag.src = '/icons/flag-world.svg';
    flag.loading = 'lazy';
  }
  flag.className = 'site-selector-flag';
  flag.alt = ''; // decorative - the label text labels the trigger
  trigger.append(flag);

  const labelSpan = document.createElement('span');
  labelSpan.className = 'site-selector-label';
  labelSpan.textContent = label;
  if (labelEl) moveInstrumentation(labelEl, labelSpan);
  const chevron = document.createElement('span');
  chevron.className = 'icon-mask icon-arrow-solid-down';
  chevron.setAttribute('aria-hidden', 'true');
  trigger.append(labelSpan, chevron);

  trigger.addEventListener('click', async () => {
    const picker = await loadSiteSelectorContent(href);
    if (!picker) return;
    openCountryPicker(picker.regions, picker.title, {
      direction: 'top',
      size: 'full-width',
      classes: ['site-selector-modal'],
    });
  });
  selector.append(trigger);
  return selector;
}

export default function decorate(block) {
  const built = buildSiteSelectorButton(parseSiteSelectorButton(block));
  if (!built) return;
  // the trigger collapses every authored field into itself, so there's no
  // 1:1 element to moveInstrumentation() onto for the link field - hide the
  // now-redundant rows instead of destroying them (replaceChildren would
  // discard their data-aue-resource); the label's instrumentation was
  // relocated onto the trigger and the icon <img> was moved in place (see
  // buildSiteSelectorButton), so only the link field loses in-canvas editing
  [...block.children].forEach((row) => { row.hidden = true; });
  block.append(built);
}
