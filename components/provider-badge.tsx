import { providerColorVar } from '@/lib/provider-color';
import type { Provider } from '@/lib/schema/service';

/**
 * Provider chip, coloured from the `@theme static` provider tokens in
 * `app/globals.css`.
 *
 * Colour comes from `providerColorVar` (`lib/provider-color.ts`), which records
 * why it must be an inline `style` rather than a composed Tailwind class.
 *
 * The provider name is also rendered as TEXT, so the attribution does not depend
 * on colour vision alone.
 *
 * Shared by `/services`, `/services/[id]`, `/compare` and the `/explore` graph —
 * keep the prop surface at `{ provider }` so every surface can use it unchanged.
 */
export function ProviderBadge({ provider }: { provider: Provider }) {
  return (
    <span
      className="rounded-full border px-2 py-0.5 text-xs font-medium uppercase tracking-wide"
      style={{
        color: providerColorVar(provider),
        borderColor: providerColorVar(provider),
      }}
    >
      {provider}
    </span>
  );
}
