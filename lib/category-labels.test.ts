import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATEGORIES } from '@/lib/schema/category';
import { categoryLabel } from '@/lib/category-labels';

/**
 * The CATEGORY_LABELS constant uses `satisfies Record<Language, Record<Category, string>>`,
 * which enforces that every category in CATEGORIES has a non-empty label in both languages.
 * A category added to CATEGORIES but not translated would fail the build.
 *
 * These tests provide runtime assurance the same invariant holds and are useful to catch
 * if a future refactoring breaks the satisfies check or if someone manually edits the object.
 */

describe('categoryLabel', () => {
  it('resolves a non-empty label for every category in both languages', () => {
    for (const category of CATEGORIES) {
      const viLabel = categoryLabel('vi', category);
      const enLabel = categoryLabel('en', category);

      assert.ok(
        viLabel && viLabel.trim().length > 0,
        `Expected non-empty VI label for category "${category}", got "${viLabel}"`,
      );
      assert.ok(
        enLabel && enLabel.trim().length > 0,
        `Expected non-empty EN label for category "${category}", got "${enLabel}"`,
      );
    }
  });

  /**
   * The realistic authoring mistake is a PLACEHOLDER: adding a category to the enum
   * and stubbing its label with the raw key ("workflow-orchestration") to get the
   * build green, intending to translate it later. `satisfies` cannot catch that —
   * a key is a perfectly good `string` — so it would ship a kebab-case slug to
   * readers in both languages.
   *
   * Deliberately NOT asserted: that every VI label differs from its EN one. Several
   * categories are genuinely identical across languages because they are acronyms or
   * loanwords (CDN, DNS, Cache, API gateway), so any such rule would either be
   * arbitrary or would force a wrong translation to satisfy the test.
   */
  it('never falls back to the raw enum key as a label', () => {
    for (const category of CATEGORIES) {
      for (const lang of ['vi', 'en'] as const) {
        assert.notEqual(
          categoryLabel(lang, category),
          category,
          `${lang} label for "${category}" is the raw enum key — untranslated placeholder`,
        );
      }
    }
  });
});
