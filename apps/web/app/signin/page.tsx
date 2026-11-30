import { AuthShell } from "@/components/auth-shell";
import { MicrosoftButton, NotConfigured } from "@/components/microsoft-button";
import { dbConfigured, entraConfigured, missingEntraSettings } from "@/lib/env";

export const metadata = { title: "Giriş" };

const errors: Record<string, string> = {
  denied: "Giriş iptal edildi.",
  state: "Oturum süresi doldu, lütfen tekrar deneyin.",
  token: "Microsoft'tan gelen yanıt doğrulanamadı.",
  not_admin: "Bu kuruluşta Sigwide yöneticisi değilsiniz. Kuruluşunuzdaki Sigwide sahibinden sizi eklemesini isteyin.",
};

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight">Tekrar hoş geldiniz</h1>
      <p className="mt-2 text-sm text-text-muted">
        Kuruluşunuz Sigwide'a kayıtlıysa Microsoft 365 iş hesabınızla giriş yapın. Ayrı bir parola gerekmez.
      </p>
      {error && (
        <p role="alert" className="mt-5 rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger">
          {errors[error] ?? "Giriş yapılamadı."}
        </p>
      )}
      <div className="mt-6">
        {entraConfigured() ? (
          <MicrosoftButton href="/api/auth/signin">Microsoft ile oturum açın</MicrosoftButton>
        ) : (
          <NotConfigured missing={[...missingEntraSettings(), ...(dbConfigured() ? [] : ["DATABASE_URL"])]} />
        )}
      </div>
      <div className="mt-8 border-t border-border pt-6 text-sm">
        <p className="text-text-muted">Kuruluşunuz henüz Sigwide kullanmıyor mu?</p>
        <a href="/signup" className="mt-1 inline-block font-semibold text-accent hover:underline">
          Kayıt olun →
        </a>
      </div>
    </AuthShell>
  );
}
