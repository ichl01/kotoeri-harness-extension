import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_PORT,
  formatRubyFromParts,
  formatRubyPair,
  isDwellAllowedHost,
  isHost,
  normalizePort,
  sanitizeDetailUrl,
  sanitizeSnippet,
  trackRecentSnippet
} from "../dist/textUtils.js";

test("sanitizeSnippet normalizes whitespace and filters secrets/URLs", () => {
  assert.equal(sanitizeSnippet("  雙峰祭の実行委員会で開く  "), "雙峰祭の実行委員会で開く");
  assert.equal(sanitizeSnippet("short"), null);
  assert.equal(sanitizeSnippet("https://example.com/some/path"), null);
  assert.equal(sanitizeSnippet("token AKIAIOSFODNN7EXAMPLE here"), null);
  assert.equal(sanitizeSnippet("temp ASIAIOSFODNN7EXAMPLE here"), null);
  assert.equal(sanitizeSnippet("jwt eyJhbGciOiJIUzI1NiJ9.payload.sig"), null);
  assert.equal(sanitizeSnippet("pat github_pat_11AAAAAA00000000000000_abcdefghijklmnopqrstuvwxyz here"), null);
  assert.equal(sanitizeSnippet("slack xoxb-1234567890-abcdefghij here"), null);
  assert.equal(sanitizeSnippet("gapi AIzaSyD-123456789012345678901234567890 here"), null);
  assert.equal(sanitizeSnippet("-----BEGIN OPENSSH PRIVATE KEY-----\nabcdef"), null);
});

test("formatRubyPair and formatRubyFromParts build parenthesized reading", () => {
  assert.equal(formatRubyPair("雙峰祭", "そうほうさい"), "雙峰祭（そうほうさい）");
  assert.equal(formatRubyPair("単語", ""), "単語");
  assert.equal(formatRubyFromParts("雙峰祭", ["そう", "ほう", "さい"]), "雙峰祭（そうほうさい）");
});

test("isHost and isDwellAllowedHost prevent substring false positives and block sensitive hosts", () => {
  assert.equal(isHost("x.com", "x.com"), true);
  assert.equal(isHost("mobile.x.com", "x.com"), true);
  assert.equal(isHost("dropbox.com", "x.com"), false);
  assert.equal(isHost("evil-x.com", "x.com"), false);

  assert.equal(isDwellAllowedHost("ja.wikipedia.org"), true);
  assert.equal(isDwellAllowedHost("dropbox.com"), true);
  assert.equal(isDwellAllowedHost("mail.google.com"), false);
  assert.equal(isDwellAllowedHost("threads.net"), false);
  assert.equal(isDwellAllowedHost("x.com"), false);
  assert.equal(isDwellAllowedHost("internal.example.com", ["example.com"]), false);
});

test("sanitizeDetailUrl strips query string and fragment", () => {
  assert.equal(
    sanitizeDetailUrl("https://ja.wikipedia.org/wiki/Kubernetes?token=secret#section"),
    "https://ja.wikipedia.org/wiki/Kubernetes"
  );
  assert.equal(sanitizeDetailUrl("chrome://settings"), "");
});

test("normalizePort validates integer range 1024..65535", () => {
  assert.equal(normalizePort(48123), 48123);
  assert.equal(normalizePort(48123.5), DEFAULT_PORT);
  assert.equal(normalizePort(80), DEFAULT_PORT);
  assert.equal(normalizePort(70000), DEFAULT_PORT);
  assert.equal(normalizePort("not-a-port"), DEFAULT_PORT);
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
