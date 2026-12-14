const DEFAULT_PORT = 48123;

const statusEl = document.getElementById("daemon-status") as HTMLSpanElement;
const enabledToggle = document.getElementById("enabled-toggle") as HTMLInputElement;
const portInput = document.getElementById("port-input") as HTMLInputElement;
const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
const refreshBtn = document.getElementById("refresh-btn") as HTMLButtonElement;
const sentCountEl = document.getElementById("sent-count") as HTMLElement;

async function checkHealth(port: number) {
  statusEl.textContent = "Checking";
  statusEl.className = "badge";
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    if (res.ok) {
      statusEl.textContent = "Connected";
      statusEl.className = "badge ok";
      return;
    }
  } catch {
    // Unreachable daemon
  }
  statusEl.textContent = "Offline";
  statusEl.className = "badge ng";
}

async function loadState() {
  const data = await chrome.storage.local.get(["enabled", "port", "sentCount"]);
  const enabled = (data.enabled as boolean | undefined) ?? true;
  const port = (data.port as number | undefined) ?? DEFAULT_PORT;
  const sentCount = (data.sentCount as number | undefined) ?? 0;

  enabledToggle.checked = enabled;
  portInput.value = String(port);
  sentCountEl.textContent = String(sentCount);
  await checkHealth(port);
}

saveBtn.addEventListener("click", async () => {
  const parsedPort = Number(portInput.value) || DEFAULT_PORT;
  const port = Math.min(65535, Math.max(1, parsedPort));
  await chrome.storage.local.set({
    enabled: enabledToggle.checked,
    port
  });
  await checkHealth(port);
});

refreshBtn.addEventListener("click", () => {
  void loadState();
});

void loadState();
