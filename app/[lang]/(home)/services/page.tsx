import { SurfacePlaceholder } from '@/components/surface-placeholder';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  return (
    <SurfacePlaceholder
      title={copy.services.title}
      description={copy.services.description}
      phase={4}
      comingInLabel={copy.comingIn}
    />
  );
}
