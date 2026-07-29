# Contributing

Content here is **AI-drafted, then verified by a human**. Six automated gates make it
structurally difficult to publish an invented service, a fabricated citation, or a
verification tick that no longer applies.

Read this before adding content. The gates will explain themselves when they fail, but
knowing *why* they exist makes them feel less arbitrary.

## Running the gates

```bash
pnpm gates            # all six, with link checking (uses the 30-day cache)
pnpm gates:offline    # skip the network — fast loop while authoring
pnpm gates:links      # force re-check every citation, ignoring the cache
pnpm gates:rot-check  # gates 3 and 4 only, cache bypassed (what CI runs monthly)
pnpm test             # unit tests, including the gate self-tests
```

A warm run takes well under a second. A full link check takes about 15 seconds.

## What each gate checks

| Gate | Checks | On failure |
| --- | --- | --- |
| 1 · schema | Every file in `data/` against the Zod schemas | **Hard fail** |
| 2 · service refs | Every `serviceId` resolves to a catalog entry | **Hard fail** |
| 3 · citations | Allowlisted host, then reachable | **Hard fail** on allowlist, 4xx or soft-404 |
| 4 · verification | `verifiedHash` still matches the content | **Hard fail** + auto-demote to draft |
| 5 · i18n drift | English translation not older than Vietnamese | Warning only |
| 6 · draft ratio | `draft ≤ 2 × verified` | **Hard fail** |

Gates 1 and 2 run first and short-circuit the rest. A schema-invalid file makes every
later gate's output noise, so the shape of the data gets fixed first.

## The rules behind the gates

### Every factual claim carries a citation

Limits, pricing models, edge protocols, and cross-provider caveats all require a
`citation`. A caveat like "GCS caps at 5 TiB where S3 reaches 50 TB" is itself a
factual claim, so it is cited too.

Citations must be `https://` on a host in `config/citation-allowlist.json`. That list
is a security control as much as a quality one: it stops a PR from injecting
attacker-controlled links into content the site presents as authoritative. Adding a
host means editing that file in the same PR, where a reviewer can see it.

**Read the page before citing it.** The gate can only prove a URL resolves; it cannot
tell whether the page says what you claim.

> **`docs.aws.amazon.com` soft-404s.** An invented AWS doc page returns HTTP **200**
> after quietly redirecting up to its section index — it does *not* 404. Gate 3
> detects this by noticing the redirect landed on an ancestor path. GCP and Azure
> return honest 404s. This is why "it returned 200" is not evidence a citation is real.

### Graph nodes must reference real catalogued services

`graph.nodes[].serviceId` must resolve in `data/services/`. This is what makes it
structurally impossible to publish an invented cloud service — there is no catalog
entry for a model to point at. If you need a service that is not catalogued yet, add
the catalog entry in the same PR.

The same `serviceId` may appear on several nodes. Two S3 buckets with different roles
is a normal, instructive shape.

### Verification expires when content changes

`verifiedHash` is a sha256 over the use-case JSON (minus its `verification` block) plus
the **Vietnamese** prose. Edit either and Gate 4 rewrites the file to
`status: draft`, `verifiedHash: null`, `previouslyVerified: true`.

That is not the gate being difficult. A human verified specific words against specific
vendor pages; those words changed, so the tick no longer means anything.

To restore it:

```bash
pnpm gates:fix-hash serverless-image-pipeline
```

**Run that only after re-reading the cited sources and confirming the claims still
hold.** Running it to turn CI green is the one action that defeats the entire
verification system, and nothing in the tooling can stop you.

English prose is deliberately *not* in the hash. It is a translation, and its drift is
Gate 5's warning — a lagging translation should never invalidate a human's
verification.

### The draft brake

`draft ≤ 2 × verified`, from `config/content-policy.json`. The human verifier is the
bottleneck; this stops the AI pipeline burying the site in unverified pages.

Only **never-verified** drafts count. Pages auto-demoted by Gate 4 are excluded and
only warn — otherwise fixing a typo on two verified pages could trip the ratio and
make the typo fix itself unmergeable.

If Gate 6 fails, verify a use case. Raising the ratio in the config would also pass,
but that number *is* the brake, and the failure is it working.

## Adding a use case

1. Add any missing services to `data/services/<provider>-<slug>.json`. Filename must
   match the `id`.
2. Add `data/usecases/<slug>.json`. Filename must match the `slug`. Status starts as
   `draft`.
3. Write Vietnamese prose at `content/docs/vi/<slug>.mdx` with `dataRef: <slug>` and a
   `graphLabels` map keyed by node id. Include a trade-off section — that section is
   the reason this site exists.
4. Translate to `content/docs/en/<slug>.mdx`.
5. `pnpm gates`
6. When a human has checked every claim against the cited pages, set
   `status: doc-verified` with `verifiedBy` and `verifiedAt`, then run
   `pnpm gates:fix-hash <slug>`.

Note: `data/` is **language-neutral**. Facts, graph topology, cost and verification
live there; prose lives in `content/docs/{vi,en}/`. Editing a graph or a cost table
must never create translation debt. The one exception is `graphLabels` — node role
labels are prose, so they live in the per-language frontmatter.

## IaC contributions are welcome

The `iac` field is optional and nothing requires it. If you have working Terraform for
a use case, open a plain PR adding it. `field-tested` status is for use cases someone
actually deployed, and it requires `fieldTestedAt` and `observedCost` — a real number
from a real bill.

## Line endings

`.gitattributes` normalizes everything to LF, and `computeVerifiedHash` normalizes
again when reading. Both are required: development happens on Windows and CI runs on
Linux, and without normalization the same content hashes differently in each, so Gate 4
would fail on every file in CI while passing locally.

If you somehow end up with CRLF in the index, run `git add --renormalize .`.
