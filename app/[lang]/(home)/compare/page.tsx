import { SurfacePlaceholder } from '@/components/surface-placeholder';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';

export default async function ComparePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  return (
    <SurfacePlaceholder
      title={copy.compare.title}
      description={copy.compare.description}
      phase={4}
      comingInLabel={copy.comingIn}
    />
  );
}
