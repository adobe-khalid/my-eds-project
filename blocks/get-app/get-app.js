import { createOptimizedPicture } from '../../scripts/aem.js';
import { moveInstrumentation } from '../../scripts/scripts.js';
import { buildAppDownloads } from '../../scripts/utils/app-store.js';

function parseSelectedStores(field) {
  if (!field) return [];
  const items = [...field.querySelectorAll('li')].map((el) => el.textContent);
  const text = items.length ? items.join(',') : (field.textContent || '');
  return text.split(',').map((value) => value.trim()).filter(Boolean);
}

export default function decorate(block) {
  const [
    titleRow, descriptionRow, imageRow, appDownloadRow,
  ] = block.children;
  const content = document.createElement('div');
  content.className = 'get-app-content';

  const heading = titleRow?.querySelector('h1, h2, h3, h4, h5, h6, p');
  if (heading) {
    moveInstrumentation(titleRow, heading);
    heading.classList.add('get-app-title', 'type-module-title');
    content.append(heading);
  }

  const description = descriptionRow?.querySelector(':scope > div > div') || descriptionRow?.querySelector(':scope > div');
  if (description) {
    description.querySelector('ul')?.classList.add('style-bullet');
    moveInstrumentation(descriptionRow, description);
    description.classList.add('get-app-description', 'type-body');
    content.append(description);
  }

  const imageWrapper = document.createElement('div');
  imageWrapper.className = 'get-app-image';

  const image = imageRow?.querySelector('img');

  if (image) {
    const picture = createOptimizedPicture(image.src, image.alt, false, [{ width: '750' }]);
    moveInstrumentation(image, picture.querySelector('img'));
    imageWrapper.append(picture);
  }

  block.replaceChildren(imageWrapper, content);

  const selectedStores = parseSelectedStores(appDownloadRow);
  return buildAppDownloads(selectedStores)
    .then((badges) => {
      badges.classList.add('get-app-badges');
      content.append(badges);
    })
    .catch(() => {});
}
