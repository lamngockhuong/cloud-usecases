import type { Provider } from '@/lib/schema/service';

/**
 * The CSS custom property holding a provider's accent colour.
 *
 * Read at RUNTIME through an inline `style`, never composed into a Tailwind class
 * name: Tailwind 4 only emits utilities whose literal class name it finds in
 * source, so `text-provider-${provider}` would never be generated and every
 * provider-tinted element would render uncoloured. That is exactly why the token
 * block in `app/globals.css` is `@theme static` rather than plain `@theme` —
 * `static` forces the variables out even though no class references them.
 *
 * Centralised because that constraint was previously restated in each consumer
 * (`provider-badge.tsx` and `graph-canvas.tsx`), which put the `--color-provider-*`
 * naming convention in three places counting the stylesheet. Drift here fails
 * SILENTLY — an uncoloured render, no error — which is the worst case for a
 * convention, so it gets one name.
 */
export function providerColorVar(provider: Provider): string {
  return `var(--color-provider-${provider})`;
}
