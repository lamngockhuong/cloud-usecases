import type { Language } from '@/lib/i18n';

/** The shape every language must supply in full. */
interface ShellCopy {
  home: { title: string; lead: string; exploreCta: string; usecasesCta: string };
  /** Labels reused across more than one surface. Defined once so they cannot drift apart. */
  common: {
    provider: string;
    /** Accessible name for an outbound citation link. */
    citation: string;
    /** Appended to a citation link's accessible name, since every citation opens externally. */
    opensExternally: string;
  };
  explore: {
    title: string;
    description: string;
    selectNode: string;
    role: string;
    connections: string;
    protocol: string;
    payload: string;
    viewInCatalog: string;
    graphLabel: string;
  };
  services: {
    title: string;
    description: string;
    limits: string;
    pricing: string;
    equivalents: string;
    caveat: string;
    noEquivalents: string;
  };
  compare: {
    title: string;
    description: string;
    capabilityColumn: string;
    notCatalogued: string;
    differences: string;
    tableCaption: string;
  };
  incubator: {
    title: string;
    description: string;
    empty: string;
    neverVerified: string;
    demoted: string;
    demotedNote: string;
  };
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
    common: {
      provider: 'Nhà cung cấp',
      citation: 'Nguồn',
      opensExternally: 'mở ở tab mới',
    },
    explore: {
      title: 'Khám phá',
      description: 'Sơ đồ tương tác của các use case — chọn một node để xem chi tiết dịch vụ.',
      selectNode: 'Chọn một node để xem dịch vụ phía sau nó.',
      role: 'Vai trò trong kiến trúc',
      connections: 'Kết nối',
      protocol: 'Cơ chế',
      payload: 'Dữ liệu truyền đi',
      viewInCatalog: 'Xem trong danh mục dịch vụ',
      graphLabel: 'Sơ đồ kiến trúc',
    },
    services: {
      title: 'Danh mục dịch vụ',
      description: 'Dịch vụ AWS, GCP và Azure kèm giới hạn, mô hình giá và dịch vụ tương đương.',
      limits: 'Giới hạn',
      pricing: 'Mô hình giá',
      equivalents: 'Dịch vụ tương đương ở nhà cung cấp khác',
      caveat: 'Khác biệt cần lưu ý',
      noEquivalents: 'Chưa đối chiếu dịch vụ tương đương nào cho dịch vụ này.',
    },
    compare: {
      title: 'So sánh nhà cung cấp',
      description: 'Đối chiếu dịch vụ theo từng nhóm năng lực, kèm lưu ý về khác biệt thực tế.',
      capabilityColumn: 'Nhóm năng lực',
      notCatalogued: 'Chưa có trong danh mục',
      differences: 'Khác biệt cần lưu ý',
      tableCaption:
        'Dịch vụ đã đưa vào danh mục, xếp theo nhóm năng lực và nhà cung cấp. Ô trống nghĩa là chưa đối chiếu, không phải nhà cung cấp thiếu dịch vụ đó.',
    },
    incubator: {
      title: 'Incubator',
      description:
        'Bản nháp chưa kiểm chứng. Các trang này không được đánh chỉ mục và có thể còn sai sót.',
      empty:
        'Hiện không có bản nháp nào. Mọi use case đã xuất bản đều đã được người thật đối chiếu với tài liệu của nhà cung cấp.',
      neverVerified: 'Bản nháp chưa từng được kiểm chứng',
      demoted: 'Bản đã bị hạ trạng thái',
      demotedNote:
        'Những trang này từng được kiểm chứng, nhưng nội dung đã thay đổi sau đó nên Gate 4 hạ về trạng thái nháp. Cần kiểm chứng lại trước khi xuất bản.',
    },
  },
  en: {
    home: {
      title: 'Learn cloud through real use cases',
      lead: 'Every architecture here is built from a real service catalog, every figure cites official vendor documentation, and a human verifies it before it is published.',
      exploreCta: 'Explore the architectures',
      usecasesCta: 'Read the use cases',
    },
    common: {
      provider: 'Provider',
      citation: 'Source',
      opensExternally: 'opens in a new tab',
    },
    explore: {
      title: 'Explore',
      description: 'Interactive use-case graphs — select a node to see the service behind it.',
      selectNode: 'Select a node to see the service behind it.',
      role: 'Role in the architecture',
      connections: 'Connections',
      protocol: 'Mechanism',
      payload: 'What travels',
      viewInCatalog: 'View in the service catalog',
      graphLabel: 'Architecture graph',
    },
    services: {
      title: 'Service catalog',
      description:
        'AWS, GCP and Azure services with their limits, pricing models and cross-provider equivalents.',
      limits: 'Limits',
      pricing: 'Pricing model',
      equivalents: 'Cross-provider equivalents',
      caveat: 'How it differs',
      noEquivalents: 'No cross-provider equivalent has been mapped for this service yet.',
    },
    compare: {
      title: 'Compare providers',
      description:
        'Services lined up by capability category, with caveats on how they actually differ.',
      capabilityColumn: 'Capability',
      notCatalogued: 'Not catalogued',
      differences: 'How they differ',
      tableCaption:
        'Catalogued services by capability category and provider. An empty cell means not yet catalogued, not that the provider lacks the service.',
    },
    incubator: {
      title: 'Incubator',
      description:
        'Unverified drafts. These pages are not indexed and may still contain errors.',
      empty:
        'There are no drafts right now. Every published use case has been checked by a human against the vendor documentation.',
      neverVerified: 'Never verified',
      demoted: 'Demoted after content changed',
      demotedNote:
        'These pages were verified once, but their content changed afterwards, so Gate 4 demoted them to draft. They need re-verifying before they are published again.',
    },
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
