// Service worker: context menu, storage-backed message handling, per-tab
// detection cache, and the toolbar badge. No network calls — packages are
// tracked by deep-linking to each courier's own tracking page.

import "./lib/carriers.js"; // side-effect: defines globalThis.PackageCarriers
import * as store from "./lib/store.js";
import { buildTrackingUrl, carrierName } from "./lib/links.js";

const CONTEXT_MENU_ID = "track-package";

// Per-tab cache of tracking numbers the content script found on the page.
const detectionsByTab = new Map();

// ----- lifecycle -------------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: CONTEXT_MENU_ID,
    title: 'Track package "%s"',
    contexts: ["selection"],
  });
  updateBadge();
});

chrome.runtime.onStartup.addListener(updateBadge);

// ----- context menu ----------------------------------------------------------

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !info.selectionText) return;
  const c = globalThis.PackageCarriers.classify(info.selectionText);
  await addPackage(c.number, c.slug);
  // Open the courier's tracking page right away.
  chrome.tabs.create({ url: buildTrackingUrl(c.slug, c.number) });
});

// ----- messaging -------------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sender)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: err.message }));
  return true; // keep the channel open for the async response
});

async function handleMessage(msg, sender) {
  switch (msg.type) {
    case "getState":
      return { packages: await store.listPackages() };
    case "addPackage":
      return addPackage(msg.number, msg.slug);
    case "updatePackage": {
      const pkg = await store.updatePackage(msg.number, msg.patch);
      await updateBadge();
      return pkg;
    }
    case "removePackage":
      await store.removePackage(msg.number);
      await updateBadge();
      return true;
    case "getDetections": {
      const tabId = msg.tabId ?? sender.tab?.id;
      return untrackedDetections(tabId);
    }
    case "detected":
      if (sender.tab?.id != null) detectionsByTab.set(sender.tab.id, msg.candidates || []);
      return true;
    default:
      throw new Error(`Unknown message: ${msg.type}`);
  }
}

chrome.tabs.onRemoved.addListener((tabId) => detectionsByTab.delete(tabId));

// ----- core ------------------------------------------------------------------

async function addPackage(number, slug) {
  if (!number) throw new Error("No tracking number provided.");
  const guess = globalThis.PackageCarriers.classify(number);
  const useSlug = slug || guess.slug || null;
  const saved = await store.savePackage({
    number,
    slug: useSlug,
    carrier: useSlug ? carrierName(useSlug) : "Unknown carrier",
    addedAt: Date.now(),
  });
  await updateBadge();
  return saved;
}

function untrackedDetections(tabId) {
  const candidates = detectionsByTab.get(tabId) || [];
  return store.getPackages().then((tracked) =>
    candidates.filter((c) => !tracked[c.number])
  );
}

async function updateBadge() {
  const packages = await store.listPackages();
  const active = packages.filter((p) => !p.archived).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" });
  await chrome.action.setBadgeText({ text: active ? String(active) : "" });
}
