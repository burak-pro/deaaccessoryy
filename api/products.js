// api/products.js
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Sadece GET istekleri desteklenir' });
  }

  try {
    const response = await fetch('https://api.shopier.com/v1/products', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${process.env.dea}`,
        'Accept': 'application/json',
        'User-Agent': 'DeaAccessoryy-Storefront/1.0'
      }
    });

    const rawText = await response.text();

    if (!response.ok) {
      return res.status(response.status).json({
        error: `Shopier API hatası: ${response.status}`,
        detay: rawText
      });
    }

    const data = JSON.parse(rawText);
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
