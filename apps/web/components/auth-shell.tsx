import { Building2, ShieldCheck, Smartphone } from "lucide-react";
import { BrandName, LegalLinks } from "./brand";

const points = [
  { icon: Smartphone, title: "Her cihazda aynı imza", body: "Outlook, telefon, tablet: imza gönderim sırasında sunucuda eklenir." },
  { icon: Building2, title: "Bilgiler Entra ID'den gelir", body: "Ad, unvan, departman ve telefon dizininizden otomatik güncellenir." },
  { icon: ShieldCheck, title: "Postanız saklanmaz", body: "İmza eklenir, posta hemen yoluna devam eder. Diskte kopya tutulmaz." },
];

/** Two-column frame for the public sign-in, sign-up and onboarding pages: product story left, form right. */
export function AuthShell({ children }: { children: React.ReactNode }) {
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

      <section className="flex flex-col px-6 py-8 sm:px-12">
        <BrandName className="text-lg lg:hidden" />
        <div className="mx-auto my-auto w-full max-w-sm py-10">{children}</div>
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
