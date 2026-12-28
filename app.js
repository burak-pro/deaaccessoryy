(() => {
  /*
   * deaaccessoryy — Mağaza Yapılandırması
   * ------------------------------------------------------------------
   * Ücretsiz kargo kampanyasını tek bir ayarla açıp kapatabilirsiniz:
   * FREE_SHIPPING_ENABLED: true / false
   */
  const APP_CONFIG = {
    brandName: "deaaccessoryy",
    instagramUrl: "https://www.instagram.com/deaaccessoryy",
    shopierStoreUrl: "https://www.shopier.com/deaaccessoryy",
    apiEndpoint: "/api/products",
    timezone: "Europe/Istanbul",
    FREE_SHIPPING_ENABLED: false,
    FREE_SHIPPING_THRESHOLD: 750, // TL (yalnızca FREE_SHIPPING_ENABLED: true iken aktif)
    SHIPPING_FEE: 65, // TL (yalnızca FREE_SHIPPING_ENABLED: true iken hesaplanır)
    faqs: [
      {
        q: "Çelik ve VİP ürünler kararır mı?",
        a: "316L paslanmaz çelik serimiz günlük kullanım, el yıkama ve suya karşı yüksek dayanıklılığa sahiptir. VİP kaplama ve incili tasarımlarda parlaklığı uzun süre korumak için parfüm, krem ve yoğun kimyasallarla doğrudan temasın azaltılmasını öneriyoruz."
      },
      {
        q: "Günün AI Stil Kombinleri nasıl oluşturuluyor?",
        a: "Her gece Türkiye saatiyle 00:00’da mevcut stokta bulunan farklı kategorilerdeki parçalar renk tonu, materyal ve form uyumuna göre bir araya getirilir. Beğendiğiniz kombini tek tıkla sepete ekleyebilirsiniz."
      },
      {
        q: "Siparişimi Shopier üzerinden nasıl tamamlarım?",
        a: "Sepetinizde tek ürün varsa doğrudan o ürünün Shopier ödeme sayfasına yönlendirilirsiniz. Birden fazla ürün seçtiğinizde ise her ürünün hızlı ödeme bağlantısını ve kopyalanabilir sipariş özetini içeren onay ekranı açılır."
      },
      {
        q: "Kargo süresi ve paketleme nasıl?",
        a: "Siparişler koruyucu ambalaj ve hediye sunumuna uygun özenli paketleme ile hazırlanır. Güncel kargo ücreti ve tahmini teslimat bilgileri Shopier ödeme adımında görüntülenir."
      },
      {
        q: "Yeni modelleri ve stok güncellemelerini nereden takip edebilirim?",
        a: "En yeni drop’lar, sınırlı sayıda gelen tasarım parçalar ve müşteri kombinleri ilk olarak @deaaccessoryy Instagram hesabımızda paylaşılır."
      }
    ]
  };

  const STORAGE_CART = "dea_cart_v2";
  const STORAGE_WISH = "dea_wish_v2";

  const state = {
    loading: true,
    error: null,
    source: null,
    categories: ["Tümü"],
    products: [],
    dailyOutfits: [],
    outfitDateKey: "",
    category: "Tümü",
    search: "",
    sort: "featured",
    cart: loadJSON(STORAGE_CART, []),
    wishlist: loadJSON(STORAGE_WISH, []),
    openedCheckoutIds: new Set(),
    activeProduct: null,
    selectedFinish: null,
    selectedQty: 1
  };

  const els = {
    announcementMiddle: document.getElementById("announcement-middle"),
    header: document.getElementById("site-header"),
    searchToggle: document.getElementById("search-toggle-btn"),
    searchWrap: document.getElementById("search-bar-wrap"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear-btn"),
    heroCatStat: document.getElementById("hero-cat-stat"),
    outfitsDateLabel: document.getElementById("outfits-date-label"),
    outfitsCountdown: document.getElementById("outfits-countdown"),
    outfitsGrid: document.getElementById("outfits-grid"),
    categoryStrip: document.getElementById("category-strip"),
    mobileCatList: document.getElementById("mobile-cat-list"),
    productGrid: document.getElementById("product-grid"),
    resultCount: document.getElementById("result-count"),
    sortSelect: document.getElementById("sort-select"),
    sourceNote: document.getElementById("catalog-source-note"),
    faqList: document.getElementById("faq-list"),
    backdrop: document.getElementById("backdrop"),
    mobileDrawer: document.getElementById("mobile-drawer"),
    cartDrawer: document.getElementById("cart-drawer"),
    wishlistDrawer: document.getElementById("wishlist-drawer"),
    qvModal: document.getElementById("quickview-modal"),
    qvContent: document.getElementById("qv-content"),
    checkoutModal: document.getElementById("checkout-modal"),
    checkoutContent: document.getElementById("checkout-content"),
    cartBody: document.getElementById("cart-body"),
    cartFoot: document.getElementById("cart-foot"),
    wishlistBody: document.getElementById("wishlist-body"),
    cartCount: document.getElementById("cart-count"),
    wishCount: document.getElementById("wish-count"),
    toast: document.getElementById("toast")
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Storage unavailable
    }
  }

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback = APP_CONFIG.shopierStoreUrl) {
    const str = String(url || "").trim();
    if (/^https?:\/\//i.test(str) || str.startsWith("assets/")) return str;
    return fallback;
  }

  function formatTL(amount) {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  }

  let toastTimer;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2800);
  }

  function normalizeText(str) {
    return String(str || "")
      .toLocaleLowerCase("tr-TR")
      .trim();
  }

  function getProductById(id) {
    return state.products.find(p => p.id === id);
  }

  /* ----------------------------------------------------------------
   * Türkiye saati (Europe/Istanbul) tarih anahtarı & 00:00 geri sayım
   * ---------------------------------------------------------------- */
  function getIstanbulParts(now = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: APP_CONFIG.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).formatToParts(now);

    const map = {};
    parts.forEach(p => {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    });
    const hour = map.hour === 24 ? 0 : map.hour;
    const key = `${map.year}-${String(map.month).padStart(2, "0")}-${String(map.day).padStart(2, "0")}`;
    return {
      key,
      hour,
      minute: map.minute,
      second: map.second
    };
  }

  function getFormattedIstanbulDate(now = new Date()) {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone: APP_CONFIG.timezone,
      day: "numeric",
      month: "long",
      weekday: "long"
    }).format(now);
  }

  function updateCountdown() {
    const now = new Date();
    const { key, hour, minute, second } = getIstanbulParts(now);
    const secondsElapsed = hour * 3600 + minute * 60 + second;
    const remaining = Math.max(0, 86400 - secondsElapsed);
    const hh = String(Math.floor(remaining / 3600)).padStart(2, "0");
    const mm = String(Math.floor((remaining % 3600) / 60)).padStart(2, "0");
    const ss = String(remaining % 60).padStart(2, "0");

    if (els.outfitsCountdown) {
      els.outfitsCountdown.textContent = `${hh} : ${mm} : ${ss}`;
    }

    if (state.outfitDateKey && state.outfitDateKey !== key && state.products.length > 0) {
      state.outfitDateKey = key;
      if (els.outfitsDateLabel) els.outfitsDateLabel.textContent = getFormattedIstanbulDate(now);
      state.dailyOutfits = generateDailyOutfits(state.products, key);
      renderDailyOutfits();
    }
  }

  /* ----------------------------------------------------------------
   * Deterministik AI Stil Kombinleri Kürasyon Motoru
   * ---------------------------------------------------------------- */
  function hashString(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return () => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0);
    };
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleWithRng(arr, rng) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function pickStoryCopy(items, slotIndex, rng) {
    const combinedText = normalizeText(
      items.map(p => `${p.title} ${p.material} ${p.category} ${p.tier}`).join(" ")
    );
    const hasSilverOnly = items.every(p => p.finishes.includes("silver") && !p.finishes.includes("gold"));
    const hasPearl = combinedText.includes("inci") || combinedText.includes("sedef");
    const hasBeads = combinedText.includes("boncuk") || combinedText.includes("renkli");
    const hasVip = items.some(p => p.tier === "VİP");
    const hasHand = items.some(p => normalizeText(p.category).includes("şahmeran") || normalizeText(p.category).includes("bileklik"));
    const hasHair = items.some(p => normalizeText(p.category).includes("toka"));

    const templates = [
      () =>
        hasPearl
          ? {
              mood: "Zarif & Zamansız",
              title: "İnci Dokunuşlu Minimal Şıklık",
              story: "Sıcak beyaz gömlekler, saten bluzlar ve yumuşak triko dokularla gün boyu zahmetsiz ve ışıldayan bir bütünlük."
            }
          : hasSilverOnly
          ? {
              mood: "Modern Şehir",
              title: "Soğuk Tonlarda Çelik Dengesi",
              story: "Gri kaşe kaban, siyah blazer ve sade denim kombinlerine net ve çağdaş bir metalik vurgu ekler."
            }
          : {
              mood: "Günlük",
              title: "Altın Tonlarında Minimal Günlük Şıklık",
              story: "Beyaz gömlekler, ekru keten dokular ve nötr tonlarla sabahtan akşama kolayca taşınan zamansız bir üçlü."
            },
      () =>
        hasHand
          ? {
              mood: "Bilek & El Odağı",
              title: hasVip ? "Çarpıcı Bilek & Yüzük Uyumu" : "İnce Zincirlerle Hareketli Zarafet",
              story: "Kısa kollu üstler ve kıvrılmış manşetlerle öne çıkan, sade bir kahve buluşmasını bile özel kılan zarif bir katman."
            }
          : {
              mood: "Ofis & Akşam",
              title: "Katmanlı Formların Sessiz Gücü",
              story: "Tek parça elbiselere ve blazer takımlara ölçülü bir parlaklık kazandırarak sade görünümü tek adımda tamamlar."
            },
      () =>
        hasBeads || hasHair
          ? {
              mood: "Hafta Sonu",
              title: "Sıcak Tonlarda Hafta Sonu Enerjisi",
              story: "Doğal saç toplamalar, rahat tişörtler ve açık tonlu keten parçalarla enerjik ve zahmetsiz bir şehir stili."
            }
          : {
              mood: "Davet",
              title: "Işıltılı Akşam Editi",
              story: "Omuzları açık kesimler ve koyu tonlu parçalar üzerinde yüzü aydınlatan dengeli bir VİP seçkisi."
            }
    ];

    const chosen = templates[slotIndex % templates.length]();
    // Hafif çeşitlilik için ek alternatif başlıklar (tarihe göre)
    if (slotIndex === 0 && !hasPearl && !hasSilverOnly && rng() > 0.5) {
      return {
        mood: "Günlük",
        title: "Bej & Altın: Zamansız Kapsül Üçlü",
        story: "Toprak tonlu trikolar ve keten gömleklerle her sabah düşünmeden takabileceğiniz dengeli bir günlük imza."
      };
    }
    return chosen;
  }

  function generateDailyOutfits(allProducts, dateKey) {
    const inStock = allProducts.filter(p => p.inStock !== false);
    const pool = inStock.length >= 3 ? inStock : allProducts;
    if (pool.length === 0) return [];

    const seed = hashString(`deaaccessoryy-ai-outfits::${dateKey}`)();
    const rng = mulberry32(seed);
    const usedIds = new Set();

    const byCategory = (candidates, targetCat) => {
      const target = normalizeText(targetCat);
      return candidates.filter(p => normalizeText(p.category) === target || (p.categories || []).some(c => normalizeText(c) === target));
    };

    const pickOne = (preferredCats, allowReuse = false) => {
      const base = allowReuse ? pool : pool.filter(p => !usedIds.has(p.id));
      if (base.length === 0) return null;

      for (const cat of preferredCats) {
        const matches = shuffleWithRng(byCategory(base, cat), rng);
        if (matches.length > 0) {
          usedIds.add(matches[0].id);
          return matches[0];
        }
      }
      return null;
    };

    const recipes = [
      [["Kolye"], ["Küpe"], ["Yüzük"]],
      [["Bileklik"], ["Şahmeran"], ["Yüzük", "Halhal"]],
      [["Kıkırdak küpe", "Küpe"], ["Boncuk kolye", "Kolye"], ["Toka", "Halhal"]]
    ];

    const outfits = [];

    recipes.forEach((slotDefs, idx) => {
      const items = [];
      const usedCatsInOutfit = new Set();

      slotDefs.forEach(preferredCats => {
        const pick = pickOne(preferredCats, false);
        if (pick) {
          items.push(pick);
          usedCatsInOutfit.add(normalizeText(pick.category));
        }
      });

      // Eksik slot varsa farklı kategorilerden stoktaki ürünlerle tamamla
      if (items.length < 2) {
        const remaining = shuffleWithRng(
          pool.filter(p => !usedIds.has(p.id) && !usedCatsInOutfit.has(normalizeText(p.category))),
          rng
        );
        for (const p of remaining) {
          if (items.length >= 3) break;
          items.push(p);
          usedIds.add(p.id);
          usedCatsInOutfit.add(normalizeText(p.category));
        }
      }

      if (items.length === 0) return;

      const copy = pickStoryCopy(items, idx, rng);
      const total = items.reduce((sum, item) => sum + item.price, 0);

      outfits.push({
        id: `outfit-${dateKey}-${idx + 1}`,
        indexLabel: `Kombin 0${idx + 1}`,
        mood: copy.mood,
        title: copy.title,
        story: copy.story,
        items,
        total
      });
    });

    return outfits;
  }

  /* ----------------------------------------------------------------
   * Renderers
   * ---------------------------------------------------------------- */
  function renderAnnouncement() {
    if (!els.announcementMiddle) return;
    if (APP_CONFIG.FREE_SHIPPING_ENABLED) {
      els.announcementMiddle.textContent = `${APP_CONFIG.FREE_SHIPPING_THRESHOLD} ₺ Üzeri Ücretsiz Kargo`;
    } else {
      els.announcementMiddle.textContent = "Her Gün Yenilenen AI Stil Kombinleri";
    }
  }

  function renderDailyOutfits() {
    if (state.loading) {
      els.outfitsGrid.innerHTML = `
        <div class="skeleton-card outfit-skeleton"></div>
        <div class="skeleton-card outfit-skeleton"></div>
        <div class="skeleton-card outfit-skeleton"></div>
      `;
      return;
    }

    if (state.error || state.dailyOutfits.length === 0) {
      els.outfitsGrid.innerHTML = `
        <div class="empty-state">
          <h3>Günün kombinleri hazırlanıyor</h3>
          <p>Canlı Shopier stokları bağlandığında her gün 00:00’da yeni stil kombinleri otomatik olarak burada oluşturulacak.</p>
          <a href="${escapeHtml(APP_CONFIG.shopierStoreUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Shopier Mağazasını Aç ↗</a>
        </div>
      `;
      return;
    }

    els.outfitsGrid.innerHTML = state.dailyOutfits
      .map(outfit => {
        const countClass = `count-${Math.min(3, outfit.items.length)}`;
        const photosHtml = outfit.items
          .slice(0, 3)
          .map(
            item => `
              <button type="button" class="outfit-photo" data-open-qv="${escapeHtml(item.id)}" aria-label="${escapeHtml(item.title)} ürününü incele">
                <img src="${escapeHtml(safeUrl(item.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(item.title)}" />
              </button>
            `
          )
          .join("");

        const listHtml = outfit.items
          .map(
            item => `
              <div class="outfit-item-row">
                <button type="button" class="outfit-item-link" data-open-qv="${escapeHtml(item.id)}">
                  <span class="outfit-item-cat">${escapeHtml(item.category)}</span>
                  <span class="outfit-item-name">${escapeHtml(item.title)}</span>
                </button>
                <span class="outfit-item-price">${formatTL(item.price)}</span>
              </div>
            `
          )
          .join("");

        return `
          <article class="outfit-card" data-outfit-id="${escapeHtml(outfit.id)}">
            <div class="outfit-collage ${countClass}">${photosHtml}</div>
            <div class="outfit-body">
              <div class="outfit-meta-top">
                <span class="outfit-index">${escapeHtml(outfit.indexLabel)}</span>
                <span class="outfit-mood">${escapeHtml(outfit.mood)}</span>
              </div>
              <h3 class="outfit-title">${escapeHtml(outfit.title)}</h3>
              <p class="outfit-story">${escapeHtml(outfit.story)}</p>
              <div class="outfit-items">${listHtml}</div>
              <div class="outfit-footer">
                <div class="outfit-total-row">
                  <span class="outfit-total-label">Toplam Paket Fiyatı</span>
                  <span class="outfit-total-price">${formatTL(outfit.total)}</span>
                </div>
                <button type="button" class="btn btn-primary outfit-add-btn" data-add-outfit="${escapeHtml(outfit.id)}">
                  Kombini Tek Tıkla Sepete Ekle
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function getFilteredProducts() {
    const q = normalizeText(state.search);
    const list = state.products.filter(p => {
      if (state.category !== "Tümü") {
        const matchesCat =
          p.category === state.category ||
          (Array.isArray(p.categories) && p.categories.includes(state.category));
        if (!matchesCat) return false;
      }
      if (!q) return true;
      const haystack = normalizeText(
        `${p.title} ${p.category} ${(p.categories || []).join(" ")} ${p.tier} ${p.material} ${p.description}`
      );
      return haystack.includes(q);
    });

    switch (state.sort) {
      case "price-asc":
        list.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        list.sort((a, b) => b.price - a.price);
        break;
      case "stock":
        list.sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.featured - b.featured);
        break;
      case "title-asc":
        list.sort((a, b) => a.title.localeCompare(b.title, "tr-TR"));
        break;
      default:
        list.sort((a, b) => a.featured - b.featured);
    }
    return list;
  }

  function renderCategories() {
    const cats = state.categories.length > 0 ? state.categories : ["Tümü"];
    els.categoryStrip.innerHTML = cats
      .map(cat => {
        const isActive = state.category === cat;
        return `<button type="button" role="tab" aria-selected="${isActive}" class="cat-btn${isActive ? " active" : ""}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join("");

    els.mobileCatList.innerHTML = cats
      .map(cat => {
        const isActive = state.category === cat;
        return `<button type="button" class="cat-btn${isActive ? " active" : ""}" data-mobile-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join("");

    if (els.heroCatStat) {
      const catCount = Math.max(0, cats.length - 1);
      els.heroCatStat.textContent = catCount > 0 ? `${catCount} Özel Seçki` : "Shopier Senkron";
    }
  }

  function heartSvg(filled) {
    return filled
      ? `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.6 4.8 7 4.8c1.9 0 3.5 1 5 2.7 1.5-1.7 3.1-2.7 5-2.7 3.4 0 5.4 3.2 4.2 6.5-1.7 4.5-9.2 9.2-9.2 9.2Z"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.6 4.8 7 4.8c1.9 0 3.5 1 5 2.7 1.5-1.7 3.1-2.7 5-2.7 3.4 0 5.4 3.2 4.2 6.5-1.7 4.5-9.2 9.2-9.2 9.2Z"/></svg>`;
  }

  function renderSourceNote() {
    if (state.source === "preview") {
      els.sourceNote.hidden = false;
      els.sourceNote.innerHTML = `
        <span>
          <strong>Önizleme Modu:</strong> Şu an yerel önizleme sunucusundaki temsili katalog gösteriliyor. Canlı Shopier ürünlerinizi bağlamak için Vercel veya Cloudflare Pages paneline <code>SHOPIER_PAT</code> ortam değişkenini ekleyin.
        </span>
        <a href="${escapeHtml(APP_CONFIG.shopierStoreUrl)}" target="_blank" rel="noopener noreferrer">shopier.com/deaaccessoryy →</a>
      `;
    } else {
      els.sourceNote.hidden = true;
      els.sourceNote.innerHTML = "";
    }
  }

  function renderProducts() {
    if (state.loading) {
      els.resultCount.textContent = "Ürünler yükleniyor…";
      els.productGrid.innerHTML = `
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
      `;
      return;
    }

    if (state.error) {
      els.resultCount.textContent = "Bağlantı bekleniyor";
      els.productGrid.innerHTML = `
        <div class="empty-state">
          <h3>Shopier bağlantısı bekleniyor</h3>
          <p>${escapeHtml(state.error)}</p>
          <a href="${escapeHtml(APP_CONFIG.shopierStoreUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Shopier Mağazasına Git ↗</a>
        </div>
      `;
      return;
    }

    const list = getFilteredProducts();
    els.resultCount.textContent = `${list.length} ürün gösteriliyor`;

    if (list.length === 0) {
      els.productGrid.innerHTML = `
        <div class="empty-state">
          <h3>Sonuç bulunamadı</h3>
          <p>Arama kelimenizi değiştirebilir veya tüm kategorilere geri dönebilirsiniz.</p>
          <button type="button" class="btn btn-primary" id="reset-filters-btn">Tüm Ürünleri Göster</button>
        </div>
      `;
      return;
    }

    els.productGrid.innerHTML = list
      .map(p => {
        const wished = state.wishlist.includes(p.id);
        const badges = [];
        if (!p.inStock) {
          badges.push(`<span class="badge badge-soldout">Tükendi</span>`);
        } else if (p.tier === "VİP") {
          badges.push(`<span class="badge badge-vip">VİP</span>`);
        } else if (p.tier === "ÇELİK") {
          badges.push(`<span class="badge">ÇELİK</span>`);
        }

        const dots = (p.finishes || [])
          .map(f => `<span class="finish-dot dot-${escapeHtml(f)}" title="${escapeHtml((p.finishLabels && p.finishLabels[f]) || f)}"></span>`)
          .join("");

        const compareHtml =
          p.compareAtPrice && p.compareAtPrice > p.price
            ? `<span class="product-compare-price">${formatTL(p.compareAtPrice)}</span>`
            : "";

        return `
          <article class="product-card${p.inStock ? "" : " out-of-stock"}" data-product-id="${escapeHtml(p.id)}">
            <div class="product-media">
              <button type="button" style="display:block;width:100%;height:100%;" data-open-qv="${escapeHtml(p.id)}" aria-label="${escapeHtml(p.title)} detaylarını gör">
                <img src="${escapeHtml(safeUrl(p.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(p.title)}" />
              </button>
              <div class="product-badges">${badges.join("")}</div>
              <button type="button" class="wish-btn${wished ? " active" : ""}" data-toggle-wish="${escapeHtml(p.id)}" aria-label="${wished ? "Favorilerden çıkar" : "Favorilere ekle"}">
                ${heartSvg(wished)}
              </button>
              <div class="quick-add-bar">
                <button type="button" class="quick-add-btn" data-quick-add="${escapeHtml(p.id)}" ${p.inStock ? "" : "disabled"}>
                  ${p.inStock ? "Sepete Ekle" : "Stokta Yok"}
                </button>
              </div>
            </div>
            <div class="product-info">
              <span class="product-cat">${escapeHtml(p.category)}</span>
              <div class="product-title-row">
                <button type="button" class="product-title" data-open-qv="${escapeHtml(p.id)}">${escapeHtml(p.title)}</button>
              </div>
              <div class="product-meta-row">
                <span>
                  <span class="product-price">${formatTL(p.price)}</span>${compareHtml}
                </span>
                <span class="finish-dots" aria-label="Renk seçenekleri">${dots}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderFaqs() {
    els.faqList.innerHTML = APP_CONFIG.faqs
      .map(
        (item, idx) => `
          <div class="faq-item${idx === 0 ? " open" : ""}">
            <button type="button" class="faq-trigger" aria-expanded="${idx === 0}">
              <span>${escapeHtml(item.q)}</span>
              <span class="faq-icon" aria-hidden="true">+</span>
            </button>
            <div class="faq-panel" style="${idx === 0 ? "max-height: 240px;" : ""}">
              <p>${escapeHtml(item.a)}</p>
            </div>
          </div>
        `
      )
      .join("");
  }

  function calcCartTotals() {
    let subtotal = 0;

    state.cart.forEach(item => {
      const p = getProductById(item.id);
      if (!p) return;
      subtotal += p.price * item.qty;
    });

    const freeShippingActive = APP_CONFIG.FREE_SHIPPING_ENABLED === true;
    const shipping = freeShippingActive
      ? subtotal === 0 || subtotal >= APP_CONFIG.FREE_SHIPPING_THRESHOLD
        ? 0
        : APP_CONFIG.SHIPPING_FEE
      : null;

    const grandTotal = freeShippingActive ? subtotal + shipping : subtotal;
    const remainingShipping = freeShippingActive
      ? Math.max(0, APP_CONFIG.FREE_SHIPPING_THRESHOLD - subtotal)
      : 0;

    return {
      subtotal,
      freeShippingActive,
      shipping,
      remainingShipping,
      grandTotal
    };
  }

  function updateBadges() {
    const cartTotalQty = state.cart.reduce((s, item) => s + item.qty, 0);
    els.cartCount.textContent = cartTotalQty;
    els.cartCount.classList.toggle("empty", cartTotalQty === 0);

    const wishQty = state.wishlist.length;
    els.wishCount.textContent = wishQty;
    els.wishCount.classList.toggle("empty", wishQty === 0);
  }

  function renderCart() {
    updateBadges();
    const totals = calcCartTotals();
    const validItems = state.cart.filter(item => Boolean(getProductById(item.id)));

    if (validItems.length === 0) {
      els.cartBody.innerHTML = `
        <div class="empty-state" style="border-style: solid;">
          <h3>Sepetiniz henüz boş</h3>
          <p>Günün AI stil kombinlerine veya koleksiyondaki çelik parçalara göz atabilirsiniz.</p>
          <button type="button" class="btn btn-primary" id="cart-browse-outfits">Günün Kombinlerini Gör</button>
        </div>
      `;
      els.cartFoot.innerHTML = "";
      return;
    }

    let shippingBoxHtml = "";
    if (totals.freeShippingActive) {
      const shipPct = Math.min(100, (totals.subtotal / APP_CONFIG.FREE_SHIPPING_THRESHOLD) * 100);
      const shipMsg =
        totals.remainingShipping === 0
          ? `<strong>Tebrikler!</strong> Siparişinizde kargo ücretsiz.`
          : `Ücretsiz kargo için <strong>${formatTL(totals.remainingShipping)}</strong> daha ekleyin.`;
      shippingBoxHtml = `
        <div class="progress-box">
          <p>${shipMsg}</p>
          <div class="progress-track"><div class="progress-fill" style="width:${shipPct}%"></div></div>
        </div>
      `;
    }

    const itemsHtml = validItems
      .map(item => {
        const p = getProductById(item.id);
        const finishLabel = (p.finishLabels && p.finishLabels[item.finish]) || item.finish;
        return `
          <div class="cart-item">
            <img src="${escapeHtml(safeUrl(p.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(p.title)}" />
            <div>
              <div class="cart-item-top">
                <div>
                  <div class="cart-item-title">${escapeHtml(p.title)}</div>
                  <div class="cart-item-meta">${escapeHtml(finishLabel)} · ${escapeHtml(p.category)}</div>
                </div>
                <span class="product-price">${formatTL(p.price * item.qty)}</span>
              </div>
              <div class="cart-item-bottom">
                <div class="qty-control">
                  <button type="button" data-qty-delta="-1" data-key="${escapeHtml(item.key)}" aria-label="Adeti azalt">−</button>
                  <span>${item.qty}</span>
                  <button type="button" data-qty-delta="1" data-key="${escapeHtml(item.key)}" aria-label="Adeti artır">+</button>
                </div>
                <button type="button" class="remove-link" data-remove-key="${escapeHtml(item.key)}">Kaldır</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    els.cartBody.innerHTML = `${shippingBoxHtml}${itemsHtml}`;

    els.cartFoot.innerHTML = `
      <div class="summary-row"><span>Ara Toplam</span><span>${formatTL(totals.subtotal)}</span></div>
      ${
        totals.freeShippingActive
          ? `<div class="summary-row"><span>Kargo</span><span>${totals.shipping === 0 ? "Ücretsiz" : formatTL(totals.shipping)}</span></div>`
          : ""
      }
      <div class="summary-row total"><span>Toplam</span><span>${formatTL(totals.grandTotal)}</span></div>
      ${
        totals.freeShippingActive
          ? ""
          : `<p class="shipping-footnote">Kargo ücreti Shopier ödeme adımında hesaplanır.</p>`
      }
      <button type="button" class="btn btn-primary" id="checkout-shopier-btn">Satın Almayı Tamamla (Shopier)</button>
      <a href="${escapeHtml(APP_CONFIG.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Instagram DM ile Sor</a>
    `;
  }

  function renderWishlist() {
    updateBadges();
    const list = state.wishlist.map(getProductById).filter(Boolean);

    if (list.length === 0) {
      els.wishlistBody.innerHTML = `
        <div class="empty-state" style="border-style: solid;">
          <h3>Favori listeniz boş</h3>
          <p>Beğendiğiniz parçaların kalp ikonuna dokunarak burada saklayabilirsiniz.</p>
        </div>
      `;
      return;
    }

    els.wishlistBody.innerHTML = list
      .map(
        p => `
          <div class="cart-item">
            <img src="${escapeHtml(safeUrl(p.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(p.title)}" />
            <div>
              <div class="cart-item-top">
                <div>
                  <div class="cart-item-title">${escapeHtml(p.title)}</div>
                  <div class="cart-item-meta">${escapeHtml(p.category)} · ${escapeHtml(p.tier)}</div>
                </div>
                <span class="product-price">${formatTL(p.price)}</span>
              </div>
              <div class="cart-item-bottom">
                <button type="button" class="btn btn-primary" style="min-height:34px;padding:0 14px;font-size:0.68rem;" data-quick-add="${escapeHtml(p.id)}" ${p.inStock ? "" : "disabled"}>${p.inStock ? "Sepete Ekle" : "Tükendi"}</button>
                <button type="button" class="remove-link" data-toggle-wish="${escapeHtml(p.id)}">Çıkar</button>
              </div>
            </div>
          </div>
        `
      )
      .join("");
  }

  function addToCart(productId, finish = null, qty = 1, silent = false) {
    const p = getProductById(productId);
    if (!p || !p.inStock) return false;
    const chosenFinish = finish || (p.finishes && p.finishes[0]) || "gold";
    const key = `${p.id}__${chosenFinish}`;
    const existing = state.cart.find(item => item.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ key, id: p.id, finish: chosenFinish, qty });
    }
    saveJSON(STORAGE_CART, state.cart);
    renderCart();
    if (!silent) showToast(`${p.title} sepete eklendi`);
    return true;
  }

  function addOutfitToCart(outfitId) {
    const outfit = state.dailyOutfits.find(o => o.id === outfitId);
    if (!outfit) return;
    let addedCount = 0;
    outfit.items.forEach(item => {
      if (addToCart(item.id, null, 1, true)) addedCount++;
    });
    if (addedCount > 0) {
      showToast(`${addedCount} parça sepete eklendi — ${outfit.title}`);
      openDrawer(els.cartDrawer);
    }
  }

  function toggleWish(productId) {
    const idx = state.wishlist.indexOf(productId);
    if (idx === -1) {
      state.wishlist.push(productId);
      showToast("Favorilere eklendi");
    } else {
      state.wishlist.splice(idx, 1);
      showToast("Favorilerden çıkarıldı");
    }
    saveJSON(STORAGE_WISH, state.wishlist);
    renderProducts();
    renderWishlist();
  }

  function openQuickView(productId) {
    const p = getProductById(productId);
    if (!p) return;
    state.activeProduct = p;
    state.selectedFinish = (p.finishes && p.finishes[0]) || "gold";
    state.selectedQty = 1;
    renderQuickView();
    closeAllOverlays(false);
    els.backdrop.classList.add("open");
    els.qvModal.classList.add("open");
    els.qvModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock-scroll");
  }

  function renderQuickView() {
    const p = state.activeProduct;
    if (!p) return;

    const finishButtons = (p.finishes || [])
      .map(
        f => `
          <button type="button" class="finish-pill${state.selectedFinish === f ? " active" : ""}" data-qv-finish="${escapeHtml(f)}">
            <span class="finish-dot dot-${escapeHtml(f)}"></span>
            <span>${escapeHtml((p.finishLabels && p.finishLabels[f]) || f)}</span>
          </button>
        `
      )
      .join("");

    els.qvContent.innerHTML = `
      <button type="button" class="close-btn modal-close" data-close-all aria-label="Pencereyi kapat">✕</button>
      <div class="modal-media">
        <img src="${escapeHtml(safeUrl(p.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(p.title)}" />
      </div>
      <div class="modal-body">
        <span class="eyebrow">${escapeHtml(p.category)} · ${escapeHtml(p.tier)}${p.inStock ? "" : " · Tükendi"}</span>
        <h3 class="modal-title" id="qv-title">${escapeHtml(p.title)}</h3>
        <div class="modal-price">${formatTL(p.price)}</div>
        <p class="modal-desc">${escapeHtml(p.description)}</p>
        <div class="modal-specs">
          <span class="spec-chip">${escapeHtml(p.material)}</span>
          ${(p.specs || []).map(s => `<span class="spec-chip">${escapeHtml(s)}</span>`).join("")}
        </div>
        <div>
          <span class="option-label">Renk / Kaplama</span>
          <div class="finish-options">${finishButtons}</div>
        </div>
        <div style="display:flex;align-items:center;gap:14px;">
          <span class="option-label" style="margin:0;">Adet</span>
          <div class="qty-control">
            <button type="button" id="qv-dec" aria-label="Azalt">−</button>
            <span id="qv-qty">${state.selectedQty}</span>
            <button type="button" id="qv-inc" aria-label="Artır">+</button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" id="qv-add-btn" ${p.inStock ? "" : "disabled"}>
            ${p.inStock ? `Sepete Ekle — ${formatTL(p.price * state.selectedQty)}` : "Stokta Yok"}
          </button>
          <a href="${escapeHtml(safeUrl(p.shopierUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Shopier Ödeme Sayfası ↗</a>
        </div>
      </div>
    `;
  }

  /* ----------------------------------------------------------------
   * Shopier Satın Alma Yönlendirme Akışı
   * - Tek ürün: doğrudan o ürünün shopierUrl sayfasına yönlendirir.
   * - Çoklu ürün: onay penceresi + tek tek hızlı ödeme + özet kopyalama.
   * ---------------------------------------------------------------- */
  function buildOrderSummaryText(validItems, totals) {
    const lines = validItems.map(item => {
      const p = getProductById(item.id);
      const finishLabel = (p.finishLabels && p.finishLabels[item.finish]) || item.finish;
      return `- ${item.qty}x ${p.title} (${finishLabel}) — ${formatTL(p.price * item.qty)}\n  Link: ${safeUrl(p.shopierUrl)}`;
    });

    const parts = [
      "deaaccessoryy Sipariş Özeti:",
      ...lines,
      totals.freeShippingActive
        ? `Kargo: ${totals.shipping === 0 ? "Ücretsiz" : formatTL(totals.shipping)}`
        : "Kargo: Shopier ödeme adımında hesaplanır",
      `Toplam Tutar: ${formatTL(totals.grandTotal)}`,
      `Mağaza: ${APP_CONFIG.shopierStoreUrl}`
    ];
    return parts.join("\n");
  }

  function openCheckoutModal() {
    const validItems = state.cart.filter(item => Boolean(getProductById(item.id)));
    const totals = calcCartTotals();

    const rowsHtml = validItems
      .map(item => {
        const p = getProductById(item.id);
        const finishLabel = (p.finishLabels && p.finishLabels[item.finish]) || item.finish;
        const opened = state.openedCheckoutIds.has(item.key);
        return `
          <div class="checkout-row">
            <img src="${escapeHtml(safeUrl(p.image, "assets/hero-main.jpg"))}" alt="${escapeHtml(p.title)}" />
            <div>
              <div class="checkout-row-title">${escapeHtml(p.title)}</div>
              <div class="checkout-row-meta">${item.qty} adet · ${escapeHtml(finishLabel)}</div>
            </div>
            <div class="checkout-row-right">
              <span class="product-price">${formatTL(p.price * item.qty)}</span>
              <a href="${escapeHtml(safeUrl(p.shopierUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary checkout-pay-btn${opened ? " opened" : ""}" data-mark-opened="${escapeHtml(item.key)}">
                ${opened ? "Açıldı ✓" : "Shopier’de Öde ↗"}
              </a>
            </div>
          </div>
        `;
      })
      .join("");

    els.checkoutContent.innerHTML = `
      <button type="button" class="close-btn modal-close" data-close-all aria-label="Pencereyi kapat">✕</button>
      <div class="checkout-header">
        <span class="eyebrow">Shopier Güvenli Ödeme</span>
        <h3 class="modal-title" id="checkout-title">Siparişinizi tamamlayın</h3>
        <p class="checkout-intro">
          Shopier dışarıdan toplu sepet bağlantısı desteklemediği için seçtiğiniz ürünleri aşağıda listeledik. Her ürünün kendi ödeme sayfasını tek tıkla açabilir veya sipariş özetinizi kopyalayabilirsiniz.
        </p>
      </div>
      <div class="checkout-list">${rowsHtml}</div>
      <div class="checkout-summary-bar">
        <div>
          <strong>Toplam Tutar (${validItems.reduce((s, i) => s + i.qty, 0)} ürün)</strong>
          <small>${totals.freeShippingActive ? (totals.shipping === 0 ? "Ücretsiz kargo uygulandı." : `Kargo (${formatTL(totals.shipping)}) dahil tahmini tutar.`) : "Kargo ücreti Shopier ödeme adımında hesaplanır."}</small>
        </div>
        <span class="checkout-total">${formatTL(totals.grandTotal)}</span>
      </div>
      <div class="checkout-actions">
        <button type="button" class="btn btn-primary btn-full" id="copy-order-summary-btn">Sipariş Özetini Kopyala</button>
        <a href="${escapeHtml(APP_CONFIG.shopierStoreUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">Shopier Mağazasını Aç ↗</a>
        <a href="${escapeHtml(APP_CONFIG.instagramUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-subtle">Instagram DM</a>
      </div>
    `;

    closeAllOverlays(false);
    els.backdrop.classList.add("open");
    els.checkoutModal.classList.add("open");
    els.checkoutModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock-scroll");
  }

  function handleCheckoutClick() {
    const validItems = state.cart.filter(item => Boolean(getProductById(item.id)));
    if (validItems.length === 0) return;

    // Sepette tek bir ürün varsa doğrudan o ürünün gerçek Shopier ödeme sayfasına yönlendir
    if (validItems.length === 1) {
      const onlyItem = validItems[0];
      const p = getProductById(onlyItem.id);
      const targetUrl = safeUrl(p.shopierUrl);
      const extraNote = onlyItem.qty > 1 ? ` (${onlyItem.qty} adedi Shopier’de seçebilirsiniz)` : "";
      showToast(`${p.title} için Shopier açılıyor…${extraNote}`);
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      return;
    }

    // Birden fazla ürün varsa şık onay & hızlı geçiş penceresi aç
    openCheckoutModal();
  }

  function openDrawer(drawerEl) {
    closeAllOverlays(false);
    els.backdrop.classList.add("open");
    drawerEl.classList.add("open");
    drawerEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("lock-scroll");
    if (drawerEl === els.cartDrawer) renderCart();
    if (drawerEl === els.wishlistDrawer) renderWishlist();
  }

  function closeAllOverlays(unlock = true) {
    [els.mobileDrawer, els.cartDrawer, els.wishlistDrawer].forEach(d => {
      d.classList.remove("open");
      d.setAttribute("aria-hidden", "true");
    });
    [els.qvModal, els.checkoutModal].forEach(m => {
      m.classList.remove("open");
      m.setAttribute("aria-hidden", "true");
    });
    if (unlock) {
      els.backdrop.classList.remove("open");
      document.body.classList.remove("lock-scroll");
    }
  }

  function setCategory(cat, scroll = false) {
    state.category = state.categories.includes(cat) ? cat : "Tümü";
    renderCategories();
    renderProducts();
    if (scroll) {
      document.getElementById("koleksiyon").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* ----------------------------------------------------------------
   * Event Listeners
   * ---------------------------------------------------------------- */
  window.addEventListener(
    "scroll",
    () => {
      els.header.classList.toggle("scrolled", window.scrollY > 12);
    },
    { passive: true }
  );

  els.searchToggle.addEventListener("click", () => {
    const isOpen = els.searchWrap.classList.toggle("open");
    els.searchToggle.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      setTimeout(() => els.searchInput.focus(), 180);
    }
  });

  els.searchInput.addEventListener("input", e => {
    state.search = e.target.value;
    renderProducts();
  });

  els.searchClear.addEventListener("click", () => {
    state.search = "";
    els.searchInput.value = "";
    renderProducts();
  });

  els.sortSelect.addEventListener("change", e => {
    state.sort = e.target.value;
    renderProducts();
  });

  document.getElementById("menu-open-btn").addEventListener("click", () => openDrawer(els.mobileDrawer));
  document.getElementById("cart-open-btn").addEventListener("click", () => openDrawer(els.cartDrawer));
  document.getElementById("wishlist-open-btn").addEventListener("click", () => openDrawer(els.wishlistDrawer));

  els.backdrop.addEventListener("click", () => closeAllOverlays(true));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeAllOverlays(true);
  });

  document.addEventListener("click", e => {
    const closeBtn = e.target.closest("[data-close-all]");
    if (closeBtn) {
      closeAllOverlays(true);
      return;
    }

    const catBtn = e.target.closest("[data-cat]");
    if (catBtn) {
      setCategory(catBtn.dataset.cat);
      return;
    }

    const mobCatBtn = e.target.closest("[data-mobile-cat]");
    if (mobCatBtn) {
      closeAllOverlays(true);
      setCategory(mobCatBtn.dataset.mobileCat, true);
      return;
    }

    const footerCat = e.target.closest("[data-footer-cat]");
    if (footerCat) {
      e.preventDefault();
      setCategory(footerCat.dataset.footerCat, true);
      return;
    }

    const wishBtn = e.target.closest("[data-toggle-wish]");
    if (wishBtn) {
      toggleWish(wishBtn.dataset.toggleWish);
      return;
    }

    const outfitBtn = e.target.closest("[data-add-outfit]");
    if (outfitBtn) {
      addOutfitToCart(outfitBtn.dataset.addOutfit);
      return;
    }

    const quickAdd = e.target.closest("[data-quick-add]");
    if (quickAdd) {
      if (addToCart(quickAdd.dataset.quickAdd)) {
        openDrawer(els.cartDrawer);
      }
      return;
    }

    const qvTrigger = e.target.closest("[data-open-qv]");
    if (qvTrigger) {
      openQuickView(qvTrigger.dataset.openQv);
      return;
    }

    const finishBtn = e.target.closest("[data-qv-finish]");
    if (finishBtn && state.activeProduct) {
      state.selectedFinish = finishBtn.dataset.qvFinish;
      renderQuickView();
      return;
    }

    if (e.target.id === "qv-dec" && state.selectedQty > 1) {
      state.selectedQty -= 1;
      renderQuickView();
      return;
    }

    if (e.target.id === "qv-inc") {
      state.selectedQty += 1;
      renderQuickView();
      return;
    }

    if (e.target.id === "qv-add-btn" && state.activeProduct) {
      if (addToCart(state.activeProduct.id, state.selectedFinish, state.selectedQty)) {
        closeAllOverlays(false);
        openDrawer(els.cartDrawer);
      }
      return;
    }

    const qtyBtn = e.target.closest("[data-qty-delta]");
    if (qtyBtn) {
      const key = qtyBtn.dataset.key;
      const delta = Number(qtyBtn.dataset.qtyDelta);
      const item = state.cart.find(x => x.key === key);
      if (item) {
        item.qty += delta;
        if (item.qty <= 0) {
          state.cart = state.cart.filter(x => x.key !== key);
          state.openedCheckoutIds.delete(key);
        }
        saveJSON(STORAGE_CART, state.cart);
        renderCart();
      }
      return;
    }

    const remBtn = e.target.closest("[data-remove-key]");
    if (remBtn) {
      const key = remBtn.dataset.removeKey;
      state.cart = state.cart.filter(x => x.key !== key);
      state.openedCheckoutIds.delete(key);
      saveJSON(STORAGE_CART, state.cart);
      renderCart();
      return;
    }

    if (e.target.id === "reset-filters-btn") {
      state.search = "";
      els.searchInput.value = "";
      setCategory("Tümü");
      return;
    }

    if (e.target.id === "cart-browse-outfits") {
      closeAllOverlays(true);
      document.getElementById("gunun-kombinleri").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    if (e.target.id === "checkout-shopier-btn") {
      handleCheckoutClick();
      return;
    }

    const markOpened = e.target.closest("[data-mark-opened]");
    if (markOpened) {
      state.openedCheckoutIds.add(markOpened.dataset.markOpened);
      markOpened.classList.add("opened");
      markOpened.textContent = "Açıldı ✓";
      return;
    }

    if (e.target.id === "copy-order-summary-btn") {
      const validItems = state.cart.filter(item => Boolean(getProductById(item.id)));
      const totals = calcCartTotals();
      const summary = buildOrderSummaryText(validItems, totals);
      const btn = e.target;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(summary)
          .then(() => {
            btn.textContent = "Sipariş Özeti Kopyalandı ✓";
            showToast("Sipariş özeti panoya kopyalandı");
            setTimeout(() => {
              btn.textContent = "Sipariş Özetini Kopyala";
            }, 2400);
          })
          .catch(() => {
            showToast("Panoya kopyalanamadı, lütfen bağlantıları kullanın");
          });
      } else {
        showToast("Tarayıcı panoya kopyalamayı desteklemiyor");
      }
      return;
    }

    const faqTrigger = e.target.closest(".faq-trigger");
    if (faqTrigger) {
      const item = faqTrigger.parentElement;
      const panel = item.querySelector(".faq-panel");
      const isOpen = item.classList.toggle("open");
      faqTrigger.setAttribute("aria-expanded", String(isOpen));
      panel.style.maxHeight = isOpen ? `${panel.scrollHeight + 12}px` : "0px";
    }
  });

  /* ----------------------------------------------------------------
   * Canlı Shopier API Yükleyicisi
   * ---------------------------------------------------------------- */
  async function loadCatalog() {
    state.loading = true;
    state.error = null;
    renderDailyOutfits();
    renderProducts();

    try {
      const res = await fetch(APP_CONFIG.apiEndpoint, {
        headers: { Accept: "application/json" }
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok || !payload.ok) {
        throw new Error(
          payload.error || "Shopier ürün kataloğu şu anda yüklenemiyor. Lütfen daha sonra tekrar deneyin."
        );
      }

      if (payload.shopierStoreUrl) {
        APP_CONFIG.shopierStoreUrl = payload.shopierStoreUrl;
      }

      state.source = payload.source || "shopier-api";
      state.products = Array.isArray(payload.products) ? payload.products : [];
      state.categories =
        Array.isArray(payload.categories) && payload.categories.length > 0
          ? payload.categories
          : ["Tümü"];

      // Sepette/favorilerde artık katalogda olmayan öğeleri temizle
      const validIds = new Set(state.products.map(p => p.id));
      state.cart = state.cart.filter(item => validIds.has(item.id));
      state.wishlist = state.wishlist.filter(id => validIds.has(id));
      saveJSON(STORAGE_CART, state.cart);
      saveJSON(STORAGE_WISH, state.wishlist);

      const { key } = getIstanbulParts();
      state.outfitDateKey = key;
      if (els.outfitsDateLabel) els.outfitsDateLabel.textContent = getFormattedIstanbulDate();
      state.dailyOutfits = generateDailyOutfits(state.products, key);
    } catch (err) {
      state.error = err.message || "Shopier bağlantısı kurulamadı.";
      state.products = [];
      state.dailyOutfits = [];
    } finally {
      state.loading = false;
      renderSourceNote();
      renderCategories();
      renderDailyOutfits();
      renderProducts();
      renderCart();
      renderWishlist();
    }
  }

  // Başlangıç kurulumu
  renderAnnouncement();
  renderFaqs();
  if (els.outfitsDateLabel) els.outfitsDateLabel.textContent = getFormattedIstanbulDate();
  updateCountdown();
  setInterval(updateCountdown, 1000);
  loadCatalog();
})();
