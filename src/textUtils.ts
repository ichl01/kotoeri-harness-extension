export const DEFAULT_PORT = 48123;

const SECRET_PATTERNS = [
  /(?:AKIA|ASIA)[0-9A-Z]{16}/,
  /eyJ[A-Za-z0-9_-]{10,}/,
  /sk-[A-Za-z0-9_-]{10,}/,
  /gh[pousr]_[A-Za-z0-9]{16,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /Bearer\s+[A-Za-z0-9._-]{12,}/
];

export const DEFAULT_EXCLUDED_DWELL_DOMAINS: readonly string[] = [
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

export function normalizePort(value: unknown, fallback = DEFAULT_PORT): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num < 1024 || num > 65535) {
    return fallback;
  }
  return num;
}

export function isHost(host: string, domain: string): boolean {
  const h = host.trim().toLowerCase();
  const d = domain.trim().toLowerCase();
  if (!h || !d) return false;
  return h === d || h.endsWith(`.${d}`);
}

export function isDwellAllowedHost(
  host: string,
  extraExcludedHosts: readonly string[] = []
): boolean {
  const h = host.trim().toLowerCase();
  if (!h) return false;
  for (const domain of DEFAULT_EXCLUDED_DWELL_DOMAINS) {
    if (isHost(h, domain)) return false;
  }
  for (const domain of extraExcludedHosts) {
    if (isHost(h, domain)) return false;
  }
  return true;
}

export function sanitizeDetailUrl(rawUrl: string): string {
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

export function sanitizeSnippet(rawText: string, maxLength = 1500): string | null {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (normalized.length < 10) {
    return null;
  }

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(normalized)) {
      return null;
    }
  }

  if (/^https?:\/\/\S+$/.test(normalized)) {
    return null;
  }

  return normalized.length > maxLength ? normalized.slice(0, maxLength) : normalized;
}

export function formatRubyFromParts(base: string, readings: readonly string[]): string {
  const cleanBase = base.trim();
  const cleanReading = readings.map((r) => r.trim()).filter(Boolean).join("");
  if (!cleanBase || !cleanReading) {
    return cleanBase;
  }
  return `${cleanBase}（${cleanReading}）`;
}

export function formatRubyPair(base: string, reading: string): string {
  return formatRubyFromParts(base, [reading]);
}

export function trackRecentSnippet(text: string, recent: Set<string>, maxEntries = 200): boolean {
  if (recent.has(text)) {
    return false;
  }
  if (recent.size >= maxEntries) {
    const oldest = recent.values().next().value;
    if (oldest !== undefined) {
      recent.delete(oldest);
    }
  }
  recent.add(text);
  return true;
}
