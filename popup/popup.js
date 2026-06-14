import "../lib/carriers.js"; // side-effect: globalThis.PackageCarriers
import { COURIERS, buildTrackingUrl, carrierName } from "../lib/links.js";

const $ = (sel, root = document) => root.querySelector(sel);

const els = {
  banner: $("#banner"),
  detected: $("#detected"),
  form: $("#add-form"),
  input: $("#add-input"),
  addBtn: $("#add-btn"),
  hint: $("#add-hint"),
  list: $("#list"),
  tpl: $("#card-tpl"),
};

// ----- messaging -------------------------------------------------------------

function send(msg) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(msg, (res) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!res?.ok) return reject(new Error(res?.error || "Something went wrong."));
      resolve(res.data);
    });
  });
}

// ----- init ------------------------------------------------------------------

async function init() {
  const { packages } = await send({ type: "getState" });
  renderList(packages);
  loadDetections();
}

async function refreshState() {
  const { packages } = await send({ type: "getState" });
  renderList(packages);
  loadDetections();
}

// ----- detections on current page -------------------------------------------

async function loadDetections() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  let candidates = [];
  try {
    candidates = await send({ type: "getDetections", tabId: tab.id });
  } catch {
    return;
  }
  if (!candidates.length) {
    els.detected.classList.add("hidden");
    return;
  }
  els.detected.innerHTML = `<div class="detected-title">Found on this page</div>`;
  for (const c of candidates) {
    const chip = document.createElement("span");
    chip.className = "chip";
    const label = document.createElement("span");
    label.textContent = c.carrier ? `${c.carrier} · ${c.number}` : c.number;
    const btn = document.createElement("button");
    btn.textContent = "Add";
    btn.addEventListener("click", () => addNumber(c.number, c.slug, chip));
    chip.append(label, btn);
    els.detected.appendChild(chip);
  }
  els.detected.classList.remove("hidden");
}

// ----- add -------------------------------------------------------------------

els.input.addEventListener("input", () => {
  const v = els.input.value.trim();
  if (!v) return (els.hint.textContent = "");
  const { carrier } = globalThis.PackageCarriers.classify(v);
  els.hint.textContent = carrier ? `Looks like ${carrier}` : "Carrier unknown — you can set it after adding";
});

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const v = els.input.value.trim();
  if (v) addNumber(globalThis.PackageCarriers.clean(v));
});

async function addNumber(number, slug, chipEl) {
  clearBanner();
  els.addBtn.disabled = true;
  try {
    await send({ type: "addPackage", number, slug });
    els.input.value = "";
    els.hint.textContent = "";
    chipEl?.remove();
    await refreshState();
  } catch (err) {
    showBanner(err.message, true);
  } finally {
    els.addBtn.disabled = false;
  }
}

// ----- list rendering --------------------------------------------------------

function renderList(packages) {
  els.list.innerHTML = "";
  if (!packages.length) {
    els.list.innerHTML = `<div class="empty"><span class="emoji">📭</span>No packages yet.<br>Paste a tracking number above to start.</div>`;
    return;
  }
  // Active first, then archived (received) at the bottom.
  const active = packages.filter((p) => !p.archived);
  const archived = packages.filter((p) => p.archived);
  for (const pkg of active) els.list.appendChild(renderCard(pkg));
  if (archived.length) {
    const div = document.createElement("div");
    div.className = "section-label";
    div.textContent = "Received";
    els.list.appendChild(div);
    for (const pkg of archived) els.list.appendChild(renderCard(pkg));
  }
}

function renderCard(pkg) {
  const node = els.tpl.content.cloneNode(true);
  const card = $(".card", node);
  if (pkg.archived) card.classList.add("archived");

  // carrier picker — lets the user correct/choose the courier (drives the link)
  const select = $(".carrier-select", card);
  for (const c of COURIERS) {
    const opt = new Option(c.name, c.slug, false, c.slug === pkg.slug);
    select.add(opt);
  }
  if (!pkg.slug) select.add(new Option("Unknown", "", true, true));
  select.addEventListener("change", async () => {
    const slug = select.value || null;
    await send({
      type: "updatePackage",
      number: pkg.number,
      patch: { slug, carrier: slug ? carrierName(slug) : "Unknown carrier" },
    });
    pkg.slug = slug;
    track.href = buildTrackingUrl(slug, pkg.number);
  });

  // number (click to copy)
  const numBtn = $(".number", card);
  numBtn.textContent = pkg.number;
  numBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText(pkg.number);
    numBtn.classList.add("copied");
    setTimeout(() => numBtn.classList.remove("copied"), 1500);
  });

  // note
  const note = $(".note", card);
  note.value = pkg.note || "";
  const saveNote = () => {
    if ((pkg.note || "") === note.value) return;
    pkg.note = note.value;
    send({ type: "updatePackage", number: pkg.number, patch: { note: note.value } });
  };
  note.addEventListener("blur", saveNote);
  note.addEventListener("keydown", (e) => {
    if (e.key === "Enter") note.blur();
  });

  // meta (added date)
  $(".meta", card).textContent = pkg.addedAt ? `Added ${formatDate(pkg.addedAt)}` : "";

  // track link
  const track = $(".track-btn", card);
  track.href = buildTrackingUrl(pkg.slug, pkg.number);

  // archive / unarchive
  const archive = $(".archive", card);
  archive.textContent = pkg.archived ? "Restore" : "Mark received";
  archive.addEventListener("click", async () => {
    await send({ type: "updatePackage", number: pkg.number, patch: { archived: !pkg.archived } });
    await refreshState();
  });

  // remove
  $(".card-remove", card).addEventListener("click", async () => {
    await send({ type: "removePackage", number: pkg.number });
    await refreshState();
  });

  return card;
}

// ----- helpers ---------------------------------------------------------------

function showBanner(html, isError = false) {
  els.banner.innerHTML = html;
  els.banner.classList.toggle("error", isError);
  els.banner.classList.remove("hidden");
}
function clearBanner() {
  els.banner.classList.add("hidden");
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

init();
