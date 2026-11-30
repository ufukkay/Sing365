import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { SignupSteps } from "@/components/microsoft-button";
import { Button } from "@/components/ui";
import { readSession } from "@/lib/session";

export const metadata = { title: "Kuruluşunuzu bağlayın" };

const errors: Record<string, string> = {
  consent_denied: "İzin verilmedi. Bu adımı bir Microsoft 365 genel yöneticisinin yapması gerekir.",
  state: "Oturum süresi doldu, lütfen tekrar deneyin.",
  tenant_mismatch: "İzin, giriş yaptığınız kuruluş için verilmedi.",
  no_database: "Sunucu yapılandırması eksik (veritabanı).",
  consent_not_found: "Microsoft henüz izni onaylamadı. Bir dakika bekleyip tekrar deneyin.",
  not_admin: "Bu kuruluş zaten Sigwide'a bağlı. Panele erişim için mevcut bir yöneticinin sizi eklemesi gerekir.",
};

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await readSession();
  if (!session) redirect("/signup");
  if (session.tenantId) redirect("/");
  const { error } = await searchParams;
  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight">Kuruluşunuz için izin verin</h1>
      <p className="mt-2 text-sm text-text-muted">
        Kuruluşunuz henüz Sigwide'a kayıtlı değil. Sigwide'ın imzalardaki ad, unvan, departman ve telefon bilgilerini
        dizininizden okuyabilmesi için bir Microsoft 365 yöneticisinin kuruluş adına bir kez izin vermesi gerekir.
      </p>

      <div className="mt-6">
        <SignupSteps current={2} />
      </div>

      <div className="mt-6 rounded-lg border border-border bg-surface-raised p-4 text-sm">
        <p className="font-semibold">Sigwide'ın istediği izinler</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-text-muted">
          <li>Kullanıcı profillerini okuma (yalnızca okuma)</li>
          <li>Grup üyeliklerini okuma (kurallar için)</li>
          <li>E-posta içeriğine ve posta kutularına erişim yok</li>
        </ul>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger">
          {errors[error] ?? "Bağlantı tamamlanamadı."}
        </p>
      )}
      <form action="/api/consent/start" method="post" className="mt-6">
        <Button type="submit" size="lg" className="w-full">
          Yönetici olarak izin ver
        </Button>
      </form>
      <p className="mt-3 text-xs text-text-muted">
        Yönetici değil misiniz? Kuruluşunuzun Microsoft 365 yöneticisinden kayıt sayfasından (/signup) kaydı tamamlamasını isteyin.
      </p>
      <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs text-text-muted">
        <span className="truncate">Giriş yapan: {session.email}</span>
        <form action="/api/auth/signout" method="post" className="shrink-0">
          <button type="submit" className="font-semibold text-accent hover:underline">Başka hesapla giriş</button>
        </form>
      </div>
    </AuthShell>
  );
}
