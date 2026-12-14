import { sanitizeSnippet, trackRecentSnippet } from "./textUtils.js";

const DEFAULT_PORT = 48123;
const recentSnippets = new Set<string>();

interface StorageState {
  enabled?: boolean;
  port?: number;
  sentCount?: number;
}

async function getConfig(): Promise<{ enabled: boolean; port: number; sentCount: number }> {
  const data = (await chrome.storage.local.get(["enabled", "port", "sentCount"])) as StorageState;
  return {
    enabled: data.enabled ?? true,
    port: data.port ?? DEFAULT_PORT,
    sentCount: data.sentCount ?? 0
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "IME_HARNESS_INGEST") {
    return;
  }

  (async () => {
    const cfg = await getConfig();
    if (!cfg.enabled) {
      sendResponse({ ok: false, reason: "disabled" });
      return;
    }

    const sanitized = sanitizeSnippet(String(message.text ?? ""));
    if (!sanitized || !trackRecentSnippet(sanitized, recentSnippets)) {
      sendResponse({ ok: false, reason: "filtered_or_duplicate" });
      return;
    }

    try {
      const res = await fetch(`http://127.0.0.1:${cfg.port}/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sanitized,
          source: "browser",
          detail: String(message.detail ?? "")
        })
      });
      if (res.ok) {
        await chrome.storage.local.set({ sentCount: cfg.sentCount + 1 });
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, status: res.status });
      }
    } catch {
      sendResponse({ ok: false, reason: "daemon_unreachable" });
    }
  })();

  return true;
});
