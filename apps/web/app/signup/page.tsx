import { CircleCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { MicrosoftButton, NotConfigured, SignupSteps } from "@/components/microsoft-button";
import { dbConfigured, entraConfigured, missingEntraSettings } from "@/lib/env";

export const metadata = { title: "Kayıt ol" };

// Entra settings are read at request time (they are not present when the image is built).
export const dynamic = "force-dynamic";

const needs = [
  "Microsoft 365 (Exchange Online) kullanan bir kuruluş",
  "Kuruluşta bir genel yönetici ya da ayrıcalıklı rol yöneticisi (izni bir kez verir)",
  "Kredi kartı gerekmez",
];

export default function SignUp() {
  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight">Kuruluşunuzu Sigwide'a kaydedin</h1>
      <p className="mt-2 text-sm text-text-muted">
        Kayıt Microsoft 365 hesabınızla yapılır; ayrı bir kullanıcı adı ya da parola oluşturmazsınız. Kaydı yapan kişi
        kuruluşun ilk Sigwide yöneticisi olur.
      </p>

      <div className="mt-6">
        <SignupSteps current={1} />
      </div>

      <div className="mt-6">
        {entraConfigured() ? (
          <MicrosoftButton href="/api/auth/signin">Microsoft ile kaydolun</MicrosoftButton>
        ) : (
          <NotConfigured missing={[...missingEntraSettings(), ...(dbConfigured() ? [] : ["DATABASE_URL"])]} />
        )}
      </div>

      <ul className="mt-6 space-y-2 text-sm text-text-muted">
        {needs.map((n) => (
          <li key={n} className="flex gap-2">
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            {n}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-xs text-text-muted">
        Kaydolarak <a href="/terms" className="underline hover:text-text">Kullanım koşullarını</a> kuruluşunuz adına kabul
        etmiş olursunuz. Verilerin nasıl işlendiği <a href="/privacy" className="underline hover:text-text">Gizlilik politikasında</a>{" "}
        anlatılır.
      </p>

      <div className="mt-8 border-t border-border pt-6 text-sm">
        <p className="text-text-muted">Kuruluşunuz zaten kayıtlı mı?</p>
        <a href="/signin" className="mt-1 inline-block font-semibold text-accent hover:underline">
          Giriş yapın →
        </a>
      </div>
    </AuthShell>
  );
}
