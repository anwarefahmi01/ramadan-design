/* طبقة بيانات المتجر.
   المنتجات في data/products.json والإعدادات العامة في assets/js/config.js،
   ويُسيَّران داخليًا في ملفات مستودع GitHub ثم يعيد GitHub Pages النشر.
   المتصفح يحفظ سلة الزبونة محليًا فقط؛ الطلبات تُرسل عبر واتساب أو خاص تيك توك. */
(function () {
  "use strict";
  var CART_KEY = "rd_cart_v1";

  function getCart() {
    try {
      var value = localStorage.getItem(CART_KEY);
      var cart = value ? JSON.parse(value) : [];
      return Array.isArray(cart) ? cart : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
    catch (e) { /* تخزين ممتلئ/محظور: المتجر يستمر بلا حفظ السلة */ }
  }

  window.StoreData = {
    getConfig: function () { return window.STORE_CONFIG || {}; },
    getCatalog: function () {
      return fetch("data/products.json", { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error("تعذر تحميل بيانات المنتجات (" + r.status + ")");
        return r.json();
      });
    },
    getCart: getCart,
    saveCart: saveCart
  };
})();
