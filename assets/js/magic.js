/* سحر رمضانيات ديزاين: تحميل كسول فقط، احترام تقليل الحركة */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  function loadCss(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href;
    document.head.appendChild(l);
  }

  /* مشهد واجهة واحد بـ GSAP، يحمّل عند الخمول */
  function heroScene() {
    if (reduced) return;
    loadScript("assets/vendor/gsap.min.js").then(function () {
      if (!window.gsap) return;
      var tl = window.gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero .eyebrow", { y: 18, opacity: 0, duration: .3 })
        .from(".hero h1", { y: 30, opacity: 0, duration: .3 }, "-=.3")
        .from(".hero .lead", { y: 22, opacity: 0, duration: .3 }, "-=.45")
        .from(".hero-cta .btn", { y: 16, opacity: 0, stagger: .12, duration: .3 }, "-=.35")
        .from(".hero-points .badge", { y: 12, opacity: 0, stagger: .07, duration: .3 }, "-=.3")
        .from(".hero-media .frame", { y: 34, opacity: 0, scale: .975, duration: .3 }, "-=.7")
        .from(".hero-card", { y: 18, opacity: 0, duration: .3 }, "-=.45")
        .from(".lantern", { y: -26, opacity: 0, duration: .3, ease: "back.out(1.6)" }, "-=.5");
    }).catch(function () {});
  }
  if ("requestIdleCallback" in window) requestIdleCallback(heroScene, { timeout: 2500 });
  else setTimeout(heroScene, 900);

  /* كونفيتي نجوم ذهبية عند الإضافة للسلة، يحمّل عند أول إضافة */
  window.MagicCelebrate = function () {
    if (reduced) return;
    loadScript("assets/vendor/confetti.js").then(function () {
      if (!window.confetti) return;
      var star = window.confetti.shapeFromPath({ path: "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" });
      window.confetti({
        particleCount: 55, spread: 72, startVelocity: 34, scalar: .9, ticks: 150,
        origin: { y: .72 }, shapes: [star, "circle"],
        colors: ["#C9973F", "#E8C87E", "#0E6B5E", "#F7EFDA"],
        disableForReducedMotion: true
      });
      var cart = document.getElementById("cartBtn");
      if (cart && window.gsap) window.gsap.fromTo(cart, { scale: 1 }, { scale: 1.22, duration: .16, yoyo: true, repeat: 1, ease: "power2.out" });
    }).catch(function () {});
  };

  /* معرض منتج: Splide RTL + PhotoSwipe، يحمّل عند فتح منتج */
  var splideInstance = null, lightbox = null;
  window.MagicGallery = function (startIndex) {
    loadCss("assets/vendor/splide.css");
    loadCss("assets/vendor/photoswipe.css");
    Promise.all([
      loadScript("assets/vendor/splide.js"),
      import(new URL("assets/vendor/photoswipe-lightbox.esm.js", document.baseURI).href).catch(function () { return null; })
    ]).then(function (res) {
      var el = document.getElementById("gallerySlider");
      if (el && window.Splide) {
        if (splideInstance) { try { splideInstance.destroy(true); } catch (e) {} }
        splideInstance = new window.Splide(el, {
          direction: "rtl", type: "slide", perPage: 1, start: startIndex || 0,
          arrows: true, pagination: true, keyboard: "focused",
          i18n: { prev: "الصورة السابقة", next: "الصورة التالية", first: "أول صورة", last: "آخر صورة", slideX: "انتقل إلى الصورة %s", pageX: "انتقل إلى الصفحة %s", play: "تشغيل", pause: "إيقاف", carousel: "صور المنتج", slide: "صورة", select: "اختر صورة" }
        });
        splideInstance.mount();
      }
      var PhotoSwipeLightbox = res[1] && res[1].default;
      if (PhotoSwipeLightbox) {
        if (lightbox) { try { lightbox.destroy(); } catch (e) {} }
        lightbox = new PhotoSwipeLightbox({
          gallery: "#gallerySlider", children: "a.gallery-zoom",
          pswpModule: function () { return import(new URL("assets/vendor/photoswipe.esm.js", document.baseURI).href); },
          closeTitle: "إغلاق", zoomTitle: "تكبير", arrowPrevTitle: "السابقة", arrowNextTitle: "التالية",
          errorMsg: "تعذر تحميل الصورة"
        });
        lightbox.init();
      }
    }).catch(function () {});
  };
})();
