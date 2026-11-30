import { redirect } from "next/navigation";

/** The Exchange setup moved into Ayarlar; old links and bookmarks still land there. */
export default function ExchangePage() {
  redirect("/settings#exchange");
}
