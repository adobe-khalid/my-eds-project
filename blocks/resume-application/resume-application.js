/**
 * Resume Application is an authorable header block: it decorates itself
 * (default export) into a drawer trigger opening the authored items as a
 * right-side accordion (shared toolkit in header-commons.js). header.js
 * calls `decorateResumeApplication` directly for placement, but the block
 * also renders correctly on its own.
 */

import {
  decorateDrawerTrigger, buildDrawerAuthoringPreview,
} from '../header/header-commons.js';
import { isAuthorEditMode } from '../../scripts/utils/sb-decorators.js';

// the block's own authored Title field (see _resume-application.json)
// always renders as the first row, ahead of the repeatable item rows it
// also accepts. Keeps the row's own data-aue-prop element so decorateDrawerTrigger
// can move its real instrumentation onto the rendered trigger label
function parseResumeApplicationTitle(block) {
  const row = block?.children[0];
  return {
    text: row?.textContent.trim() || 'Resume application',
    titleEl: row && (row.querySelector('[data-aue-prop]') || row),
  };
}

// builds the header's Resume application trigger: a drawer accordion of the
// authored channels/links, opened as a right-side drawer on click
export function decorateResumeApplication(block) {
  const { text: label, titleEl } = parseResumeApplicationTitle(block);
  return decorateDrawerTrigger(block, {
    className: 'resume-application',
    icon: 'icon-document',
    label,
    skip: 1,
    titleEl,
  });
}

export default function decorate(block) {
  const built = decorateResumeApplication(block);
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
