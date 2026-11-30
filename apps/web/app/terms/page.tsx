import { SUPPORT_EMAIL } from "@/components/brand";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Kullanım koşulları" };

export default function Terms() {
  return (
    <LegalPage title="Kullanım koşulları" updated="30 Kasım 2026">
      <p>
        Bu koşullar Sigwide hizmetinin kullanımını düzenler. Hizmete Microsoft hesabınızla giriş yaparak bu koşulları
        kuruluşunuz adına kabul etmiş olursunuz.
      </p>

      <h2>Hizmet</h2>
      <p>
        Sigwide, Microsoft 365 kullanan kuruluşların e-posta imzalarını tasarlamasını, çalışan bilgileriyle doldurmasını ve
        giden postalara sunucu tarafında eklemesini sağlar. Hizmetin çalışması için kuruluşun Microsoft 365 yöneticisinin
        gerekli izinleri vermesi ve Exchange Online ayarlarını yapması gerekir.
      </p>

      <h2>Kuruluşun sorumlulukları</h2>
      <ul>
        <li>Panele yalnızca yetkili kişilerin erişmesini sağlamak.</li>
        <li>İmzalarda kullanılan logo, metin ve görsellerin kullanım hakkına sahip olmak.</li>
        <li>Çalışan verilerinin işlenmesi için gereken yasal dayanağı ve aydınlatmayı sağlamak.</li>
        <li>Hizmeti yasa dışı ya da istenmeyen toplu posta göndermek için kullanmamak.</li>
      </ul>

      <h2>Kesinti ve geri alma</h2>
      <p>
        Hizmeti kesintisiz sunmak için çalışırız. Bir sorun olduğunda kuruluşunuz Exchange Online'daki Sigwide kuralını
        kapatarak postaların imzasız ama kesintisiz gitmesini sağlayabilir.
      </p>

      <h2>Veriler</h2>
      <p>
        Verilerin nasıl işlendiği <a className="text-accent underline" href="/privacy">Gizlilik politikası</a> sayfasında
        açıklanmıştır. Kuruluşa ait veriler kuruluşa aittir.
      </p>

      <h2>Sorumluluğun sınırı</h2>
      <p>
        Hizmet "olduğu gibi" sunulur. Yasaların izin verdiği ölçüde, dolaylı zararlardan sorumlu değiliz.
      </p>

      <h2>Değişiklikler ve iletişim</h2>
      <p>
        Bu koşullar değişebilir; önemli değişiklikleri panelde duyururuz. Sorularınız için{" "}
        <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </LegalPage>
  );
}
