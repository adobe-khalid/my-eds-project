import { fetchPlaceholders } from '../../scripts/placeholders.js';
import { getLocaleRoot } from '../../scripts/utils/sb-decorators.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import createCarousel from '../../scripts/utils/carousel/carousel.js';

/**
 * @param {Element} field
 * @returns {string} Whitespace-collapsed, trimmed text content.
 */
function getText(field) {
  if (!field) return '';

  return field.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * Resolves the element actually carrying a field's authoring
 * instrumentation. In Universal Editor every field has its own
 * uniquely-named [data-aue-prop], so a direct lookup never aliases across
 * fields; published markup carries none of that instrumentation, so this
 * falls back to `field` itself in that case.
 * @param {Element} field
 * @returns {Element|null}
 */
function getContentRoot(field) {
  if (!field) return null;

  if (field.matches?.('[data-aue-prop]')) {
    return field;
  }

  return field.querySelector('[data-aue-prop]') || field;
}

/**
 * @param {Element} field
 * @returns {HTMLAnchorElement|null} The first link inside field, if any.
 */
function getLink(field) {
  if (!field) return null;

  return field.querySelector('a[href]') || field.querySelector('[href]');
}

/**
 * @param {Element} field
 * @returns {boolean} Whether field has meaningful text or a media/link element.
 */
function hasContent(field) {
  if (!field) return false;

  if (getText(field)) {
    return true;
  }

  if (field.querySelector('img, picture, a, [href]')) {
    return true;
  }

  return false;
}

/**
 * @param {Element} field
 * @returns {HTMLImageElement|null} The <img> for field, whether field is one
 *   directly or a wrapper around one.
 */
function findIcon(field) {
  if (!field) return null;

  return field.matches?.('img') ? field : field.querySelector('img');
}

/**
 * Replaces img with an inline <svg> fetched from its own src, so the icon's
 * fill can be restyled via CSS (e.g. the neutral colorway) the way a raster
 * <img> never could.
 * @param {HTMLImageElement} img
 */
async function convertImgToSvg(img) {
  const response = await fetch(img.src);
  const svgText = await response.text();

  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(svgText, 'image/svg+xml');
  const svg = svgDoc.querySelector('svg');

  if (!svg) return;

  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  if (img.className) {
    svg.setAttribute('class', img.className);
  }

  img.replaceWith(svg);
}

/**
 * Builds a rich-text element for field, reusing the authored element
 * directly when possible so a bare <p> keeps its own tag (instead of being
 * unwrapped into a plain div) and any instrumentation on it stays intact.
 * @param {Element} field
 * @param {string} className
 * @returns {Element|null}
 */
function buildRichText(field, className) {
  if (!field) return null;

  const root = getContentRoot(field);

  if (!root) return null;

  const text = getText(root);

  if (!text) return null;

  if (root === field) {
    field.classList.add(className);

    return field;
  }

  const content = document.createElement('div');

  content.className = className;

  content.innerHTML = root.innerHTML;

  moveInstrumentation(root, content);

  return content;
}

/**
 * Builds the slide's CTA link from its cell, styling it to match the
 * authored CTA type.
 *
 * decorateButtons() (scripts.js) converts primary/secondary/accent styles
 * into <a class="button ...">, but only runs once on initial page load - it
 * never reruns when Universal Editor hot-patches just this block after a
 * CTA type change, so a freshly-changed CTA can still be sitting in its raw
 * <strong>/<em> wrapper (or bare, for the tertiary/link styles it doesn't
 * know about) here. This applies the same conversion itself so the style is
 * always correct, and defaults anything still bare to the plain link look.
 * @param {Element} ctaCell
 * @returns {HTMLAnchorElement|null}
 */
function createCta(ctaCell) {
  const anchor = ctaCell?.querySelector('a[href]');

  if (!anchor) return null;

  const label = getText(anchor);

  const href = anchor.getAttribute('href') || anchor.href || '';

  if (!label || !href) return null;

  const strong = anchor.closest('strong');

  const em = anchor.closest('em');

  let isButton = anchor.classList.contains('button');

  if (!isButton && (strong || em)) {
    anchor.classList.add('button');

    if (strong && em) {
      anchor.classList.add('accent');

      (strong.contains(em) ? strong : em).replaceWith(anchor);
    } else if (strong) {
      anchor.classList.add('primary');

      strong.replaceWith(anchor);
    } else {
      anchor.classList.add('secondary');

      em.replaceWith(anchor);
    }

    isButton = true;
  }

  anchor.classList.add(isButton ? 'buttons-list-carousel-cta' : 'buttons-list-carousel-cta-link');

  if (!isButton) {
    anchor.classList.add('cta-link');
  }

  anchor.title = anchor.title || label;

  const newTab = anchor.target === '_blank' || ctaCell.classList.contains('ctaNewtab');

  if (newTab) {
    anchor.target = '_blank';

    anchor.rel = 'noopener noreferrer';
  }

  return anchor;
}

/**
 * Builds one card from its [icon, description, link] field group, as
 * produced by splitCardGroups() - already scoped to this card alone, so
 * there's no risk of aliasing fields across cards.
 * @param {Element[]} fields [iconField, textField, linkField]
 * @returns {Element|null}
 */
function createCard(fields) {
  const [iconField, textField, linkField] = fields;

  const icon = findIcon(iconField);

  const link = getLink(linkField);

  if (!icon && !hasContent(textField) && !link) {
    return null;
  }

  const card = link
    ? document.createElement('a')
    : document.createElement('article');

  card.className = 'buttons-list-carousel-card';

  if (link) {
    const href = link.getAttribute('href') || link.href || '';

    if (href) {
      card.href = href;
    }

    if (link.target === '_blank') {
      card.target = '_blank';

      card.rel = 'noopener noreferrer';
    }
  }

  if (icon) {
    /* root must resolve from iconField before the <img> is moved into
       iconWrap below - moving it detaches it from iconField's subtree, so
       a later lookup would find no instrumentation to carry over. The
       wrapper (not the <img>) is the move target since convertImgToSvg()
       swaps the <img> for a fetched <svg> once its request resolves. */
    const root = getContentRoot(iconField);

    convertImgToSvg(icon);

    const iconWrap = document.createElement('div');

    iconWrap.className = 'buttons-list-carousel-card-icon';

    iconWrap.append(icon);

    if (root) {
      moveInstrumentation(root, iconWrap);
    }

    card.append(iconWrap);
  }

  const cardText = buildRichText(textField, 'buttons-list-carousel-card-text');

  if (cardText) {
    card.append(cardText);
  }

  return card;
}

/**
 * Splits the cards cell back into one field group per card. The "cards"
 * multi-container renders each item's icon/description/link as flat
 * siblings separated by <hr> elements (a leading and trailing <hr> bookend
 * the whole list too), rather than as a <ul>/<li> per item.
 * @param {Element} cardsCell
 * @returns {Element[][]}
 */
function splitCardGroups(cardsCell) {
  const groups = [];

  let current = [];

  [...cardsCell.children].forEach((child) => {
    if (child.tagName === 'HR') {
      if (current.length) groups.push(current);

      current = [];
    } else {
      current.push(child);
    }
  });

  if (current.length) groups.push(current);

  return groups;
}

/**
 * @param {Element|null} cardsCell
 * @returns {Element|null} Wrapper holding all successfully-built cards, or null if none.
 */
function createCards(cardsCell) {
  if (!cardsCell) return null;

  const groups = splitCardGroups(cardsCell);

  const cards = [];

  groups.forEach((fields) => {
    const card = createCard(fields);

    if (card) {
      cards.push(card);
    }
  });

  if (!cards.length) {
    return null;
  }

  const cardsWrap = document.createElement('div');

  cardsWrap.className = 'buttons-list-carousel-cards';

  cardsWrap.append(...cards);

  cardsWrap.dataset.cardCount = String(cards.length);

  return cardsWrap;
}

/**
 * Builds one carousel slide from an authored item row.
 * @param {Element} row
 * @param {number} index
 * @param {object} placeholders
 * @returns {Element|null}
 */
function createSlide(row, index, placeholders) {
  if (!row) {
    return null;
  }

  const cells = [...row.children];

  /*
   * content_title + content_titleType always render as one heading (or
   * paragraph, if "Paragraph" was picked as the title tag) element, with
   * content_description as its very next sibling in that same cell -
   * resolve by position within the cell, not by tag, since the title can
   * itself render as a bare <p> too.
   */
  const titleCell = cells[0] || null;

  const titleEl = titleCell?.firstElementChild || null;

  const descriptionField = titleEl?.nextElementSibling || null;

  /*
   * The CTA cell is whichever one holds a link but no cards (createCta()
   * handles both the raw <strong>/<em>-wrapped and already-decorated
   * shapes) - find it by shape, since stray/legacy authored fields can
   * shift which index things land on.
   */
  const ctaCell = cells.find(
    (cell) => cell !== titleCell && cell.querySelector('a[href]') && !cell.querySelector('picture'),
  ) || null;

  const cardsCell = cells.find((cell) => cell.querySelector('picture')) || null;

  const slide = document.createElement('div');

  slide.className = 'buttons-list-carousel-slide swiper-slide';

  slide.setAttribute('role', 'group');

  slide.setAttribute('aria-roledescription', 'slide');

  const slideLabelTemplate = placeholders.slideLabel || 'Slide {{index}}';

  slide.setAttribute('aria-label', getText(titleEl) || slideLabelTemplate.replace('{{index}}', index + 1));

  moveInstrumentation(row, slide);

  const copy = document.createElement('div');

  copy.className = 'buttons-list-carousel-copy';

  if (titleEl && getText(titleEl)) {
    titleEl.classList.add('buttons-list-carousel-title');

    titleEl.id = `buttons-list-carousel-title-${index + 1}`;

    copy.append(titleEl);
  }

  const description = buildRichText(
    descriptionField,
    'buttons-list-carousel-description',
  );

  if (description) {
    copy.append(description);
  }

  const cta = createCta(ctaCell);

  if (cta) {
    const ctaWrapper = document.createElement('div');

    ctaWrapper.className = 'buttons-list-carousel-cta-wrapper';

    ctaWrapper.append(cta);

    copy.append(ctaWrapper);
  }

  const cards = createCards(cardsCell);

  slide.append(copy);

  if (cards) {
    slide.append(cards);
  }

  return slide;
}

/**
 * Loads and decorates the block. Each authored item becomes one carousel
 * slide.
 * @param {Element} block The block element
 */
export default async function decorate(block) {
  const placeholders = await fetchPlaceholders(getLocaleRoot());

  const itemRows = [...block.children];

  const slides = itemRows
    .map((row, index) => createSlide(row, index, placeholders))
    .filter(Boolean);

  if (!slides.length) {
    return;
  }

  const { swiperContainer, controls } = await createCarousel(slides, {
    previous: placeholders.previousSlide || 'Previous slide',
    next: placeholders.nextSlide || 'Next slide',
    goToSlide: placeholders.goToSlide || 'Go to slide {{index}}',
  });

  block.replaceChildren(swiperContainer, controls);
}
