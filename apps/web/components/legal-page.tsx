import { BrandName, LegalLinks } from "./brand";

/** Shared frame for public text pages (privacy, terms). Readable width, works signed out. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <a href="/signin" className="text-base text-text">
            <BrandName className="[&_svg]:size-6" />
          </a>
          <span className="flex items-center gap-4 text-sm font-semibold">
            <a href="/signin" className="text-text-muted hover:text-text">Giriş yap</a>
            <a href="/signup" className="rounded-md bg-accent px-3 py-1.5 text-on-accent hover:bg-accent-hover">Kayıt ol</a>
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-text-muted">Son güncelleme: {updated}</p>
        <div className="legal mt-8 space-y-4 text-[15px] leading-7 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </main>
      <footer className="border-t border-border">
        <LegalLinks className="mx-auto max-w-3xl px-6 py-6" />
      </footer>
    </div>
  );
}
