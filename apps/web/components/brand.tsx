import { cx } from "./ui";

/** The Sigwide mark: a rounded tile with a signature stroke. Original artwork, inline SVG. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cx("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" fill="var(--s365-color-accent)" />
      <path
        d="M7 20.5c2.2-5.6 4.6-9.5 6.4-9.5 2.4 0-2.9 11 .2 11 2.3 0 3.4-6.2 5.4-6.2 1.6 0 .6 4.2 2.2 4.2 1 0 2-1.1 3.8-2.6"
        fill="none"
        stroke="var(--s365-color-on-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandName({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-bold tracking-tight", className)}>
      <BrandMark />
      Sigwide
    </span>
  );
}

/** The four-square Microsoft logo, as the Microsoft identity platform branding guidelines ask for on sign-in buttons. */
export function MicrosoftLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 21 21" aria-hidden className={cx("size-[21px] shrink-0", className)}>
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

export const SUPPORT_EMAIL = "destek@sigwide.online";

/** Links every public page shows at the bottom: needed for the Microsoft Entra app gallery listing too. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Yasal" className={cx("flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted", className)}>
      <a href="/privacy" className="hover:text-text hover:underline">Gizlilik</a>
      <a href="/terms" className="hover:text-text hover:underline">Kullanım koşulları</a>
      <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-text hover:underline">Destek</a>
    </nav>
  );
}
