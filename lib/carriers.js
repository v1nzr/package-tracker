// Carrier detection. Loaded as a classic script in the content-script world
// and imported for side effects by the (module) service worker. In both cases
// it attaches its API to globalThis so either context can use it.
(function (g) {
  "use strict";

  // AfterShip courier "slug" values are used when we want to hint the API.
  // Order matters: the most distinctive patterns are listed first so a number
  // is attributed to the carrier with the strongest signal.
  const PATTERNS = [
    {
      carrier: "UPS",
      slug: "ups",
      // 1Z + 16 alphanumeric chars.
      re: /\b1Z[0-9A-Z]{16}\b/gi,
      confident: true,
    },
    {
      carrier: "Amazon",
      slug: "amazon",
      // Amazon Logistics: TBA + 12 digits (sometimes 13).
      re: /\bTBA\d{12,13}\b/gi,
      confident: true,
    },
    {
      carrier: "USPS",
      slug: "usps",
      // S10 international format: 2 letters, 9 digits, 2 letters.
      re: /\b[A-Z]{2}\d{9}[A-Z]{2}\b/gi,
      confident: true,
    },
    {
      carrier: "FedEx",
      slug: "fedex",
      // FedEx SmartPost / Ground 96 + 20 digits (22 total).
      re: /\b96\d{20}\b/g,
      confident: true,
    },
    {
      carrier: "DHL",
      slug: "dhl",
      // DHL eCommerce style prefixes (GM/LX/RX/CN/SG + digits) or JD + 18.
      re: /\b(?:GM|LX|RX|CN|SG)\d{8,}\b|\bJD\d{18}\b/gi,
      confident: true,
    },
    {
      carrier: "USPS",
      slug: "usps",
      // USPS IMpb: 20–22 digits, commonly starting 92/93/94/95/420.
      re: /\b(?:92|93|94|95|420\d{5})\d{18,20}\b/g,
      confident: false,
    },
  ];

  // Generic numeric runs that real carriers use but that are ambiguous on their
  // own (FedEx 12/15, generic 20-22). We only surface these when they sit close
  // to a tracking-related keyword, to keep page auto-detection low-noise.
  const AMBIGUOUS_NUMERIC = /\b\d{12}\b|\b\d{15}\b|\b\d{18,22}\b/g;
  const KEYWORDS = /(track|tracking|shipment|shipped|delivery|parcel|package|courier|airbill|waybill|consignment|ups|fedex|usps|dhl|carrier)/i;

  function clean(s) {
    return s.replace(/\s+/g, "").toUpperCase();
  }

  // Returns [{ number, carrier, slug, confident }] from confident patterns.
  function detectConfident(text) {
    const out = [];
    const seen = new Set();
    for (const p of PATTERNS) {
      p.re.lastIndex = 0;
      let m;
      while ((m = p.re.exec(text)) !== null) {
        const number = clean(m[0]);
        if (seen.has(number)) continue;
        seen.add(number);
        out.push({ number, carrier: p.carrier, slug: p.slug, confident: p.confident });
      }
    }
    return out;
  }

  // Returns candidate numbers that appear within ~40 chars of a keyword.
  function detectNearKeyword(text) {
    const out = [];
    const seen = new Set();
    let m;
    AMBIGUOUS_NUMERIC.lastIndex = 0;
    while ((m = AMBIGUOUS_NUMERIC.exec(text)) !== null) {
      const number = m[0];
      if (seen.has(number)) continue;
      const start = Math.max(0, m.index - 40);
      const end = Math.min(text.length, m.index + number.length + 40);
      const context = text.slice(start, end);
      if (KEYWORDS.test(context)) {
        seen.add(number);
        out.push({ number, carrier: null, slug: null, confident: false });
      }
    }
    return out;
  }

  // Full page/text scan: confident matches first, then keyword-adjacent numbers.
  function detectAll(text) {
    const confident = detectConfident(text);
    const taken = new Set(confident.map((c) => c.number));
    const near = detectNearKeyword(text).filter((c) => !taken.has(c.number));
    return [...confident, ...near];
  }

  // Single-value classification, e.g. for right-click / manual entry.
  function classify(raw) {
    const number = clean(raw);
    for (const p of PATTERNS) {
      p.re.lastIndex = 0;
      if (p.re.test(number)) {
        return { number, carrier: p.carrier, slug: p.slug, confident: p.confident };
      }
    }
    return { number, carrier: null, slug: null, confident: false };
  }

  g.PackageCarriers = { PATTERNS, detectAll, detectConfident, detectNearKeyword, classify, clean };
})(typeof globalThis !== "undefined" ? globalThis : self);
