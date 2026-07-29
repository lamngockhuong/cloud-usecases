/**
 * Vietnamese-safe tokenizer for the Orama search index.
 *
 * WHY THIS EXISTS: Orama ships no Vietnamese language support, so a VI index
 * falls back to the English tokenizer — whose splitter is
 * `/[^A-Za-zàèéìòóù0-9_'-]+/gim`. Vietnamese letters outside that tiny accent
 * set (ế ữ ợ ẫ ơ ư đ …) are therefore treated as SEPARATORS. Measured against
 * the stock splitter:
 *
 *   "kiến trúc hàng đợi" -> ["ki","n","tr","c","hàng","i"]
 *   "lưu trữ đối tượng"  -> ["l","u","tr","i","t","ng"]
 *
 * The failure is subtle rather than obvious: queries are tokenized by the same
 * splitter, so they shatter identically and search *appears* to work. What
 * actually happens is that the index fills with single-letter tokens
 * ("l", "u", "i", "t", "n") shared by nearly every Vietnamese phrase — so
 * precision collapses and almost any VI query matches almost any VI page.
 *
 * With a Unicode splitter the same inputs tokenize as whole words:
 * ["kiến","trúc","hàng","đợi"] and ["lưu","trữ","đối","tượng"].
 *
 * The fix is a Unicode-aware splitter: keep any letter or number in any script,
 * split on everything else. This is also correct for English, so the same
 * tokenizer could serve both — EN keeps the stock one only because its stemmer
 * genuinely helps ("pipelines" → "pipelin").
 *
 * Shape matches Orama's `Tokenizer` interface structurally. It is written
 * structurally on purpose: `@orama/orama` is a transitive dependency of
 * `fumadocs-core`, not a direct one, so importing its types here would be a
 * phantom dependency that breaks the moment Fumadocs swaps search engines.
 *
 * KNOWN LIMITATION (follow-up, not a Phase 1 blocker): search is
 * diacritic-SENSITIVE. Typing "kien truc" will not match "kiến trúc". Vietnamese
 * users frequently type unaccented, so folding to ASCII and indexing both forms
 * is worth doing — but it changes ranking semantics, so it belongs in the Phase 7
 * search-polish pass with real content to measure against.
 */

/** Split on anything that is not a letter, number, underscore, apostrophe or hyphen. */
const NON_WORD = /[^\p{L}\p{N}_'-]+/gu;

export const vietnameseTokenizer = {
  language: 'vietnamese',

  /**
   * Orama reads and writes this cache itself; it must be a real Map instance
   * rather than undefined or the default tokenizer's caching path throws.
   */
  normalizationCache: new Map<string, string>(),

  tokenize(raw: string): string[] {
    if (!raw) return [];

    return raw
      .toLowerCase()
      .split(NON_WORD)
      .filter((token) => token.length > 0);
  },
};
