const SECRET_PATTERNS = [
  /AKIA[0-9A-Z]{16}/,
  /eyJ[A-Za-z0-9_-]{10,}/,
  /sk-[A-Za-z0-9_-]{10,}/,
  /gh[po]_[A-Za-z0-9]{16,}/,
  /Bearer\s+[A-Za-z0-9._-]{12,}/
];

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

export function formatRubyPair(base: string, reading: string): string {
  const cleanBase = base.trim();
  const cleanReading = reading.trim();
  if (!cleanBase || !cleanReading) {
    return cleanBase;
  }
  return `${cleanBase}（${cleanReading}）`;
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
