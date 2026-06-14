// Thin wrapper over chrome.storage.local for tracked packages.
// (No settings needed in the link-out design — there are no API keys.)

const PACKAGES_KEY = "packages";

// Packages are keyed by normalized tracking number.
export async function getPackages() {
  const { [PACKAGES_KEY]: p } = await chrome.storage.local.get(PACKAGES_KEY);
  return p || {};
}

export async function getPackage(number) {
  const all = await getPackages();
  return all[number] || null;
}

export async function savePackage(pkg) {
  const all = await getPackages();
  const existing = all[pkg.number] || {};
  all[pkg.number] = { ...existing, ...pkg, updatedAt: Date.now() };
  await chrome.storage.local.set({ [PACKAGES_KEY]: all });
  return all[pkg.number];
}

export async function updatePackage(number, patch) {
  const all = await getPackages();
  if (!all[number]) return null;
  all[number] = { ...all[number], ...patch, updatedAt: Date.now() };
  await chrome.storage.local.set({ [PACKAGES_KEY]: all });
  return all[number];
}

export async function removePackage(number) {
  const all = await getPackages();
  delete all[number];
  await chrome.storage.local.set({ [PACKAGES_KEY]: all });
}

export async function listPackages() {
  const all = await getPackages();
  return Object.values(all).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}
