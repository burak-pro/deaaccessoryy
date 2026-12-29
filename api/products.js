// api/products.js
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Sadece GET istekleri desteklenir' });
  }

  const token = (process.env.SHOPIER_TOKEN || '').trim();
  if (!token) {
    return res.status(500).json({ error: 'SHOPIER_TOKEN bulunamadı.' });
  }

  try {
    let allProducts = [];
    let page = 1;
    const maxPages = 10; // Güvenlik sınırı (en fazla 10 sayfa)

    while (page <= maxPages) {
      const url = page === 1
        ? 'https://api.shopier.com/v1/products'
        : `https://api.shopier.com/v1/products?page=${page}`;

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/json'
        }
      });

      const rawText = await response.text();

      if (!response.ok) {
        // İlk sayfada hata varsa doğrudan hatayı döndür, sonraki sayfalarda döngüyü bitir
        if (page === 1) {
          return res.status(response.status).json({
            error: `Shopier API hatası: ${response.status}`,
            detay: rawText
          });
        }
        break;
      }

      const parsed = JSON.parse(rawText);
      const items = Array.isArray(parsed)
        ? parsed
        : (parsed.data || parsed.items || parsed.products || []);

      if (!items.length) break;

      allProducts = allProducts.concat(items);

      // Eğer toplam sayfa bilgisi varsa ve son sayfaya ulaşıldıysa dur
      const totalPages = parsed.meta?.last_page || parsed.pagination?.totalPages || parsed.totalPages;
      if (totalPages && page >= totalPages) break;

      page++;
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    return res.status(200).json(allProducts);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
