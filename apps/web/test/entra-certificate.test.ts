import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decodeProtectedHeader, importX509, jwtVerify } from "jose";
import { describe, expect, it } from "vitest";
import { certificateAssertion, loadCertificate } from "../lib/entra-certificate";

function selfSigned() {
  const dir = mkdtempSync(join(tmpdir(), "sigwide-cert-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"), "-days", "2", "-subj", "/CN=Sigwide test"], { stdio: "ignore" });
  return { cert: readFileSync(join(dir, "cert.pem"), "utf8"), key: readFileSync(join(dir, "key.pem"), "utf8") };
}

describe("certificate client assertion", () => {
  const pem = selfSigned();
  const tokenUrl = "https://login.microsoftonline.com/organizations/oauth2/v2.0/token";

  it("is signed by the certificate's key, for this app and this token URL only", async () => {
    const cert = loadCertificate(pem.cert, pem.key);
    const jwt = await certificateAssertion(cert, "client-1", tokenUrl);
    const header = decodeProtectedHeader(jwt);
    expect(header.alg).toBe("PS256");
    expect(header["x5t#S256"]).toBe(createHash("sha256").update(new X509Certificate(pem.cert).raw).digest("base64url"));

    const { payload } = await jwtVerify(jwt, await importX509(pem.cert, "PS256"), { issuer: "client-1", subject: "client-1", audience: tokenUrl });
    expect(payload.exp! - payload.iat!).toBe(300);
    expect(payload.jti).toBeTruthy();
    await expect(jwtVerify(jwt, await importX509(pem.cert, "PS256"), { audience: "https://login.microsoftonline.com/other/oauth2/v2.0/token" })).rejects.toThrow();
  });

  it("gives every assertion its own id", async () => {
    const cert = loadCertificate(pem.cert, pem.key);
    const a = decodeProtectedHeader(await certificateAssertion(cert, "c", tokenUrl));
    const [x, y] = await Promise.all([certificateAssertion(cert, "c", tokenUrl), certificateAssertion(cert, "c", tokenUrl)]);
    expect(a.alg).toBe("PS256");
    const jti = (t: string) => JSON.parse(Buffer.from(t.split(".")[1]!, "base64url").toString()).jti;
    expect(jti(x)).not.toBe(jti(y));
  });

  it("rejects something that is not a certificate", () => {
    expect(() => loadCertificate("not a certificate", pem.key)).toThrow();
  });
});
