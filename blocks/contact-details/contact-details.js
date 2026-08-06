import { moveInstrumentation } from '../../scripts/scripts.js';

/**
 * loads and decorates the contact details block
 * @param {Element} block The contact-details block element
 */
export default function decorate(block) {
  const [titleRow, ...itemRows] = block.children;

  const heading = titleRow?.querySelector('h2, h3, h4, p');
  if (heading) heading.classList.add('contact-details-title');

  const list = document.createElement('ul');
  list.className = 'contact-details-items';

  itemRows.forEach((row) => {
    const [fetchField, referenceField, manualField] = row.children;
    const [
      titleField, localPhoneField, internationalPhoneField,
      emailField, linkField, linkTextField, linkTargetField,
    ] = manualField?.children || [];
    const li = document.createElement('li');
    li.className = 'contact-details-item';
    moveInstrumentation(row, li);
    list.append(li);

    const useContentFragment = fetchField?.textContent.trim().toLowerCase() !== 'false';

    if (useContentFragment) {
      const link = referenceField?.querySelector('a');
      if (link) li.append(link);
      else li.classList.add('contact-details-item-empty');
      return;
    }

    const titleText = titleField?.textContent.trim();
    if (titleText) {
      const itemTitle = document.createElement('p');
      itemTitle.className = 'contact-details-item-title';
      itemTitle.textContent = titleText;
      moveInstrumentation(titleField?.querySelector('[data-aue-prop]') || titleField, itemTitle);
      li.append(itemTitle);
    }

    const localPhone = localPhoneField?.textContent.trim();
    const internationalPhone = internationalPhoneField?.textContent.trim();
    const email = emailField?.textContent.trim();
    if (localPhone || internationalPhone || email) {
      const description = document.createElement('ul');
      description.className = 'contact-details-item-description';
      [
        [localPhone, localPhoneField, null, (v) => `tel:${v.replace(/[^\d+]/g, '')}`],
        [internationalPhone, internationalPhoneField, null, (v) => `tel:${v.replace(/[^\d+]/g, '')}`],
        [email, emailField, 'contact-details-item-email', (v) => `mailto:${v}`],
      ].forEach(([text, field, className, toHref]) => {
        if (!text) return;
        const item = document.createElement('li');
        if (className) item.className = className;
        const anchor = document.createElement('a');
        anchor.href = toHref(text);
        anchor.textContent = text;
        moveInstrumentation(field?.querySelector('[data-aue-prop]') || field, anchor);
        item.append(anchor);
        description.append(item);
      });
      li.append(description);
    }

    const link = linkField?.querySelector('a');
    if (link) {
      link.className = 'contact-details-item-link cta-link';
      const target = linkTargetField?.textContent.trim();
      if (target === '_blank') {
        link.target = '_blank';
        link.rel = 'noopener';
      }
      const linkText = linkTextField?.textContent.trim();
      if (linkText) {
        link.textContent = '';
        const label = document.createElement('span');
        label.textContent = linkText;
        moveInstrumentation(linkTextField?.querySelector('[data-aue-prop]') || linkTextField, label);
        link.append(label);
      }
      li.append(link);
    }

    if (!li.children.length) li.classList.add('contact-details-item-empty');
  });

  block.replaceChildren(...(heading ? [heading] : []), list);
}
