/**
 * SSRF protection for evidence capture: blocks loopback, RFC1918 private,
 * CGNAT, link-local / cloud metadata (`169.254.169.254`), ULA IPv6,
 * IPv4-mapped IPv6 (`::ffff:127.0.0.1`, `::ffff:7f00:1`, `::ffff:a9fe:a9fe`),
 * and DNS-rebinding resolutions to any restricted IP.
 * @module dsh-research-report/ssrf
 */
/**
 * Whether an IP literal (IPv4 or IPv6, including IPv4-mapped IPv6) is blocked
 * for SSRF protection.
 * @param ip - raw IP literal (with or without IPv6 brackets/zone id).
 * @returns true when the IP must be blocked.
 */
export declare function isBlockedIpAddress(ip: string): boolean;
/**
 * Validate a URL's scheme and host synchronously against SSRF rules.
 * Returns an error reason string when blocked, or `undefined` when allowed.
 * @param rawUrl - candidate HTTP(S) URL (requested or post-redirect final URL).
 * @returns reason string if blocked, else undefined.
 */
export declare function ssrfViolationForUrl(rawUrl: string): string | undefined;
/** DNS lookup callback signature for DNS-rebinding verification. */
export type DnsLookupFn = (hostname: string) => Promise<readonly string[]>;
/**
 * Full SSRF check including DNS resolution (anti-DNS-rebinding): rejects a URL
 * if its syntax is disallowed OR if ANY resolved A/AAAA address is private,
 * loopback, link-local/metadata, or IPv4-mapped private IPv6.
 * @param rawUrl - candidate URL.
 * @param lookup - async resolver returning resolved IP strings for a hostname.
 * @returns violation reason if blocked, else undefined.
 */
export declare function checkSsrfWithDns(rawUrl: string, lookup: DnsLookupFn): Promise<string | undefined>;
//# sourceMappingURL=ssrf.d.ts.map