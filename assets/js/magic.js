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

/* ===== مشهد سينمائي: الفيديو نفسه خلفية تقاد بالتمرير ===== */
(function(){
  var hero=document.querySelector(".hero.cine"), video=document.getElementById("cineVideo");
  if(!hero||!video) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){ video.removeAttribute("src"); return; }
  var duration=0, target=0, current=0, raf=null, ready=false;
  function ease(p){ /* إقامة 65% وحركة 35%: منحنى رتيب */
    var chapters=3, seg=Math.min(chapters-1,Math.floor(p*chapters)), local=p*chapters-seg;
    var move=local<0.65?0:(local-0.65)/0.35;
    move=move*move*(3-2*move);
    return (seg+move)/chapters;
  }
  function progress(){
    var r=hero.getBoundingClientRect(), total=hero.offsetHeight-window.innerHeight;
    return total>0?Math.min(1,Math.max(0,-r.top/total)):0;
  }
  function tick(){
    current+=(target-current)*0.12; /* تخميد */
    if(ready&&Math.abs(video.currentTime-current)>0.015){ try{video.currentTime=current;}catch(e){} }
    if(Math.abs(target-current)>0.01){ raf=requestAnimationFrame(tick); } else { raf=null; }
  }
  function update(){ if(!duration) return; target=ease(progress())*Math.max(0,duration-0.05); if(!raf) raf=requestAnimationFrame(tick); }
  video.addEventListener("loadedmetadata",function(){ duration=video.duration||0; ready=true; update(); });
  video.addEventListener("canplay",function(){ ready=true; update(); });
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("resize",update);
  /* تحميل كسول: يبدأ التحميل عند اقتراب الواجهة */
  if("IntersectionObserver" in window){
    new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ video.preload="auto"; video.load(); } }); },{rootMargin:"200px"}).observe(hero);
  } else { video.preload="auto"; }
})();
