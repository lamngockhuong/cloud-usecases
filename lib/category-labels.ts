import type { Category } from '@/lib/schema/category';
import type { Language } from '@/lib/i18n';

/**
 * Human labels for the closed {@link CATEGORIES} enum, per language.
 *
 * Lives apart from `lib/shell-copy.ts` for two reasons. It is keyed by an enum
 * rather than by surface, so `Record<Language, Record<Category, string>>` gives a
 * stronger guarantee than a hand-written interface would: adding a category to
 * `category.ts` fails the build here until both languages name it. And it would
 * otherwise push `shell-copy.ts` past twice its size for one field.
 *
 * Consumers wanting enum ORDER import `CATEGORIES` from `lib/schema/category.ts`
 * directly — that is where the ordering fact lives, and a re-export here would
 * only give it a second name.
 *
 * These are labels for a CODE enum, not facts about a vendor — which is why they
 * are translated at all. Service `summary` deliberately is not (`service.ts:51`).
 */
const CATEGORY_LABELS = {
  vi: {
    'storage-object': 'Lưu trữ đối tượng',
    'storage-block': 'Lưu trữ khối',
    'storage-file': 'Lưu trữ tệp',
    'compute-serverless': 'Compute serverless',
    'compute-vm': 'Máy ảo',
    'compute-container': 'Compute container',
    'container-orchestration': 'Điều phối container',
    'database-relational': 'Cơ sở dữ liệu quan hệ',
    'database-nosql': 'Cơ sở dữ liệu NoSQL',
    'database-cache': 'Cache',
    'data-warehouse': 'Kho dữ liệu phân tích',
    queue: 'Hàng đợi tin nhắn',
    'event-bus': 'Bus sự kiện',
    streaming: 'Luồng dữ liệu',
    notification: 'Thông báo',
    cdn: 'CDN',
    dns: 'DNS',
    'load-balancer': 'Cân bằng tải',
    'api-gateway': 'API gateway',
    iam: 'Quản lý danh tính và quyền truy cập',
    'secrets-management': 'Quản lý secret',
    monitoring: 'Giám sát',
    logging: 'Ghi log',
    'workflow-orchestration': 'Điều phối workflow',
  },
  en: {
    'storage-object': 'Object storage',
    'storage-block': 'Block storage',
    'storage-file': 'File storage',
    'compute-serverless': 'Serverless compute',
    'compute-vm': 'Virtual machines',
    'compute-container': 'Container compute',
    'container-orchestration': 'Container orchestration',
    'database-relational': 'Relational database',
    'database-nosql': 'NoSQL database',
    'database-cache': 'Cache',
    'data-warehouse': 'Data warehouse',
    queue: 'Message queue',
    'event-bus': 'Event bus',
    streaming: 'Streaming',
    notification: 'Notification',
    cdn: 'CDN',
    dns: 'DNS',
    'load-balancer': 'Load balancer',
    'api-gateway': 'API gateway',
    iam: 'Identity and access management',
    'secrets-management': 'Secrets management',
    monitoring: 'Monitoring',
    logging: 'Logging',
    'workflow-orchestration': 'Workflow orchestration',
  },
} as const satisfies Record<Language, Record<Category, string>>;

export function categoryLabel(lang: Language, category: Category): string {
  return CATEGORY_LABELS[lang][category];
}
