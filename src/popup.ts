import { DEFAULT_PORT, normalizePort } from "./textUtils.js";

const api =
  (globalThis as unknown as { browser?: typeof chrome; chrome?: typeof chrome }).browser ??
  chrome;

const statusEl = document.getElementById("daemon-status") as HTMLSpanElement;
const enabledToggle = document.getElementById("enabled-toggle") as HTMLInputElement;
const portInput = document.getElementById("port-input") as HTMLInputElement;
const excludeRow = document.getElementById("exclude-row") as HTMLDivElement;
const excludeToggle = document.getElementById("exclude-toggle") as HTMLInputElement;
const excludeHostLabel = document.getElementById("exclude-host-label") as HTMLSpanElement;
const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
const refreshBtn = document.getElementById("refresh-btn") as HTMLButtonElement;
const saveFeedbackEl = document.getElementById("save-feedback") as HTMLSpanElement;
const sentCountEl = document.getElementById("sent-count") as HTMLElement;

let currentHostname: string | null = null;

async function checkHealth(port: number) {
  statusEl.textContent = "確認中";
  statusEl.className = "badge";
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(3000)
    });
    if (res.ok) {
      statusEl.textContent = "接続中";
      statusEl.className = "badge ok";
      return;
    }
  } catch {
    // Unreachable daemon
  }
  statusEl.textContent = "未接続";
  statusEl.className = "badge ng";
}

async function detectActiveHostname(): Promise<string | null> {
  if (!api.tabs?.query) return null;
  try {
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const rawUrl = tabs[0]?.url;
    if (!rawUrl) return null;
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function loadState() {
  const data = (await api.storage.local.get(["enabled", "port", "sentCount", "excludedHosts"])) as {
    enabled?: boolean;
    port?: number;
    sentCount?: number;
    excludedHosts?: string[];
  };
  const enabled = data.enabled ?? true;
  const port = normalizePort(data.port, DEFAULT_PORT);
  const sentCount = data.sentCount ?? 0;
  const excludedHosts = Array.isArray(data.excludedHosts) ? data.excludedHosts : [];

  enabledToggle.checked = enabled;
  portInput.value = String(port);
  sentCountEl.textContent = String(sentCount);

  currentHostname = await detectActiveHostname();
  if (currentHostname) {
    excludeRow.hidden = false;
    excludeHostLabel.textContent = `${currentHostname} を自動収集から除外`;
    excludeToggle.checked = excludedHosts.includes(currentHostname);
  } else {
    excludeRow.hidden = true;
  }

  await checkHealth(port);
}

saveBtn.addEventListener("click", async () => {
  const port = normalizePort(Number(portInput.value), DEFAULT_PORT);
  portInput.value = String(port);

  const data = (await api.storage.local.get(["excludedHosts"])) as { excludedHosts?: string[] };
  const excludedSet = new Set<string>(Array.isArray(data.excludedHosts) ? data.excludedHosts : []);
  if (currentHostname) {
    if (excludeToggle.checked) {
      excludedSet.add(currentHostname);
    } else {
      excludedSet.delete(currentHostname);
    }
  }

  await api.storage.local.set({
    enabled: enabledToggle.checked,
    port,
    excludedHosts: Array.from(excludedSet)
  });

  saveFeedbackEl.textContent = "保存しました";
  window.setTimeout(() => {
    saveFeedbackEl.textContent = "";
  }, 2000);

  await checkHealth(port);
});

refreshBtn.addEventListener("click", () => {
  void loadState();
});

void loadState();
