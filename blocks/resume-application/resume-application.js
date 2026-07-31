/**
 * Resume Application is an authorable header block: it decorates itself
 * (default export) into a drawer trigger opening the authored items as a
 * right-side accordion (shared toolkit in header-commons.js). header.js
 * calls `decorateResumeApplication` directly for placement, but the block
 * also renders correctly on its own.
 */

import { decorateDrawerTrigger, labels } from '../header/header-commons.js';

// builds the header's Resume application trigger: a drawer accordion of the
// authored channels/links, opened as a right-side drawer on click
export function decorateResumeApplication(block) {
  return decorateDrawerTrigger(block, {
    className: 'resume-application',
    icon: 'icon-document',
    label: labels.resumeApplication,
  });
}

export default function decorate(block) {
  const built = decorateResumeApplication(block);
  if (!built) return;
  // the drawer trigger collapses every authored item into one button -
  // replaceChildren would discard each item's data-aue-resource and make
  // Universal Editor lose track of them, so keep the authored items in the
  // DOM (just hidden) instead of destroying them
  [...block.children].forEach((child) => { child.hidden = true; });
  block.append(built);
}
