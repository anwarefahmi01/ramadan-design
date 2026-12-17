/* صفحة هبوط منتج: معرض كسول، سلة متوافقة مع المتجر، طلب واتساب/نسخ،
   قياس نقرات محلي فقط بلا أي تتبع خارجي. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var video = document.querySelector(".lp-hero-video");
  /* لا نحذف الفيديو أبدًا: حذفه عند توفير البيانات ترك خلفية مموّهة في لقطة فهمي.
     تقليل الحركة يخفيه CSS ويبقي صورة المنتج الحادة خلفية ثابتة. */
  if (video && reduced) { video.pause(); }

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
  var gallery = document.querySelector(".main-shot"), galleryDone = false;
  function initGallery() {
    if (galleryDone || !gallery) return; galleryDone = true;
    loadCss(base + "vendor/splide.css"); loadCss(base + "vendor/photoswipe.css");
    Promise.all([loadScript(base + "vendor/splide.js"),
      import(new URL(base + "vendor/photoswipe-lightbox.esm.js", document.baseURI).href).catch(function () { return null; })
    ]).then(function (res) {
      if (window.Splide) new window.Splide(gallery, {
        direction: "rtl", type: "loop", perPage: 3, perMove: 1, gap: "1rem", arrows: true, pagination: true,
        autoplay: !reduced, interval: 2400, speed: 700, pauseOnHover: true, pauseOnFocus: true,
        breakpoints: { 860: { perPage: 2 } },
        keyboard: "focused",
        i18n: { prev: "الصورة السابقة", next: "الصورة التالية", first: "أول صورة", last: "آخر صورة",
          slideX: "انتقل إلى الصورة %s", pageX: "انتقل إلى الصفحة %s", carousel: "صور المنتج",
          slide: "صورة", select: "اختر صورة" }
      }).mount();
        /* Splide يضع role=tabpanel على li فيخالف axe؛ نزيله ونبقي التسمية */
        gallery.querySelectorAll('.splide__slide').forEach(function (li) { li.removeAttribute('role'); });
      var LB = res[1] && res[1].default;
      if (LB) {
        var lb = new LB({ gallery: ".main-shot", children: "a.gallery-zoom",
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
      "\nاللون: " + (document.body.dataset.colorName || "") +
      "\nالصيغة: " + (variant() === "digital" ? "رقمي PDF" : "مطبوع جاهز") +
      "\nالكمية: " + qty() + "\nالصفحة: " + location.href;
  }
  var note = document.getElementById("orderNote");
  document.getElementById("addToCartBtn").addEventListener("click", function () {
    var cart = getCart(), id = document.body.dataset.productId, v = variant(),
        color = document.body.dataset.colorId || "";
    var found = cart.filter(function (i) { return i.id === id && i.variant === v && (i.color || "") === color; })[0];
    if (found) found.qty += qty(); else cart.push({ id: id, color: color, variant: v, qty: qty() });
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
  refreshWhatsapp(); window.__rdRefreshWhatsapp = refreshWhatsapp;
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
var fg=stage.querySelector('.lp-stage-fg'),i=0,hues=[0,35,140,260],h=0;
function nextSet(){var sets=[].slice.call(stage.querySelectorAll('.lp-stage-set'));if(!sets.length)return;
 i=Math.min(i,sets.length-1);sets[i].classList.remove('active');i=(i+1)%sets.length;sets[i].classList.add('active')}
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
 var els=document.querySelectorAll('.ch-reveal');
 
 var ob=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');ob.unobserve(x.target)}})},{threshold:.12});
 els.forEach(function(e){ob.observe(e)});
}
var label=document.querySelector('.lp-spot-label');
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.lp-spot');
 if(b&&label){label.textContent=b.dataset.spot;label.classList.add('show')}});})();
/* تبديل لون المنتج في المسرح التفاعلي: صور الخلفية والواجهة ونقاط التفاصيل */
window.__rdStageSet=function(color){
 var stage=document.querySelector('.lp-stage'); if(!stage||!color) return;
 var base='../../', setsBox=document.getElementById('stageSets'), spotsBox=document.getElementById('stageSpots');
 if(setsBox){ setsBox.innerHTML='';
   color.images.slice(1).forEach(function(im,i){var img=document.createElement('img');
     img.className='lp-stage-set'+(i===0?' active':''); img.src=base+im.src; img.alt='';
     img.setAttribute('aria-hidden','true'); setsBox.appendChild(img);}); }
 var fg=document.getElementById('stageFg');
 if(fg){ fg.src=base+color.images[0].src; fg.alt=color.images[0].alt||color.fullName; fg.style.filter=''; }
 if(spotsBox){ spotsBox.innerHTML='';
   color.contents.slice(0,3).forEach(function(c,i){var b=document.createElement('button');
     b.type='button'; b.className='lp-spot';
     b.style.insetInlineStart=(18+i*30)+'%'; b.style.top=(22+i*24)+'%';
     b.setAttribute('aria-label','تفصيل: '+c); b.dataset.spot=c; spotsBox.appendChild(b);}); }
 var lab=stage.querySelector('.lp-spot-label'); if(lab){lab.textContent='';lab.classList.remove('show');}
};


/* ===== عجلة قطع دائرية دوّارة =====
   القطع حول مركز إهليجي، الأمامية (أسفل العجلة) أكبر وأوضح، دوران تلقائي
   ناعم يتوقف عند السحب/المرور، سحب أفقي وأسهم وضغط قطعة لجلبها للأمام. */
(function(){
  var wheel=document.getElementById("pieceWheel"); if(!wheel) return;
  var items=[].slice.call(wheel.querySelectorAll(".wheel-item"));
  var label=wheel.querySelector(".wheel-label");
  var n=items.length; if(!n) return;
  var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var step=2*Math.PI/n, angle=0, vel=reduced?0:step/2.6, target=null;
  var dragging=false,lastX=0,hover=false,last=performance.now(),front=-1,holdUntil=0;
  function layout(){
    var W=wheel.clientWidth,H=wheel.clientHeight;
    var rx=Math.min(W*0.40,330), ry=Math.min(H*0.30,165);
    var best=1e9,bi=0;
    items.forEach(function(el,i){
      var a=angle+i*step;               /* a=0 في الأمام أسفل المركز */
      var x=Math.sin(a)*rx, y=Math.cos(a)*ry;
      var depth=(Math.cos(a)+1)/2;      /* 1 أمام، 0 خلف */
      var s=0.55+1.95*Math.pow(depth,1.6);
      el.style.transform="translate(-50%,-50%) translate("+x.toFixed(1)+"px,"+y.toFixed(1)+"px) scale("+s.toFixed(3)+")";
      el.style.zIndex=String(10+Math.round(depth*40));
      el.style.opacity=(0.55+0.45*depth).toFixed(3);
      var d=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
      if(d<best){best=d;bi=i;}
    });
    if(bi!==front){front=bi; if(label) label.textContent=items[bi].dataset.label;}
    wheel.dataset.angle=angle.toFixed(4); wheel.dataset.front=items[bi].dataset.label;
  }
  function tick(now){
    var dt=Math.min(.05,(now-last)/1000||.016); last=now;
    if(target!==null){
      var diff=Math.atan2(Math.sin(target-angle),Math.cos(target-angle));
      angle+=diff*Math.min(1,dt*7);
      if(Math.abs(diff)<0.002){angle=target;target=null;}
    }else if(!dragging&&!hover&&!reduced&&now>holdUntil){
      angle+=vel*dt;
    }
    layout();
    requestAnimationFrame(tick);
  }
  /* بعد أي ضغط تثبت العجلة ثوانيَ فلا يلغي الدوران التلقائي أو السكرول أثر الضغط */
  function hold(){ holdUntil=performance.now()+4000; }
  function go(dir){ target=Math.round(angle/step)*step+dir*step; hold(); }
  wheel.querySelector(".wheel-next").addEventListener("click",function(){go(-1);});
  wheel.querySelector(".wheel-prev").addEventListener("click",function(){go(1);});
  function bindItems(){
    items.forEach(function(el,i){ el.addEventListener("click",function(){
      if(Math.abs(moved)>6) return;
      target=angle-Math.atan2(Math.sin(angle+i*step),Math.cos(angle+i*step)); hold();
    });});
  }
  bindItems();
  /* إعادة بناء العجلة بقطع لون آخر: نفس العجلة، قطع اللون المختار فقط */
  window.__rdWheelSet=function(pieces){
    if(!pieces||!pieces.length) return;
    items.forEach(function(el){el.remove();});
    var labelEl=wheel.querySelector(".wheel-label");
    items=pieces.map(function(pc){
      var b=document.createElement("button"); b.type="button"; b.className="wheel-item";
      b.dataset.label=pc.label; b.setAttribute("aria-label","قطعة: "+pc.label);
      var frame=document.createElement("span"); frame.className="piece-frame";
      if(pc.sprite){
        var sp=document.createElement("span"); sp.className="piece-sprite";
        sp.setAttribute("role","img"); sp.setAttribute("aria-label",pc.alt||pc.label);
        var c=pc.sprite.index%pc.sprite.cols, r=Math.floor(pc.sprite.index/pc.sprite.cols);
        var x=pc.sprite.cols>1?c/(pc.sprite.cols-1)*100:0;
        var y=pc.sprite.rows>1?r/(pc.sprite.rows-1)*100:0;
        sp.style.backgroundImage="url(../../"+pc.sprite.src+")";
        sp.style.backgroundSize=(pc.sprite.cols*100)+"% "+(pc.sprite.rows*100)+"%";
        sp.style.backgroundPosition=x+"% "+y+"%";
        frame.appendChild(sp);
      }else{
        var img=document.createElement("img"); img.src="../../"+pc.src; img.alt=pc.alt||pc.label;
        img.loading="lazy"; frame.appendChild(img);
      }
      b.appendChild(frame); wheel.insertBefore(b,labelEl); return b;
    });
    n=items.length; step=2*Math.PI/n; angle=0; target=null; front=-1;
    vel=reduced?0:step/2.6; bindItems(); layout();
  };
  var moved=0;
  /* السحب من فراغ العجلة فقط: التقاط المؤشر على العجلة كان يسرق نقرة الأسهم
     والقطع (click يصل للعجلة لا للزر) فبدت الأزرار ميتة. */
  wheel.addEventListener("pointerdown",function(e){
    if(e.target.closest("button")) return;
    dragging=true;moved=0;lastX=e.clientX;target=null;hold();
    try{wheel.setPointerCapture(e.pointerId);}catch(err){}});
  wheel.addEventListener("pointermove",function(e){ if(!dragging) return;
    var dx=e.clientX-lastX; lastX=e.clientX; moved+=dx;
    angle+=dx/Math.max(160,wheel.clientWidth*0.45); layout(); });
  function end(){dragging=false;}
  wheel.addEventListener("pointerup",end); wheel.addEventListener("pointercancel",end);
  wheel.addEventListener("mouseenter",function(){hover=true;});
  wheel.addEventListener("mouseleave",function(){hover=false;});
  wheel.addEventListener("focusin",function(){hover=true;});
  wheel.addEventListener("focusout",function(){hover=false;});
  window.addEventListener("resize",layout);
  layout(); requestAnimationFrame(tick);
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
  /* نطاق زمني اختياري يقرأ كل مرة: تبديل اللون يبدّل الفيديو ونطاقه معًا */
  function range(){ return {t0:parseFloat(video.dataset.bgStart)||0,
                            t1:parseFloat(video.dataset.bgEnd)||0}; }
  function curve(p){
    p=Math.min(1,Math.max(0,p));
    return p - A*Math.sin(2*Math.PI*chapters*p)/(2*Math.PI*chapters);
  }
  function timeAt(p){
    var r=range();
    var end=r.t1>0?Math.min(r.t1,duration-0.05):Math.max(0,duration-0.05);
    return r.t0+curve(p)*Math.max(0,end-r.t0);
  }
  function update(){
    if(!duration) return;
    target=timeAt(progressFn());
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
  function onMeta(){ duration=video.duration||0; ready=true; current=target=timeAt(progressFn());
    try{ video.currentTime=current; }catch(e){} update(); }
  video.addEventListener("loadedmetadata",onMeta); /* يعمل أيضًا بعد تبديل لون/فيديو */
  if(video.readyState>=1&&video.duration) onMeta();
  window.__rdScrollCamRefresh=update;
  video.addEventListener("canplay",function(){ ready=true; update(); });
  window.addEventListener("scroll",update,{passive:true});
  window.addEventListener("resize",update);
  update();
}

/* صفحة الهبوط: سكرول الصفحة كلها يقود كاميرا المنتج تنازليًا عبر 4 محطات نص */
(function(){
  var video=document.querySelector(".lp-hero-video");
  if(!video) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  video.preload="auto";
  /* تهيئة الإطار الأول على هاتف حقيقي: تشغيل صامت قصير ثم إيقاف،
     فلا يبقى الفيديو فارغًا/شفافًا فوق الملصق. السكرول يقوده بعدها. */
  var primed=false;
  function prime(){ if(primed) return; primed=true;
    var t0=parseFloat(video.dataset.bgStart)||0;
    if(t0>0){ try{ video.currentTime=t0; }catch(e){} }
    var pr=video.play(); if(pr&&pr.then) pr.then(function(){ video.pause();
      if(t0>0&&video.currentTime<t0){ try{ video.currentTime=t0; }catch(e){} } }).catch(function(){}); }
  if(video.readyState>=2) prime(); else video.addEventListener("loadeddata",prime,{once:true});
  var total=0; function measure(){ total=document.documentElement.scrollHeight-window.innerHeight; }
  measure(); window.addEventListener("resize",measure);
  window.addEventListener("load",measure); setTimeout(measure,2500);
  scrollCam(video,function(){
    return total>0?Math.min(1,Math.max(0,window.scrollY/total)):0;
  },4);
})();


/* ===== مبدّل ألوان المنتج (قاعدة فهمي: صفحة واحدة لكل منتج) =====
   يغيّر الفيديو والصور والقطع والاسم والمحتويات والسلة، ويحدّث الرابط
   ?color=... حتى يصل رابط تيك توك على اللون نفسه مختارًا. */
(function(){
  var dataEl=document.getElementById("colorData"); if(!dataEl) return;
  var colors=[]; try{ colors=JSON.parse(dataEl.textContent); }catch(e){}
  if(!colors.length) return;
  var base="../../";
  function byId(id){ return colors.filter(function(c){return c.id===id;})[0]; }
  function apply(color, updateUrl){
    if(!color) return;
    document.body.dataset.colorId=color.id;
    document.body.dataset.colorName=color.name;
    document.body.dataset.productName=color.fullName;
    document.title=color.fullName+" — رمضانيات ديزاين";
    document.querySelectorAll("[data-color-label]").forEach(function(el){el.textContent=color.name;});
    document.querySelectorAll("[data-color-fullname]").forEach(function(el){el.textContent=color.fullName;});
    document.querySelectorAll(".color-btn").forEach(function(b){
      b.setAttribute("aria-pressed", String(b.dataset.color===color.id)); });
    var desc=document.getElementById("colorDescription");
    if(desc) desc.textContent=color.description;
    var list=document.getElementById("contentsList");
    if(list){ list.innerHTML=""; color.contents.forEach(function(c){
      var li=document.createElement("li"); li.textContent=c; list.appendChild(li); }); }
    var poster=document.getElementById("bgPoster");
    if(poster) poster.src=base+color.poster;
    var video=document.querySelector(".lp-hero-video");
    if(video){
      video.dataset.bgStart=color.bgStart||0;
      video.dataset.bgEnd=color.bgEnd||"";
      video.poster=base+color.poster;
      var src=document.getElementById("bgVideoSrc");
      var want=new URL(base+color.video, document.baseURI).href;
      if(src && src.src!==want){
        src.src=want; video.load();
        /* تهيئة إطار اللون الجديد على هاتف حقيقي، ثم يقوده السكرول */
        var prime=function(){ var t0=parseFloat(color.bgStart)||0;
          if(t0>0){ try{video.currentTime=t0;}catch(e){} }
          var pr=video.play(); if(pr&&pr.then) pr.then(function(){video.pause();}).catch(function(){}); };
        if(video.readyState>=2) prime();
        else video.addEventListener("loadeddata",prime,{once:true});
      }
      if(window.__rdScrollCamRefresh) window.__rdScrollCamRefresh();
    }
    if(window.__rdStageSet) window.__rdStageSet(color);
    if(window.__rdWheelSet) window.__rdWheelSet(color.pieces);
    var note=document.getElementById("orderNote"); if(note) note.textContent="";
    if(window.__rdRefreshWhatsapp) window.__rdRefreshWhatsapp();
    if(updateUrl){
      var u=new URL(location.href); u.searchParams.set("color",color.id);
      history.replaceState(null,"",u.pathname+u.search+u.hash);
    }
    window.__rdCurrentColor=color.id;
  }
  document.querySelectorAll(".color-btn").forEach(function(b){
    b.addEventListener("click",function(){ apply(byId(b.dataset.color), true); });
  });
  var wanted=new URLSearchParams(location.search).get("color");
  if(wanted && byId(wanted) && wanted!==document.body.dataset.colorId) apply(byId(wanted), false);
  else window.__rdCurrentColor=document.body.dataset.colorId;
  window.__rdApplyColor=function(id){ apply(byId(id), true); };
})();
