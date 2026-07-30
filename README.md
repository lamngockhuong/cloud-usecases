# Cloud Use-Case Learning Platform

A bilingual (Vietnamese / English) library for learning cloud architecture through
real use cases across AWS, GCP and Azure. Content is **AI-drafted, then verified by a
human** — and the repository is built so that unverified content cannot quietly reach
readers.

## Why it is structured this way

Two content layers:

- **`data/`** — the service catalog and use-case graphs. Language-neutral JSON:
  facts, graph topology, cost, provenance, verification state. Written once, reused
  by every use case that touches a service.
- **`content/docs/{vi,en}/`** — prose only. Vietnamese is the source; English is a
  translation.

That split is the point: editing a graph or a cost table must never create
translation debt.

### Architecture invariants

Breaking any of these breaks the design, not just a test:

1. `data/` is language-neutral; `content/docs/{vi,en}/` holds prose only.
2. Graph nodes reference a `serviceId` that must resolve in the catalog — this is
   what makes it structurally impossible for a model to invent a cloud service.
3. Every factual claim carries a citation URL, and CI link-checks all of them. A
   hallucinated URL 404s and fails the build.
4. Verification expires on edit. `verifiedHash` covers the use-case JSON plus the
   Vietnamese prose; a mismatch forces `draft` and `noindex`.
5. Only verified pages are indexed. Drafts live at `/incubator`, `noindex`, out of
   the sitemap — the sole defence against a domain-wide scaled-content-abuse penalty.
   **Enforced**, not just documented: `lib/data/indexable-pages.ts` is the single
   definition of "indexable", and every publication decision — use-case
   `generateMetadata`'s robots directive, the search index, `/incubator`, the
   sitemap — calls it rather than re-deriving the check. An unresolvable `dataRef`
   fails closed (treated as not indexable); a page with no `dataRef` at all (it is
   not a use case) is indexable.
6. `draft ≤ 2 × verified`, enforced in CI, because the human verifier is the
   bottleneck.

## Getting started

```bash
pnpm install
pnpm dev
```

Then open <http://localhost:3000> — `/` redirects by `Accept-Language`.

