# deaaccessoryy — Web Sitesi

**VİP, Çelik, Tasarım Ürünler** için hazırlanmış, mobil uyumlu ve **Shopier REST API** proxy entegrasyonlu mağaza vitrini.

## Öne Çıkan Özellikler

- **Vercel Shopier API Proxy (`api/products.js`):** ES Module formatında (`export default async function handler(req, res)`) yalnızca `GET` isteklerini kabul eder (diğer metodlarda `405`). `process.env.SHOPIER_TOKEN` değerini `.trim()` ile okur; tanımlı değilse `500`, Shopier hatasında ham yanıt metni (`detay`) ve HTTP durum kodunu döndürür. Başarılı yanıtlarda `Cache-Control: s-maxage=300, stale-while-revalidate` başlığı ekler.
- **Cloudflare Pages Uyumu (`functions/api/products.js`):** Aynı sözleşmeyi (`SHOPIER_TOKEN`, `GET`-only `405`, `detay`, `Cache-Control`) Cloudflare Pages ortamında da sağlar.
- **Güvenli Frontend & Yedek Katalog (`app.js`):** Tarayıcı doğrudan Shopier’e değil, kendi `/api/products` uç noktamıza `fetch('/api/products')` ile bağlanır. API yanıtındaki başlık, fiyat, görsel ve satın alma/ürün linklerini **Takılarımız** kartlarına eşler; API’den veri gelmezse veya hata dönerse yerleşik yedek katalog bozulmadan görünmeye devam eder.
- **Günün AI Seçkisi & Stil Kombinleri:** Stoktaki farklı kategorilerden her gece `00:00`’da (TSİ) yenilenen uyumlu 3 kombin seti, editoryal stil hikayesi, 24 saatlik geri sayım sayacı ve **"Kombini Tek Tıkla Sepete Ekle"** özelliği.
- **Akıllı Shopier Ödeme Akışı:** Tek ürünlü sepetlerde doğrudan o ürünün `shopierUrl` ödeme sayfasına yönlendirir; çoklu sepetlerde hızlı ödeme butonları ve kopyalanabilir sipariş özeti penceresi açılır.
- **Instagram Lookbook (`@deaaccessoryy’de Stil`):** Sayfanın alt kısmında `@deaaccessoryy` kombinlerine ve müşteri paylaşımlarına yönlendiren editoryal vitrin.

---

## `SHOPIER_TOKEN` Ortam Değişkeni Nasıl Eklenir?

> **Güvenlik:** `SHOPIER_TOKEN` anahtarını **asla** `app.js`, `index.html` veya Git deposuna yazmayın. Anahtar yalnızca sunucu tarafında (`api/products.js` / `functions/api/products.js`) okunur.

Önce Shopier panelinden iki adımlı doğrulamayı açıp **`Hesap Yönetimi > Kişisel Erişim Anahtarı`** menüsünden erişim anahtarınızı oluşturun.

### Vercel’de Kurulum
1. Projenizi Vercel’e bağlayın (`package.json` içindeki `"type": "module"` sayesinde `api/products.js` otomatik olarak ES Module `/api/products` uç noktasına dönüşür).
2. **`Project Settings → Environment Variables`** ekranına gidin.
3. Key: **`SHOPIER_TOKEN`** — Value: Shopier erişim anahtarınız.
4. `Production`, `Preview` ve `Development` ortamlarını seçip **Save** deyin.
5. **Deployments → Redeploy** ile yeniden yayınlayın.

### Cloudflare Pages’de Kurulum
1. Projenizi Cloudflare Pages’e bağlayın (`functions/api/products.js` otomatik olarak `/api/products` uç noktasına dönüşür).
2. **`Settings → Variables and Secrets`** bölümüne gidin.
3. **Add** → Type olarak **Secret / Encrypt** seçin; Name: **`SHOPIER_TOKEN`**, Value: Shopier erişim anahtarınız.
4. Kaydettikten sonra yeniden deploy edin.

---

## Ücretsiz Kargo Ayarını Açıp Kapatma (`FREE_SHIPPING_ENABLED`)

Arayüzdeki ücretsiz kargo çubuğu ve kargo hesabı şu an pasiftir. İleride tek bir değişkenle açabilirsiniz:

1. `app.js` dosyasını açın ve en üstteki `APP_CONFIG` bloğunu düzenleyin:

```js
FREE_SHIPPING_ENABLED: false, // true yaparak aktif hale getirebilirsiniz
FREE_SHIPPING_THRESHOLD: 750, // Ücretsiz kargo alt limiti (TL)
SHIPPING_FEE: 65, // Altındaki sepetler için kargo ücreti (TL)
```

---

## Yerel Önizleme

Node.js (v18+) ile ek paket kurmadan çalıştırabilirsiniz:

```bash
# Token olmadan test (api/products.js 500 döner, site yedek katalogla çalışmaya devam eder)
node dev-server.mjs

# Canlı Shopier API ile yerel test
SHOPIER_TOKEN=sizin_anahtariniz node dev-server.mjs
```

Ardından tarayıcıda `http://127.0.0.1:8090` adresini açabilirsiniz.
