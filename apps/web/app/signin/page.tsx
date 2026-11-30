import { Building2, MailCheck, ShieldCheck, Smartphone } from "lucide-react";
import { BrandName, LegalLinks, MicrosoftLogo } from "@/components/brand";
import { dbConfigured, entraConfigured, missingEntraSettings } from "@/lib/env";

export const metadata = { title: "Giriş" };

const errors: Record<string, string> = {
  denied: "Giriş iptal edildi.",
  state: "Oturum süresi doldu, lütfen tekrar deneyin.",
  token: "Microsoft'tan gelen yanıt doğrulanamadı.",
  not_admin: "Bu kuruluşta Sigwide yöneticisi değilsiniz. Kuruluşunuzdaki Sigwide sahibinden sizi eklemesini isteyin.",
};

const points = [
  { icon: Smartphone, title: "Her cihazda aynı imza", body: "Outlook, telefon, tablet: imza gönderim sırasında sunucuda eklenir." },
  { icon: Building2, title: "Bilgiler Entra ID'den gelir", body: "Ad, unvan, departman ve telefon dizininizden otomatik güncellenir." },
  { icon: ShieldCheck, title: "Postanız saklanmaz", body: "İmza eklenir, posta hemen yoluna devam eder. Diskte kopya tutulmaz." },
];

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen bg-bg lg:grid-cols-[1.1fr_1fr]">
      {/* Product side: what Sigwide does, with a sample signature. Hidden on small screens. */}
      <section
        aria-label="Sigwide hakkında"
        className="relative hidden overflow-hidden bg-[#0f766e] px-12 py-12 text-white lg:flex lg:flex-col"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 size-[24rem] rounded-full bg-black/10"
        />
        <BrandName className="relative text-xl [&_path]:stroke-white [&_rect]:fill-white/15" />
        <div className="relative my-auto max-w-lg py-10">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Kuruluşunuzun bütün e-posta imzaları, tek yerden.
          </h2>
          <p className="mt-4 text-base opacity-85">
            Microsoft 365 için merkezi imza yönetimi. Bir kez tasarlayın, herkesin postasına doğru bilgiyle eklensin.
          </p>
          <ul className="mt-8 space-y-5">
            {points.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-white/15">
                  <Icon aria-hidden className="size-4.5" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm opacity-80">{body}</span>
                </span>
              </li>
            ))}
          </ul>
          <SampleSignature />
        </div>
        <p className="relative text-xs opacity-70">© {new Date().getFullYear()} Sigwide</p>
      </section>

      {/* Sign-in side */}
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <BrandName className="text-lg lg:hidden" />
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-2xl font-bold tracking-tight">Sigwide'a giriş yapın</h1>
          <p className="mt-2 text-sm text-text-muted">
            Microsoft 365 iş hesabınızla giriş yapın. Ayrı bir parola gerekmez.
          </p>
          {error && (
            <p role="alert" className="mt-5 rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger">
              {errors[error] ?? "Giriş yapılamadı."}
            </p>
          )}
          {entraConfigured() ? (
            <a
              href="/api/auth/signin"
              className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-md border border-[#8c8c8c] bg-white px-4 text-[15px] font-semibold text-[#5e5e5e] shadow-sm transition-colors hover:bg-[#f3f3f3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <MicrosoftLogo />
              Microsoft ile oturum açın
            </a>
          ) : (
            <div className="mt-6 rounded-md border border-border bg-surface p-4 text-sm text-text-muted">
              <p>Giriş henüz yapılandırılmadı.</p>
              {process.env.NODE_ENV !== "production" && (
                <>
                  <p className="mt-2">Eksik ayarlar: {missingEntraSettings().join(", ")}{!dbConfigured() && ", DATABASE_URL"}.</p>
                  <p className="mt-2">
                    Bu değerler <code className="font-mono">apps/web/.env.local</code> dosyasında olmalı. Windows Not Defteri dosyayı{" "}
                    <code className="font-mono">.env.local.txt</code> olarak kaydedebilir; adı kontrol edin ve değişiklikten sonra{" "}
                    <code className="font-mono">pnpm dev</code> komutunu yeniden başlatın.
                  </p>
                </>
              )}
            </div>
          )}

          <div className="mt-8 rounded-lg border border-border bg-surface-raised p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MailCheck aria-hidden className="size-4 text-accent" />
              Kuruluşunuz ilk kez mi kullanıyor?
            </p>
            <p className="mt-1.5 text-sm text-text-muted">
              Aynı düğmeyle başlayın. İlk girişte bir Microsoft 365 yöneticisi, Sigwide'ın dizininizi
              okumasına bir kez izin verir. Posta içeriğine erişim istenmez.
            </p>
          </div>
        </div>
        <LegalLinks className="mx-auto justify-center" />
      </section>
    </main>
  );
}

/** A small, fictional signature so first-time visitors see what they get. */
function SampleSignature() {
  return (
    <figure aria-label="Örnek imza" className="mt-10 rounded-xl bg-white p-5 text-[#1e293b] shadow-xl">
      <div className="flex items-center gap-4">
        <div className="grid size-12 place-items-center rounded-lg bg-[#0f766e] text-lg font-bold text-white">ÖŞ</div>
        <div className="min-w-0 border-l-2 border-[#0f766e] pl-4">
          <p className="font-bold">Ayşe Yılmaz</p>
          <p className="text-sm text-[#5b6778]">Satış Müdürü · Örnek Şirket A.Ş.</p>
          <p className="mt-1 text-xs text-[#5b6778]">T: +90 212 000 00 00 · ayse.yilmaz@ornekfirma.com</p>
        </div>
      </div>
    </figure>
  );
}
