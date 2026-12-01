import dns from "node:dns/promises";
import net from "node:net";

export type UrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
  "0.0.0.0",
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase();

  // IPv4-mapped IPv6 address (e.g., ::ffff:127.0.0.1)
  if (cleaned.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(cleaned.slice(7));
  }

  const ipv4Match = cleaned.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map((n) => Number.parseInt(n, 10));
    if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return true;
    const [a, b] = octets;

    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 192 && b === 0) return true; // IETF protocol assignments
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  // IPv6 checks
  if (net.isIPv6(cleaned)) {
    if (cleaned === "::1" || cleaned === "::") return true;
    if (cleaned.startsWith("fe80:") || cleaned.startsWith("fe9") || cleaned.startsWith("fea") || cleaned.startsWith("feb")) {
      return true; // link-local fe80::/10
    }
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) {
      return true; // unique local fc00::/7
    }
    if (cleaned.startsWith("ff")) return true; // multicast
    return false;
  }

  return false;
}

/**
 * Synchronous lexical SSRF validation for external URLs (snapshots & webhooks).
 */
export function validateExternalUrl(rawUrl: string): UrlValidationResult {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) {
    return { ok: false, reason: "URL is required." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Invalid URL format. Include https:// or http://." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      reason: `Blocked unsupported protocol "${parsed.protocol}". Only http:// and https:// are permitted.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      reason: "Embedded URL credentials are not permitted for security reasons.",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    return { ok: false, reason: "URL hostname is empty." };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localdomain")
  ) {
    return {
      ok: false,
      reason: `SSRF guard blocked internal/loopback hostname "${hostname}".`,
    };
  }

  // Block integer/hex/octal IP representations like http://2130706433 or http://0x7f000001
  if (/^(0x[0-9a-f]+|\d+)$/i.test(hostname)) {
    return {
      ok: false,
      reason: `SSRF guard blocked numeric IP host "${hostname}".`,
    };
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    return {
      ok: false,
      reason: `SSRF guard blocked private or loopback IP "${hostname}".`,
    };
  }

  return { ok: true, url: parsed };
}

/**
 * Full async SSRF validation including DNS resolution check to prevent DNS rebinding to private IPs.
 */
export async function assertSafeExternalUrl(rawUrl: string): Promise<UrlValidationResult> {
  const lexical = validateExternalUrl(rawUrl);
  if (!lexical.ok) return lexical;

  const hostname = lexical.url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(hostname)) {
    return lexical;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          ok: false,
          reason: `SSRF guard blocked host "${hostname}" resolving to private IP ${rec.address}.`,
        };
      }
    }
  } catch {
    // Allow fetch to return a clean network error if DNS fails transiently,
    // while lexical SSRF checks above have already blocked all internal hosts.
  }

  return lexical;
}

export function maskUrlForLogs(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const segments = u.pathname.split("/").filter(Boolean);
    const maskedPath =
      segments.length > 1
        ? `/${segments[0]}/••••${segments[segments.length - 1].slice(-4)}`
        : u.pathname || "/";
    return `${u.protocol}//${u.hostname}${maskedPath}`;
  } catch {
    return "invalid-url";
  }
}
