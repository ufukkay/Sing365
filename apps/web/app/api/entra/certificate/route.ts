import { readFile } from "node:fs/promises";
import { X509Certificate } from "node:crypto";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Sigwide's public Entra certificate (never the private key), as a .cer file to upload to the app
 * registration under Certificates & secrets. Public by nature: Entra publishes it in the app's key list too.
 */
export async function GET() {
  if (!env.entraPublicCertFile) return new Response("not configured", { status: 404 });
  const pem = await readFile(env.entraPublicCertFile, "utf8").catch(() => "");
  let cert: X509Certificate;
  try {
    cert = new X509Certificate(pem);
  } catch {
    return new Response("not configured", { status: 404 });
  }
  // Only the certificate block, so a misconfigured path can never serve anything else.
  return new Response(cert.toString(), {
    headers: {
      "Content-Type": "application/x-x509-ca-cert",
      "Content-Disposition": 'attachment; filename="sigwide-entra.cer"',
      "Cache-Control": "no-store",
    },
  });
}
