import { SUPPORT_EMAIL } from "@/components/brand";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Gizlilik politikası" };

export default function Privacy() {
  return (
    <LegalPage title="Gizlilik politikası" updated="30 Kasım 2026">
      <p>
        Sigwide, Microsoft 365 kullanan kuruluşların e-posta imzalarını merkezi olarak yönetmesini sağlayan bir hizmettir. Bu
        sayfa hangi bilgileri neden işlediğimizi, nasıl koruduğumuzu ve haklarınızı açıklar. Hizmeti kullanan kuruluş, kendi
        çalışanlarının verileri için veri sorumlusudur; Sigwide bu verileri kuruluş adına ve onun talimatıyla işler.
      </p>

      <h2>Hangi bilgileri işliyoruz?</h2>
      <ul>
        <li>
          <strong>Dizin bilgileri:</strong> Kuruluşunuzun Microsoft Entra ID dizinindeki çalışanların adı, soyadı, e-posta
          adresi, unvanı, departmanı, şirket adı, telefon numaraları, ofis ve adres bilgileri, hesabın açık olup olmadığı ve
          grup üyelikleri. Bunlar yalnızca imzayı doldurmak ve hangi imzanın kime uygulanacağını belirlemek için kullanılır.
        </li>
        <li>
          <strong>Yönetici bilgileri:</strong> Panele giriş yapan yöneticinin adı, e-posta adresi ve Microsoft hesap
          kimliği.
        </li>
        <li>
          <strong>İmza tasarımları:</strong> Kuruluşunuzun oluşturduğu imza şablonları, kurallar ve yüklediği logolar.
        </li>
      </ul>

      <h2>E-posta içeriği</h2>
      <p>
        Kuruluşunuz sunucu tarafı imzayı açtığında giden postalar imza eklenmesi için Sigwide'dan geçer. Posta yalnızca
        bellekte işlenir, imza eklenir ve hemen Microsoft 365'e geri verilir. Posta içeriği, ekleri, konusu ve alıcı
        adresleri diske yazılmaz ve saklanmaz. Teknik kayıtlarda yalnızca sonuç (imza eklendi ya da atlandı), boyut ve süre
        tutulur.
      </p>

      <h2>Microsoft izinleri</h2>
      <p>
        Sigwide, Microsoft Graph üzerinden yalnızca okuma izni ister: kullanıcı profillerini okuma (User.Read.All) ve grup
        üyeliklerini okuma (GroupMember.Read.All). Sigwide dizininizde hiçbir şeyi değiştirmez, posta kutularına erişmez.
        İzni dilediğiniz zaman Microsoft Entra yönetim merkezinde Kurumsal uygulamalar bölümünden kaldırabilirsiniz.
      </p>

      <h2>Çerezler</h2>
      <p>
        Yalnızca oturumunuzu açık tutmak ve giriş sırasında güvenliği sağlamak için gerekli çerezleri kullanırız. Reklam ya
        da izleme çerezi kullanmayız.
      </p>

      <h2>Saklama ve silme</h2>
      <p>
        Dizin bilgileri her eşitlemede güncellenir; dizinden silinen kişiler Sigwide'dan da silinir. Kuruluşunuz hizmeti
        bıraktığında ve talep ettiğinde, kuruluşa ait bütün veriler 30 gün içinde silinir.
      </p>

      <h2>Güvenlik</h2>
      <p>
        Bağlantılar şifrelidir (TLS). Her kuruluşun verisi veritabanında ayrı tutulur ve başka bir kuruluş tarafından
        görülemez. Panele yalnızca kuruluşun yetkilendirdiği yöneticiler girebilir.
      </p>

      <h2>Haklarınız</h2>
      <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) ve Avrupa Birliği Genel Veri Koruma Tüzüğü (GDPR) kapsamındaki
        haklarınız için öncelikle çalıştığınız kuruluşa başvurun. Bize de{" "}
        <a className="text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> adresinden
        ulaşabilirsiniz.
      </p>
    </LegalPage>
  );
}
