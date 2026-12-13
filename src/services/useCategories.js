import { useEffect, useState } from 'react';
import { apiRequest } from './api';
import { categories, normalizeSearch } from './eventService';

const defaults = categories.filter((name) => name !== 'Todos').map((name) => ({
  name, slug: normalizeSearch(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
})).sort((a, b) => a.name.localeCompare(b.name, 'es'));

export const categoryPath = (slug) => slug === 'futbol' ? '/futbol' : `/categoria/${encodeURIComponent(slug)}`;

export function useCategories() {
  const [items, setItems] = useState(defaults);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const { categories } = await apiRequest('/api/categories', { signal: controller.signal, cache: 'no-store' });
        if (!controller.signal.aborted) setItems(categories);
      } catch {
        // Keep the last available menu while the server reconnects.
      }
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return [{ slug: 'todas', name: 'Todas las categorías' }, ...items.filter(({ slug }) => slug !== 'todas')];
}
