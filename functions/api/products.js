const SHOPIER_PRODUCTS_URL = "https://api.shopier.com/v1/products?limit=50&page=1";

/**
 * Cloudflare Pages Functions adaptörü (`/api/products`).
 * Vercel'deki `api/products.js` ile aynı sözleşmeyi uygular.
 */
export async function onRequest(context) {
  if (context.request.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Yalnızca GET istekleri desteklenmektedir." }),
      {
        status: 405,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          Allow: "GET"
        }
      }
    );
  }

  const token = (context?.env?.SHOPIER_TOKEN || "").trim();
  if (!token) {
    return new Response(
      JSON.stringify({
        error: "SHOPIER_TOKEN ortam değişkeni tanımlı değil. Cloudflare Pages Environment Variables ayarından ekleyin."
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      }
    );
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
      return new Response(
        JSON.stringify({
          error: "Shopier API isteği başarısız oldu.",
          status: response.status,
          detay
        }),
        {
          status: response.status,
          headers: { "Content-Type": "application/json; charset=utf-8" }
        }
      );
    }

    const data = await response.json();
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "s-maxage=300, stale-while-revalidate"
      }
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: "Shopier API bağlantısı sırasında bir ağ hatası oluştu.",
        detay: err?.message || String(err)
      }),
      {
        status: 502,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      }
    );
  }
}
