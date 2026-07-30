import { CATEGORIES, type Category } from '@/lib/schema/category';
import type { Service } from '@/lib/schema/service';

export interface ServiceGroup {
  category: Category;
  services: Service[];
}

/**
 * Group the catalog by category for `/services`.
 *
 * Groups are emitted in {@link CATEGORIES} enum order and empty categories are
 * omitted — with 8 services against 24 categories, rendering every category
 * would produce mostly-empty headings (see phase-01 plan, "Key Insights").
 * Within a group, services sort by provider then name so the list order is
 * deterministic regardless of the catalog's on-disk read order.
 */
export function groupServicesByCategory(services: Service[]): ServiceGroup[] {
  const byCategory = new Map<Category, Service[]>();

  for (const service of services) {
    const existing = byCategory.get(service.category);
    if (existing) {
      existing.push(service);
    } else {
      byCategory.set(service.category, [service]);
    }
  }

  const groups: ServiceGroup[] = [];
  for (const category of CATEGORIES) {
    const group = byCategory.get(category);
    if (!group || group.length === 0) continue;

    const sorted = [...group].sort((a, b) => {
      const byProvider = a.provider.localeCompare(b.provider);
      return byProvider !== 0 ? byProvider : a.name.localeCompare(b.name);
    });

    groups.push({ category, services: sorted });
  }

  return groups;
}
