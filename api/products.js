/**
 * deaaccessoryy — Canlı Shopier REST API Serverless Fonksiyonu
 * ------------------------------------------------------------------
 * Hem Vercel Serverless Functions (`api/products.js` → default export)
 * hem de Cloudflare Pages Functions (`functions/api/products.js` → onRequestGet)
 * ile uyumlu çalışır.
 *
 * Gerekli Ortam Değişkenleri:
 * - SHOPIER_PAT        (zorunlu): Shopier Kişisel Erişim Anahtarı (yalnızca sunucuda okunur!)
 * - SHOPIER_SHOP_SLUG  (opsiyonel): Varsayılan "deaaccessoryy"
 */

const SHOPIER_API_BASE = "https://api.shopier.com/v1";
const DEFAULT_SHOP_SLUG = "deaaccessoryy";
const PAGE_LIMIT = 50;
const MAX_PAGES = 5;
const REQUEST_TIMEOUT_MS = 10000;
const CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=600";

function stripHtml(input) {
  return String(input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function toNumber(val, fallback = 0) {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^\d.,-]/g, "").replace(",", ".");
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function detectTier(raw) {
  const text = `${raw.title || ""} ${raw.description || ""} ${(raw.tags || []).join(" ")}`.toLocaleUpperCase("tr-TR");
  if (text.includes("VİP") || text.includes("VIP")) return "VİP";
  if (text.includes("ÇELİK") || text.includes("CELIK") || text.includes("316L")) return "ÇELİK";
  return "TASARIM";
}

function detectMaterial(raw, tier) {
  const text = stripHtml(`${raw.title || ""} ${raw.description || ""}`).toLocaleLowerCase("tr-TR");
  if (text.includes("316l") || (text.includes("çelik") && text.includes("gold"))) {
    return "316L Çelik · Gold Kaplama";
  }
  if (text.includes("316l") || text.includes("çelik") || text.includes("paslanmaz")) {
    return "316L Paslanmaz Çelik";
  }
  if (text.includes("inci")) return "İnci Detay · Tasarım";
  if (text.includes("sedef")) return "Sedef Taş · VİP Seri";
  if (text.includes("boncuk")) return "El Dizimi Boncuk";
  if (text.includes("asetat") || text.includes("mandal")) return "Asetat & Metal Detay";
  if (tier === "VİP") return "VİP Özel Seri Kaplama";
  return "Tasarım Aksesuar";
}

function detectFinishes(raw) {
  const text = stripHtml(
    `${raw.title || ""} ${raw.description || ""} ${JSON.stringify(raw.variations || [])}`
  ).toLocaleLowerCase("tr-TR");

  const finishes = [];
  const finishLabels = {};

  const push = (key, label) => {
    if (!finishes.includes(key)) {
      finishes.push(key);
      finishLabels[key] = label;
    }
  };

  if (text.includes("gold") || text.includes("altın") || text.includes("sarı")) push("gold", "Gold");
  if (text.includes("silver") || text.includes("gümüş") || text.includes("gumus") || text.includes("rodyum")) push("silver", "Silver");
  if (text.includes("rose")) push("rose", "Rose Gold");
  if (text.includes("renkli") || text.includes("çok renk") || text.includes("boncuk")) push("multi", "Renkli");
  if (text.includes("krem") || text.includes("kemik") || text.includes("leopar") || text.includes("tortoise") || text.includes("kahve")) {
    push("tortoise", "Krem / Kemik");
  }

  if (finishes.length === 0) {
    push("gold", "Standart");
  }
  return { finishes, finishLabels };
}

function extractImages(raw) {
  const urls = [];
  const pushUrl = candidate => {
    if (!candidate) return;
    const u = typeof candidate === "string" ? candidate : candidate.url || candidate.src;
    if (typeof u === "string" && /^https?:\/\//i.test(u) && !urls.includes(u)) {
      urls.push(u);
    }
  };

  if (Array.isArray(raw.media)) {
    const sorted = [...raw.media].sort((a, b) => (a?.placement ?? 99) - (b?.placement ?? 99));
    sorted.forEach(item => {
      if (!item || (item.type && String(item.type).toLowerCase() === "video")) return;
      pushUrl(item);
    });
  }
  if (Array.isArray(raw.images)) raw.images.forEach(pushUrl);
  pushUrl(raw.image);
  pushUrl(raw.imageUrl);
  pushUrl(raw.thumbnail);

  return urls;
}

function extractCategories(raw, categoryMap) {
  const names = [];
  const add = val => {
    if (!val) return;
    const str = String(val).trim();
    if (!str) return;
    // "2 AL 1 ÖDE" kampanya kategorisi site genelinden kaldırıldı
    if (str.toLocaleUpperCase("tr-TR").includes("2 AL 1")) return;
    if (!names.includes(str)) names.push(str);
  };

  if (Array.isArray(raw.categories)) {
    raw.categories.forEach(c => {
      if (typeof c === "string") {
        add(categoryMap.get(c) || c);
      } else if (c && typeof c === "object") {
        add(c.title || c.name || categoryMap.get(String(c.id || "")));
      }
    });
  }
  if (raw.category) {
    if (typeof raw.category === "string") {
      add(categoryMap.get(raw.category) || raw.category);
    } else if (typeof raw.category === "object") {
      add(raw.category.title || raw.category.name || categoryMap.get(String(raw.category.id || "")));
    }
  }
  if (raw.categoryId) {
    add(categoryMap.get(String(raw.categoryId)));
  }

  return names.length > 0 ? names : ["Koleksiyon"];
}

function extractStock(raw) {
  const statusStr = String(raw.stockStatus || raw.status || "").toLocaleLowerCase("tr-TR");
  const explicitlyOut =
    statusStr === "outofstock" ||
    statusStr === "out_of_stock" ||
    statusStr === "soldout" ||
    statusStr === "inactive" ||
    statusStr === "archived" ||
    statusStr === "draft";

  if (raw.stockQuantity !== undefined && raw.stockQuantity !== null && raw.stockQuantity !== "") {
    const qty = Number(raw.stockQuantity);
    if (Number.isFinite(qty)) {
      return {
        stockQuantity: qty,
        inStock: !explicitlyOut && qty > 0
      };
    }
  }

  if (Array.isArray(raw.variations) && raw.variations.length > 0) {
    const qtys = raw.variations
      .map(v => (v && v.stockQuantity !== undefined ? Number(v.stockQuantity) : NaN))
      .filter(Number.isFinite);
    if (qtys.length > 0) {
      const totalQty = qtys.reduce((a, b) => a + b, 0);
      return {
        stockQuantity: totalQty,
        inStock: !explicitlyOut && totalQty > 0
      };
    }
  }

  return {
    stockQuantity: null,
    inStock: !explicitlyOut
  };
}

function extractPrice(raw) {
  if (raw.priceData && typeof raw.priceData === "object") {
    const discounted = toNumber(raw.priceData.discountedPrice, 0);
    const regular = toNumber(raw.priceData.price, 0);
    const effective = raw.priceData.discount && discounted > 0 ? discounted : regular;
    return {
      price: effective,
      compareAtPrice: raw.priceData.discount && discounted > 0 && regular > discounted ? regular : null,
      currency: raw.priceData.currency || "TRY"
    };
  }
  const regular = toNumber(raw.price ?? raw.amount, 0);
  return {
    price: regular,
    compareAtPrice: null,
    currency: raw.currency || "TRY"
  };
}

function normalizeProduct(raw, categoryMap, shopSlug, idx) {
  const id = String(raw.id ?? raw.productId ?? `item-${idx}`);
  const title = stripHtml(raw.title || raw.name || "deaaccessoryy Ürün");
  const description = stripHtml(raw.description || "") || "deaaccessoryy özenle seçilmiş aksesuar tasarımı.";
  const categories = extractCategories(raw, categoryMap);
  const { price, compareAtPrice, currency } = extractPrice(raw);
  const { stockQuantity, inStock } = extractStock(raw);
  const images = extractImages(raw);
  const tier = detectTier(raw);
  const material = detectMaterial(raw, tier);
  const { finishes, finishLabels } = detectFinishes(raw);

  const directUrl =
    (typeof raw.url === "string" && /^https?:\/\//i.test(raw.url) && raw.url) ||
    (typeof raw.permalink === "string" && /^https?:\/\//i.test(raw.permalink) && raw.permalink) ||
    `https://www.shopier.com/${shopSlug}/${encodeURIComponent(id)}`;

  const specs = [];
  if (tier === "ÇELİK") specs.push("Suya Dayanıklı");
  if (tier === "VİP") specs.push("VİP Özel Seri");
  if (stockQuantity !== null && stockQuantity > 0 && stockQuantity <= 5) {
    specs.push(`Son ${stockQuantity} adet`);
  } else if (inStock) {
    specs.push("Stokta Mevcut");
  }
  specs.push("Shopier Güvencesi");

  return {
    id,
    title,
    category: categories[0],
    categories,
    price,
    compareAtPrice,
    currency,
    inStock,
    stockQuantity,
    tier,
    featured: idx + 1,
    material,
    image: images[0] || "assets/hero-main.jpg",
    images,
    finishes,
    finishLabels,
    specs,
    description: description.length > 260 ? `${description.slice(0, 257).trim()}…` : description,
    shopierUrl: directUrl
  };
}

async function fetchShopierJson(path, token, retries = 1) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${SHOPIER_API_BASE}${path}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      },
      signal: controller.signal
    });

    if ((res.status === 429 || res.status === 503) && retries > 0) {
      await new Promise(r => setTimeout(r, 450));
      return fetchShopierJson(path, token, retries - 1);
    }

    if (!res.ok) {
      const err = new Error(`Shopier API HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function unwrapList(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  if (payload && Array.isArray(payload.items)) return payload.items;
  if (payload && Array.isArray(payload.products)) return payload.products;
  return [];
}

function isInactiveProduct(raw) {
  const s = String(raw?.status || "").toLocaleLowerCase("tr-TR");
  return s === "draft" || s === "archived" || s === "deleted" || s === "passive" || raw?.isActive === false;
}

export async function loadShopierCatalog(env = {}) {
  const token = env.SHOPIER_PAT;
  const shopSlug = (env.SHOPIER_SHOP_SLUG || DEFAULT_SHOP_SLUG).trim() || DEFAULT_SHOP_SLUG;

  if (!token) {
    return {
      statusCode: 503,
      body: {
        ok: false,
        configured: false,
        source: "unconfigured",
        error: "SHOPIER_PAT ortam değişkeni sunucuda tanımlı değil. Vercel veya Cloudflare Pages panelinden ekleyin."
      }
    };
  }

  try {
    const categoryMap = new Map();
    try {
      const catPayload = await fetchShopierJson("/categories?limit=100", token, 0);
      unwrapList(catPayload).forEach(cat => {
        if (cat && cat.id !== undefined && (cat.title || cat.name)) {
          categoryMap.set(String(cat.id), String(cat.title || cat.name).trim());
        }
      });
    } catch {
      // Kategori uç noktası opsiyonel; ürünlerin kendi alanları yedek olarak kullanılır.
    }

    const rawProducts = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const payload = await fetchShopierJson(`/products?limit=${PAGE_LIMIT}&page=${page}`, token, 1);
      const batch = unwrapList(payload);
      rawProducts.push(...batch);
      if (batch.length < PAGE_LIMIT) break;
    }

    const activeProducts = rawProducts
      .filter(raw => raw && !isInactiveProduct(raw))
      .map((raw, idx) => normalizeProduct(raw, categoryMap, shopSlug, idx))
      .filter(p => p.price > 0);

    const categorySet = new Set();
    activeProducts.forEach(p => {
      p.categories.forEach(c => {
        if (c) categorySet.add(c);
      });
    });

    const preferredOrder = [
      "Küpe",
      "Kolye",
      "Yüzük",
      "Bileklik",
      "Halhal",
      "Şahmeran",
      "Toka",
      "Boncuk kolye",
      "Kıkırdak küpe"
    ];
    const sortedCategories = Array.from(categorySet).sort((a, b) => {
      const ia = preferredOrder.findIndex(x => x.toLocaleLowerCase("tr-TR") === a.toLocaleLowerCase("tr-TR"));
      const ib = preferredOrder.findIndex(x => x.toLocaleLowerCase("tr-TR") === b.toLocaleLowerCase("tr-TR"));
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, "tr-TR");
    });

    return {
      statusCode: 200,
      body: {
        ok: true,
        configured: true,
        source: "shopier-api",
        updatedAt: new Date().toISOString(),
        shopierStoreUrl: `https://www.shopier.com/${shopSlug}`,
        categories: ["Tümü", ...sortedCategories],
        products: activeProducts
      }
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: {
        ok: false,
        configured: true,
        source: "shopier-error",
        error: "Shopier API'den ürün listesi alınamadı.",
        upstreamStatus: err.status || null
      }
    };
  }
}

/** Vercel Serverless Function handler */
export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const result = await loadShopierCatalog({
    SHOPIER_PAT: typeof process !== "undefined" ? process.env.SHOPIER_PAT : undefined,
    SHOPIER_SHOP_SLUG: typeof process !== "undefined" ? process.env.SHOPIER_SHOP_SLUG : undefined
  });

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    result.statusCode === 200 ? CACHE_HEADER : "no-store"
  );
  return res.status(result.statusCode).json(result.body);
}

/** Cloudflare Pages Function handler (doğrudan veya functions/api/products.js üzerinden) */
export async function onRequestGet(context) {
  const result = await loadShopierCatalog({
    SHOPIER_PAT: context?.env?.SHOPIER_PAT,
    SHOPIER_SHOP_SLUG: context?.env?.SHOPIER_SHOP_SLUG
  });

  return new Response(JSON.stringify(result.body), {
    status: result.statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": result.statusCode === 200 ? CACHE_HEADER : "no-store"
    }
  });
}
