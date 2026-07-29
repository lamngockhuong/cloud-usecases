import { defineI18nUI } from 'fumadocs-ui/i18n';
import { i18n } from '@/lib/i18n';
import { viTranslations } from '@/lib/ui-translations-vi';

/**
 * Fumadocs UI-layer i18n: supplies the docs chrome translations and the
 * `displayName` the built-in language switcher shows.
 *
 * Kept OUT of `lib/i18n.ts` on purpose. `proxy.ts` runs in the middleware
 * runtime and imports `lib/i18n.ts`; if the UI config lived there, every request
 * would drag `fumadocs-ui` into the middleware bundle for no reason.
 *
 * `en` needs no map — the Fumadocs translation keys are the English strings
 * themselves, so only `displayName` is worth setting.
 */
export const { provider: i18nUIProvider } = defineI18nUI(i18n, {
  vi: viTranslations,
  en: { displayName: 'English' },
});
