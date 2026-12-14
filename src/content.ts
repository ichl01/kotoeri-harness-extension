// Content script for Chrome / Arc / Safari (no ES module imports so MV3 loads it directly).
(() => {
  const api = (globalThis as unknown as { browser?: typeof chrome; chrome?: typeof chrome }).browser
    ?? (globalThis as unknown as { chrome?: typeof chrome }).chrome;
  if (!api || api.extension?.inIncognitoContext) {
    return;
  }

  const MAX_LEN = 1500;
  const sentSet = new Set<string>();

  function extractTextWithRuby(root: Element): string {
    const clone = root.cloneNode(true) as Element;
    clone.querySelectorAll("script, style, noscript, input, textarea").forEach((el) => el.remove());

    clone.querySelectorAll("ruby").forEach((ruby) => {
      const rt = ruby.querySelector("rt");
      const reading = rt?.textContent?.trim() ?? "";
      if (rt) rt.remove();
      ruby.querySelectorAll("rp").forEach((rp) => rp.remove());
      const base = ruby.textContent?.trim() ?? "";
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
    const trimmed = text.trim();
    if (trimmed.length < 10 || sentSet.has(trimmed)) {
      return;
    }
    sentSet.add(trimmed);
    api?.runtime.sendMessage({
      type: "IME_HARNESS_INGEST",
      text: trimmed,
      detail
    });
  }

  // 1. SNS reactions (X / Threads / Discord Web)
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const host = location.hostname;
      if (host.includes("x.com") || host.includes("twitter.com")) {
        const button = target.closest('[data-testid="like"], [data-testid="bookmark"], [data-testid="tweetButtonInline"], [data-testid="tweetButton"]');
        if (!button) return;
        const article = target.closest("article") ?? document.querySelector('[data-testid="tweetTextarea_0"]');
        if (article) {
          sendSnippet(extractTextWithRuby(article), location.href);
        }
        return;
      }

      if (host.includes("threads.net") || host.includes("threads.com")) {
        const button = target.closest('button, [role="button"]');
        if (!button) return;
        const label = (button.getAttribute("aria-label") ?? "").toLowerCase();
        if (label.includes("like") || label.includes("いいね") || label.includes("post") || label.includes("投稿")) {
          const container = target.closest("article, [data-pressable-container]") ?? document.body;
          sendSnippet(extractTextWithRuby(container), location.href);
        }
        return;
      }

      if (host.includes("discord.com")) {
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

  // 2. Article / Wikipedia dwell capture (after 15 seconds)
  window.setTimeout(() => {
    if (document.visibilityState !== "visible") return;
    const host = location.hostname;
    if (host.includes("x.com") || host.includes("twitter.com") || host.includes("discord.com")) {
      return;
    }
    const mainEl = document.querySelector("article, main, #mw-content-text");
    if (!mainEl) return;
    const text = extractTextWithRuby(mainEl);
    if (text.length >= 40) {
      sendSnippet(text, location.href);
    }
  }, 15_000);
})();
