/* صفحة هبوط منتج: معرض كسول، سلة متوافقة مع المتجر، طلب واتساب/نسخ،
   قياس نقرات محلي فقط بلا أي تتبع خارجي. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var video = document.querySelector(".lp-hero-video");
  if (video && (reduced || saveData)) { video.removeAttribute("autoplay"); video.pause(); video.remove(); }

  /* قياس نقرات الطلب محليًا على جهاز الزائر فقط */
  function track(name) {
    try {
      var k = "rd_clicks_v1", c = JSON.parse(localStorage.getItem(k) || "{}");
      var key = document.body.dataset.productId + ":" + name;
      c[key] = (c[key] || 0) + 1; localStorage.setItem(k, JSON.stringify(c));
    } catch (e) {}
  }
  document.querySelectorAll("[data-track]").forEach(function (el) {
    el.addEventListener("click", function () { track(el.dataset.track); });
  });

  /* معرض Splide RTL + PhotoSwipe، يحمّل عند اقتراب المعرض */
  var base = "../../assets/";
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  function loadCss(href) {
    var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l);
  }
  var gallery = document.getElementById("gallerySlider"), galleryDone = false;
  function initGallery() {
    if (galleryDone || !gallery) return; galleryDone = true;
    loadCss(base + "vendor/splide.css"); loadCss(base + "vendor/photoswipe.css");
    Promise.all([loadScript(base + "vendor/splide.js"),
      import(new URL(base + "vendor/photoswipe-lightbox.esm.js", document.baseURI).href).catch(function () { return null; })
    ]).then(function (res) {
      if (window.Splide) new window.Splide(gallery, {
        direction: "rtl", type: "slide", perPage: 1, arrows: true, pagination: true,
        keyboard: "focused",
        i18n: { prev: "الصورة السابقة", next: "الصورة التالية", first: "أول صورة", last: "آخر صورة",
          slideX: "انتقل إلى الصورة %s", pageX: "انتقل إلى الصفحة %s", carousel: "صور المنتج",
          slide: "صورة", select: "اختر صورة" }
      }).mount();
        /* Splide يضع role=tabpanel على li فيخالف axe؛ نزيله ونبقي التسمية */
        gallery.querySelectorAll('.splide__slide').forEach(function (li) { li.removeAttribute('role'); });
      var LB = res[1] && res[1].default;
      if (LB) {
        var lb = new LB({ gallery: "#gallerySlider", children: "a.gallery-zoom",
          pswpModule: function () { return import(new URL(base + "vendor/photoswipe.esm.js", document.baseURI).href); },
          closeTitle: "إغلاق", zoomTitle: "تكبير", arrowPrevTitle: "السابقة", arrowNextTitle: "التالية",
          errorMsg: "تعذر تحميل الصورة" });
        lb.init();
      }
    }).catch(function () {});
  }
  if (gallery && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en, ob) {
      if (en[0].isIntersecting) { initGallery(); ob.disconnect(); }
    }, { rootMargin: "300px" }).observe(gallery);
  } else initGallery();

  /* سلة متوافقة مع المتجر الرئيسي */
  var CART_KEY = "rd_cart_v1";
  function getCart() {
    try { var c = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); return Array.isArray(c) ? c : []; }
    catch (e) { return []; }
  }
  function renderCount() {
    var n = getCart().reduce(function (s, i) { return s + i.qty; }, 0);
    var el = document.getElementById("cartCount");
    if (el) { el.textContent = n; el.hidden = n === 0; }
  }
  renderCount();

  function variant() {
    var r = document.querySelector('input[name="variant"]:checked');
    return r ? r.value : "digital";
  }
  function qty() {
    var q = Number(document.getElementById("qtyInput").value) || 1;
    return Math.max(1, Math.min(99, q));
  }
  function summary() {
    return "طلب من متجر رمضانيات ديزاين:\nالمنتج: " + document.body.dataset.productName +
      "\nالصيغة: " + (variant() === "digital" ? "رقمي PDF" : "مطبوع جاهز") +
      "\nالكمية: " + qty() + "\nالصفحة: " + location.href;
  }
  var note = document.getElementById("orderNote");
  document.getElementById("addToCartBtn").addEventListener("click", function () {
    var cart = getCart(), id = document.body.dataset.productId, v = variant();
    var found = cart.filter(function (i) { return i.id === id && i.variant === v; })[0];
    if (found) found.qty += qty(); else cart.push({ id: id, variant: v, qty: qty() });
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    renderCount();
    note.textContent = "أُضيف إلى السلة. أكمل الطلب من سلة المتجر أو أرسل الملخص عبر واتساب أو خاص تيك توك.";
    if (!reduced) loadScript(base + "vendor/confetti.js").then(function () {
      if (!window.confetti) return;
      var star = window.confetti.shapeFromPath({ path: "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" });
      window.confetti({ particleCount: 55, spread: 72, startVelocity: 34, scalar: .9, ticks: 150,
        origin: { y: .72 }, shapes: [star, "circle"],
        colors: ["#C9973F", "#E8C87E", "#0E6B5E", "#F7EFDA"], disableForReducedMotion: true });
    }).catch(function () {});
  });

  /* واتساب يظهر فقط عند ضبط الرقم في config.js */
  var cfg = window.STORE_CONFIG || {}, wa = document.getElementById("whatsappBtn");
  function refreshWhatsapp() {
    if (cfg.whatsappNumber) {
      wa.hidden = false;
      wa.href = "https://wa.me/" + cfg.whatsappNumber + "?text=" + encodeURIComponent(summary());
    }
  }
  refreshWhatsapp();
  document.querySelectorAll('input[name="variant"], #qtyInput').forEach(function (el) {
    el.addEventListener("change", refreshWhatsapp);
  });

  document.getElementById("copyOrderBtn").addEventListener("click", function () {
    var text = summary();
    function done() { note.textContent = "نُسخ ملخص الطلب. الصقه في واتساب أو خاص تيك توك."; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { note.textContent = text; });
    } else note.textContent = text;
  });
})();
/* تجربة الشكل بروح المرجع: خلفية تتبدل، إضاءة، لون، والمنتج ثابت */
(function(){var stage=document.querySelector('.lp-stage');if(!stage)return;
var sets=[].slice.call(stage.querySelectorAll('.lp-stage-set')),fg=stage.querySelector('.lp-stage-fg'),i=0,hues=[0,35,140,260],h=0;
function nextSet(){if(!sets.length)return;sets[i].classList.remove('active');i=(i+1)%sets.length;sets[i].classList.add('active')}
stage.querySelectorAll('[data-stage]').forEach(function(b){b.addEventListener('click',function(){
 var k=b.dataset.stage;
 if(k==='set')nextSet();
 else if(k==='light'){stage.classList.toggle('lit');b.setAttribute('aria-pressed',stage.classList.contains('lit'))}
 else if(k==='colour'){h=(h+1)%hues.length;fg.style.filter=hues[h]?'hue-rotate('+hues[h]+'deg) saturate(1.15)':''}
 else if(k==='try'){nextSet();stage.classList.add('lit');h=(h+1)%hues.length;fg.style.filter=hues[h]?'hue-rotate('+hues[h]+'deg) saturate(1.15)':''}
 try{var c=JSON.parse(localStorage.getItem('rd_clicks_v1')||'{}');var key=document.body.dataset.productId+':stage_'+k;c[key]=(c[key]||0)+1;localStorage.setItem('rd_clicks_v1',JSON.stringify(c))}catch(e){}
})});})();
/* كشف تمرير متدرج + نقاط تفاصيل */
(function(){var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if(!reduced&&'IntersectionObserver' in window){
 var els=document.querySelectorAll('section.block .card,section.block .rel-card,section.block details,section.block .lp-table-wrap');
 els.forEach(function(e,i){e.classList.add('reveal');e.style.transitionDelay=(i%3)*90+'ms'});
 var ob=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');ob.unobserve(x.target)}})},{threshold:.12});
 els.forEach(function(e){ob.observe(e)});
}
var label=document.querySelector('.lp-spot-label');
document.querySelectorAll('.lp-spot').forEach(function(b){b.addEventListener('click',function(){
 if(label){label.textContent=b.dataset.spot;label.classList.add('show')}
})});})();
