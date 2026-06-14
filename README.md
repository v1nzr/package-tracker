# Package Tracker

A modern Manifest V3 Chrome extension for personal package tracking. It detects
tracking numbers from major couriers and takes you straight to each courier's
own tracking page — **no API keys, no accounts, completely free.**

## Features

- **Detects numbers automatically** on any page you visit (order confirmations,
  shipping emails in webmail, etc.) and offers to add them from the popup.
- **Right-click → "Track package"** on any selected tracking number — saves it
  and opens the courier's tracking page immediately.
- **Manual entry** with live carrier hinting as you type.
- Recognizes **USPS, UPS, FedEx, DHL, Amazon Logistics**, Canada Post, Royal
  Mail, and more. You can correct/choose the courier per package from a dropdown.
- One-click **"Track on courier site"** deep-links into the carrier's page with
  the number pre-filled. Unknown carriers fall back to a web search.
- Add a **note** to each package, **mark items received**, copy numbers, and a
  toolbar badge shows your active package count. Everything is stored locally.

## Why link-out (and not live status in the popup)?

As of 2026 there's no free way to show live delivery status for *all* carriers:
the major tracking aggregators (AfterShip, 17TRACK, EasyPost, …) are paid, and
of the carriers with free direct APIs, **USPS now charges** and **Amazon has no
public API at all**. Link-out is the only approach that's free and works for
every carrier — so the extension organizes your numbers and gets you to the live
status on the courier's own page in one click.

If you later want live status inside the popup for UPS/FedEx/DHL, those carriers
have free developer APIs and the code is structured to add that — ask and it can
be wired in.

## Install

1. Go to `chrome://extensions`.
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select this `PackageTracker` folder.

That's it — no keys or sign-up. Paste a tracking number into the popup, or let it
auto-detect on shipping pages.

## How it works

| File | Role |
|------|------|
| `manifest.json` | MV3 config, permissions (`storage`, `contextMenus`), content-script registration |
| `background.js` | Service worker: context menu, storage, detection cache, toolbar badge |
| `content.js` | Scans pages for tracking numbers and reports candidates |
| `lib/carriers.js` | Tracking-number pattern detection / classification |
| `lib/links.js` | Per-courier tracking-page URL builder |
| `lib/store.js` | `chrome.storage.local` wrapper for packages |
| `popup/` | Main UI (package list, add form, page detections) |

## Regenerating icons

```bash
node tools/generate_icons.mjs
```

## Notes

- Auto-detection of ambiguous all-numeric tracking numbers only triggers near
  tracking-related keywords to keep noise low; distinctive formats (UPS `1Z…`,
  Amazon `TBA…`, USPS `S10`) are always recognized.
- All data stays on your machine in `chrome.storage.local`. Nothing is sent
  anywhere except when you click through to a courier's tracking page.
