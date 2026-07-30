import '@/app/globals.css';
import type { Metadata } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono } from 'next/font/google';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { i18n, type Language } from '@/lib/i18n';
import { i18nUIProvider } from '@/lib/i18n-ui';
import { resolveLanguage } from '@/lib/resolve-language';
import { SITE_ORIGIN } from '@/lib/data/sitemap-entries';

/**
 * Be Vietnam Pro is chosen for full Vietnamese diacritic coverage — the
 * `vietnamese` subset is requested explicitly, without which Google serves only
 * latin and stacked tone marks (ế ữ ợ ẫ) fall back to a mismatched system font.
 * Fumadocs ships no default font, so this is the site's only type source.
 */
const sans = Be_Vietnam_Pro({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam-pro',
});

const mono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext', 'vietnamese'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  // Without this, Next emits relative `alternates`/OG URLs and logs a build
  // warning — the sitemap needs absolute URLs regardless (README Phase 7).
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default: 'Cloud Use-Case Library',
    template: '%s · Cloud Use-Case Library',
  },
  description:
    'Learn cloud architecture through real, verified use cases across AWS, GCP and Azure.',
};

/** Pre-render both locale trees at build time. */
export function generateStaticParams(): { lang: Language }[] {
  return i18n.languages.map((lang) => ({ lang }));
}

export default async function LocalizedRootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  // The middleware only lets known locales through, but a directly-rendered
  // static path could still carry anything. `resolveLanguage` 404s rather than
  // render a page whose translations silently fall back.
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);

  return (
    <html lang={lang} className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <RootProvider i18n={i18nUIProvider(lang)}>{children}</RootProvider>
      </body>
    </html>
  );
}
