const VEG_DISH_IMAGES = [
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

// Always default to Veg Thalis, Paneer Handis & regional veg meals for newly registered outlets,
// even when cuisineType allows non-veg days, so listings reflect daily veg spreads cleanly.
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

function pickDishImageForMess({ id, name, locality, city } = {}) {
  const pool = getRegionalVegPool({ name, locality, city });
  const seed = `${id || ""}:${name || ""}:${locality || ""}:${city || ""}`;
  return pool[hashString(seed) % pool.length];
}

module.exports = {
  VEG_DISH_IMAGES,
  pickDishImageForMess,
};
