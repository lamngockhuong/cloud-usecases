import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/**
 * Deliberately NOT setting `output: 'export'`.
 *
 * Fumadocs i18n routing runs in `proxy.ts` middleware, and static export does not
 * support middleware. The two are mutually exclusive — setting `output: 'export'`
 * makes every locale path 404 in production while working locally.
 * See plans/.../red-team-findings.md finding #2.
 *
 * This file is `.mjs` rather than `.ts`/`.js` because `fumadocs-mdx` is ESM-only.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
};

export default withMDX(nextConfig);
