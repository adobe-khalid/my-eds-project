/**
 * Sanitizes a string for use as an element id.
 * @param {string} name The unsanitized string
 * @returns {string} The id
 */
function toId(name) {
  return typeof name === 'string'
    ? name
      .toLowerCase()
      .replace(/[^0-9a-z]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    : '';
}

/**
 * Promotes the authored section id (set via section metadata as
 * `data-id` by decorateSections) to an actual `id` attribute so
 * sections can be targeted by CSS and deep-linked to with a URL hash.
 * @param {Element} main The container element
 */
// eslint-disable-next-line import/prefer-default-export
export function decorateSectionIds(main) {
  main.querySelectorAll(':scope > div.section[data-id]').forEach((section) => {
    const id = toId(section.dataset.id);
    if (id) section.id = id;
    delete section.dataset.id;
  });
}

/* ** Gets the language of the page.
 * @returns {string} The language of the page
 */
export function getLang() {
  return document.documentElement.lang || 'en';
}