| Script | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build` | Production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |

## Routes

| Path | Source | Status |
| --- | --- | --- |
| `/{lang}` | `app/[lang]/(home)/page.tsx` | Live |
| `/{lang}/usecases/**` | `content/docs/{lang}/` via Fumadocs | Live (1 verified use case today) |
| `/{lang}/explore` | Interactive `@xyflow/react` architecture graph | Live |
| `/{lang}/services`, `/{lang}/services/[id]` | Service catalog, grouped by category | Live (8 catalogued services, 16 detail pages) |
| `/{lang}/compare` | Cross-provider capability matrix | Live |
| `/{lang}/incubator` | Draft index (`noindex`); never-verified vs demoted, 0 drafts today | Live |
| `/sitemap.xml` | `app/sitemap.ts` | Live |
| `/robots.txt` | `app/robots.ts` | Live |

## Things that will bite you

These are load-bearing and non-obvious:

- **`proxy.ts`, not `middleware.ts`.** Fumadocs' i18n middleware convention. Getting
  the name wrong produces silent 404s on locale paths rather than an error.
- **`app/api/search/route.ts` must stay outside `app/[lang]/`.** Inside, it resolves
  as a localized page and search breaks.
- **`proxy.ts`'s matcher excludes `sitemap.xml` and `robots.txt`.** Without that
  negative lookahead, the i18n middleware 307-redirects both to `/en/...` and they
  404 in production instead of serving.
- **Never set `output: 'export'`.** Static export cannot run middleware, and i18n
  routing depends on it. The symptom is locale paths 404ing in production only.
- **`.gitattributes` normalizes to LF, and that matters.** `verifiedHash` is a
  sha256 over content; without normalization the same file hashes differently on
  Windows and Linux CI, and the verification gate fails on every file in CI while
  passing locally.
- **`next.config.mjs` is `.mjs` because `fumadocs-mdx` is ESM-only.**
- **The `@source` line in `app/globals.css` is required.** Tailwind 4 does not scan
  `node_modules`, so without it the entire Fumadocs UI renders unstyled.
- **`@theme` is tree-shaken; `@theme static` is not.** Tokens read at runtime from
  JS (provider and verification-state colours) must live in the `static` block or
  they resolve to nothing.
- **Content sits at `content/docs/{lang}/`, not `content/docs/{lang}/usecases/`.**
  The loader's `baseUrl` already contributes `/usecases`; nesting a second
  `usecases/` directory produced `/vi/usecases/usecases`.
- **Dependencies are pinned exactly, with no `^` ranges.** `fumadocs-ui` peers
  `fumadocs-core` at an exact version, and `next: 16.x.x` with no range — a lone
  bump breaks installation.

## Versions

Pinned deliberately. `pnpm-lock.yaml` is committed and CI installs with
`--frozen-lockfile`.

| Package | Version | Note |
| --- | --- | --- |
| node | 24.18.0 | see `.nvmrc` |
| pnpm | 11.17.0 | see `packageManager` |
| next | 16.2.12 | required by `fumadocs-ui` peer `next: 16.x.x` |
| react / react-dom | 19.2.8 | |
| fumadocs-ui / fumadocs-core | 16.13.0 | must match each other exactly |
| fumadocs-mdx | 15.2.0 | versions independently — do not "align majors" |
| zod | 4.4.3 | required by `fumadocs-core` peer `zod: 4.x.x` |
| tailwindcss | 4.3.3 | CSS-first; there is no `tailwind.config.js` |
| typescript | 6.0.3 | see below |
| @xyflow/react | 12.11.2 | |

**TypeScript is 6.0.3, not 7.x.** TypeScript 7 typechecks this project fine, but
`typescript-eslint` refuses to load under it (`typescript: >=4.8.4 <6.1.0`), so
linting breaks entirely. 6.0.3 is the newest version the whole toolchain supports.
Revisit when `typescript-eslint` ships TS 7 support.

## Search

Orama, one index per locale, wired in `app/api/search/route.ts`.

Vietnamese needs a custom tokenizer (`lib/search-tokenizer-vi.ts`). Orama has no
Vietnamese support, and its English splitter treats Vietnamese letters as word
separators — `"lưu trữ đối tượng"` tokenizes to `["l","u","tr","i","t","ng"]`. Search
still *appears* to work, because queries shatter the same way, but the index fills
with single-letter tokens shared by nearly every phrase and precision collapses.

Search is currently diacritic-**sensitive**: `kien truc` will not match `kiến trúc`.
Worth revisiting with real content, since it trades recall against precision.

## Deployment

Target: **<https://cloud.khuong.dev>**

Vercel, via its native Git integration — a push to `main` deploys. There is no deploy
workflow in this repository, and no `VERCEL_*` secrets are needed. Vercel is used
because it runs Next middleware natively; see the `output: 'export'` note above.

### How deploys stay gated

Vercel's Git integration builds on the push webhook and **does not wait for GitHub
checks**. So the gates are not enforced by deploy ordering — they are enforced by
branch protection on `main`:

- `gates` is a **required status check**, so nothing reaches `main` without passing
  all six.
- A pull request is required, force-pushes and branch deletion are blocked, and the
  rules **apply to administrators too**.

That is stronger than gating the deploy step would be: a required check cannot be
sidestepped by pushing straight to `main`, whereas a workflow ordering can.

**If you relax any of those settings, deploys stop being gated.** Vercel will publish
whatever lands on `main`, including content that fails schema, citation or
verification checks.

The monthly `rot-check` covers the other direction — content that was valid at merge
time but whose cited vendor pages have since moved. It opens an issue rather than
redeploying, since nothing has changed on `main`.

### Sitemap and hreflang

`app/sitemap.ts` and `app/robots.ts` keep two things consistent with the rest of the
code:

- `hreflang="x-default"` points at **EN**, matching the unmatched-`Accept-Language`
  fallback in `lib/negotiate-locale.ts` (`lib/data/sitemap-entries.ts` builds every
  entry's `alternates.languages` from the same constant, so the two can't drift).
- The sitemap lists **only** `doc-verified` and `field-tested` use-case pages, via
  `resolveIndexability` (`lib/data/indexable-pages.ts`) — never a second definition
  of "indexable". Drafts stay `noindex` and out of the sitemap; `/incubator` itself
  is disallowed in `robots.txt`. That is the whole defence described in invariant 5
  above, and it is what keeps this content off the domain's reputation.
