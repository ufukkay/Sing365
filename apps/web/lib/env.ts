/** Server-only configuration. Values come from env vars (see .env.example). */
export const env = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  publicUrl: (process.env.SING365_PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  entraClientId: process.env.ENTRA_CLIENT_ID ?? "",
  entraClientSecret: process.env.ENTRA_CLIENT_SECRET ?? "",
  /** PEM certificate and PKCS#8 private key Sigwide signs Entra token requests with (preferred over the secret). */
  entraCertFile: process.env.ENTRA_CERT_FILE ?? "",
  entraKeyFile: process.env.ENTRA_KEY_FILE ?? "",
  /** The certificate to offer for upload even before signing in with it is switched on. */
  entraPublicCertFile: process.env.ENTRA_CERT_FILE || process.env.ENTRA_PUBLIC_CERT_FILE || "",
  /** api://... Application ID URI used by the add-in's SSO token (optional until "Expose an API" is set). */
  entraApiAudience: process.env.ENTRA_API_AUDIENCE ?? "",
  sessionSecret: process.env.SESSION_SECRET ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  /** Shared secret the Sigwide mail relay sends to /api/relay/sign (server-side signatures). */
  relaySecret: process.env.RELAY_SECRET ?? "",
  /** Host name of the Sigwide mail relay, shown in the Exchange setup (smart host and certificate name). */
  relayHost: process.env.SIGWIDE_RELAY_HOST ?? "",
  devAuth: process.env.SING365_DEV_AUTH === "1" && process.env.NODE_ENV !== "production",
};

/** Names (never values) of the sign-in settings that are missing or too short. */
export function missingEntraSettings(): string[] {
  const missing: string[] = [];
  if (!env.entraClientId) missing.push("ENTRA_CLIENT_ID");
  if (!hasEntraCredential()) missing.push("ENTRA_CERT_FILE + ENTRA_KEY_FILE (ya da ENTRA_CLIENT_SECRET)");
  if (!env.sessionSecret) missing.push("SESSION_SECRET");
  else if (env.sessionSecret.length < 32) missing.push("SESSION_SECRET (en az 32 karakter olmalı)");
  return missing;
}

/** A certificate (both files) or a client secret is set. */
export const hasEntraCredential = () => Boolean((env.entraCertFile && env.entraKeyFile) || env.entraClientSecret);
export const entraConfigured = () => Boolean(env.entraClientId && hasEntraCredential() && env.sessionSecret.length >= 32);
export const dbConfigured = () => Boolean(env.databaseUrl);
export const authority = "https://login.microsoftonline.com";
