/**
 * Optional detached Ed25519 attestation over a sealed report's manifest bytes.
 * The private key is never copied into the report; only `signature.json` is
 * written beside the manifest. The deterministic seal (sha256 of manifest.json)
 * is unchanged by signing.
 * @module dsh-research-report/signature
 */
import type { KeyObject } from 'node:crypto';
/** Schema tag of the detached signature file. */
export declare const SIGNATURE_SCHEMA = "dsh-research-report/signature@v1";
/** Detached signature document written beside `manifest.json`. */
export interface SignatureFile {
    schema: typeof SIGNATURE_SCHEMA;
    algorithm: 'ed25519';
    /** SHA-256 of the manifest bytes that were signed. */
    sealHash: string;
    /** SHA-256 of the public key's SPKI DER encoding. */
    keyFingerprint: string;
    /** Base64 Ed25519 signature over the exact manifest bytes. */
    signature: string;
    signedAt: string;
}
/** Result of verifying one detached signature. */
export interface SignatureVerification {
    ok: boolean;
    reason?: string;
    keyFingerprint?: string;
    sealHashMatches?: boolean;
    signedAt?: string;
}
/** SHA-256 fingerprint of an Ed25519 public key (SPKI DER). */
export declare function publicKeyFingerprint(publicKey: KeyObject): string;
/**
 * Sign one manifest byte string with an Ed25519 private key.
 * @param manifestText - exact bytes of `manifest.json`.
 * @param privateKeyPem - PEM-encoded Ed25519 private key.
 * @param signedAt - ISO-8601 record time (not part of the deterministic seal).
 * @returns the JSON text and parsed signature document.
 */
export declare function signManifestText(manifestText: string, privateKeyPem: string, signedAt?: string): {
    text: string;
    file: SignatureFile;
};
/**
 * Verify a detached signature against the exact manifest bytes and one public
 * key. A malformed file or a key/fingerprint mismatch is a failed verification,
 * not a throw.
 * @param manifestText - exact bytes of `manifest.json`.
 * @param signatureText - contents of `signature.json`.
 * @param publicKeyPem - PEM-encoded Ed25519 public key.
 * @returns the verification outcome with a stable failure reason.
 */
export declare function verifyManifestSignature(manifestText: string, signatureText: string, publicKeyPem: string): SignatureVerification;
//# sourceMappingURL=signature.d.ts.map