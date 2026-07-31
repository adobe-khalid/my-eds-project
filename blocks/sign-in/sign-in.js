/**
 * Sign In is an authorable header block: it decorates itself (default export)
 * into a drawer trigger, per the standard EDS block contract. Items flagged
 * as a channel heading start a new category; the items after render as its
 * links. header.js calls `decorateSignIn` directly with header-only context
 * (site-selector's country data, active nav channel), but the block also
 * renders correctly as the standard drawer on its own.
 */

import { decorateDrawerTrigger, labels } from '../header/header-commons.js';
import { openCountryPicker } from '../site-selector/site-selector.js';

// standard sites get the drawer accordion of channel/login links (see
// decorateDrawerTrigger); the SBG multi-market site (opted in via
// showCountrySelectorSignIn) instead opens the country picker as a drawer
export function decorateSignIn(signInBlock, siteSelectorRegions, {
  useCountrySelector, activeChannelLabel,
} = {}) {
  const hasCountries = useCountrySelector
    && siteSelectorRegions.some((region) => region.countries.length);

  // fall back to the standard drawer whenever the country-selector variant
  // can't be built (not opted in, or no site-selector content authored), so
  // Sign In never silently disappears
  if (!hasCountries) {
    return decorateDrawerTrigger(signInBlock, {
      className: 'sign-in', icon: 'icon-lock-closed', label: labels.signIn, activeChannelLabel,
    });
  }

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'sign-in';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.innerHTML = '<span class="icon-mask icon-lock-closed"></span><span class="sign-in-label"></span>';
  trigger.querySelector('.sign-in-label').textContent = labels.signIn;
  trigger.addEventListener('click', () => openCountryPicker(siteSelectorRegions, {
    direction: 'right',
    classes: ['header-drawer', 'site-selector-modal'],
  }));
  return trigger;
}

export default function decorate(block) {
  const built = decorateSignIn(block, []);
  if (!built) return;
  // the drawer trigger collapses every authored sign-in-item into one
  // button - replaceChildren would discard each item's data-aue-resource
  // and make Universal Editor lose track of them, so keep the authored
  // items in the DOM (just hidden) instead of destroying them
  [...block.children].forEach((child) => { child.hidden = true; });
  block.append(built);
}
