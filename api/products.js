// api/products.js
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Sadece GET istekleri desteklenir' });
  }

  const token = (process.env.SHOPIER_TOKEN || '').trim();
  const browserHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
  };

  // 1. Aşama: Tarayıcı başlıklarıyla Shopier REST API'yi dene
  if (token) {
    try {
      const apiRes = await fetch('https://api.shopier.com/v1/products', {
        method: 'GET',
        headers: {
          ...browserHeaders,
          'Authorization': `Bearer ${token}`
        }
      });

      if (apiRes.ok) {
        const data = await apiRes.json();
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        return res.status(200).json(data);
      }
    } catch (_) {
      // API başarısız olursa 2. aşamaya geç
    }
  }

  // 2. Aşama: API 403 verirse doğrudan herkese açık Shopier vitrininden ürünleri çek
  try {
    const storeRes = await fetch('https://www.shopier.com/deaaccessoryy', {
      method: 'GET',
      headers: {
        ...browserHeaders,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });

    if (!storeRes.ok) {
      return res.status(storeRes.status).json({
        error: `Shopier vitrin sayfası açılamadı: ${storeRes.status}`
      });
    }

    const html = await storeRes.text();

    // Sayfa içindeki gömülü JSON ürün verisini veya ürün kartlarını ayıkla
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (nextDataMatch) {
      const nextData = JSON.parse(nextDataMatch[1]);
      const products =
        nextData?.props?.pageProps?.products ||
        nextData?.props?.pageProps?.initialData?.products ||
        [];

      if (Array.isArray(products) && products.length > 0) {
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        return res.status(200).json(products);
      }
    }

    // HTML kartlarından yedek ayıklama (Link + Başlık + Görsel + Fiyat)
    const itemRegex = /href="(https:\/\/www\.shopier\.com\/deaaccessoryy\/\d+)"[\s\S]*?<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"[\s\S]*?([\d.,]+)\s*(?:TL|₺)/gi;
    const scraped = [];
    const seen = new Set();
    let match;

    while ((match = itemRegex.exec(html)) !== null) {
      const url = match[1];
      if (seen.has(url)) continue;
      seen.add(url);

      const id = url.split('/').pop();
      scraped.push({
        id,
        title: match[3]?.trim() || `Ürün #${id}`,
        priceData: {
          price: match[4].replace(/\./g, '').replace(',', '.'),
          currency: 'TRY'
        },
        media: [{ url: match[2], placement: 1 }],
        url
      });
    }

    if (scraped.length > 0) {
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
      return res.status(200).json(scraped);
    }

    return res.status(502).json({
      error: 'Ürün verisi ayıklanamadı.',
      htmlUzunlugu: html.length
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
