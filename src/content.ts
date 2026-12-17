// Content script for Chrome / Arc / Safari (no ES module imports so MV3 loads it directly).
(() => {
  const api =
    (globalThis as unknown as { browser?: typeof chrome; chrome?: typeof chrome }).browser ??
    (globalThis as unknown as { chrome?: typeof chrome }).chrome;
  if (!api || api.extension?.inIncognitoContext || location.hostname === "[::1]" || location.hostname === "::1") {
    return;
  }

  const MAX_LEN = 1500;
  const MAX_SENT_SET = 200;
  const DWELL_MS = 15_000;
  const sentSet = new Set<string>();

  const DEFAULT_EXCLUDED_DWELL_DOMAINS = [
    "x.com",
    "twitter.com",
    "discord.com",
    "threads.net",
    "threads.com",
    "mail.google.com",
    "outlook.live.com",
    "outlook.office.com",
    "mail.yahoo.co.jp",
    "notion.so",
    "notion.site",
    "atlassian.net",
    "slack.com",
    "linear.app",
    "1password.com",
    "bitwarden.com",
    "lastpass.com",
    "docs.google.com",
    "drive.google.com",
    "calendar.google.com",
    "accounts.google.com",
    "login.microsoftonline.com"
  ];

  let isEnabled = true;
  let excludedHosts: string[] = [];

  function loadSettings() {
    if (!api?.storage?.local) return;
    try {
      Promise.resolve(api.storage.local.get(["enabled", "excludedHosts"]))
        .then((data: { enabled?: boolean; excludedHosts?: string[] }) => {
          isEnabled = data?.enabled ?? true;
          excludedHosts = Array.isArray(data?.excludedHosts) ? data.excludedHosts : [];
        })
        .catch(() => {});
    } catch {
      // Ignore storage errors if extension context is invalidated
    }
  }

  loadSettings();
  api.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.enabled) {
      isEnabled = (changes.enabled.newValue as boolean | undefined) ?? true;
    }
    if (changes.excludedHosts) {
      const next = changes.excludedHosts.newValue;
      excludedHosts = Array.isArray(next) ? next : [];
    }
  });

  function isHost(host: string, domain: string): boolean {
    const h = host.trim().toLowerCase();
    const d = domain.trim().toLowerCase();
    if (!h || !d) return false;
    return h === d || h.endsWith(`.${d}`);
  }

  function isUserExcludedHost(host: string): boolean {
    return excludedHosts.some((domain) => isHost(host, domain));
  }

  function isDwellAllowedHost(host: string): boolean {
    const h = host.trim().toLowerCase();
    if (!h) return false;
    for (const domain of DEFAULT_EXCLUDED_DWELL_DOMAINS) {
      if (isHost(h, domain)) return false;
    }
    for (const domain of excludedHosts) {
      if (isHost(h, domain)) return false;
    }
    return true;
  }

  function sanitizeDetailUrl(rawUrl: string): string {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "";
      }
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return "";
    }
  }

  function extractTextWithRuby(root: Element, excludeEditable = false): string {
    const clone = root.cloneNode(true) as Element;
    const selector = excludeEditable
      ? 'script, style, noscript, input, textarea, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]'
      : "script, style, noscript, input, textarea";
    clone.querySelectorAll(selector).forEach((el) => el.remove());

    clone.querySelectorAll("ruby").forEach((ruby) => {
      const readings: string[] = [];
      ruby.querySelectorAll("rt").forEach((rt) => {
        const text = rt.textContent?.trim() ?? "";
        if (text) readings.push(text);
        rt.remove();
      });
      ruby.querySelectorAll("rp").forEach((rp) => rp.remove());
      const base = ruby.textContent?.trim() ?? "";
      const reading = readings.join("");
      if (base && reading) {
        ruby.replaceWith(document.createTextNode(`${base}（${reading}）`));
      }
    });

    return (clone.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_LEN);
  }

  function sendSnippet(text: string, detail: string) {
    if (!isEnabled || isUserExcludedHost(location.hostname)) return;
    const trimmed = text.trim();
    if (trimmed.length < 10 || sentSet.has(trimmed)) {
      return;
    }
    try {
      Promise.resolve(
        api?.runtime.sendMessage({
          type: "KOTOERI_HARNESS_INGEST",
          text: trimmed,
          detail: sanitizeDetailUrl(detail)
        })
      )
        .then((res: { ok?: boolean } | undefined) => {
          if (res?.ok) {
            if (sentSet.size >= MAX_SENT_SET) {
              const oldest = sentSet.values().next().value;
              if (oldest !== undefined) {
                sentSet.delete(oldest);
              }
            }
            sentSet.add(trimmed);
          }
        })
        .catch(() => {});
    } catch {
      // Ignore Extension context invalidated errors
    }
  }

  // 1. SNS reactions (X / Threads / Discord Web)
  document.addEventListener(
    "click",
    (event) => {
      if (!isEnabled || isUserExcludedHost(location.hostname)) return;
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const host = location.hostname;
      if (isHost(host, "x.com") || isHost(host, "twitter.com")) {
        const button = target.closest(
          '[data-testid="like"], [data-testid="bookmark"], [data-testid="tweetButtonInline"], [data-testid="tweetButton"]'
        );
        if (!button) return;
        const article = target.closest("article") ?? document.querySelector('[data-testid="tweetTextarea_0"]');
        if (article) {
          sendSnippet(extractTextWithRuby(article), location.href);
        }
        return;
      }

      if (isHost(host, "threads.net") || isHost(host, "threads.com")) {
        const button = target.closest('button, [role="button"]');
        if (!button) return;
        const label = (button.getAttribute("aria-label") ?? "").trim().toLowerCase();
        if (
          label === "like" ||
          label === "いいね" ||
          label === "いいね！" ||
          label === "repost" ||
          label === "再投稿" ||
          label === "post" ||
          label === "投稿"
        ) {
          const container = target.closest("article, [data-pressable-container]");
          if (container) {
            sendSnippet(extractTextWithRuby(container), location.href);
          }
        }
        return;
      }

      if (isHost(host, "discord.com")) {
        const button = target.closest('[aria-label*="リアクション"], [aria-label*="Reaction"]');
        if (button) {
          const messageEl = target.closest('[id^="chat-messages-"]');
          if (messageEl) {
            sendSnippet(extractTextWithRuby(messageEl), location.href);
          }
        }
      }
    },
    true
  );

  // 2. Article / Wikipedia dwell capture (accumulates visible time across tab switches and SPA navigations)
  let currentPageKey = sanitizeDetailUrl(location.href);
  let visibleMs = 0;
  let visibleSince: number | null = document.visibilityState === "visible" ? Date.now() : null;
  let capturedForPage = false;

  function resetDwellForPage(nextKey: string) {
    currentPageKey = nextKey;
    visibleMs = 0;
    visibleSince = document.visibilityState === "visible" ? Date.now() : null;
    capturedForPage = false;
  }

  function flushVisibleTime() {
    if (visibleSince !== null) {
      visibleMs += Date.now() - visibleSince;
      visibleSince = document.visibilityState === "visible" ? Date.now() : null;
    }
  }

  function checkDwellCapture() {
    if (!isEnabled) return;
    const pageKey = sanitizeDetailUrl(location.href);
    if (pageKey !== currentPageKey) {
      resetDwellForPage(pageKey);
      return;
    }

    flushVisibleTime();
    if (capturedForPage || document.visibilityState !== "visible") {
      return;
    }
    if (visibleMs < DWELL_MS) {
      return;
    }
    if (!isDwellAllowedHost(location.hostname)) {
      capturedForPage = true;
      return;
    }

    const mainEl = document.querySelector("article, main, #mw-content-text");
    if (!mainEl) return;
    capturedForPage = true;
    const text = extractTextWithRuby(mainEl, true);
    if (text.length >= 40) {
      sendSnippet(text, location.href);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      visibleSince = Date.now();
      checkDwellCapture();
    } else {
      flushVisibleTime();
    }
  });

  window.addEventListener("popstate", () => {
    resetDwellForPage(sanitizeDetailUrl(location.href));
  });

  window.setInterval(checkDwellCapture, 2_000);
})();
