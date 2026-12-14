import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeSnippet, formatRubyPair, trackRecentSnippet } from "../dist/textUtils.js";

test("sanitizeSnippet normalizes whitespace and filters secrets/URLs", () => {
  assert.equal(sanitizeSnippet("  雙峰祭の実行委員会で開く  "), "雙峰祭の実行委員会で開く");
  assert.equal(sanitizeSnippet("short"), null);
  assert.equal(sanitizeSnippet("https://example.com/some/path"), null);
  assert.equal(sanitizeSnippet("token AKIAIOSFODNN7EXAMPLE here"), null);
  assert.equal(sanitizeSnippet("jwt eyJhbGciOiJIUzI1NiJ9.payload.sig"), null);
});

test("formatRubyPair builds parenthesized reading", () => {
  assert.equal(formatRubyPair("雙峰祭", "そうほうさい"), "雙峰祭（そうほうさい）");
  assert.equal(formatRubyPair("単語", ""), "単語");
});

test("trackRecentSnippet deduplicates and caps size", () => {
  const recent = new Set();
  assert.equal(trackRecentSnippet("first", recent, 2), true);
  assert.equal(trackRecentSnippet("first", recent, 2), false);
  assert.equal(trackRecentSnippet("second", recent, 2), true);
  assert.equal(trackRecentSnippet("third", recent, 2), true);
  assert.equal(recent.has("first"), false);
  assert.equal(recent.has("third"), true);
});
