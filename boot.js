"use strict";
/* Start-up: runs after products.js, store.js and account.js are loaded. */
(async function boot() {
  try { await Auth.seed(); } catch (e) { console.warn("Account seed skipped", e); }
  renderUserIcon();
  window.addEventListener("hashchange", route);
  route();
  Api.probe();                       // enables order mirroring when local-server.js is running
  // Placeholder fallback if a product photo ever fails to load.
  document.addEventListener("error", e => {
    const t = e.target;
    if (t && t.tagName === "IMG" && !t.dataset.fallback) { t.dataset.fallback = "1"; t.src = "logo.svg"; t.style.objectFit = "contain"; t.style.padding = "18%"; }
  }, true);
})();
