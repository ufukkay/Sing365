import { createHash, randomUUID, X509Certificate } from "node:crypto";
import { importPKCS8, SignJWT } from "jose";

export interface LoadedCertificate {
  /** SHA-256 thumbprint of the certificate, base64url (the x5t#S256 header Entra matches against). */
  thumbprint: string;
  notAfter: Date;
  /** The private key, imported on first use. */
  key: () => Promise<CryptoKey>;
}

/** Parses a PEM certificate and its PKCS#8 private key. Throws when the certificate is unreadable. */
export function loadCertificate(certPem: string, keyPem: string): LoadedCertificate {
  const cert = new X509Certificate(certPem);
  let key: Promise<CryptoKey> | null = null;
  return {
    thumbprint: createHash("sha256").update(cert.raw).digest("base64url"),
    notAfter: new Date(cert.validTo),
    key: () => (key ??= importPKCS8(keyPem, "PS256") as Promise<CryptoKey>),
  };
}

/**
 * A client assertion (RFC 7523) for Entra's token endpoint, signed with Sigwide's certificate.
 * Valid for 5 minutes; the audience is the exact token URL the request goes to.
 */
export async function certificateAssertion(cert: LoadedCertificate, clientId: string, tokenUrl: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "PS256", typ: "JWT", "x5t#S256": cert.thumbprint })
    .setIssuer(clientId)
    .setSubject(clientId)
    .setAudience(tokenUrl)
    .setJti(randomUUID())
    .setIssuedAt(now)
    .setNotBefore(now)
    .setExpirationTime(now + 300)
    .sign(await cert.key());
}
