/**
 * Optional detached Ed25519 attestation over a sealed report's manifest bytes.
 * The private key is never copied into the report; only `signature.json` is
 * written beside the manifest. The deterministic seal (sha256 of manifest.json)
 * is unchanged by signing.
 * @module dsh-research-report/signature
 */
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { sha256Of } from "./ledger.js";
/** Schema tag of the detached signature file. */
export const SIGNATURE_SCHEMA = 'dsh-research-report/signature@v1';
/** SHA-256 fingerprint of an Ed25519 public key (SPKI DER). */
export function publicKeyFingerprint(publicKey) {
    return createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex');
}
function assertEd25519(key, label) {
    if (key.asymmetricKeyType !== 'ed25519') {
        throw new Error(`${label} must be an Ed25519 key, got ${String(key.asymmetricKeyType)}`);
    }
}
/**
 * Sign one manifest byte string with an Ed25519 private key.
 * @param manifestText - exact bytes of `manifest.json`.
 * @param privateKeyPem - PEM-encoded Ed25519 private key.
 * @param signedAt - ISO-8601 record time (not part of the deterministic seal).
 * @returns the JSON text and parsed signature document.
 */
export function signManifestText(manifestText, privateKeyPem, signedAt = new Date().toISOString()) {
    const privateKey = createPrivateKey(privateKeyPem);
    assertEd25519(privateKey, 'signing key');
    const publicKey = createPublicKey(privateKey);
    const file = {
        schema: SIGNATURE_SCHEMA,
        algorithm: 'ed25519',
        sealHash: sha256Of(manifestText),
        keyFingerprint: publicKeyFingerprint(publicKey),
        signature: sign(null, Buffer.from(manifestText, 'utf8'), privateKey).toString('base64'),
        signedAt,
    };
    return { text: `${JSON.stringify(file, null, 2)}\n`, file };
}
/**
 * Verify a detached signature against the exact manifest bytes and one public
 * key. A malformed file or a key/fingerprint mismatch is a failed verification,
 * not a throw.
 * @param manifestText - exact bytes of `manifest.json`.
 * @param signatureText - contents of `signature.json`.
 * @param publicKeyPem - PEM-encoded Ed25519 public key.
 * @returns the verification outcome with a stable failure reason.
 */
export function verifyManifestSignature(manifestText, signatureText, publicKeyPem) {
    let file;
    try {
        file = JSON.parse(signatureText);
    }
    catch (error) {
        return { ok: false, reason: `signature.json is not valid JSON: ${error instanceof Error ? error.message : String(error)}` };
    }
    if (file === null || typeof file !== 'object'
        || file.schema !== SIGNATURE_SCHEMA
        || file.algorithm !== 'ed25519'
        || typeof file.sealHash !== 'string'
        || typeof file.keyFingerprint !== 'string'
        || typeof file.signature !== 'string'
        || typeof file.signedAt !== 'string') {
        return { ok: false, reason: 'signature.json does not carry the expected signature document shape' };
    }
    let publicKey;
    try {
        publicKey = createPublicKey(publicKeyPem);
        assertEd25519(publicKey, 'public key');
    }
    catch (error) {
        return { ok: false, reason: `public key is not a valid Ed25519 key: ${error instanceof Error ? error.message : String(error)}` };
    }
    const fingerprint = publicKeyFingerprint(publicKey);
    const sealHash = sha256Of(manifestText);
    const sealHashMatches = file.sealHash === sealHash;
    if (file.keyFingerprint !== fingerprint) {
        return {
            ok: false,
            reason: 'signature key fingerprint does not match the supplied public key',
            keyFingerprint: fingerprint,
            sealHashMatches,
            signedAt: file.signedAt,
        };
    }
    if (!sealHashMatches) {
        return {
            ok: false,
            reason: 'signature sealHash does not match the current manifest bytes',
            keyFingerprint: fingerprint,
            sealHashMatches: false,
            signedAt: file.signedAt,
        };
    }
    let valid = false;
    try {
        valid = verify(null, Buffer.from(manifestText, 'utf8'), publicKey, Buffer.from(file.signature, 'base64'));
    }
    catch (error) {
        return {
            ok: false,
            reason: `signature verification failed: ${error instanceof Error ? error.message : String(error)}`,
            keyFingerprint: fingerprint,
            sealHashMatches,
            signedAt: file.signedAt,
        };
    }
    return {
        ok: valid,
        ...(valid ? {} : { reason: 'signature does not verify against the manifest bytes' }),
        keyFingerprint: fingerprint,
        sealHashMatches,
        signedAt: file.signedAt,
    };
}
//# sourceMappingURL=signature.js.map