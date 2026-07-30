import { loadFragment } from '../fragment/fragment.js';
import {
  buildBlock, decorateBlock, loadBlock, loadCSS,
} from '../../scripts/aem.js';
import { getLocaleRoot } from '../../scripts/utils/sb-decorators.js';
import { fetchPlaceholders } from '../../scripts/placeholders.js';

const fragmentCache = new Map();

// caches the fetch/decorate promise per path so repeated opens of the same link
// (including rapid double-clicks) don't redo it
function getFragment(path) {
  if (!fragmentCache.has(path)) {
    fragmentCache.set(path, loadFragment(path));
  }
  return fragmentCache.get(path);
}

export async function createModal(contentNodes, {
  direction = 'top', size = 'content-width', classes = [], attributes = {},
} = {}) {
  const [, placeholders] = await Promise.all([
    loadCSS(`${window.hlx.codeBasePath}/blocks/modal/modal.css`),
    fetchPlaceholders(getLocaleRoot()),
  ]);
  const dialog = document.createElement('dialog');
  dialog.classList.add(`modal-${direction}`, `modal-${size}`, ...[].concat(classes).filter(Boolean));
  Object.entries(attributes).forEach(([key, value]) => dialog.setAttribute(key, value));

  const dialogContent = document.createElement('div');
  dialogContent.classList.add('modal-content');
  dialogContent.append(...contentNodes);
  dialog.append(dialogContent);

  const closeButton = document.createElement('button');
  closeButton.classList.add('close-button');
  closeButton.setAttribute('aria-label', placeholders.close || 'Close');
  closeButton.type = 'button';
  dialog.prepend(closeButton);

  const block = buildBlock('modal', '');
  document.querySelector('main').append(block);
  decorateBlock(block);
  await loadBlock(block);

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function finishClose() {
    dialog.close();
  }

  function closeAnimated() {
    dialog.classList.remove('is-open');
    // transitionend never fires when transitions are disabled (prefers-reduced-motion)
    if (prefersReducedMotion) {
      finishClose();
      return;
    }
    // transitionend bubbles, so without the target check, .close-button's own
    // hover transition (see modal.css) can fire first and cut this one short
    dialog.addEventListener('transitionend', function onTransitionEnd(e) {
      if (e.target !== dialog) return;
      dialog.removeEventListener('transitionend', onTransitionEnd);
      finishClose();
    });
  }

  closeButton.addEventListener('click', closeAnimated);

  // Escape fires the dialog's native, cancelable 'cancel' event before it would
  // close instantly; run the slide-out animation first, then close for real
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeAnimated();
  });

  dialog.addEventListener('click', (e) => {
    const {
      left, right, top, bottom,
    } = dialog.getBoundingClientRect();
    const { clientX, clientY } = e;
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) {
      closeAnimated();
    }
  });

  dialog.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
    block.remove();
  });

  block.innerHTML = '';
  block.append(dialog);

  return {
    block,
    dialog,
    showModal: () => {
      dialog.showModal();
      setTimeout(() => { dialogContent.scrollTop = 0; }, 0);
      document.body.classList.add('modal-open');
      // double rAF: ensures the closed state is painted before .is-open is added,
      // otherwise the transition can be skipped
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          dialog.classList.add('is-open');
        });
      });
    },
  };
}

/**
 * Opens a modal. See README.md for full usage details.
 * @param {string|Object} optionsOrUrl fragment URL string, or an options object
 * @param {string} [optionsOrUrl.fragmentUrl]
 * @param {string|Element} [optionsOrUrl.content]
 * @param {'top'|'bottom'|'left'|'right'} [optionsOrUrl.direction]
 * @param {'content-width'|'full-width'} [optionsOrUrl.size]
 * @param {string|string[]} [optionsOrUrl.classes]
 * @param {Object} [optionsOrUrl.attributes]
 */
export async function openModal(optionsOrUrl) {
  const options = typeof optionsOrUrl === 'string' ? { fragmentUrl: optionsOrUrl } : (optionsOrUrl || {});
  const {
    fragmentUrl, content, direction = 'top', size = 'content-width', classes, attributes,
  } = options;

  let contentNodes;
  if (fragmentUrl) {
    const path = fragmentUrl.startsWith('http')
      ? new URL(fragmentUrl, window.location).pathname
      : fragmentUrl;
    const fragment = await getFragment(path);
    // cloned so the cached fragment isn't mutated/emptied by being moved into a
    // dialog; listeners a block's own decorate() attached directly won't carry over
    contentNodes = [...fragment.childNodes].map((node) => node.cloneNode(true));
  } else if (typeof content === 'string') {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = content;
    contentNodes = [...wrapper.childNodes];
  } else if (content instanceof Element) {
    contentNodes = [content];
  } else {
    contentNodes = [];
  }

  const { showModal } = await createModal(contentNodes, {
    direction, size, classes, attributes,
  });
  showModal();
}
