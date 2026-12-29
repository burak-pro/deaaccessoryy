const SHOPIER_PRODUCTS_URL = "https://api.shopier.com/v1/products?limit=50&page=1";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      error: "Yalnızca GET istekleri desteklenmektedir."
    });
  }

  const token = (process.env.SHOPIER_TOKEN || "").trim();
  if (!token) {
    return res.status(500).json({
      error: "SHOPIER_TOKEN ortam değişkeni tanımlı değil. Vercel Environment Variables ayarından ekleyin."
    });
  }

  try {
    const response = await fetch(SHOPIER_PRODUCTS_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      const detay = await response.text();
      return res.status(response.status).json({
        error: "Shopier API isteği başarısız oldu.",
        status: response.status,
        detay
      });
    }

    const data = await response.json();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate");
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({
      error: "Shopier API bağlantısı sırasında bir ağ hatası oluştu.",
      detay: err?.message || String(err)
    });
  }
}
