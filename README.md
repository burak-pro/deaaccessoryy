# deaaccessoryy — Web Sitesi

**VİP, Çelik, Tasarım Ürünler** için hazırlanmış, mobil uyumlu ve canlı **Shopier REST API** entegrasyonlu mağaza vitrini.

## Öne Çıkan Özellikler

- **Canlı Shopier REST API (`api/products.js`):** Statik `products.js` kaldırıldı. Ürünler, gerçek fiyatlar, stok durumları, görseller, kategoriler ve doğrudan Shopier ödeme linkleri sunucu taraflı serverless fonksiyon ile çekilir (`Cache-Control: public, s-maxage=300, stale-while-revalidate=600`).
- **Günün AI Seçkisi & Stil Kombinleri:** Stoktaki farklı kategorilerden her gece `00:00`’da (TSİ) yenilenen uyumlu 3 kombin seti, editoryal stil hikayesi, 24 saatlik geri sayım sayacı ve **"Kombini Tek Tıkla Sepete Ekle"** özelliği.
- **Akıllı Shopier Ödeme Akışı:**
  - Sepette **tek ürün** varsa doğrudan o ürünün `shopierUrl` ödeme sayfasına yönlendirir.
  - Sepette **birden fazla ürün** varsa onay penceresi açılır; her ürün için tek tıkla açılan Shopier ödeme butonları, toplam tutar ve kopyalanabilir sipariş özeti sunulur.
- **Instagram Lookbook (`@deaaccessoryy’de Stil`):** Sayfanın alt kısmında `@deaaccessoryy` kombinlerine ve müşteri paylaşımlarına yönlendiren editoryal vitrin.
- **Favoriler, Arama & Filtreleme:** Kategori sekmeleri, anlık arama, sıralama (stoktakiler önce, fiyat, A–Z) ve `localStorage` destekli favoriler.

---

## `SHOPIER_PAT` Ortam Değişkeni Nasıl Eklenir?

> **Güvenlik:** `SHOPIER_PAT` anahtarını **asla** `app.js` içine, `index.html` dosyasına veya Git deposuna yazmayın. Anahtar yalnızca sunucu tarafında (`api/products.js` / `functions/api/products.js`) okunur.

Önce Shopier panelinden iki adımlı doğrulamayı açıp **`Hesap Yönetimi > Kişisel Erişim Anahtarı`** menüsünden PAT anahtarınızı oluşturun.

### Vercel’de Kurulum
1. Projenizi Vercel’e bağlayın (`api/products.js` otomatik olarak `/api/products` uç noktasına dönüşür).
2. **`Project Settings → Environment Variables`** ekranına gidin.
3. Key: `SHOPIER_PAT` — Value: Shopier kişisel erişim anahtarınız. (İsteğe bağlı: `SHOPIER_SHOP_SLUG`, varsayılan: `deaaccessoryy`.)
4. `Production`, `Preview` ve `Development` ortamlarını seçip **Save** deyin.
5. Değişikliğin aktif olması için **Deployments → Redeploy** yapın.

### Cloudflare Pages’de Kurulum
1. Projenizi Cloudflare Pages’e bağlayın (`functions/api/products.js` otomatik olarak `/api/products` uç noktasına dönüşür).
2. **`Settings → Variables and Secrets`** bölümüne gidin.
3. **Add** → Type olarak **Secret / Encrypt** seçin; Name: `SHOPIER_PAT`, Value: Shopier anahtarınız.
4. Kaydettikten sonra yeni bir deployment tetikleyin (Redeploy).

---

## Ücretsiz Kargo Ayarını Açıp Kapatma (`FREE_SHIPPING_ENABLED`)

Arayüzdeki ücretsiz kargo çubuğu ve kargo hesabı şu an pasiftir. İleride tek bir değişkenle açabilirsiniz:

1. `app.js` dosyasını açın.
2. En üstteki `APP_CONFIG` bloğunda aşağıdaki satırı güncelleyin:

```js
FREE_SHIPPING_ENABLED: false, // true yaparak aktif hale getirebilirsiniz
FREE_SHIPPING_THRESHOLD: 750, // Ücretsiz kargo alt limiti (TL)
SHIPPING_FEE: 65, // Altındaki sepetler için kargo ücreti (TL)
```

`false` olduğunda kargo ilerleme çubuğu ve uyarıları gizlenir; sepet ve ödeme penceresinde yalnızca *"Kargo ücreti Shopier ödeme adımında hesaplanır."* notu gösterilir.

---

## Yerel Önizleme

Node.js (v18+) ile ek paket kurmadan çalıştırabilirsiniz:

```bash
# Önizleme modu (SHOPIER_PAT yoksa temsili katalogla UI testi sağlar)
node dev-server.mjs

# Canlı Shopier API ile yerel test
SHOPIER_PAT=sizin_anahtariniz node dev-server.mjs
```

Ardından tarayıcınızda `http://127.0.0.1:8090` adresini açabilirsiniz. Canlı dağıtımda (`Vercel` / `Cloudflare Pages`) `dev-server.mjs` kullanılmaz; doğrudan `api/products.js` üzerinden canlı Shopier verileri çekilir.
