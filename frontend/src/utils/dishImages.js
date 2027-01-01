export const VEG_DISH_IMAGES = [
  "/dishes/paneer-butter-masala-thali.jpg",
  "/dishes/gujarati-satvik-thali.jpg",
  "/dishes/maharashtrian-puran-poli-thali.jpg",
  "/dishes/masala-dosa-south-thali.jpg",
  "/dishes/palak-paneer-roti-meal.jpg",
  "/dishes/kadhai-paneer-veg-thali.jpg",
  "/dishes/aloo-paratha-curd-butter.jpg",
  "/dishes/puneri-misal-pav-special.jpg",
  "/dishes/homestyle-gulab-jamun-thali.jpg",
  "/dishes/daily-student-mess-thali.jpg",
  "/dishes/double-curry-paneer-rice-feast.jpg",
  "/dishes/aromatic-veg-pulao-platter.jpg",
  "/dishes/north-indian-copper-handi-spread.jpg",
];

// Kept strictly Veg-first / Paneer Handi / Regional Thalis by default even for Veg & Non-Veg messes,
// since most Indian messes serve veg meals on most days of the week.
const REGIONAL_POOLS = {
  south: [
    "/dishes/masala-dosa-south-thali.jpg",
    "/dishes/aromatic-veg-pulao-platter.jpg",
    "/dishes/daily-student-mess-thali.jpg",
    "/dishes/paneer-butter-masala-thali.jpg",
  ],
  gujarat: [
    "/dishes/gujarati-satvik-thali.jpg",
    "/dishes/homestyle-gulab-jamun-thali.jpg",
    "/dishes/daily-student-mess-thali.jpg",
    "/dishes/paneer-butter-masala-thali.jpg",
  ],
  north: [
    "/dishes/north-indian-copper-handi-spread.jpg",
    "/dishes/aloo-paratha-curd-butter.jpg",
    "/dishes/double-curry-paneer-rice-feast.jpg",
    "/dishes/palak-paneer-roti-meal.jpg",
    "/dishes/kadhai-paneer-veg-thali.jpg",
    "/dishes/homestyle-gulab-jamun-thali.jpg",
  ],
  maharashtra: [
    "/dishes/maharashtrian-puran-poli-thali.jpg",
    "/dishes/puneri-misal-pav-special.jpg",
    "/dishes/paneer-butter-masala-thali.jpg",
    "/dishes/kadhai-paneer-veg-thali.jpg",
    "/dishes/daily-student-mess-thali.jpg",
    "/dishes/homestyle-gulab-jamun-thali.jpg",
    "/dishes/north-indian-copper-handi-spread.jpg",
    "/dishes/double-curry-paneer-rice-feast.jpg",
  ],
};

function hashString(str) {
  let hash = 0;
  const s = String(str || "messta");
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getRegionalVegPool({ name, locality, city }) {
  const context = `${name || ""} ${locality || ""} ${city || ""}`.toLowerCase();

  if (/\b(south|udupi|dosa|idli|bangalore|bengaluru|chennai|hyderabad|mysore|kerala|tamil|andhra|madras)\b/.test(context)) {
    return REGIONAL_POOLS.south;
  }
  if (/\b(gujarat|gujarati|satvik|jain|ahmedabad|surat|vadodara|rajkot|kathiyawadi)\b/.test(context)) {
    return REGIONAL_POOLS.gujarat;
  }
  if (/\b(delhi|punjab|punjabi|chandigarh|noida|gurgaon|gurugram|jaipur|lucknow|paratha|north|baner|wakad|hinjewadi|viman nagar)\b/.test(context)) {
    return REGIONAL_POOLS.north;
  }
  if (/\b(pune|puneri|mumbai|thane|nashik|nagpur|kolhapur|alandi|kothrud|fc road|karve|sadashiv|shivajinagar|katraj|bibwewadi|narhe|pimpri|akurdi|dhankawadi|lohegaon|maharashtra|maratha|mauli|indrayani)\b/.test(context)) {
    return REGIONAL_POOLS.maharashtra;
  }

  return VEG_DISH_IMAGES;
}

export function pickDishImageForMess({ id, name, locality, city } = {}) {
  const pool = getRegionalVegPool({ name, locality, city });
  const seed = `${id || ""}:${name || ""}:${locality || ""}:${city || ""}`;
  return pool[hashString(seed) % pool.length];
}

export function resolveMessCoverImage(mess) {
  const raw = String(mess?.imageUrl || "").trim();
  const isLegacyPlaceholder =
    !raw ||
    raw.includes("photo-1546069901-ba9599a7e63c") ||
    raw.includes("photo-1565557623262-b51c2513a641");

  if (!isLegacyPlaceholder) {
    return raw;
  }

  return pickDishImageForMess({
    id: mess?._id || mess?.id,
    name: mess?.name,
    locality: mess?.locality,
    city: mess?.address?.city || mess?.city,
  });
}
