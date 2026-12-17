(function () {
  "use strict";
  var cfg = window.StoreData.getConfig();
  var state = { categories: [], products: [], category: "all", format: "all", query: "", sort: "featured",
                cart: window.StoreData.getCart(), current: null, variant: "digital", gallery: 0, color: null };
  /* قاعدة فهمي: منتج واحد صفحة واحدة وألوان داخلها (product.colors) */
  function colorsOf(p) {
    if (p.colors && p.colors.length) return p.colors;
    return [{ id: "default", name: "", fullName: p.name, legacySlug: p.slug, swatch: "#C9973F",
              description: p.description, contents: p.contents, images: p.images }];
  }
  function colorOf(p, colorId) {
    var cs = colorsOf(p);
    return cs.filter(function (c) { return c.id === colorId; })[0] || cs[0];
  }
  function resolveLegacy(id) { /* معرف لون قديم في سلة/رابط -> منتج + لون */
    for (var i = 0; i < state.products.length; i++) {
      var cs = colorsOf(state.products[i]);
      for (var j = 0; j < cs.length; j++)
        if (cs[j].legacySlug === id) return { product: state.products[i], color: cs[j] };
    }
    return null;
  }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function normalize(s) {
    return String(s || "").toLowerCase()
      .replace(/[إأآا]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/[ً-ٟ]/g, "").trim();
  }
  function priceText(price) {
    return price == null ? "السعر يُعلن عند الإطلاق" : Number(price).toLocaleString("fr-DZ") + " " + cfg.currency;
  }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 3400);
  }
  function productById(id) { return state.products.filter(function (p) { return p.id === id; })[0]; }
  function categoryName(id) {
    var c = state.categories.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : id;
  }

  /* ---------- hero حسب الإعدادات ---------- */
  function applyHero() {
    var modes = {
      fridge: ["assets/img/fridge-teal-main.webp", "طقم ثلاجة رمضان · 3 ألوان", "13 قطعة: قائمة تسوق في الوسط وعناصر زينة حولها"],
      spice: ["assets/img/spice-green-main.webp", "ملصقات العلب والتوابل · 3 ألوان", "11 ملصقًا عربيًا للعلب والتوابل"],
      niches: ["assets/img/fridge-dates-main.webp", "مجموعات رمضانية للمنزل والمطبخ", "تمر وقهوة، حلويات، توابل وعلب"]
    };
    var m = modes[cfg.heroMode] || modes.fridge;
    $("#heroImg").src = m[0]; $("#heroCardTitle").textContent = m[1]; $("#heroCardText").textContent = m[2];
    if (cfg.whatsappNumber) {
      $("#footerWhatsapp").innerHTML = 'واتساب: <a href="https://wa.me/' + esc(cfg.whatsappNumber) + '" target="_blank" rel="noopener">التواصل عبر واتساب</a>';
    }
  }

  /* ---------- المجموعات والمنتجات ---------- */
  function renderNiches() {
    $("#nicheGrid").innerHTML = state.categories.map(function (c) {
      var n = state.products.filter(function (p) { return p.category === c.id && p.active; }).length;
      return '<button type="button" class="niche-card" data-category="' + esc(c.id) + '">' +
        '<span class="badge count">' + n + ' منتج</span>' +
        '<img src="' + esc(c.image) + '" alt="" loading="lazy">' +
        '<span class="pad" style="display:block"><h3>' + esc(c.name) + '</h3><p>' + esc(c.story) + '</p></span></button>';
    }).join("");
    $$("#nicheGrid .niche-card").forEach(function (b) {
      b.addEventListener("click", function () { setCategory(b.dataset.category); $("#products").scrollIntoView({ behavior: "smooth" }); });
    });
  }
  function renderChips() {
    var all = [{ id: "all", name: "الكل" }].concat(state.categories);
    $("#categoryChips").innerHTML = all.map(function (c) {
      return '<button type="button" class="chip" data-category="' + esc(c.id) + '" aria-pressed="' + (state.category === c.id) + '">' + esc(c.name) + '</button>';
    }).join("");
    $$("#categoryChips .chip").forEach(function (b) {
      b.addEventListener("click", function () { setCategory(b.dataset.category); });
    });
  }
  function setCategory(id) { state.category = id; renderChips(); renderProducts(); }
  function visibleProducts() {
    var q = normalize(state.query);
    var list = state.products.filter(function (p) {
      if (!p.active) return false;
      if (state.category !== "all" && p.category !== state.category) return false;
      if (state.format === "digital" && !p.digital.available) return false;
      if (state.format === "printed" && !p.printed.available) return false;
      if (state.format === "both" && !(p.digital.available && p.printed.available)) return false;
      if (q) {
        var hay = normalize([p.name, p.niche, p.use, categoryName(p.category), (p.contents || []).join(" "),
          colorsOf(p).map(function (c) { return c.name + " " + (c.fullName || ""); }).join(" ")].join(" "));
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (state.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name, "ar"); });
    else if (state.sort === "featured") list.sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
    return list;
  }
  function formatBadges(p) {
    var out = [];
    if (p.digital.available && p.printed.available) out.push('<span class="badge gold">رقمي + مطبوع</span>');
    else if (p.digital.available) out.push('<span class="badge gold">رقمي PDF فقط</span>');
    else if (p.printed.available) out.push('<span class="badge gold">مطبوع فقط</span>');
    if (p.badge) out.push('<span class="badge burgundy">' + esc(p.badge) + '</span>');
    return out.join("");
  }
  function renderProducts() {
    var list = visibleProducts(), grid = $("#productGrid");
    if (!list.length) {
      grid.innerHTML = '<div class="empty-state"><h3>ما لقينا حتى منتج بهذا البحث</h3>' +
        '<p>جرّب كلمة أخرى أو اعرض كل المنتجات.</p>' +
        '<button type="button" class="btn ghost" id="resetFilters">عرض كل المنتجات</button></div>';
      $("#resetFilters").addEventListener("click", function () {
        state.query = ""; $("#searchInput").value = ""; state.format = "all"; $("#formatFilter").value = "all"; setCategory("all");
      });
      return;
    }
    grid.innerHTML = list.map(function (p) {
      var cs = colorsOf(p), img = cs[0].images[0];
      var chips = cs.map(function (c) {
        return '<a class="color-chip" href="product/' + esc(p.slug || p.id) + '/?color=' + esc(c.id) + '"' +
          ' aria-label="' + esc(p.name) + ' — اللون ' + esc(c.name) + '">' +
          '<span class="color-swatch" style="--sw:' + esc(c.swatch || "#C9973F") + '" aria-hidden="true"></span>' +
          esc(c.name) + '</a>';
      }).join("");
      return '<article class="product-card">' +
        '<div class="product-media"><img src="' + esc(img.src) + '" alt="' + esc(img.alt || p.name) + '" loading="lazy">' +
        '<div class="badges">' + formatBadges(p) + '</div></div>' +
        '<div class="product-body"><h3>' + esc(p.name) + '</h3><p class="use">' + esc(p.use) + '</p>' +
        '<div class="specs"><span class="badge">' + esc(p.pieces) + ' قطعة</span>' +
        '<span class="badge outline">' + cs.length + ' ألوان</span>' +
        '<span class="badge outline">' + esc(categoryName(p.category)) + '</span></div>' +
        '<div class="color-chips" role="group" aria-label="ألوان ' + esc(p.name) + '">' + chips + '</div>' +
        '<div class="price-line"><span class="price">' + priceText(p.digital.price == null && p.printed.price == null ? null : Math.min.apply(null, [p.digital.price, p.printed.price].filter(function (x) { return x != null; }))) +
        '<small>رقمي: ' + priceText(p.digital.price) + ' · مطبوع: ' + priceText(p.printed.price) + '</small></span>' +
        '<a class="btn small" href="product/' + esc(p.slug || p.id) + '/">صفحة المنتج الكاملة</a></div></div></article>';
    }).join("");
    $$("#productGrid [data-open]").forEach(function (b) {
      b.addEventListener("click", function () { openProduct(b.dataset.open); });
    });
  }

  /* ---------- صفحة المنتج ---------- */
  function variantNote(p, v) {
    if (v === "digital") {
      return '<div class="variant-note warn"><b>رقمي PDF — لا يصل منتج مطبوع إلى المنزل.</b><br>' +
        'تتم طباعته وقصه في المنزل. المقاس: ' + esc(p.digital.size) + '. الورق المقترح: ' + esc(p.digital.paper) + '.' +
        '<br>الدفع عبر BaridiMob أو CCP، ويُرسل الملف بعد تأكيد الدفع. لا توجد رسوم توصيل.</div>';
    }
    return '<div class="variant-note"><b>مطبوع جاهز — الدفع عند الاستلام.</b><br>' +
      'الصيغة: ' + esc(p.printed.format) + '. المقاس: ' + esc(p.printed.size) + '. الخامة: ' + esc(p.printed.material) + '.' +
      (p.printed.prepDays ? '<br>مدة التحضير: ' + esc(p.printed.prepDays) + ' يوم تقريبًا.' : '') +
      '<br>التوصيل: ' + esc(cfg.delivery.note) + '.</div>';
  }
  function openProduct(id, colorId) {
    var p = productById(id);
    if (!p) { var leg = resolveLegacy(id); if (leg) { p = leg.product; colorId = leg.color.id; } }
    if (!p) return;
    state.current = p; state.gallery = 0; state.color = colorOf(p, colorId).id;
    state.variant = p.digital.available ? "digital" : "printed";
    renderProductDetail();
    var d = $("#productDialog");
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    document.body.classList.add("no-scroll");
    history.replaceState(null, "", "#product=" + encodeURIComponent(p.slug || p.id) +
      "&color=" + encodeURIComponent(state.color));
  }
  function closeProduct() {
    var d = $("#productDialog"); if (d.open) d.close();
    document.body.classList.remove("no-scroll");
    history.replaceState(null, "", "#products");
  }
  function renderProductDetail() {
    var p = state.current, v = state.variant;
    var col = colorOf(p, state.color); state.color = col.id;
    var imgs = col.images || [];
    var main = imgs[state.gallery] || { src: "", alt: p.name, label: "" };
    var both = p.digital.available && p.printed.available;
    $("#productDetail").innerHTML =
      '<div class="product-detail"><div>' +
        '<div class="splide gallery-slider" id="gallerySlider" dir="rtl" aria-label="صور المنتج"><div class="splide__track"><ul class="splide__list">' +
          imgs.map(function (im) { return '<li class="splide__slide"><a class="gallery-zoom" href="' + esc(im.src) + '" data-pswp-width="900" data-pswp-height="1200" aria-label="تكبير الصورة"><img src="' + esc(im.src) + '" alt="' + esc(im.alt || p.name) + '"></a></li>'; }).join("") +
        '</ul></div></div>' +
        '<div class="thumbs" role="group" aria-label="صور المنتج">' + imgs.map(function (im, i) {
          return '<button type="button" class="thumb" data-thumb="' + i + '" aria-pressed="' + (i === state.gallery) + '" aria-label="' + esc(im.label) + '">' +
            '<img src="' + esc(im.src) + '" alt="" loading="lazy"><span>' + esc(im.label) + '</span></button>';
        }).join("") +
        '<button type="button" class="thumb" data-thumb="compare" aria-pressed="false" aria-label="رقمي مقابل مطبوع">' +
          '<span class="thumb-compare">PDF ⇄ مطبوع</span><span>رقمي مقابل مطبوع</span></button></div>' +
        '<p class="hint" style="color:var(--muted);font-size:.9rem">صور معاينة من التصاميم الأصلية. قد تُضاف صور استعمال حقيقي على الثلاجة أو العلب عند تحضير المنتج.</p>' +
      '</div><div>' +
        '<span class="eyebrow">' + esc(categoryName(p.category)) + ' · ' + esc(p.niche) + '</span>' +
        '<h2 id="productDialogTitle">' + esc(col.fullName || p.name) + '</h2><p class="lead" style="font-size:1rem">' + esc(col.description || p.description) + '</p>' +
        '<div class="specs"><span class="badge">' + esc(p.pieces) + ' قطعة</span>' +
        '<span class="badge outline">' + colorsOf(p).length + ' ألوان</span>' + formatBadges(p) + '</div>' +
        '<div class="color-switch" role="group" aria-label="اختيار اللون">' +
          colorsOf(p).map(function (c) {
            return '<button type="button" class="color-btn" data-color="' + esc(c.id) + '"' +
              ' aria-pressed="' + (c.id === col.id) + '" aria-label="اللون: ' + esc(c.name) + '">' +
              '<span class="color-swatch" style="--sw:' + esc(c.swatch || "#C9973F") + '" aria-hidden="true"></span>' +
              '<span>' + esc(c.name) + '</span></button>';
          }).join("") + '</div>' +
        '<p class="hint"><a href="product/' + esc(p.slug || p.id) + '/?color=' + esc(col.id) + '">صفحة المنتج الكاملة بهذا اللون</a></p>' +
        (both ?
          '<div class="variant-toggle" role="group" aria-label="اختيار الصيغة">' +
            '<button type="button" class="variant-btn" data-variant="digital" aria-pressed="' + (v === "digital") + '"><b>رقمي PDF</b><span>طباعة وقص في المنزل · ' + priceText(p.digital.price) + '</span></button>' +
            '<button type="button" class="variant-btn" data-variant="printed" aria-pressed="' + (v === "printed") + '"><b>مطبوع جاهز</b><span>توصيل إلى العنوان · ' + priceText(p.printed.price) + '</span></button></div>'
          : '<p style="margin:1rem 0"><span class="badge gold">' + (v === "digital" ? "رقمي PDF فقط" : "مطبوع جاهز فقط") + '</span></p>') +
        '<div id="variantNote">' + variantNote(p, v) + '</div>' +
        '<h3 style="margin-top:1.2rem">محتويات المنتج</h3><ul class="contents">' +
          (col.contents || p.contents || []).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join("") + '</ul>' +
        '<div class="sticky-buy"><span class="price">' + priceText(v === "digital" ? p.digital.price : p.printed.price) +
          '<small>' + (v === "digital" ? "بلا توصيل" : esc(cfg.delivery.note)) + '</small></span>' +
          '<label class="sr-only" for="qtyInput">الكمية</label>' +
          '<input id="qtyInput" class="qty-input" type="number" min="1" max="99" value="1" inputmode="numeric">' +
          '<button type="button" class="btn gold" id="addToCartBtn">أضف إلى السلة</button></div>' +
      '</div></div>';
    $$("#productDetail [data-thumb]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.thumb === "compare") {
          toast("الرقمي ملف PDF للطباعة والقص في المنزل، والمطبوع منتج جاهز يصل بالتوصيل. اختر الصيغة لعرض التفاصيل.");
          return;
        }
        state.gallery = Number(b.dataset.thumb); renderProductDetail();
      });
    });
    $$("#productDetail [data-variant]").forEach(function (b) {
      b.addEventListener("click", function () { state.variant = b.dataset.variant; renderProductDetail(); });
    });
    $$("#productDetail [data-color]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.color = b.dataset.color; state.gallery = 0; renderProductDetail();
        history.replaceState(null, "", "#product=" + encodeURIComponent(p.slug || p.id) +
          "&color=" + encodeURIComponent(state.color));
      });
    });
    if (window.MagicGallery) window.MagicGallery(state.gallery);
    $("#addToCartBtn").addEventListener("click", function () {
      var qty = Math.max(1, Math.min(99, Number($("#qtyInput").value) || 1));
      addToCart(p.id, state.variant, qty, state.color);
      closeProduct(); openCart();
    });
  }

  /* ---------- السلة ---------- */
  function saveCart() { window.StoreData.saveCart(state.cart); renderCartCount(); }
  function addToCart(id, variant, qty, color) {
    color = color || "";
    var found = state.cart.filter(function (i) {
      return i.id === id && i.variant === variant && (i.color || "") === color; })[0];
    if (found) found.qty += qty; else state.cart.push({ id: id, color: color, variant: variant, qty: qty });
    saveCart(); toast("تزادت للسلة"); if (window.MagicCelebrate) window.MagicCelebrate();
  }
  function cartLines() {
    return state.cart.map(function (i) {
      var p = productById(i.id), col = null;
      if (!p) { var leg = resolveLegacy(i.id); if (!leg) return null; p = leg.product; col = leg.color; }
      if (!col) col = colorOf(p, i.color);
      var price = i.variant === "digital" ? p.digital.price : p.printed.price;
      return { item: i, product: p, color: col, price: price, total: price == null ? null : price * i.qty };
    }).filter(Boolean);
  }
  function cartHasPrinted() { return state.cart.some(function (i) { return i.variant === "printed"; }); }
  function totals() {
    var lines = cartLines(), d = 0, pr = 0, unknown = false;
    lines.forEach(function (l) {
      if (l.total == null) unknown = true;
      else if (l.item.variant === "digital") d += l.total; else pr += l.total;
    });
    return { digital: d, printed: pr, unknown: unknown, hasPrinted: cartHasPrinted() };
  }
  function renderCartCount() {
    var n = state.cart.reduce(function (s, i) { return s + i.qty; }, 0);
    var el = $("#cartCount"); el.textContent = n; el.hidden = n === 0;
  }
  function renderCart() {
    var lines = cartLines(), body = $("#cartBody"), foot = $("#cartFoot");
    if (!lines.length) {
      body.innerHTML = '<div class="empty-state"><h3>السلة فارغة</h3><p>تصفح المجموعات واختر المنتج المناسب.</p>' +
        '<button type="button" class="btn gold" id="emptyShopBtn">تصفح المنتجات</button></div>';
      foot.innerHTML = "";
      $("#emptyShopBtn").addEventListener("click", function () { closeCart(); $("#products").scrollIntoView({ behavior: "smooth" }); });
      return;
    }
    body.innerHTML = lines.map(function (l, idx) {
      var p = l.product, img = l.color.images[0].src;
      return '<div class="cart-item"><img src="' + esc(img) + '" alt="">' +
        '<div><h3>' + esc(l.color.fullName || p.name) + '</h3>' +
        '<div class="meta"><span class="badge outline">اللون: ' + esc(l.color.name) + '</span> ' +
        '<span class="badge ' + (l.item.variant === "digital" ? "gold" : "") + '">' +
          (l.item.variant === "digital" ? "رقمي PDF" : "مطبوع جاهز") + '</span> ' + priceText(l.price) + '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:.5rem;gap:.5rem;flex-wrap:wrap">' +
          '<span class="qty"><button type="button" data-dec="' + idx + '" aria-label="إنقاص الكمية">−</button>' +
          '<output aria-label="الكمية">' + l.item.qty + '</output>' +
          '<button type="button" data-inc="' + idx + '" aria-label="زيادة الكمية">+</button></span>' +
          '<button type="button" class="btn small danger" data-remove="' + idx + '">حذف</button></div></div></div>';
    }).join("");
    var t = totals();
    foot.innerHTML = '<div class="totals">' +
      '<div class="row"><span>مجموع الرقمي</span><b>' + (t.unknown ? "يُعلن عند الإطلاق" : priceText(t.digital)) + '</b></div>' +
      '<div class="row"><span>مجموع المطبوع</span><b>' + (t.unknown ? "يُعلن عند الإطلاق" : priceText(t.printed)) + '</b></div>' +
      '<div class="row"><span>التوصيل</span><b>' + (t.hasPrinted ? esc(cfg.delivery.note) : "بلا توصيل") + '</b></div>' +
      '<div class="row grand"><span>المجموع المعروف</span><span>' + (t.unknown ? "يُحسب عند إعلان الأسعار" : priceText(t.digital + t.printed)) + '</span></div></div>' +
      '<button type="button" class="btn gold" id="checkoutBtn" style="width:100%">إتمام الطلب</button>' +
      '<button type="button" class="btn ghost" id="continueBtn" style="width:100%;margin-top:.5rem">متابعة التسوق</button>';
    $$("#cartBody [data-inc]").forEach(function (b) { b.addEventListener("click", function () { state.cart[Number(b.dataset.inc)].qty++; saveCart(); renderCart(); }); });
    $$("#cartBody [data-dec]").forEach(function (b) { b.addEventListener("click", function () {
      var i = Number(b.dataset.dec); state.cart[i].qty--; if (state.cart[i].qty < 1) state.cart.splice(i, 1); saveCart(); renderCart(); }); });
    $$("#cartBody [data-remove]").forEach(function (b) { b.addEventListener("click", function () { state.cart.splice(Number(b.dataset.remove), 1); saveCart(); renderCart(); }); });
    $("#continueBtn").addEventListener("click", closeCart);
    $("#checkoutBtn").addEventListener("click", openCheckout);
  }
  function openCart() {
    renderCart();
    $("#cartDrawer").classList.add("open"); $("#overlay").classList.add("open");
    $("#cartDrawer").removeAttribute("inert"); $("#cartDrawer").setAttribute("aria-hidden", "false"); document.body.classList.add("no-scroll");
    $("#cartClose").focus();
  }
  function closeCart() {
    $("#cartDrawer").classList.remove("open"); $("#overlay").classList.remove("open");
    $("#cartDrawer").setAttribute("aria-hidden", "true"); $("#cartDrawer").setAttribute("inert", ""); document.body.classList.remove("no-scroll");
  }

  /* ---------- الطلب ---------- */
  function orderId() {
    return "RD-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" +
      Math.random().toString(36).slice(2, 6).toUpperCase();
  }
  var pendingOrderId = null;
  function formData() {
    var f = $("#checkoutForm");
    /* بالمعرفات لا بخصائص النموذج، لأن form.name خاصية مدمجة تحجب حقل الاسم */
    return {
      name: $("#coName").value.trim(), phone: $("#coPhone").value.trim(),
      wilaya: $("#coWilaya").value.trim(), commune: $("#coCommune").value.trim(),
      address: $("#coAddress").value.trim(), note: $("#coNote").value.trim(),
      deliveryMethod: (f.querySelector('input[name="deliveryMethod"]:checked') || {}).value || "منزل"
    };
  }
  function buildSummary(data, id) {
    var lines = cartLines(), t = totals();
    var out = ["السلام عليكم، أرغب في الطلب من متجر رمضانيات ديزاين", "رقم الطلب: " + id, "الاسم: " + (data.name || "—"),
               "الهاتف: " + (data.phone || "—"), "المنتجات:"];
    lines.forEach(function (l, i) {
      out.push((i + 1) + ". " + (l.color.fullName || l.product.name) + " — اللون: " + l.color.name +
        " — " + (l.item.variant === "digital" ? "رقمي PDF" : "مطبوع جاهز") +
        " × " + l.item.qty + " — " + priceText(l.price));
    });
    if (t.hasPrinted) {
      out.push("التوصيل: " + data.deliveryMethod + " — " + (data.wilaya || "—") + " / " + (data.commune || "—") +
        (data.address ? " / " + data.address : ""));
      out.push("رسوم التوصيل: " + cfg.delivery.note);
      out.push("المطبوع: الدفع عند الاستلام");
    }
    if (lines.some(function (l) { return l.item.variant === "digital"; })) {
      out.push("الرقمي: الدفع عبر BaridiMob أو CCP، ويُرسل الملف بعد تأكيد الدفع");
    }
    out.push("المجموع المعروف: " + (t.unknown ? "يُحسب عند إعلان الأسعار" : priceText(t.digital + t.printed)));
    if (data.note) out.push("ملاحظة: " + data.note);
    return out.join("\n");
  }
  function refreshCheckout() {
    var hasPrinted = cartHasPrinted();
    $("#deliveryFields").style.display = hasPrinted ? "" : "none";
    ["coWilaya", "coCommune"].forEach(function (id) { $("#" + id).required = hasPrinted; });
    if (!pendingOrderId) pendingOrderId = orderId();
    $("#orderSummary").textContent = buildSummary(formData(), pendingOrderId);
    $("#checkoutHint").textContent = hasPrinted
      ? "يحتوي الطلب على منتج مطبوع، لذلك نحتاج إلى الولاية والبلدية للتوصيل. الدفع عند الاستلام."
      : "الطلب رقمي فقط، ولا يحتاج إلى عنوان أو توصيل. الدفع عبر BaridiMob أو CCP، ويُرسل الملف بعد تأكيد الدفع.";
    var wa = $("#whatsappBtn"), notice = $("#channelNotice");
    if (!cfg.whatsappNumber) {
      wa.disabled = true; wa.textContent = "واتساب يُعلن عند الإطلاق";
      notice.hidden = false;
      notice.innerHTML = "<strong>رقم واتساب غير متاح حاليًا.</strong> يمكن إرسال الطلب عبر خاص تيك توك بنسخ الملخص. سيظهر رقم واتساب هنا عند الإطلاق.";
    } else {
      wa.disabled = false; wa.textContent = "إرسال الطلب عبر واتساب"; notice.hidden = true;
    }
  }
  function validateCheckout() {
    var data = formData(), ok = true;
    function mark(id, valid) {
      var input = $("#" + id), field = input.closest(".field");
      if (field) field.classList.toggle("invalid", !valid);
      if (!valid) ok = false;
      return valid;
    }
    mark("coName", data.name.length >= 2);
    var digits = data.phone.replace(/[\s-]/g, "").replace(/^\+213/, "0");
    mark("coPhone", /^0[567]\d{8}$/.test(digits));
    if (cartHasPrinted()) { mark("coWilaya", data.wilaya.length >= 2); mark("coCommune", data.commune.length >= 2); }
    if (!ok) toast("أكمل الحقول المطلوبة لإرسال الطلب");
    return ok;
  }
  function openCheckout() {
    if (!state.cart.length) { toast("السلة فارغة"); return; }
    closeCart(); pendingOrderId = orderId(); refreshCheckout();
    var d = $("#checkoutDialog");
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    document.body.classList.add("no-scroll");
  }
  function closeCheckout() {
    var d = $("#checkoutDialog"); if (d.open) d.close();
    document.body.classList.remove("no-scroll");
  }
  function whatsappUrl(number, summary) {
    return "https://wa.me/" + String(number).replace(/\D/g, "") + "?text=" + encodeURIComponent(summary);
  }
  /* معروضة للاختبار المحلي فقط */
  window.__RD_TEST__ = { buildSummary: buildSummary, whatsappUrl: whatsappUrl, totals: totals,
                         normalize: normalize, setCart: function (c) { state.cart = c; } };

  /* ---------- أحداث ---------- */
  function bind() {
    $("#menuBtn").addEventListener("click", function () {
      var nav = $("#mainNav"), open = nav.classList.toggle("open");
      this.setAttribute("aria-expanded", String(open));
    });
    $$("#mainNav a").forEach(function (a) { a.addEventListener("click", function () {
      $("#mainNav").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false");
    }); });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 1120) { $("#mainNav").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false"); }
    });
    $("#cartBtn").addEventListener("click", openCart);
    $("#cartClose").addEventListener("click", closeCart);
    $("#overlay").addEventListener("click", closeCart);
    $("#productClose").addEventListener("click", closeProduct);
    $("#checkoutClose").addEventListener("click", closeCheckout);
    $("#searchInput").addEventListener("input", function () { state.query = this.value; renderProducts(); });
    $("#formatFilter").addEventListener("change", function () { state.format = this.value; renderProducts(); });
    $("#sortSelect").addEventListener("change", function () { state.sort = this.value; renderProducts(); });
    $("#checkoutForm").addEventListener("input", refreshCheckout);
    $("#whatsappBtn").addEventListener("click", function () {
      if (!validateCheckout() || !cfg.whatsappNumber) return;
      var summary = buildSummary(formData(), pendingOrderId);
      window.open(whatsappUrl(cfg.whatsappNumber, summary), "_blank", "noopener");
      toast("تم فتح واتساب والرسالة جاهزة للإرسال");
    });
    $("#tiktokBtn").addEventListener("click", function () {
      if (!validateCheckout()) return;
      var summary = buildSummary(formData(), pendingOrderId);
      function done() {
        toast("تم نسخ ملخص الطلب. الصقه في خاص تيك توك");
        window.open(cfg.tiktokUrl, "_blank", "noopener");
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(summary).then(done, function () {
          $("#orderSummary").focus(); document.execCommand && document.execCommand("selectAll"); done();
        });
      } else { $("#orderSummary").focus(); done(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeCart(); }
    });
    ["productDialog", "checkoutDialog"].forEach(function (id) {
      $("#" + id).addEventListener("close", function () { document.body.classList.remove("no-scroll"); });
    });
  }

  applyHero(); bind(); renderCartCount();
  window.StoreData.getCatalog().then(function (catalog) {
    state.categories = catalog.categories || [];
    state.products = catalog.products || [];
    renderNiches(); renderChips(); renderProducts();
    function openFromHash() {
      var m = location.hash.match(/product=([^&]+)/);
      if (!m) return;
      var cm = location.hash.match(/color=([^&]+)/);
      openProduct(decodeURIComponent(m[1]), cm ? decodeURIComponent(cm[1]) : null);
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
  }).catch(function (err) {
    $("#productGrid").innerHTML = '<div class="empty-state"><h3>تعذر تحميل المنتجات</h3><p>' + esc(err.message) +
      '</p><button type="button" class="btn gold" onclick="location.reload()">إعادة المحاولة</button></div>';
  });
})();
