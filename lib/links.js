// Builds "track on the courier's own site" URLs. No API — this is the whole
// point of the link-out design: we just deep-link to each carrier's tracking
// page with the number pre-filled.

// Couriers we can deep-link, in the order shown in the manual carrier picker.
export const COURIERS = [
  { slug: "usps", name: "USPS" },
  { slug: "ups", name: "UPS" },
  { slug: "fedex", name: "FedEx" },
  { slug: "dhl", name: "DHL" },
  { slug: "amazon", name: "Amazon" },
  { slug: "canada-post", name: "Canada Post" },
  { slug: "royal-mail", name: "Royal Mail" },
];

const NAMES = Object.fromEntries(COURIERS.map((c) => [c.slug, c.name]));

const TEMPLATES = {
  usps: (n) => `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`,
  ups: (n) => `https://www.ups.com/track?loc=en_US&tracknum=${n}`,
  fedex: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}`,
  dhl: (n) => `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`,
  amazon: (n) => `https://track.amazon.com/tracking/${n}`,
  "canada-post": (n) =>
    `https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=${n}`,
  "royal-mail": (n) => `https://www.royalmail.com/track-your-item#/tracking-results/${n}`,
};

export function carrierName(slug) {
  return NAMES[slug] || "Unknown carrier";
}

// Returns the best tracking URL for a number. Falls back to a web search when
// the carrier is unknown, which still lands the user on a useful page.
export function buildTrackingUrl(slug, number) {
  const n = encodeURIComponent(number);
  const make = slug && TEMPLATES[slug];
  if (make) return make(n);
  return `https://www.google.com/search?q=${encodeURIComponent(number + " tracking")}`;
}
