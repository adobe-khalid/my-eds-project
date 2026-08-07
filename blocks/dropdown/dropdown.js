import { loadCSS } from '../../scripts/aem.js';

let stylesLoaded;
function ensureStyles() {
  if (!stylesLoaded) {
    stylesLoaded = loadCSS(`${window.hlx.codeBasePath}/blocks/dropdown/dropdown.css`);
  }
  return stylesLoaded;
}

let dropdownSeq = 0;
function nextId(prefix) {
  dropdownSeq += 1;
  return `${prefix}-${dropdownSeq}`;
}

/**
 * Builds an accessible select-only combobox (WAI-ARIA APG "Collapsible
 * Dropdown Listbox" pattern): a trigger button that toggles an inline
 * listbox (not a floating popup, matching the design), with
 * aria-activedescendant roving focus, full keyboard support
 * (arrows/Home/End/Enter/Escape/typeahead) and close-on-outside-click.
 * Loaded on demand by callers via a dynamic import; its own CSS is
 * likewise only fetched the first time one is actually built.
 * @param {Object} config
 * @param {string} [config.label] optional label rendered above the trigger
 * @param {string} [config.placeholder] text shown before anything is selected
 * @param {Array<{label: string}>} config.options
 * @param {number} [config.selectedIndex] initially selected option, if any
 * @param {(index: number) => void} [config.onChange] fired on user selection
 * @returns {Promise<{element: HTMLElement, setSelected: (index: number) => void}>}
 */
export default async function createDropdown({
  label, placeholder, options, selectedIndex = -1, onChange,
}) {
  await ensureStyles();

  const listboxId = nextId('dropdown-listbox');
  const labelId = label ? nextId('dropdown-label') : null;

  const root = document.createElement('div');
  root.className = 'dropdown';

  if (label) {
    const labelEl = document.createElement('span');
    labelEl.className = 'dropdown-label';
    labelEl.id = labelId;
    labelEl.textContent = label;
    root.append(labelEl);
  }

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'dropdown-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', listboxId);
  if (labelId) trigger.setAttribute('aria-labelledby', labelId);

  const triggerLabel = document.createElement('span');
  triggerLabel.className = 'dropdown-trigger-label';
  trigger.append(triggerLabel);

  const icon = document.createElement('span');
  icon.className = 'dropdown-trigger-icon';
  icon.setAttribute('aria-hidden', 'true');
  trigger.append(icon);

  const listbox = document.createElement('ul');
  listbox.className = 'dropdown-listbox';
  listbox.id = listboxId;
  listbox.setAttribute('role', 'listbox');
  listbox.tabIndex = -1;
  if (labelId) listbox.setAttribute('aria-labelledby', labelId);
  listbox.hidden = true;

  const optionEls = options.map((option, index) => {
    const li = document.createElement('li');
    li.id = `${listboxId}-option-${index}`;
    li.className = 'dropdown-option';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(index === selectedIndex));
    const optionIcon = document.createElement('span');
    optionIcon.className = 'dropdown-option-icon';
    optionIcon.setAttribute('aria-hidden', 'true');
    const optionLabel = document.createElement('span');
    optionLabel.className = 'dropdown-option-label';
    optionLabel.textContent = option.label;
    li.append(optionLabel, optionIcon);
    listbox.append(li);
    return li;
  });

  root.append(trigger, listbox);

  let open = false;
  let active = selectedIndex >= 0 ? selectedIndex : 0;
  let current = selectedIndex;

  function renderTriggerLabel() {
    triggerLabel.textContent = current >= 0 ? options[current].label : (placeholder || '');
  }
  renderTriggerLabel();

  function setActive(index) {
    optionEls[active]?.classList.remove('dropdown-option-active');
    active = index;
    optionEls[active].classList.add('dropdown-option-active');
    listbox.setAttribute('aria-activedescendant', optionEls[active].id);
    optionEls[active].scrollIntoView({ block: 'nearest' });
  }

  function openListbox() {
    if (open) return;
    open = true;
    root.dataset.open = 'true';
    trigger.setAttribute('aria-expanded', 'true');
    listbox.hidden = false;
    setActive(current >= 0 ? current : 0);
    listbox.focus();
  }

  function closeListbox({ focusTrigger = true } = {}) {
    if (!open) return;
    open = false;
    delete root.dataset.open;
    trigger.setAttribute('aria-expanded', 'false');
    listbox.hidden = true;
    listbox.removeAttribute('aria-activedescendant');
    optionEls[active]?.classList.remove('dropdown-option-active');
    if (focusTrigger) trigger.focus();
  }

  function selectOption(index) {
    if (current >= 0) optionEls[current].setAttribute('aria-selected', 'false');
    current = index;
    optionEls[current].setAttribute('aria-selected', 'true');
    renderTriggerLabel();
    closeListbox();
    onChange?.(current);
  }

  trigger.addEventListener('click', () => {
    if (open) closeListbox();
    else openListbox();
  });

  trigger.addEventListener('keydown', (e) => {
    if (open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openListbox();
    }
  });

  let typeaheadBuffer = '';
  let typeaheadTimer;
  listbox.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(Math.min(active + 1, optionEls.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(active - 1, 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(optionEls.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectOption(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeListbox();
    } else if (e.key === 'Tab') {
      closeListbox({ focusTrigger: false });
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      clearTimeout(typeaheadTimer);
      typeaheadBuffer += e.key.toLowerCase();
      const match = options.findIndex((o) => o.label.toLowerCase().startsWith(typeaheadBuffer));
      if (match > -1) setActive(match);
      typeaheadTimer = setTimeout(() => { typeaheadBuffer = ''; }, 500);
    }
  });

  optionEls.forEach((li, index) => {
    li.addEventListener('click', () => selectOption(index));
    li.addEventListener('mouseenter', () => setActive(index));
  });

  document.addEventListener('click', (e) => {
    if (!root.contains(e.target)) closeListbox({ focusTrigger: false });
  });

  return {
    element: root,
    setSelected(index) {
      if (index === current) return;
      if (current >= 0) optionEls[current]?.setAttribute('aria-selected', 'false');
      current = index;
      optionEls[current]?.setAttribute('aria-selected', 'true');
      renderTriggerLabel();
    },
  };
}
