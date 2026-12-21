/**
 * SSRF protection for evidence capture: blocks loopback, RFC1918 private,
 * CGNAT, link-local / cloud metadata (`169.254.169.254`), ULA IPv6,
 * IPv4-mapped IPv6 (`::ffff:127.0.0.1`, `::ffff:7f00:1`, `::ffff:a9fe:a9fe`),
 * and DNS-rebinding resolutions to any restricted IP.
 * @module dsh-research-report/ssrf
 */
import { isIP } from 'node:net';
/** Hostnames that always resolve to loopback or cloud metadata services. */
const BLOCKED_HOSTNAMES = new Set([
    'localhost',
    'localhost.localdomain',
    'metadata.google.internal',
    'metadata.internal',
    'metadata',
    'instance-data',
]);
/** Parse an IPv4 dotted-quad into a 32-bit unsigned integer, or undefined. */
function parseIpv4(ip) {
    const parts = ip.split('.');
    if (parts.length !== 4)
        return undefined;
    let value = 0;
    for (const part of parts) {
        if (!/^\d{1,3}$/u.test(part))
            return undefined;
        const octet = Number(part);
        if (octet < 0 || octet > 255)
            return undefined;
        value = (value * 256) + octet;
    }
    return value >>> 0;
}
/** Whether an IPv4 address falls inside any non-public / metadata / loopback range. */
function isBlockedIpv4(ip) {
    const n = parseIpv4(ip);
    if (n === undefined)
        return true;
    const a = (n >>> 24) & 0xff;
    const b = (n >>> 16) & 0xff;
    if (a === 0)
        return true; // 0.0.0.0/8 unspecified
    if (a === 10)
        return true; // 10.0.0.0/8 RFC1918
    if (a === 100 && b >= 64 && b <= 127)
        return true; // 100.64.0.0/10 CGNAT
    if (a === 127)
        return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254)
        return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31)
        return true; // 172.16.0.0/12 RFC1918
    if (a === 192 && b === 168)
        return true; // 192.168.0.0/16 RFC1918
    if (a >= 224)
        return true; // multicast & reserved
    return false;
}
/** Extract the embedded IPv4 address from an IPv4-mapped IPv6 address (`::ffff:...`), if any. */
function extractIpv4Mapped(ipv6) {
    const lower = ipv6.toLowerCase();
    const dotted = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/u.exec(lower);
    if (dotted?.[1] !== undefined)
        return dotted[1];
    const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/u.exec(lower);
    if (hex?.[1] !== undefined && hex[2] !== undefined) {
        const hi = Number.parseInt(hex[1], 16);
        const lo = Number.parseInt(hex[2], 16);
        return `${(hi >>> 8) & 0xff}.${hi & 0xff}.${(lo >>> 8) & 0xff}.${lo & 0xff}`;
    }
    return undefined;
}
/**
 * Whether an IP literal (IPv4 or IPv6, including IPv4-mapped IPv6) is blocked
 * for SSRF protection.
 * @param ip - raw IP literal (with or without IPv6 brackets/zone id).
 * @returns true when the IP must be blocked.
 */
export function isBlockedIpAddress(ip) {
    const stripped = ip.trim().replace(/^\[|\]$/gu, '').split('%')[0] ?? '';
    const version = isIP(stripped);
    if (version === 4)
        return isBlockedIpv4(stripped);
    if (version === 6) {
        const lower = stripped.toLowerCase();
        if (lower === '::' || lower === '::1')
            return true;
        const mapped = extractIpv4Mapped(lower);
        if (mapped !== undefined)
            return isBlockedIpv4(mapped);
        // Link-local fe80::/10, ULA fc00::/7, multicast ff00::/8
        if (/^fe[89ab][0-9a-f]:/u.test(lower))
            return true;
        if (/^f[cd][0-9a-f]{2}:/u.test(lower))
            return true;
        if (lower.startsWith('ff'))
            return true;
        return false;
    }
    return false;
}
/**
 * Validate a URL's scheme and host synchronously against SSRF rules.
 * Returns an error reason string when blocked, or `undefined` when allowed.
 * @param rawUrl - candidate HTTP(S) URL (requested or post-redirect final URL).
 * @returns reason string if blocked, else undefined.
 */
export function ssrfViolationForUrl(rawUrl) {
    let parsed;
    try {
        parsed = new URL(rawUrl);
    }
    catch {
        return `invalid URL ${JSON.stringify(rawUrl)}`;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return `disallowed URL scheme ${JSON.stringify(parsed.protocol)}`;
    }
    const host = parsed.hostname.toLowerCase().replace(/\.$/u, '');
    if (host.length === 0)
        return 'empty hostname';
    if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.internal')) {
        return `blocked hostname ${JSON.stringify(host)}`;
    }
    const unbracketed = host.replace(/^\[|\]$/gu, '');
    if (isIP(unbracketed) !== 0 && isBlockedIpAddress(unbracketed)) {
        return `blocked IP address ${JSON.stringify(unbracketed)}`;
    }
    return undefined;
}
/**
 * Full SSRF check including DNS resolution (anti-DNS-rebinding): rejects a URL
 * if its syntax is disallowed OR if ANY resolved A/AAAA address is private,
 * loopback, link-local/metadata, or IPv4-mapped private IPv6.
 * @param rawUrl - candidate URL.
 * @param lookup - async resolver returning resolved IP strings for a hostname.
 * @returns violation reason if blocked, else undefined.
 */
export async function checkSsrfWithDns(rawUrl, lookup) {
    const staticViolation = ssrfViolationForUrl(rawUrl);
    if (staticViolation !== undefined)
        return staticViolation;
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^\[|\]$/gu, '');
    if (isIP(host) !== 0)
        return undefined;
    const addresses = await lookup(host);
    for (const addr of addresses) {
        if (isBlockedIpAddress(addr)) {
            return `DNS resolution of ${JSON.stringify(host)} returned blocked IP ${JSON.stringify(addr)}`;
        }
    }
    return undefined;
}
//# sourceMappingURL=ssrf.js.map