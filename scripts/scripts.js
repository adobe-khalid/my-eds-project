import {
  loadHeader,
  loadFooter,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
  buildBlock,
  decorateBlock,
  loadBlock,
} from './aem.js';
import {
  decorateSectionIds, redirectRootToLocale, getLocaleRoot, getPagePath,
} from './utils/sb-decorators.js';

/**
 * Moves all the attributes from a given elmenet to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveAttributes(from, to, attributes) {
  if (!attributes) {
    // eslint-disable-next-line no-param-reassign
    attributes = [...from.attributes].map(({ nodeName }) => nodeName);
  }
  attributes.forEach((attr) => {
    const value = from.getAttribute(attr);
    if (value) {
      to?.setAttribute(attr, value);
      from.removeAttribute(attr);
    }
  });
}

/**
 * Move instrumentation attributes from a given element to another given element.
 * @param {Element} from the element to copy attributes from
 * @param {Element} to the element to copy attributes to
 */
export function moveInstrumentation(from, to) {
  moveAttributes(
    from,
    to,
    [...from.attributes]
      .map(({ nodeName }) => nodeName)
      .filter((attr) => attr.startsWith('data-aue-') || attr.startsWith('data-richtext-')),
  );
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Intercepts clicks on links pointing to a /modals/ path and opens them as a
 * modal (via blocks/modal/modal.js) instead of navigating to them.
 * @param {Element} element The container element to listen for clicks on
 */
// Authors can't write JS, so modal options (see blocks/modal/README.md) are
// encoded as query params on the /modals/ link itself, e.g.
// /modals/contact?direction=right&size=full-width&classes=my-custom-modal
// (same convention as embed.js reading config off a link's search params).
function getModalOptionsFromLink(url) {
  const { searchParams } = url;
  const direction = searchParams.get('direction');
  const size = searchParams.get('size');
  const classes = searchParams.get('classes');
  url.search = '';
  return {
    fragmentUrl: url.href,
    ...(direction && { direction }),
    ...(size && { size }),
    ...(classes && { classes: classes.split(',') }),
  };
}

function autolinkModals(element) {
  element.addEventListener('click', async (e) => {
    const origin = e.target.closest('a');

    if (origin && origin.href && origin.href.includes('/modals/')) {
      e.preventDefault();
      const { openModal } = await import(`${window.hlx.codeBasePath}/blocks/modal/modal.js`);
      openModal(getModalOptionsFromLink(new URL(origin.href)));
    }
  });
}

// An Accordion Section panel's required "accordionHeading" field is promoted
// directly to a data-accordionheading attribute on the delivered section (no
// .section-metadata table involved). data-aue-model is checked too since
// that promotion doesn't happen inside the Universal Editor canvas.
function isAccordionPanelSection(section) {
  return section.dataset.accordionheading !== undefined
    || section.matches('[data-aue-model="accordion-section"]');
}

// Same promotion behavior as isAccordionPanelSection, for Tab Section's
// required "tabHeading" field.
function isTabSectionPanel(section) {
  return section.dataset.tabheading !== undefined
    || section.matches('[data-aue-model="tab-section"]');
}

// Groups consecutive matching sections and inserts one hidden, synthetic
// section per group holding a `blockName` block, purely so the standard
// block loader picks it up and runs that block's own decoration of the
// (still sibling, not moved) panels. Used by both Accordion Section and Tab
// Section, which only differ in how a panel is recognized (`isMatch`).
function buildGroupedSectionAutoBlocks(main, isMatch, blockName) {
  const sections = [...main.children];
  const groupKey = `${blockName}Group`.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  const indexKey = `${groupKey}Index`;
  let group = [];
  let groupIndex = 0;

  const flushGroup = () => {
    if (!group.length) return;
    groupIndex += 1;
    const groupId = `${blockName}-${groupIndex}`;
    group.forEach((panel, index) => {
      panel.dataset[groupKey] = groupId;
      panel.dataset[indexKey] = String(index);
    });

    const controllerBlock = buildBlock(blockName, '');
    controllerBlock.dataset[groupKey] = groupId;
    const controllerSection = document.createElement('div');
    controllerSection.append(controllerBlock);
    group[0].before(controllerSection);

    group = [];
  };

  sections.forEach((section) => {
    if (isMatch(section)) {
      group.push(section);
    } else {
      flushGroup();
    }
  });
  flushGroup();
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks(main) {
  try {
    buildGroupedSectionAutoBlocks(main, isAccordionPanelSection, 'accordion-section');
    // not gated on isAuthorEditMode() - runs too early to reliably detect the
    // canvas (editor-support.js may not have set window.hlx.runmode yet);
    // tab-section.js checks it itself, later, once that race has passed
    buildGroupedSectionAutoBlocks(main, isTabSectionPanel, 'tab-section');
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates formatted links to style them as buttons.
 * @param {HTMLElement} main The main container element
 */
export function decorateButtons(main) {
  main.querySelectorAll('p a[href]').forEach((a) => {
    a.title = a.title || a.textContent;
    const p = a.closest('p');
    const text = a.textContent.trim();

    // quick structural checks
    if (a.querySelector('img') || p.textContent.trim() !== text) return;

    // skip URL display links
    try {
      if (new URL(a.href).href === new URL(text, window.location).href) return;
    } catch { /* continue */ }

    // require authored formatting for buttonization
    const strong = a.closest('strong');
    const em = a.closest('em');
    if (!strong && !em) return;

    p.className = 'button-wrapper';
    a.className = 'button';
    if (strong && em) { // high-impact call-to-action
      a.classList.add('accent');
      const outer = strong.contains(em) ? strong : em;
      outer.replaceWith(a);
    } else if (strong) {
      a.classList.add('primary');
      strong.replaceWith(a);
    } else {
      a.classList.add('secondary');
      em.replaceWith(a);
    }
  });
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
// eslint-disable-next-line import/prefer-default-export
export function decorateMain(main) {
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateSectionIds(main);
  decorateBlocks(main);
  decorateButtons(main);
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  document.documentElement.lang = 'en';
  decorateTemplateAndTheme();
  const main = doc.querySelector('main');
  if (main) {
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Builds and loads the auto-generated breadcrumb block as the first element
 * of the first section, on every page except the home page (the locale root
 * itself has no ancestors to show a trail for). Never authored - synthesized
 * entirely from the current URL and query-index.json, so there's no
 * _breadcrumb.json Universal Editor model for it.
 * @param {Element} main The container element
 */
function loadBreadcrumb(main) {
  if (getPagePath() === getLocaleRoot()) return;
  const firstSection = main.querySelector('.section');
  if (!firstSection) return;
  const breadcrumbBlock = buildBlock('breadcrumb', '');
  const row = document.createElement('div');
  row.append(breadcrumbBlock);
  firstSection.prepend(row);
  decorateBlock(breadcrumbBlock);
  loadBlock(breadcrumbBlock);
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  autolinkModals(doc);

  loadHeader(doc.querySelector('header'));

  const main = doc.querySelector('main');
  if (main) loadBreadcrumb(main);
  await loadSections(main);

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadFooter(doc.querySelector('footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();
}

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  // eslint-disable-next-line import/no-cycle
  window.setTimeout(() => import('./delayed.js'), 3000);
  // load anything that can be postponed to the latest here
}

async function loadPage() {
  // bare site root has no page - send it to the default-locale home first
  if (redirectRootToLocale()) return;
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();
