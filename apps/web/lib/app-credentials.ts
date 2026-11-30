import "server-only";
import { readFileSync } from "node:fs";
import type { AppCredentials } from "@sing365/graph";
import { env } from "./env";
import { certificateAssertion, loadCertificate, type LoadedCertificate } from "./entra-certificate";

let cached: LoadedCertificate | null | undefined;

/** Sigwide's certificate from ENTRA_CERT_FILE / ENTRA_KEY_FILE, or null when those are not set. */
function certificate(): LoadedCertificate | null {
  if (cached !== undefined) return cached;
  if (!env.entraCertFile || !env.entraKeyFile) return (cached = null);
  cached = loadCertificate(readFileSync(env.entraCertFile, "utf8"), readFileSync(env.entraKeyFile, "utf8"));
  return cached;
}

/**
 * How Sigwide proves its identity to Entra: a certificate when one is installed (no secret to leak or
 * expire), otherwise the client secret (local development).
 */
export function appCredentials(): AppCredentials {
  const cert = certificate();
  if (cert) {
    return { clientId: env.entraClientId, clientAssertion: (tokenUrl) => certificateAssertion(cert, env.entraClientId, tokenUrl) };
  }
  return { clientId: env.entraClientId, clientSecret: env.entraClientSecret };
}
