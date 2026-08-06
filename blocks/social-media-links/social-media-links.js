import { moveInstrumentation } from '../../scripts/scripts.js';

// maps the authored `platform` select value to its icon in /icons
const PLATFORM_ICONS = {
  facebook: 'icn_logo_FB',
  instagram: 'icn_instagram',
  twitter: 'icn_logo_twitter',
  linkedin: 'icn_logo_linkedin',
  youtube: 'icn_logo_youTube',
  telegram: 'icn_telegram',
  tiktok: 'icn_tiktok',
};

/**
 * loads and decorates the social media icons row
 * @param {Element} block The social-media-links block element
 */
export default function decorate(block) {
  const list = document.createElement('ul');
  list.className = 'social-media-links-items';

  [...block.children].forEach((row) => {
    const [platformField, linkField, titleField, targetField] = row.children;
    const link = linkField?.querySelector('a');
    if (!link) return;
    moveInstrumentation(row, link);

    const platform = platformField?.textContent.trim().toLowerCase();
    const label = titleField?.textContent.trim() || link.textContent.trim();
    link.textContent = '';

    const iconName = PLATFORM_ICONS[platform];
    if (iconName) {
      const icon = document.createElement('span');
      icon.className = 'social-media-links-icon';
      icon.style.setProperty('--social-media-links-icon-src', `url("${window.hlx.codeBasePath}/icons/${iconName}.svg")`);
      link.append(icon);
    }
    if (label) link.setAttribute('aria-label', label);

    const target = targetField?.textContent.trim();
    if (target) link.setAttribute('target', target);

    const li = document.createElement('li');
    li.append(link);
    list.append(li);
  });

  block.replaceChildren(list);
}
