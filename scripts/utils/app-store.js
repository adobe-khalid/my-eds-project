import { getLocaleRoot } from './sb-decorators.js';

const appStoreConfigs = {};
export async function loadAppStoreConfig() {
  const localeRoot = getLocaleRoot();
  if (appStoreConfigs[localeRoot]) {
    return appStoreConfigs[localeRoot];
  }

  const url = `${localeRoot}/app-store-config.json`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Unable to load ${url}`);
  }

  const { data } = await response.json();

  const config = new Map();

  data.forEach((item) => {
    config.set(item.key, {
      title: item.title,
      href: item.url,
      icon: item.icon,
      alt: item.altText,
    });
  });

  appStoreConfigs[localeRoot] = config;
  return config;
}

export async function buildAppDownloads(selectedStores = []) {
  const config = await loadAppStoreConfig();

  const wrapper = document.createElement('div');
  wrapper.className = 'app-download';

  selectedStores.forEach((key) => {
    const store = config.get(key);

    if (!store) {
      return;
    }

    const link = document.createElement('a');
    link.href = store.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', store.alt);

    const image = document.createElement('img');
    image.src = store.icon;
    image.alt = store.alt;
    image.loading = 'lazy';

    link.append(image);
    wrapper.append(link);
  });

  return wrapper;
}
