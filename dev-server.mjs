import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadShopierCatalog } from "./api/products.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8090);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8"
};

/**
 * YALNIZCA yerel önizleme sunucusu için kullanılır.
 * SHOPIER_PAT tanımlı olduğunda gerçek api/products.js çağrılır.
 * Canlı dağıtımda (Vercel / Cloudflare Pages) bu dosya kullanılmaz.
 */
const LOCAL_PREVIEW_CATEGORIES = [
  "Tümü",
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

const LOCAL_PREVIEW_PRODUCTS = [
  {
    id: "41244546",
    title: "Shell Burgu Halka Küpe",
    category: "Küpe",
    categories: ["Küpe"],
    price: 340,
    currency: "TRY",
    inStock: true,
    stockQuantity: 9,
    tier: "VİP",
    featured: 1,
    material: "316L Çelik · 18K Gold Kaplama",
    image: "assets/prod-kupe-shell.jpg",
    images: ["assets/prod-kupe-shell.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Kararmaya Dayanıklı", "Hafif Ağırlık", "Klips Kilit"],
    description: "Doğal burgu formuyla günlük kombini tek dokunuşla yükselten VİP halka küpe. Kulakta ağırlık yapmayan dengeli yapıdadır.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/41244546"
  },
  {
    id: "42283447",
    title: "Sculpt Form VİP Yüzük",
    category: "Yüzük",
    categories: ["Yüzük"],
    price: 390,
    currency: "TRY",
    inStock: true,
    stockQuantity: 6,
    tier: "VİP",
    featured: 2,
    material: "VİP Gold Kaplama Çelik",
    image: "assets/prod-yuzuk-sculpt.jpg",
    images: ["assets/prod-yuzuk-sculpt.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold" },
    specs: ["Ayarlanabilir Form", "Parlak Yüzey", "Antialerjik"],
    description: "Yumuşak kıvrımlı modern silüetiyle tek başına ya da ince yüzüklerle üst üste kullanılmaya uygun VİP yüzük tasarımı.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/42283447"
  },
  {
    id: "47399117",
    title: "Lotus Madalyon İkili Kolye",
    category: "Kolye",
    categories: ["Kolye"],
    price: 460,
    currency: "TRY",
    inStock: true,
    stockQuantity: 4,
    tier: "ÇELİK",
    featured: 3,
    material: "316L Paslanmaz Çelik",
    image: "assets/prod-kolye-lotus.jpg",
    images: ["assets/prod-kolye-lotus.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold" },
    specs: ["Suya Dayanıklı", "Ayarlı Uzatma", "İkili Zincir"],
    description: "Ataş zincir ve dokulu lotus madalyonun kusursuz uyumu. Beyaz gömlekten triko elbiseye kadar zahmetsiz bir katman etkisi yaratır.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/47399117"
  },
  {
    id: "42283423",
    title: "Nova Kalın Halka Küpe",
    category: "Küpe",
    categories: ["Küpe"],
    price: 290,
    currency: "TRY",
    inStock: true,
    stockQuantity: 12,
    tier: "ÇELİK",
    featured: 4,
    material: "316L Paslanmaz Çelik",
    image: "assets/prod-kupe-nova.jpg",
    images: ["assets/prod-kupe-nova.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Suya Dayanıklı", "Klasik Form", "Nikel İçermez"],
    description: "Her takı kutusunun vazgeçilmezi olan pürüzsüz bombeli halka küpe. Gold ve gümüş ton seçenekleriyle.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/42283423"
  },
  {
    id: "46316061",
    title: "Aura Zirkon VİP Yüzük",
    category: "Yüzük",
    categories: ["Yüzük"],
    price: 440,
    currency: "TRY",
    inStock: true,
    stockQuantity: 5,
    tier: "VİP",
    featured: 5,
    material: "VİP Seri · Zirkon Taşlı",
    image: "assets/prod-yuzuk-aura.jpg",
    images: ["assets/prod-yuzuk-aura.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Işıltılı Zirkon", "Özel Seri", "Hediye Kutusuna Uygun"],
    description: "Özel günlerde ve akşam davetlerinde zarif bir odak noktası oluşturan taşlı VİP yüzük modeli.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/46316061"
  },
  {
    id: "38817655",
    title: "Chain Stack Çelik Bileklik",
    category: "Bileklik",
    categories: ["Bileklik"],
    price: 380,
    currency: "TRY",
    inStock: true,
    stockQuantity: 7,
    tier: "ÇELİK",
    featured: 6,
    material: "316L Paslanmaz Çelik",
    image: "assets/prod-bileklik-stack.jpg",
    images: ["assets/prod-bileklik-stack.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Saat Yanına Uygun", "Ayarlanabilir Boy", "Kararmaz"],
    description: "Farklı zincir dokularıyla saat kombini yapmayı sevenler için sade ama karakterli çelik bileklik.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/38817655"
  },
  {
    id: "41244534",
    title: "Sedef Daire Kolye & Küpe",
    category: "Kolye",
    categories: ["Kolye"],
    price: 540,
    currency: "TRY",
    inStock: true,
    stockQuantity: 3,
    tier: "VİP",
    featured: 7,
    material: "Sedef Taş · VİP Kaplama",
    image: "assets/prod-kolye-sedef.jpg",
    images: ["assets/prod-kolye-sedef.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold" },
    specs: ["Doğal Sedef Doku", "Uyumlu Set", "Zarif Işıltı"],
    description: "Doğal sedef yansımasını altın çerçeveyle buluşturan uyumlu kolye ve küpe ikilisi.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/41244534"
  },
  {
    id: "37310716",
    title: "Barok İnci Mini Halka",
    category: "Küpe",
    categories: ["Küpe"],
    price: 310,
    currency: "TRY",
    inStock: true,
    stockQuantity: 8,
    tier: "TASARIM",
    featured: 8,
    material: "İnci Detay · Çelik Gövde",
    image: "assets/prod-kupe-pearl.jpg",
    images: ["assets/prod-kupe-pearl.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold" },
    specs: ["Barok İnci", "Günlük Kullanım", "Hafif Yapı"],
    description: "Mini altın halkadan sarkan organik barok inci detayıyla romantik ve modern bir duruş.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/37310716"
  },
  {
    id: "37310681",
    title: "Lina İnce Şahmeran",
    category: "Şahmeran",
    categories: ["Şahmeran"],
    price: 295,
    currency: "TRY",
    inStock: true,
    stockQuantity: 6,
    tier: "TASARIM",
    featured: 9,
    material: "316L Çelik İnce Zincir",
    image: "assets/prod-sahmeran-lina.jpg",
    images: ["assets/prod-sahmeran-lina.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Ayarlı Halka", "Tüy Gibi Hafif", "Minimal Tasarım"],
    description: "El üstünde zarifçe uzanan ince zincir şahmeran. Tekli ya da ince bilekliklerle birlikte kullanılabilir.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy/37310681"
  },
  {
    id: "preview-toka-01",
    title: "Ivory Mandal Toka Seti",
    category: "Toka",
    categories: ["Toka"],
    price: 220,
    currency: "TRY",
    inStock: true,
    stockQuantity: 11,
    tier: "TASARIM",
    featured: 10,
    material: "Mat Asetat & Gold Metal",
    image: "assets/prod-toka-ivory.jpg",
    images: ["assets/prod-toka-ivory.jpg"],
    finishes: ["tortoise", "gold"],
    finishLabels: { tortoise: "Krem / Kemik", gold: "Gold" },
    specs: ["Güçlü Yay", "Saçı Yıpratmaz", "Günlük Kullanım"],
    description: "Sade saç toplamalara anında şıklık katan krem tonlu mandal toka ve gold detaylı saç iğnesi seti.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-boncuk-01",
    title: "Renkli Cam Boncuk Kolye",
    category: "Boncuk kolye",
    categories: ["Boncuk kolye"],
    price: 250,
    currency: "TRY",
    inStock: true,
    stockQuantity: 5,
    tier: "TASARIM",
    featured: 11,
    material: "El Dizimi Cam Boncuk",
    image: "assets/prod-boncuk-color.jpg",
    images: ["assets/prod-boncuk-color.jpg"],
    finishes: ["multi"],
    finishLabels: { multi: "Çok Renkli" },
    specs: ["Uzatma Zincirli", "Canlı Tonlar", "El İşçiliği"],
    description: "Beyaz tişört ve yazlık keten elbiselere neşe katan çok renkli ince cam boncuk choker kolye.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-kikirdak-01",
    title: "Twin Kıkırdak Halka Set",
    category: "Kıkırdak küpe",
    categories: ["Kıkırdak küpe"],
    price: 240,
    currency: "TRY",
    inStock: true,
    stockQuantity: 10,
    tier: "ÇELİK",
    featured: 12,
    material: "316L Çelik · Hipoalerjenik",
    image: "assets/prod-kikirdak-twin.jpg",
    images: ["assets/prod-kikirdak-twin.jpg"],
    finishes: ["gold", "silver", "rose"],
    finishLabels: { gold: "Gold", silver: "Silver", rose: "Rose" },
    specs: ["Çoklu Delik Uyumu", "Hafif Yapı", "Kararmaz"],
    description: "Kulağı kademeli saran iki farklı boyda minimal halka küpe seti. Gün boyu konforlu kullanım sağlar.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-halhal-01",
    title: "Dainty Zincir Halhal",
    category: "Halhal",
    categories: ["Halhal"],
    price: 230,
    currency: "TRY",
    inStock: true,
    stockQuantity: 8,
    tier: "ÇELİK",
    featured: 13,
    material: "316L Paslanmaz Çelik",
    image: "assets/prod-halhal-dainty.jpg",
    images: ["assets/prod-halhal-dainty.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Deniz & Havuz Uygun", "Ayarlı Boy", "Minimal"],
    description: "Sıcak günlerin ve tatil kombinlerinin zarif tamamlayıcısı ince çelik zincir halhal.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-bileklik-02",
    title: "Vela Kelepçe Bileklik",
    category: "Bileklik",
    categories: ["Bileklik"],
    price: 490,
    currency: "TRY",
    inStock: true,
    stockQuantity: 4,
    tier: "VİP",
    featured: 14,
    material: "VİP Çelik Kelepçe",
    image: "assets/prod-bileklik-vela.jpg",
    images: ["assets/prod-bileklik-vela.jpg"],
    finishes: ["gold", "rose", "silver"],
    finishLabels: { gold: "Gold", rose: "Rose Gold", silver: "Silver" },
    specs: ["Menteşeli Kilit", "Çift Çember Detay", "VİP Seri"],
    description: "İkili kesişen halkası ve ince taş hattıyla hem ofis hem davet stiline uyum sağlayan kelepçe bileklik.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-kolye-03",
    title: "Sienna Damla Taşlı Kolye",
    category: "Kolye",
    categories: ["Kolye"],
    price: 360,
    currency: "TRY",
    inStock: true,
    stockQuantity: 5,
    tier: "VİP",
    featured: 15,
    material: "Çelik Zincir · Renkli Taş",
    image: "assets/prod-kolye-ruby.jpg",
    images: ["assets/prod-kolye-ruby.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold / Yakut" },
    specs: ["Kalın Zincir", "Faset Kesim Taş", "Zarif Işıltı"],
    description: "Güçlü altın zincir ile derin bordo-kırmızı damla taşın dikkat çekici kontrastı.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-yuzuk-03",
    title: "Vera Minimal Çelik Yüzük",
    category: "Yüzük",
    categories: ["Yüzük"],
    price: 210,
    currency: "TRY",
    inStock: true,
    stockQuantity: 14,
    tier: "ÇELİK",
    featured: 16,
    material: "316L Paslanmaz Çelik",
    image: "assets/prod-yuzuk-vera.jpg",
    images: ["assets/prod-yuzuk-vera.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Kararmaz", "Kombinlik", "Günlük Seri"],
    description: "İnce dokulu sade yüzeyiyle çoklu yüzük kombinlerinin en kullanışlı temel parçası.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-kupe-04",
    title: "Solis Kalp Formlu Küpe",
    category: "Küpe",
    categories: ["Küpe"],
    price: 350,
    currency: "TRY",
    inStock: true,
    stockQuantity: 2,
    tier: "VİP",
    featured: 17,
    material: "Dokulu Gold Kaplama Çelik",
    image: "assets/prod-kupe-heart.jpg",
    images: ["assets/prod-kupe-heart.jpg"],
    finishes: ["gold"],
    finishLabels: { gold: "Gold" },
    specs: ["Işın Dokulu Yüzey", "Statement Boy", "Son 2 adet"],
    description: "Güneş ışınlarını andıran dokulu kalp formuyla yüzü aydınlatan ikonik tasarım küpe.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-toka-02",
    title: "Sedef Saç Tokası",
    category: "Toka",
    categories: ["Toka"],
    price: 195,
    currency: "TRY",
    inStock: true,
    stockQuantity: 7,
    tier: "TASARIM",
    featured: 18,
    material: "Sedef Efektli Asetat",
    image: "assets/prod-toka-sedef.jpg",
    images: ["assets/prod-toka-sedef.jpg"],
    finishes: ["gold", "tortoise"],
    finishLabels: { gold: "Gold Detay", tortoise: "Sedef Krem" },
    specs: ["Kaymayan Tutuş", "Zarif Form", "Günlük Şıklık"],
    description: "Yarım toplama ve ense topuzları için zarif inci dokunuşlu krem sedef saç tokası.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  },
  {
    id: "preview-kikirdak-02",
    title: "Orbit Kalın Kıkırdak Küpe",
    category: "Kıkırdak küpe",
    categories: ["Kıkırdak küpe"],
    price: 260,
    currency: "TRY",
    inStock: true,
    stockQuantity: 9,
    tier: "ÇELİK",
    featured: 19,
    material: "316L Çelik · Çift Ton",
    image: "assets/prod-kikirdak-orbit.jpg",
    images: ["assets/prod-kikirdak-orbit.jpg"],
    finishes: ["gold", "silver"],
    finishLabels: { gold: "Gold", silver: "Silver" },
    specs: ["Modern Oval Form", "Suya Dayanıklı", "Rahat Kilit"],
    description: "Gold ve gümüş tonlarını karıştırmayı sevenler için parlak oval kıkırdak ve kulak memesi küpesi.",
    shopierUrl: "https://www.shopier.com/deaaccessoryy"
  }
];

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === "/api/products") {
    if (process.env.SHOPIER_PAT) {
      const result = await loadShopierCatalog({
        SHOPIER_PAT: process.env.SHOPIER_PAT,
        SHOPIER_SHOP_SLUG: process.env.SHOPIER_SHOP_SLUG
      });
      res.writeHead(result.statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": result.statusCode === 200 ? "public, s-maxage=300, stale-while-revalidate=600" : "no-store"
      });
      res.end(JSON.stringify(result.body));
      return;
    }

    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(
      JSON.stringify({
        ok: true,
        configured: false,
        source: "preview",
        updatedAt: new Date().toISOString(),
        shopierStoreUrl: "https://www.shopier.com/deaaccessoryy",
        categories: LOCAL_PREVIEW_CATEGORIES,
        products: LOCAL_PREVIEW_PRODUCTS
      })
    );
    return;
  }

  let filePath = pathname === "/" ? "/index.html" : pathname;
  const resolved = path.normalize(path.join(__dirname, filePath));
  if (
    !resolved.startsWith(__dirname) ||
    resolved.includes(`${path.sep}api${path.sep}`) ||
    resolved.includes(`${path.sep}functions${path.sep}`) ||
    path.basename(resolved) === "dev-server.mjs"
  ) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`deaaccessoryy dev server running on http://127.0.0.1:${PORT} (mode: ${process.env.SHOPIER_PAT ? "live-shopier" : "local-preview"})`);
});
