import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout-shared';
import { resolveLanguage } from '@/lib/resolve-language';

/**
 * Chrome for the hand-built product surfaces: landing, /explore, /services,
 * /compare, /incubator.
 *
 * `(home)` is a route group, so it contributes nothing to the URL — these pages
 * still live at `/{lang}/explore` etc. exactly as the blueprint specifies. The
 * group exists only so all shell routes share this one header with the docs
 * subtree instead of each rebuilding it.
 */
export default async function ShellLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);

  return <HomeLayout {...baseOptions(lang)}>{children}</HomeLayout>;
}
