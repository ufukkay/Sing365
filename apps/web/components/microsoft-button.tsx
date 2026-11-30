import { MicrosoftLogo } from "./brand";

/** "Sign in with Microsoft" button styled per the Microsoft identity platform branding guidelines. */
export function MicrosoftButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="flex h-11 w-full items-center justify-center gap-3 rounded-md border border-[#8c8c8c] bg-white px-4 text-[15px] font-semibold text-[#5e5e5e] shadow-sm transition-colors hover:bg-[#f3f3f3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <MicrosoftLogo />
      {children}
    </a>
  );
}

/** Shown instead of the button when the server has no Entra settings (local development). */
export function NotConfigured({ missing }: { missing: string[] }) {
  return (
    <div className="rounded-md border border-border bg-surface p-4 text-sm text-text-muted">
      <p>Giriş henüz yapılandırılmadı.</p>
      {process.env.NODE_ENV !== "production" && (
        <>
          <p className="mt-2">Eksik ayarlar: {missing.join(", ")}.</p>
          <p className="mt-2">
            Bu değerler <code className="font-mono">apps/web/.env.local</code> dosyasında olmalı. Windows Not Defteri dosyayı{" "}
            <code className="font-mono">.env.local.txt</code> olarak kaydedebilir; adı kontrol edin ve değişiklikten sonra{" "}
            <code className="font-mono">pnpm dev</code> komutunu yeniden başlatın.
          </p>
        </>
      )}
    </div>
  );
}

/** Numbered steps of the sign-up journey; `current` is 1-based. */
export function SignupSteps({ current }: { current: number }) {
  const steps = ["Microsoft hesabınızla kaydolun", "Yönetici izni verin", "İlk imzanızı oluşturun"];
  return (
    <ol className="space-y-3">
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "now" : "next";
        return (
          <li key={label} className="flex items-center gap-3 text-sm">
            <span
              className={
                state === "next"
                  ? "grid size-7 shrink-0 place-items-center rounded-full border border-border text-xs font-semibold text-text-muted"
                  : "grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-on-accent"
              }
            >
              {state === "done" ? "✓" : n}
            </span>
            <span className={state === "now" ? "font-semibold" : "text-text-muted"}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
