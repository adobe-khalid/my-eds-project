/**
 * Sign In is an authorable header block: it decorates itself (default export)
 * into a drawer trigger, per the standard EDS block contract. Items flagged
 * as a channel heading start a new category; the items after render as its
 * links. header.js calls `decorateSignIn` directly with header-only context
 * (site-selector-button's linked page, active nav channel), but the block
 * also renders correctly as the standard drawer on its own.
 */

import {
  decorateDrawerTrigger, buildDrawerAuthoringPreview,
} from '../header/header-commons.js';
import { openCountryPicker, loadSiteSelectorContent } from '../site-selector/site-selector.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';
import { moveInstrumentation } from '../../scripts/scripts.js';

// the block's own authored Title field (see _sign-in.json) always renders as
// the first row, ahead of the repeatable sign-in-item rows it also accepts.
// Keeps the row's own data-aue-prop element so its real instrumentation can
// move onto wherever the title text ends up being rendered
function parseSignInTitle(block) {
  const row = block?.children[0];
  return {
    text: row?.textContent.trim() || 'Sign in',
    titleEl: row && (row.querySelector('[data-aue-prop]') || row),
  };
}

// standard sites get the drawer accordion of channel/login links (see
// decorateDrawerTrigger); the SBG multi-market site (opted in via
// showCountrySelectorSignIn) instead opens the country picker as a drawer,
// fetched from the header's site-selector-button's linked page on click
export function decorateSignIn(signInBlock, {
  useCountrySelector, activeChannelLabel, siteSelectorHref,
} = {}) {
  const hasCountrySelector = useCountrySelector && !!siteSelectorHref;
  const { text: label, titleEl } = parseSignInTitle(signInBlock);

  // fall back to the standard drawer whenever the country-selector variant
  // can't be built (not opted in, or no Site Selector Page authored), so
  // Sign In never silently disappears
  if (!hasCountrySelector) {
    return decorateDrawerTrigger(signInBlock, {
      className: 'sign-in', icon: 'icon-lock-closed', label, activeChannelLabel, skip: 1, titleEl,
    });
  }

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'sign-in';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = '<span class="icon-mask icon-lock-closed"></span><span class="sign-in-label"></span>';
  const labelEl = trigger.querySelector('.sign-in-label');
  labelEl.textContent = label;
  if (titleEl) moveInstrumentation(titleEl, labelEl);
  trigger.addEventListener('click', async () => {
    const picker = await loadSiteSelectorContent(siteSelectorHref);
    if (!picker) return;
    openCountryPicker(picker.regions, picker.title, {
      direction: 'right',
      classes: ['header-drawer', 'site-selector-modal'],
    });
  });
  return trigger;
}

export default function decorate(block) {
  const built = decorateSignIn(block);
  if (!built) return;
  const rows = [...block.children];
  // while authoring, this moves each row's real instrumentation onto itself
  // first (see buildDrawerAuthoringPreview), so nothing editable is lost by
  // hiding the now-redundant rows below - just relocated. skip: 1 drops the
  // block's own Title row, already reflected in the trigger's own label
  const preview = isAuthorEditMode() ? buildDrawerAuthoringPreview(block, undefined, 1) : null;
  rows.forEach((row) => { row.hidden = true; });
  block.append(built);
  if (preview) block.append(preview);
}
