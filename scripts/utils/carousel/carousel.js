import { loadCSS } from '../../aem.js';

const SWIPER_CSS = 'https://cdn.jsdelivr.net/npm/swiper@12/swiper-bundle.min.css';
const SWIPER_JS = 'https://cdn.jsdelivr.net/npm/swiper@12/swiper-bundle.min.mjs';

loadCSS(`${window.hlx.codeBasePath}/scripts/utils/carousel/carousel.css`);

let swiperPromise;

/**
 * Lazily loads the Swiper bundle (CSS + JS) from the CDN and resolves the
 * modules blocks need to build an instance. The promise is cached so
 * multiple carousel blocks on the same page only fetch the bundle once.
 * @returns {Promise<{Swiper: Function, Navigation: object, Pagination: object,
 *   Keyboard: object, A11y: object}>}
 */
function loadSwiper() {
  if (!swiperPromise) {
    swiperPromise = Promise.all([
      loadCSS(SWIPER_CSS),
      import(SWIPER_JS),
    ]).then(([, swiperModule]) => ({
      Swiper: swiperModule.default || swiperModule.Swiper || window.Swiper,
      Navigation: swiperModule.Navigation || swiperModule.default?.Navigation || null,
      Pagination: swiperModule.Pagination || swiperModule.default?.Pagination || null,
      Keyboard: swiperModule.Keyboard || swiperModule.default?.Keyboard || null,
      A11y: swiperModule.A11y || swiperModule.default?.A11y || null,
    }));
  }
  return swiperPromise;
}

/**
 * Instantiates Swiper with the modules/config every carousel here needs.
 * @param {HTMLElement} swiperElement
 * @param {HTMLElement} paginationElement
 * @param {HTMLElement} prevElement
 * @param {HTMLElement} nextElement
 * @param {{previous: string, next: string, goToSlide: string}} labels
 * @returns {Promise<object|null>} The Swiper instance, or null if the bundle failed to load.
 */
async function initSwiper(swiperElement, paginationElement, prevElement, nextElement, labels) {
  const {
    Swiper, Navigation, Pagination, Keyboard, A11y,
  } = await loadSwiper();

  if (typeof Swiper !== 'function') return null;

  return new Swiper(swiperElement, {
    modules: [Navigation, Pagination, Keyboard, A11y].filter(Boolean),
    slidesPerView: 1,
    slidesPerGroup: 1,
    spaceBetween: 0,
    loop: false,
    grabCursor: true,
    observer: true,
    observeParents: true,
    watchOverflow: true,

    keyboard: {
      enabled: true,
      onlyInViewport: true,
    },

    a11y: {
      enabled: true,
      prevSlideMessage: labels.previous,
      nextSlideMessage: labels.next,
      paginationBulletMessage: labels.goToSlide,
    },

    pagination: {
      el: paginationElement,
      clickable: true,
      bulletClass: 'carousel-dot',
      bulletActiveClass: 'carousel-dot-active',
      renderBullet: (bulletIndex, className) => `<button type="button" class="${className}" aria-label="${labels.goToSlide.replace('{{index}}', bulletIndex + 1)}"></button>`,
    },

    navigation: {
      prevEl: prevElement,
      nextEl: nextElement,
    },

    breakpoints: {
      768: {
        spaceBetween: 0,
      },
      1024: {
        spaceBetween: 0,
      },
    },
  });
}

/**
 * Builds a Swiper-backed carousel from pre-built slide elements: a swiper
 * container/wrapper holding the slides, plus a prev/pagination/next control
 * row. Slide content and slide-specific styling are entirely up to the
 * caller - this only wires up the carousel chrome (nav controls, pagination
 * dots) and Swiper behavior shared by any block that needs a carousel.
 * @param {HTMLElement[]} slides Slide elements (each should carry the
 *   `swiper-slide` class)
 * @param {object} [labels] Accessible labels for the nav controls. Callers
 *   should source these from placeholders.json rather than hardcoding them.
 * @param {string} [labels.previous] Label for the previous-slide button
 * @param {string} [labels.next] Label for the next-slide button
 * @param {string} [labels.goToSlide] Pagination bullet label template, with
 *   `{{index}}` replaced by the 1-based slide number
 * @returns {Promise<{swiperContainer: HTMLElement, controls: HTMLElement, swiper: object|null}>}
 */
export default async function createCarousel(slides, labels = {}) {
  const {
    previous = 'Previous slide',
    next = 'Next slide',
    goToSlide = 'Go to slide {{index}}',
  } = labels;

  const swiperContainer = document.createElement('div');
  swiperContainer.className = 'carousel-swiper swiper';

  const wrapper = document.createElement('div');
  wrapper.className = 'carousel-swiper-wrapper swiper-wrapper';
  slides.forEach((slide) => wrapper.append(slide));
  swiperContainer.append(wrapper);

  const pagination = document.createElement('div');
  pagination.className = 'swiper-pagination carousel-pagination';

  const prevButton = document.createElement('button');
  prevButton.type = 'button';
  prevButton.className = 'carousel-prev swiper-button-prev';
  prevButton.setAttribute('aria-label', previous);

  const nextButton = document.createElement('button');
  nextButton.type = 'button';
  nextButton.className = 'carousel-next swiper-button-next';
  nextButton.setAttribute('aria-label', next);

  const controls = document.createElement('div');
  controls.className = 'carousel-navigation';
  controls.append(prevButton, pagination, nextButton);

  const swiper = await initSwiper(swiperContainer, pagination, prevButton, nextButton, {
    previous,
    next,
    goToSlide,
  });

  return { swiperContainer, controls, swiper };
}
