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

/* ===== كاميرا سكرول متناغمة تنازليًا =====
   تمرير لأسفل = كاميرا تتقدم/تهبط في المشهد باتجاه واحد، وتمر لأعلى يعيدها بنعومة.
   منحنى إيقاعي رتيب: f(p)=p−A·sin(2πnp)/(2πn)، سرعته 1−A·cos(2πnp):
   يبطئ عند محطات النص (p=0,1/n,…,1) ويسرع بينها، بلا توقف وبلا عكس وبلا قفز.
   تخميد أسي بثابت زمني مستقل عن معدل الإطارات، ودمج قفزات الفيديو أثناء seeking. */
function scrollCam(video, progressFn, chapters){
  if(!video) return;
  video.removeAttribute("autoplay"); video.removeAttribute("loop");
  try{ video.pause(); }catch(e){}
  var A=0.55, TAU=0.20, lastSeek=0, duration=0, target=0, current=0, raf=null, last=0, ready=false;
  function curve(p){
    p=Math.min(1,Math.max(0,p));
    return p - A*Math.sin(2*Math.PI*chapters*p)/(2*Math.PI*chapters);
  }
  function update(){
    if(!duration) return;
    target=curve(progressFn())*Math.max(0,duration-0.05);
    if(!raf){ last=performance.now(); raf=requestAnimationFrame(tick); }
  }
  function tick(now){
    var dt=Math.min(1,(now-last)/1000||0.016); last=now;
    current+=(target-current)*(1-Math.exp(-dt/TAU));
    if(Math.abs(target-current)<0.004) current=target;
    if(ready && !video.seeking && now-lastSeek>40 && Math.abs(video.currentTime-current)>0.03){
      lastSeek=now; try{ video.currentTime=current; }catch(e){}
    }
    window.__scrollCam={progress:progressFn(),target:target,current:current,videoTime:video.currentTime};
    if(Math.abs(target-current)>0.004 || video.seeking){ raf=requestAnimationFrame(tick); }
    else raf=null;
  }
  video.addEventListener("loadedmetadata",function(){ duration=video.duration||0; ready=true; current=target=curve(progressFn())*Math.max(0,duration-0.05); update(); });
  video.addEventListener("canplay",function(){ ready=true; update(); });
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("resize",update);
  update();
}

/* واجهة المتجر: سكرول الواجهة يقود الكاميرا عبر 3 محطات: فوانيس، ثلاجة وجرار، مائدة شاي */
(function(){
  var hero=document.querySelector(".hero.cine"), video=document.getElementById("cineVideo");
  if(!hero||!video) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){ video.removeAttribute("src"); return; }
  var total=0; function measure(){ total=hero.offsetHeight-window.innerHeight; }
  measure(); window.addEventListener("resize",measure);
  scrollCam(video,function(){
    return total>0?Math.min(1,Math.max(0,window.scrollY/total)):0;
  },3);
  if("IntersectionObserver" in window){
    new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ video.preload="auto"; video.load(); } }); },{rootMargin:"200px"}).observe(hero);
  } else { video.preload="auto"; }
})();
