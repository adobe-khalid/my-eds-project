/**
 * Sign In is an authorable header block: it decorates itself (default export)
 * into a drawer trigger, per the standard EDS block contract. Items flagged
 * as a channel heading start a new category (e.g. Personal, Business); the
 * items after render as its links. It's normally authored in the nav fragment
 * (Universal Editor), where blocks/header/header.js additionally calls the
 * named `decorateSignIn` export directly with header-only context (the
 * site-selector's shared country data, for the SBG "country selector"
 * variant, and the active nav channel to open by default) - but the block
 * also renders correctly (as the standard drawer variant) if authored/
 * previewed on its own.
 */

import { decorateDrawerTrigger, labels } from '../header/header-commons.js';
import { openCountryPicker } from '../site-selector/site-selector.js';

// builds the header's Sign In trigger. Standard sites get the drawer
// accordion of channel/login links (see decorateDrawerTrigger); the SBG
// multi-market site (opted in via the showCountrySelectorSignIn page
// metadata) instead opens the country-picker as a right-side drawer (see
// openCountryPicker) - the Sign In epic's "country selector" variant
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
  if (built) block.replaceChildren(built);
}
