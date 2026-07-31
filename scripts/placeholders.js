/*
 * Copyright 2025 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

import { toCamelCase } from './aem.js';

/**
 * Gets placeholders object.
 * @param {string} [prefix] Location of placeholders
 * @returns {object} Window placeholders object
 */
// eslint-disable-next-line import/prefer-default-export
export async function fetchPlaceholders(prefix = 'default') {
  window.placeholders = window.placeholders || {};
  if (!window.placeholders[prefix]) {
    window.placeholders[prefix] = fetch(`${prefix === 'default' ? '' : prefix}/placeholders.json`)
      // a non-ok response falls through to an empty `data` array below,
      // rather than `{}` (whose missing `.data` would throw in the next
      // step and only resolve to `{}` by accident, via the trailing catch)
      .then((resp) => (resp.ok ? resp.json() : { data: [] }))
      .then((json) => (json.data || [])
        .filter((placeholder) => placeholder.Key)
        .reduce((acc, placeholder) => {
          // some placeholder sheets use a `Value` column instead of `Text`
          acc[toCamelCase(placeholder.Key)] = placeholder.Text || placeholder.Value || '';
          return acc;
        }, {}))
      .catch(() => ({}));
  }
  return window.placeholders[prefix];
}
