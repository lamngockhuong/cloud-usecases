import type { ReactNode } from 'react';
import { shellCopy } from '@/lib/shell-copy';
import type { Language } from '@/lib/i18n';

/**
 * A link to a vendor doc backing a factual claim (a limit, a pricing model, an
 * equivalent's caveat).
 *
 * `rel="noopener noreferrer"` and `target="_blank"` are unconditional: every
 * citation is external by construction (`citationUrlSchema` only allows
 * `https://` vendor-doc hosts), so there is no case where they should be
 * omitted.
 *
 * The label and the screen-reader "opens externally" note are built HERE from
 * `lang`, not passed in. They were originally the caller's job, and all five
 * call sites then assembled the identical label + `sr-only` span by hand — so a
 * sixth that forgot the span would have shipped a link with no external cue and
 * nothing would have caught it. `children` stays available to override the
 * visible text for a caller that genuinely needs different wording.
 */
export function CitationLink({
  href,
  lang,
  children,
}: {
  href: string;
  lang: Language;
  children?: ReactNode;
}) {
  const copy = shellCopy(lang).common;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-fd-primary underline decoration-dotted underline-offset-2 hover:decoration-solid"
    >
      {children ?? (
        <>
          {copy.citation}
          <span className="sr-only"> ({copy.opensExternally})</span>
        </>
      )}
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="size-3 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          d="M6 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M9 2h5v5M13.5 2.5 7 9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}
