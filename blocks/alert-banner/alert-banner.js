export default function decorate(block) {
  const [titleRow, messageRow, ctaRow] = block.children;

  const title = titleRow?.textContent.trim();
  const hasMessage = messageRow?.textContent.trim();

  if (!title && !hasMessage) {
    // no content authored yet: stay in the DOM (still selectable/editable in
    // Universal Editor) but render nothing on the published site
    block.classList.add('alert-banner-empty');
    return;
  }

  const icon = document.createElement('span');
  icon.className = 'alert-banner-icon';
  icon.setAttribute('aria-hidden', 'true');

  const elements = [icon];

  if (title) {
    const titleEl = titleRow.querySelector('p, h1, h2, h3, h4') || titleRow;
    titleEl.classList.add('alert-banner-title');
    elements.push(titleEl);
  }

  if (hasMessage) {
    messageRow.className = 'alert-banner-message';
    elements.push(messageRow);
  }

  const ctaCells = ctaRow ? [...ctaRow.children] : [];
  const linkCell = ctaCells.find((cell) => cell.querySelector('a'));
  const linkTextCell = ctaCells.find((cell) => cell !== linkCell);
  const link = linkCell?.querySelector('a');
  const linkText = linkTextCell?.textContent.trim();
  if (link) {
    link.textContent = linkText || link.textContent;
    link.title = link.title || linkText || '';
    if (ctaRow.classList.contains('newtab')) {
      link.target = '_blank';
      link.rel = 'noopener';
    }
    link.classList.add('cta-link', 'alert-banner-cta');
    elements.push(link);
  }

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'alert-banner-close';
  closeButton.setAttribute('aria-label', 'Close alert');
  closeButton.addEventListener('click', () => {
    (block.closest('.alert-banner-wrapper') || block).remove();
  });
  elements.push(closeButton);

  block.replaceChildren(...elements);
}
