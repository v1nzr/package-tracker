// Scans the visible page for tracking numbers and reports candidates to the
// service worker, which the popup then surfaces as "found on this page".
(function () {
  "use strict";
  if (!globalThis.PackageCarriers) return;

  let lastFingerprint = "";

  function scan() {
    const text = (document.body?.innerText || "").slice(0, 200000);
    if (!text) return;
    let candidates;
    try {
      candidates = globalThis.PackageCarriers.detectAll(text);
    } catch {
      return;
    }
    const fingerprint = candidates.map((c) => c.number).join(",");
    if (fingerprint === lastFingerprint) return; // nothing new
    lastFingerprint = fingerprint;
    try {
      chrome.runtime.sendMessage({ type: "detected", candidates });
    } catch {
      /* extension context may be invalidated on reload */
    }
  }

  let timer = null;
  function scheduleScan() {
    clearTimeout(timer);
    timer = setTimeout(scan, 1200);
  }

  scheduleScan();

  // Re-scan when the page mutates (e.g. SPA navigations, lazy-loaded content).
  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
