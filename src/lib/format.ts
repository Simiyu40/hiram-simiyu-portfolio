const dateFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});

const integerFormatter = new Intl.NumberFormat("en-US");
const shareFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
});

export function formatIsoDate(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return dateFormatter.format(date);
}

export function formatIsoDateTime(value: string | null | undefined): string {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return dateTimeFormatter.format(date);
}

export function formatInteger(value: number): string {
  return integerFormatter.format(value);
}

export function formatSharePercent(share: number): string {
  return `${shareFormatter.format(share * 100)}%`;
}

export function formatByteCount(bytes: number): string {
  return `${integerFormatter.format(bytes)} bytes`;
}

/**
 * Only absolute http(s) URLs from recorded evidence are rendered as links.
 * Relative markdown links, fragments, and non-web schemes stay as plain text.
 */
export function toSafeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}
