/**
 * Resume Application is an authorable header block: it decorates itself
 * (default export) into a drawer trigger, per the standard EDS block
 * contract, opening the authored items as a right-side drawer accordion
 * (shared drawer toolkit in blocks/header/header-commons.js). It's normally
 * authored in the nav fragment (Universal Editor), where
 * blocks/header/header.js additionally calls the named
 * `decorateResumeApplication` export directly to place the result in its own
 * layout position - but the block also renders correctly if authored/
 * previewed on its own.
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
  if (built) block.replaceChildren(built);
}
