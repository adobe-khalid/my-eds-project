import { isAuthorEditMode, isMobile } from './sb-decorators.js';

// isTablet() is bounded to 768-1023px and excludes desktop; tabs need >=768px.
export const isTablistView = () => !isMobile();

export function moveIndicator(indicator, trigger) {
  if (!indicator || !trigger) return;
  indicator.style.transform = `translateX(${trigger.offsetLeft}px)`;
  indicator.style.width = `${trigger.offsetWidth}px`;
}

export function findActiveIndex(triggers, attr) {
  return Math.max(triggers.findIndex((t) => t.getAttribute(attr) === 'true'), 0);
}

export function selectTablistItem(list, triggers, panels, index, indicator) {
  const showAll = isAuthorEditMode();
  list.setAttribute('role', 'tablist');
  triggers.forEach((trigger, i) => {
    const active = i === index;
    trigger.setAttribute('role', 'tab');
    trigger.setAttribute('aria-selected', String(active));
    trigger.removeAttribute('aria-expanded');
    trigger.tabIndex = active ? 0 : -1;
  });
  panels.forEach((panel, i) => {
    panel.setAttribute('role', 'tabpanel');
    panel.inert = showAll ? false : i !== index;
    panel.classList.remove('tabs-panel-expanded');
  });
  moveIndicator(indicator, triggers[index]);
}

export function toggleAccordionItem(trigger, panel, expanded) {
  trigger.setAttribute('aria-expanded', String(expanded));
  panel.classList.toggle('tabs-panel-expanded', expanded);
}

export function applyAccordion(list, triggers, panels, activeIndex) {
  const showAll = isAuthorEditMode();
  list.removeAttribute('role');
  triggers.forEach((trigger) => {
    trigger.removeAttribute('role');
    trigger.removeAttribute('aria-selected');
    trigger.tabIndex = 0;
  });
  panels.forEach((panel, i) => {
    panel.removeAttribute('role');
    panel.inert = false;
    toggleAccordionItem(triggers[i], panel, showAll || i === activeIndex);
  });
}

let dropdownModulePromise;
function loadDropdownModule() {
  if (!dropdownModulePromise) {
    dropdownModulePromise = import('../../blocks/dropdown/dropdown.js').then((mod) => mod.default);
  }
  return dropdownModulePromise;
}

// Mobile dropdown: swaps the trigger row for blocks/dropdown, loaded on
// demand. Panels toggle via .tabs-panel-expanded, same as the accordion.
export async function applyDropdownMode(ctx, activeIndex) {
  const {
    triggers, panels, items, list, card, placeholders, dropdownState,
  } = ctx;
  const showAll = isAuthorEditMode();

  triggers.forEach((trigger) => {
    trigger.removeAttribute('role');
    trigger.removeAttribute('aria-selected');
    trigger.removeAttribute('aria-expanded');
  });
  panels.forEach((panel, i) => {
    panel.removeAttribute('role');
    panel.inert = false;
    panel.classList.toggle('tabs-panel-expanded', showAll || i === activeIndex);
  });

  list.classList.add('tabs-list-hidden');
  list.removeAttribute('role');

  if (dropdownState.instance) {
    dropdownState.instance.element.classList.remove('tabs-dropdown-hidden');
    dropdownState.instance.setSelected(activeIndex);
    return;
  }

  const createDropdown = await loadDropdownModule();
  dropdownState.instance = await createDropdown({
    placeholder: placeholders.selectTab || 'Select a tab',
    options: items.map((item) => ({ label: item.title })),
    selectedIndex: activeIndex,
    onChange: (index) => {
      panels.forEach((panel, i) => {
        panel.classList.toggle('tabs-panel-expanded', i === index);
      });
    },
  });
  dropdownState.instance.element.classList.add('tabs-dropdown');
  // outside .tabs-frame, below the block's own title (card is already attached)
  card.before(dropdownState.instance.element);
}

export function bindKeyboardNav(list, triggers, panels, indicator) {
  list.addEventListener('keydown', (e) => {
    if (!isTablistView()) return;
    const current = triggers.indexOf(document.activeElement);
    if (current === -1) return;
    let next;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % triggers.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (current - 1 + triggers.length) % triggers.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = triggers.length - 1;
    else return;
    e.preventDefault();
    selectTablistItem(list, triggers, panels, next, indicator);
    triggers[next].focus();
  });
}
