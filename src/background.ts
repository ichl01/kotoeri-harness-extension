import {
  DEFAULT_PORT,
  normalizePort,
  sanitizeDetailUrl,
  sanitizeSnippet,
  trackRecentSnippet
} from "./textUtils.js";

const api =
  (globalThis as unknown as { browser?: typeof chrome; chrome?: typeof chrome }).browser ??
  chrome;

const SESSION_RECENT_KEY = "recentSnippets";
const MAX_RECENT_SNIPPETS = 200;
const memoryRecentSnippets = new Set<string>();
const inFlightSnippets = new Set<string>();
let sentCountQueue: Promise<void> = Promise.resolve();
let recentQueue: Promise<void> = Promise.resolve();

interface StorageState {
  enabled?: boolean;
  port?: number;
  sentCount?: number;
}

async function getConfig(): Promise<{ enabled: boolean; port: number }> {
  const data = (await api.storage.local.get(["enabled", "port"])) as StorageState;
  return {
    enabled: data.enabled ?? true,
    port: normalizePort(data.port, DEFAULT_PORT)
  };
}

async function hasRecentSnippet(text: string): Promise<boolean> {
  if (inFlightSnippets.has(text)) {
    return true;
  }
  const sessionStorage = api.storage?.session;
  if (!sessionStorage) {
    return memoryRecentSnippets.has(text);
  }

  try {
    const data = (await sessionStorage.get([SESSION_RECENT_KEY])) as {
      recentSnippets?: string[];
    };
    return Array.isArray(data.recentSnippets) && data.recentSnippets.includes(text);
  } catch {
    return memoryRecentSnippets.has(text);
  }
}

function rememberRecentSnippet(text: string): Promise<void> {
  const next = recentQueue.then(async () => {
    const sessionStorage = api.storage?.session;
    if (!sessionStorage) {
      trackRecentSnippet(text, memoryRecentSnippets, MAX_RECENT_SNIPPETS);
      return;
    }

    try {
      const data = (await sessionStorage.get([SESSION_RECENT_KEY])) as {
        recentSnippets?: string[];
      };
      const recent = new Set<string>(Array.isArray(data.recentSnippets) ? data.recentSnippets : []);
      if (trackRecentSnippet(text, recent, MAX_RECENT_SNIPPETS)) {
        await sessionStorage.set({ [SESSION_RECENT_KEY]: Array.from(recent) });
      }
    } catch {
      trackRecentSnippet(text, memoryRecentSnippets, MAX_RECENT_SNIPPETS);
    }
  });
  recentQueue = next.catch(() => {});
  return next;
}

function incrementSentCount(): Promise<void> {
  const next = sentCountQueue.then(async () => {
    const data = (await api.storage.local.get(["sentCount"])) as StorageState;
    const current =
      typeof data.sentCount === "number" && Number.isFinite(data.sentCount) ? data.sentCount : 0;
    await api.storage.local.set({ sentCount: current + 1 });
  });
  sentCountQueue = next.catch(() => {});
  return next;
}

api.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "KOTOERI_HARNESS_INGEST") {
    return;
  }

  if (sender.tab?.incognito) {
    sendResponse({ ok: false, reason: "incognito" });
    return;
  }

  (async () => {
    const cfg = await getConfig();
    if (!cfg.enabled) {
      sendResponse({ ok: false, reason: "disabled" });
      return;
    }

    const sanitized = sanitizeSnippet(String(message.text ?? ""));
    if (!sanitized || (await hasRecentSnippet(sanitized))) {
      sendResponse({ ok: false, reason: "filtered_or_duplicate" });
      return;
    }

    const detail = sanitizeDetailUrl(String(message.detail ?? ""));
    inFlightSnippets.add(sanitized);

    try {
      const res = await fetch(`http://127.0.0.1:${cfg.port}/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          text: sanitized,
          source: "browser",
          detail
        })
      });
      if (res.ok) {
        await rememberRecentSnippet(sanitized);
        await incrementSentCount();
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, status: res.status });
      }
    } catch {
      sendResponse({ ok: false, reason: "daemon_unreachable" });
    } finally {
      inFlightSnippets.delete(sanitized);
    }
  })();

  return true;
});
