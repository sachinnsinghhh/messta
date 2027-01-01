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

export const NONVEG_DISH_IMAGES = [
  "/dishes/kolhapuri-chicken-thali.jpg",
  "/dishes/butter-chicken-garlic-naan.jpg",
  "/dishes/spiced-chicken-masala-handi.jpg",
  "/dishes/egg-masala-curry-thali.jpg",
  "/dishes/kokani-fish-curry-thali.jpg",
  "/dishes/tandoori-chicken-platter.jpg",
  "/dishes/roasted-masala-chicken-mint.jpg",
  "/dishes/brass-maharaja-dining-thali.jpg",
];

export const ALL_DISH_IMAGES = [...VEG_DISH_IMAGES, ...NONVEG_DISH_IMAGES];

function hashString(str) {
  let hash = 0;
  const s = String(str || "messta");
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function pickDishImageForMess({ id, name, cuisineType } = {}) {
  const isNonVeg = /non|egg|both/i.test(String(cuisineType || ""));
  const pool = isNonVeg ? NONVEG_DISH_IMAGES : VEG_DISH_IMAGES;
  const idx = hashString(`${id || ""}:${name || ""}`) % pool.length;
  return pool[idx];
}

export function resolveMessCoverImage(mess) {
  const raw = String(mess?.imageUrl || "").trim();
  if (raw && !raw.includes("photo-1546069901-ba9599a7e63c") && !raw.includes("photo-1565557623262-b51c2513a641")) {
    return raw;
  }
  return pickDishImageForMess({
    id: mess?._id || mess?.id,
    name: mess?.name,
    cuisineType: mess?.cuisineType,
  });
}
