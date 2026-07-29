import type { Language } from '@/lib/i18n';

/** The shape every language must supply in full. */
interface ShellCopy {
  home: { title: string; lead: string; exploreCta: string; usecasesCta: string };
  explore: { title: string; description: string };
  services: { title: string; description: string };
  compare: { title: string; description: string };
  incubator: { title: string; description: string };
  comingIn: string;
}

/**
 * Copy for the hand-built shell surfaces, per language.
 *
 * Prose lives here rather than inline in each page so adding a third language is
 * one object literal, not a hunt through five components. Facts never live
 * here — those are in `data/` and language-neutral.
 */
export const SHELL_COPY = {
  vi: {
    home: {
      title: 'Học cloud qua use case thật',
      lead: 'Mỗi kiến trúc ở đây được dựng từ danh mục dịch vụ có thật, mọi số liệu đều dẫn nguồn tài liệu chính thức của nhà cung cấp, và được người thật kiểm chứng trước khi xuất bản.',
      exploreCta: 'Xem sơ đồ kiến trúc',
      usecasesCta: 'Đọc use case',
    },
    explore: {
      title: 'Khám phá',
      description: 'Sơ đồ tương tác của các use case — chọn một node để xem chi tiết dịch vụ.',
    },
    services: {
      title: 'Danh mục dịch vụ',
      description: 'Dịch vụ AWS, GCP và Azure kèm giới hạn, mô hình giá và dịch vụ tương đương.',
    },
    compare: {
      title: 'So sánh nhà cung cấp',
      description: 'Đối chiếu dịch vụ theo từng nhóm năng lực, kèm lưu ý về khác biệt thực tế.',
    },
    incubator: {
      title: 'Incubator',
      description:
        'Bản nháp chưa kiểm chứng. Các trang này không được đánh chỉ mục và có thể còn sai sót.',
    },
    comingIn: 'Sẽ hoàn thiện ở giai đoạn',
  },
  en: {
    home: {
      title: 'Learn cloud through real use cases',
      lead: 'Every architecture here is built from a real service catalog, every figure cites official vendor documentation, and a human verifies it before it is published.',
      exploreCta: 'Explore the architectures',
      usecasesCta: 'Read the use cases',
    },
    explore: {
      title: 'Explore',
      description: 'Interactive use-case graphs — select a node to see the service behind it.',
    },
    services: {
      title: 'Service catalog',
      description:
        'AWS, GCP and Azure services with their limits, pricing models and cross-provider equivalents.',
    },
    compare: {
      title: 'Compare providers',
      description:
        'Services lined up by capability category, with caveats on how they actually differ.',
    },
    incubator: {
      title: 'Incubator',
      description:
        'Unverified drafts. These pages are not indexed and may still contain errors.',
    },
    comingIn: 'Arriving in phase',
  },
  // `Record<Language, ShellCopy>`, not `Record<Language, unknown>`: with `unknown` the
  // compiler only checked that both language keys existed, so adding a string to `vi`
  // and forgetting `en` compiled cleanly and shipped an English gap. This is what makes
  // the module's own claim — "adding a third language is one object literal" — true,
  // because the compiler now says which keys that literal owes.
} as const satisfies Record<Language, ShellCopy>;

export function shellCopy(lang: Language) {
  return SHELL_COPY[lang];
}
