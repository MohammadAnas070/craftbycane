import { PRODUCTS, Product, categoryNameOf } from './products';

export type SortKey = 'newest' | 'name';

export interface FilterState {
  types: string[];
  materials: string[];
  finishes: string[];
}

export const EMPTY_FILTERS: FilterState = { types: [], materials: [], finishes: [] };

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'name', label: 'Name A to Z' },
];

export function hasFilters(f: FilterState): boolean {
  return !!(f.types.length || f.materials.length || f.finishes.length);
}

export function searchText(p: Product): string {
  return `${p.name} ${p.desc} ${p.type} ${p.material} ${p.code} ${categoryNameOf(p)}`.toLowerCase();
}

export function applyFilters(pool: Product[], f: FilterState, query: string, sort: SortKey): Product[] {
  const q = query.trim().toLowerCase();
  const out = pool.filter(
    (p) =>
      (!q || searchText(p).includes(q)) &&
      (!f.types.length || f.types.includes(p.type)) &&
      (!f.materials.length || f.materials.includes(p.material)) &&
      (!f.finishes.length || p.finishes.some((x) => f.finishes.includes(x))),
  );
  switch (sort) {
    case 'name': return out.sort((a, b) => a.name.localeCompare(b.name));
    default: return out.sort((a, b) => a.order - b.order);
  }
}

export function toggleIn<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export const ALL_MATERIALS = ['Natural cane', 'Cane and wood', 'Cane and rope'] as const;
export const ALL_FINISHES = ['Natural', 'Honey', 'Dark walnut'] as const;
export const poolFor = (categorySlug?: string) => (categorySlug ? PRODUCTS.filter((p) => p.category === categorySlug) : PRODUCTS);
