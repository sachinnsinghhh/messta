// ─────────────────────────────────────────────────────────────────────────────
// MESSTA MARKETING DEMO SEED UTILITY (18 Realistic Pune Campus Messes)
// ─────────────────────────────────────────────────────────────────────────────
// Usage:
//   Seed / refresh 18 demo messes: node backend/scripts/seedDemoMesses.js
//   Remove only demo messes:       node backend/scripts/seedDemoMesses.js --cleanup
//
// Safely tags demo outlets with ownerEmail = "demo.partner@messta.in" so real
// partner messes (like annapurna, moms, etc.) are never modified or deleted.
// ─────────────────────────────────────────────────────────────────────────────

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Mess = require("../src/models/mess");
const MessPlan = require("../src/models/MessPlan");
const Order = require("../src/models/order");
const Subscription = require("../src/models/Subscription");
const SettlementPayout = require("../src/models/SettlementPayout");
const { calculateMembershipPricing } = require("../src/utils/membershipPricing");

const DEMO_OWNER_EMAIL = "demo.partner@messta.in";

const DEMO_STUDENTS = [
  { name: "Aarav Kulkarni", email: "aarav.k@demo.messta.in", phone: "9822011001" },
  { name: "Sneha Deshmukh", email: "sneha.d@demo.messta.in", phone: "9822011002" },
  { name: "Rohan Patil", email: "rohan.p@demo.messta.in", phone: "9822011003" },
  { name: "Priya Joshi", email: "priya.j@demo.messta.in", phone: "9822011004" },
  { name: "Omkar Shinde", email: "omkar.s@demo.messta.in", phone: "9822011005" },
  { name: "Tanvi More", email: "tanvi.m@demo.messta.in", phone: "9822011006" },
  { name: "Yash Kadam", email: "yash.k@demo.messta.in", phone: "9822011007" },
  { name: "Ananya Gokhale", email: "ananya.g@demo.messta.in", phone: "9822011008" },
  { name: "Siddharth Pawar", email: "sid.p@demo.messta.in", phone: "9822011009" },
  { name: "Neha Bhosale", email: "neha.b@demo.messta.in", phone: "9822011010" },
];

const DEMO_BANKS = [
  { bankName: "HDFC Bank", ifscPrefix: "HDFC00010" },
  { bankName: "State Bank of India", ifscPrefix: "SBIN00045" },
  { bankName: "ICICI Bank", ifscPrefix: "ICIC00008" },
  { bankName: "Bank of Maharashtra", ifscPrefix: "MAHB00003" },
];

const formatISTDateOffset = (daysAgo = 0) => {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 - daysAgo * 86400000;
  return new Date(istMs).toISOString().split("T")[0];
};

const FOOD_IMAGES = {
  vegThali1: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80",
  vegThali2: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
  specialThali: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
  nonVeg1: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
  eggCurry: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80",
};

const computeThaliPriceFromPlan = (plan) => {
  const perTokenBase = Number(plan.price) / Math.max(1, Number(plan.totalTokens));
  return Math.max(30, calculateMembershipPricing(perTokenBase).totalPrice);
};

const buildDemoSpreads = (hasBreakfast = false) => {
  const base = [
    {
      id: "lunch",
      name: "Lunch Spread",
      icon: "☀️",
      timing: "11:30 AM – 02:30 PM",
      description: "Freshly cooked afternoon thalis & unlimited rotis.",
    },
    {
      id: "dinner",
      name: "Dinner Spread",
      icon: "🌙",
      timing: "07:00 PM – 10:30 PM",
      description: "Warm homestyle evening thalis & daily specials.",
    },
  ];
  if (hasBreakfast) {
    base.unshift({
      id: "morning",
      name: "Morning Breakfast",
      icon: "🌅",
      timing: "07:30 AM – 10:30 AM",
      description: "Poha, Upma, Idli-Sambar & hot chai.",
    });
  }
  return base;
};

const buildDemoTimeSlots = (lCaps, lBooked, dCaps, dBooked) => ({
  lunch: [
    { id: "slot_l1", timeWindow: "12:00 PM – 12:30 PM", maxCapacity: lCaps[0], bookedCount: lBooked[0] },
    { id: "slot_l2", timeWindow: "12:30 PM – 01:00 PM", maxCapacity: lCaps[1], bookedCount: lBooked[1] },
    { id: "slot_l3", timeWindow: "01:00 PM – 01:30 PM", maxCapacity: lCaps[2], bookedCount: lBooked[2] },
    { id: "slot_l4", timeWindow: "01:30 PM – 02:00 PM", maxCapacity: lCaps[3], bookedCount: lBooked[3] },
  ],
  dinner: [
    { id: "slot_d1", timeWindow: "07:30 PM – 08:00 PM", maxCapacity: dCaps[0], bookedCount: dBooked[0] },
    { id: "slot_d2", timeWindow: "08:00 PM – 08:30 PM", maxCapacity: dCaps[1], bookedCount: dBooked[1] },
    { id: "slot_d3", timeWindow: "08:30 PM – 09:00 PM", maxCapacity: dCaps[2], bookedCount: dBooked[2] },
    { id: "slot_d4", timeWindow: "09:00 PM – 09:30 PM", maxCapacity: dCaps[3], bookedCount: dBooked[3] },
  ],
});

const DEMO_MESSES = [
  {
    name: "Gharghuti Annapurna Dining",
    locality: "FC Road",
    pincode: "411004",
    lat: 18.5236,
    lng: 73.8412,
    cuisineType: "Veg Only",
    seatingCapacity: 80,
    imageUrl: FOOD_IMAGES.vegThali1,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Paneer Butter Masala, 3 Phulka, Dal Tadka, Jeera Rice, Papad & Gulab Jamun",
      dinner: "Aloo Gobi Matar, 3 Chapati, Moong Dal Fry, Steamed Rice, Curd & Pickle",
    },
    plans: [
      { planName: "Student Lite 30", price: 1800, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "1 Homestyle Veg meal daily for 30 days." },
      { planName: "FC Road Monthly 60", price: 3300, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Lunch & Dinner daily with Sunday special sweet." },
    ],
    thalis: [
      { name: "Daily Gharghuti Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Mini Student Veg Plate", category: "Veg", mealType: "lunch", planIdx: [0] },
    ],
  },
  {
    name: "Sahyadri Royal Thali House",
    locality: "Kothrud",
    pincode: "411038",
    lat: 18.5074,
    lng: 73.8077,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 110,
    imageUrl: FOOD_IMAGES.nonVeg1,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Kolhapuri Chicken Sukka / Paneer Kadhai, 3 Bhakri or Roti, Indrayani Rice & Solkadhi",
      dinner: "Egg Masala / Mix Veg Handi, 3 Tawa Roti, Dal Fry, Jeera Rice & Salad",
    },
    plans: [
      { planName: "Kothrud Veg 60", price: 3000, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Unlimited chapati + fresh veg sabzi twice daily." },
      { planName: "Sahyadri Fiesta Combo", price: 3900, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Access to both Veg & Special Non-Veg Chicken/Egg thalis." },
    ],
    thalis: [
      { name: "Homestyle Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Kolhapuri Chicken Thali", category: "Non-Veg", mealType: "both", planIdx: [1] },
      { name: "Masala Egg Curry Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Saraswati Satvik Bhojanalay",
    locality: "Karve Nagar",
    pincode: "411052",
    lat: 18.4918,
    lng: 73.8185,
    cuisineType: "Veg Only",
    seatingCapacity: 70,
    imageUrl: FOOD_IMAGES.vegThali2,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Methi Malai Matar, 3 Ghee Roti, Gujarati Dal, Steamed Rice & Chaas",
      dinner: "Bhindi Fry, Jowar Bhakri / Chapati, Varan Bhat & Sweet Boondi",
    },
    plans: [
      { planName: "Satvik 30 Pass", price: 1650, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "1 wholesome meal daily (Lunch or Dinner)." },
      { planName: "Karve Full Month 60", price: 2940, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "60 meal tokens valid across morning & evening spreads." },
    ],
    thalis: [
      { name: "Satvik Daily Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Special Feast Thali", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
  {
    name: "Spice Junction Campus Mess",
    locality: "Viman Nagar",
    pincode: "411014",
    lat: 18.5679,
    lng: 73.9143,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 120,
    imageUrl: FOOD_IMAGES.specialThali,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Butter Chicken / Shahi Paneer, 3 Tandoori Roti, Dal Makhani, Pulao & Boondi Raita",
      dinner: "Anda Bhurji Curry / Chole Masala, 3 Phulka, Jeera Rice & Gulab Jamun",
    },
    plans: [
      { planName: "Viman Veg Smart", price: 3240, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "North-Indian & Maharashtrian pure veg rotating menu." },
      { planName: "All-Access Foodie 60", price: 4200, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Covers Veg, Egg, and Weekend Chicken Thalis." },
    ],
    thalis: [
      { name: "North Indian Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Butter Chicken Combo Thali", category: "Non-Veg", mealType: "lunch", planIdx: [1] },
      { name: "Masala Egg Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Maitri Homestyle Mess",
    locality: "Hinjewadi",
    pincode: "411057",
    lat: 18.5913,
    lng: 73.7389,
    cuisineType: "Veg Only",
    seatingCapacity: 95,
    imageUrl: FOOD_IMAGES.vegThali1,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Rajma Masala, 3 Tawa Roti, Aloo Jeera, Steamed Rice, Green Chutney & Curd",
      dinner: "Palak Paneer, 3 Phulka, Toor Dal Tadka, Rice & Sheera",
    },
    plans: [
      { planName: "Phase-1 Lite 30", price: 1890, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Ideal for IT interns & hostel students (1 meal/day)." },
      { planName: "Phase-1 Standard 60", price: 3480, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Lunch & Dinner daily with weekend special." },
    ],
    thalis: [
      { name: "Classic Rajma-Roti Thali", category: "Veg", mealType: "lunch", planIdx: [0, 1] },
      { name: "Palak Paneer Dinner Thali", category: "Veg", mealType: "dinner", planIdx: [0, 1] },
    ],
  },
  {
    name: "Deccan Spice & Curry Mess",
    locality: "Katraj",
    pincode: "411046",
    lat: 18.4529,
    lng: 73.8552,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 100,
    imageUrl: FOOD_IMAGES.nonVeg1,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Saoji Chicken / Baingan Bhartha, 3 Chapati, Indrayani Rice & Koshimbir",
      dinner: "Egg Curry / Dal Khichdi Tadka, 3 Roti, Seasonal Sabzi & Solkadhi",
    },
    plans: [
      { planName: "Katraj Basic Veg", price: 2760, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Budget-friendly daily student veg meals." },
      { planName: "Deccan Meat & Veg Pass", price: 3600, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Includes 3 non-veg days weekly + daily veg spreads." },
    ],
    thalis: [
      { name: "Katraj Daily Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Saoji Chicken Special Thali", category: "Non-Veg", mealType: "lunch", planIdx: [1] },
      { name: "Boiled Egg Curry Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Mauli Krupa Pure Veg Mess",
    locality: "Alandi",
    pincode: "412105",
    lat: 18.6772,
    lng: 73.8986,
    cuisineType: "Veg Only",
    seatingCapacity: 130,
    imageUrl: FOOD_IMAGES.vegThali2,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Matki Usal, Pithla-Bhakri / 3 Chapati, Masala Bhat, Dal & Koshimbir",
      dinner: "Paneer Bhurji, 3 Chapati, Dal Tadka, Steamed Rice & Shrikhand",
    },
    plans: [
      { planName: "Campus One-Time 30", price: 1560, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Pocket-friendly 30-meal plan for MITAOE & Alandi students." },
      { planName: "Mauli Full Mess 60", price: 2820, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Twice daily unlimited chapati & fresh rural Maharashtra taste." },
    ],
    thalis: [
      { name: "Alandi Daily Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Paneer Bhurji Thali", category: "Veg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Shree Ganesh Dining Hall",
    locality: "Dehu Phata",
    pincode: "412105",
    lat: 18.6852,
    lng: 73.8915,
    cuisineType: "Veg Only",
    seatingCapacity: 90,
    imageUrl: FOOD_IMAGES.specialThali,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Chana Masala, Aloo Capsicum, 3 Roti, Dal Varan, Rice & Sweet Ladoo",
      dinner: "Mix Veg Curry, 3 Chapati, Kadhi Pakoda, Khichdi & Papad",
    },
    plans: [
      { planName: "Ganesh Saver 30", price: 1500, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "1 daily meal token valid for lunch or dinner." },
      { planName: "Ganesh Combo 60", price: 2700, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "2 meals daily with unlimited rice & dal." },
    ],
    thalis: [
      { name: "Ganesh Daily Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Sunday Feast Veg Thali", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
  {
    name: "Maratha Darbar Mess & Thali",
    locality: "Wakad",
    pincode: "411057",
    lat: 18.5987,
    lng: 73.7617,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 115,
    imageUrl: FOOD_IMAGES.nonVeg1,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Tambda-Pandhra Rassa Chicken / Paneer Tikka Masala, 3 Bhakri, Rice & Lemon",
      dinner: "Egg Do Pyaza / Veg Kolhapuri, 3 Chapati, Dal Tadka & Steamed Rice",
    },
    plans: [
      { planName: "Wakad Veg Monthly", price: 3120, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Pure veg homestyle meals prepared separately." },
      { planName: "Maratha Royal Non-Veg", price: 4080, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Includes Tambda-Pandhra Non-Veg Thali & Egg specials." },
    ],
    thalis: [
      { name: "Maratha Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Tambda-Pandhra Chicken Thali", category: "Non-Veg", mealType: "both", planIdx: [1] },
      { name: "Egg Masala Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Pragati Student Bhojanalay",
    locality: "Shivajinagar",
    pincode: "411005",
    lat: 18.5308,
    lng: 73.8475,
    cuisineType: "Veg Only",
    seatingCapacity: 85,
    imageUrl: FOOD_IMAGES.vegThali1,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Kaju Curry / Aloo Matar, 3 Chapati, Masoor Dal, Jeera Rice & Pickle",
      dinner: "Soyabean Chunks Masala, 3 Phulka, Toor Dal, Steamed Rice & Buttermilk",
    },
    plans: [
      { planName: "COEP Half-Month 30", price: 1740, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Flexible 30-token lunch/dinner pass." },
      { planName: "Pragati Scholar 60", price: 3180, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "60 tokens with high-protein soya & paneer rotations." },
    ],
    thalis: [
      { name: "Scholar Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "High-Protein Soyabean Thali", category: "Veg", mealType: "dinner", planIdx: [0, 1] },
    ],
  },
  {
    name: "PurnaBrahma Puneri Mess",
    locality: "Sadashiv Peth",
    pincode: "411030",
    lat: 18.5089,
    lng: 73.8442,
    cuisineType: "Veg Only",
    seatingCapacity: 65,
    imageUrl: FOOD_IMAGES.vegThali2,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Amti-Bhat, Batata Bhaji, Zunka, 3 Poli, Koshimbir & Puranghat",
      dinner: "Usal Pav / Chapati-Bhaji, Varan Bhat, Curd & Pickle",
    },
    plans: [
      { planName: "Puneri Lunch Only 30", price: 1770, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Authentic Puneri pure veg thali once daily." },
      { planName: "Puneri Monthly 60", price: 3240, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Traditional homemade taste twice every day." },
    ],
    thalis: [
      { name: "Puneri Poli-Bhaji Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Puranpoli Special Thali", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
  {
    name: "Kolhapuri Tadka Campus Mess",
    locality: "Akurdi",
    pincode: "411035",
    lat: 18.6492,
    lng: 73.7654,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 105,
    imageUrl: FOOD_IMAGES.eggCurry,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Homestyle Chicken Curry / Veg Maratha, 3 Roti, Indrayani Rice & Papad",
      dinner: "Double Egg Bhurji Thali / Paneer Kadhai, 3 Chapati & Dal Rice",
    },
    plans: [
      { planName: "Akurdi Veg 60", price: 2880, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "PCCOE & Akurdi campus student veg pass." },
      { planName: "Tadka Non-Veg Combo", price: 3720, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Includes Egg & Chicken meals along with Veg options." },
    ],
    thalis: [
      { name: "Veg Maratha Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Kolhapuri Chicken Meal", category: "Non-Veg", mealType: "lunch", planIdx: [1] },
      { name: "Double Egg Bhurji Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Nisarga Homestyle Dining",
    locality: "Baner",
    pincode: "411045",
    lat: 18.5590,
    lng: 73.7868,
    cuisineType: "Veg Only",
    seatingCapacity: 75,
    imageUrl: FOOD_IMAGES.specialThali,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Kadhai Paneer, Jeera Aloo, 3 Multigrain Roti, Dal Tadka, Rice & Salad",
      dinner: "Baingan Masala, 3 Phulka, Moong Dal, Steamed Rice & Fruit Custard",
    },
    plans: [
      { planName: "Baner Smart 30", price: 1950, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Low-oil homestyle thalis with multigrain rotis." },
      { planName: "Baner Executive 60", price: 3600, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Full month lunch & dinner with fresh fruit custard/salad." },
    ],
    thalis: [
      { name: "Multigrain Home Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Executive Paneer Thali", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
  {
    name: "Kokani Swad Coastal Mess",
    locality: "Pimpri",
    pincode: "411018",
    lat: 18.6298,
    lng: 73.7997,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 90,
    imageUrl: FOOD_IMAGES.nonVeg1,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Malvani Chicken / Bharli Vangi, 3 Rice Bhakri or Chapati, Rice & Solkadhi",
      dinner: "Egg Masala Fry / Dal Fry-Sabzi, 3 Chapati & Steamed Rice",
    },
    plans: [
      { planName: "Kokani Veg Pass", price: 2940, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Authentic coastal Maharashtrian vegetarian spread." },
      { planName: "Malvani Fiesta Combo", price: 3840, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Includes Malvani Chicken, Egg & Veg thalis." },
    ],
    thalis: [
      { name: "Bharli Vangi Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Malvani Chicken Thali", category: "Non-Veg", mealType: "lunch", planIdx: [1] },
      { name: "Konkani Egg Masala Thali", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Bharati Vidya Dining Club",
    locality: "Dhankawadi",
    pincode: "411043",
    lat: 18.4658,
    lng: 73.8548,
    cuisineType: "Veg Only",
    seatingCapacity: 140,
    imageUrl: FOOD_IMAGES.vegThali1,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Chole Paneer, Jeera Rice, 3 Tawa Roti, Dal Fry, Onion-Lemon & Gulab Jamun",
      dinner: "Gobi Aloo, 3 Chapati, Tadka Dal, Plain Rice & Raita",
    },
    plans: [
      { planName: "Campus Starter 30", price: 1590, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "Designed for Bharati Vidyapeeth hostelers (1 meal/day)." },
      { planName: "Hostel Standard 60", price: 2880, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "60 meals/month with unlimited rotis and weekly sweet." },
    ],
    thalis: [
      { name: "Campus Veg Standard Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Chole Paneer Special", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
  {
    name: "Aai Kitchen Student Mess",
    locality: "Narhe",
    pincode: "411041",
    lat: 18.4481,
    lng: 73.8226,
    cuisineType: "Both Veg & Non-Veg",
    seatingCapacity: 95,
    imageUrl: FOOD_IMAGES.eggCurry,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Desi Chicken Curry / Veg Kofta, 3 Chapati, Indrayani Rice & Papad",
      dinner: "Anda Curry / Matki Sabzi, 3 Phulka, Varan Bhat & Pickle",
    },
    plans: [
      { planName: "Narhe Budget Veg", price: 2640, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Most affordable student veg dining near Narhe campuses." },
      { planName: "Aai Complete Combo", price: 3420, totalTokens: 60, mealsPerDay: 2, category: "combo", description: "Covers Veg, Egg, and Sunday Chicken Thalis." },
    ],
    thalis: [
      { name: "Aai Veg Home Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Desi Chicken Thali", category: "Non-Veg", mealType: "lunch", planIdx: [1] },
      { name: "Anda Curry Meal", category: "Egg", mealType: "dinner", planIdx: [1] },
    ],
  },
  {
    name: "Indrayani Fresh Thali Center",
    locality: "Lohegaon",
    pincode: "411047",
    lat: 18.5983,
    lng: 73.9225,
    cuisineType: "Veg Only",
    seatingCapacity: 80,
    imageUrl: FOOD_IMAGES.vegThali2,
    hasBreakfast: false,
    todayMenu: {
      lunch: "Paneer Butter Masala, 3 Roti, Dal Tadka, Indrayani Rice & Salad",
      dinner: "Dry Aloo Methi, Moong Dal Khichdi, 2 Chapati & Curd",
    },
    plans: [
      { planName: "DY Patil Lite 30", price: 1680, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "1 daily meal plan near Lohegaon knowledge hub." },
      { planName: "Indrayani Full 60", price: 3060, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "60 balanced veg thali tokens per month." },
    ],
    thalis: [
      { name: "Indrayani Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Light Khichdi Dinner", category: "Veg", mealType: "dinner", planIdx: [0, 1] },
    ],
  },
  {
    name: "Vidyarthi Bhavan Mess & Kitchen",
    locality: "Bibwewadi",
    pincode: "411037",
    lat: 18.4743,
    lng: 73.8647,
    cuisineType: "Veg Only",
    seatingCapacity: 110,
    imageUrl: FOOD_IMAGES.specialThali,
    hasBreakfast: true,
    todayMenu: {
      lunch: "Veg Kolhapuri, 3 Chapati, Toor Dal Fry, Jeera Rice, Boondi & Salad",
      dinner: "Palak Corn / Aloo Gobi, 3 Phulka, Varan Bhat & Chaas",
    },
    plans: [
      { planName: "VIT Student 30", price: 1710, totalTokens: 30, mealsPerDay: 1, category: "veg", description: "1 daily meal pass for VIT & Bibwewadi students." },
      { planName: "Vidyarthi Full 60", price: 3120, totalTokens: 60, mealsPerDay: 2, category: "veg", description: "Lunch & Dinner daily with clean dining hall seating." },
    ],
    thalis: [
      { name: "Bibwewadi Daily Veg Thali", category: "Veg", mealType: "both", planIdx: [0, 1] },
      { name: "Special Veg Kolhapuri Thali", category: "Veg", mealType: "lunch", planIdx: [1] },
    ],
  },
];

async function run() {
  const args = process.argv.slice(2);
  const isCleanup = args.includes("--cleanup");

  if (!process.env.MONGO_URI) {
    console.error("❌ MONGO_URI missing in backend/.env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("✓ Connected to MongoDB Atlas");

  // Always clean existing demo messes & their linked demo activity first
  // so re-running never duplicates and --cleanup removes them cleanly
  const existingDemoMesses = await Mess.find({ ownerEmail: DEMO_OWNER_EMAIL }).select("_id name");
  const existingDemoIds = existingDemoMesses.map((m) => m._id);

  if (existingDemoIds.length > 0) {
    await Promise.all([
      Order.deleteMany({ messId: { $in: existingDemoIds } }),
      Subscription.deleteMany({ messId: { $in: existingDemoIds } }),
      SettlementPayout.deleteMany({ messId: { $in: existingDemoIds } }),
      MessPlan.deleteMany({ messId: { $in: existingDemoIds } }),
    ]);
    await Mess.deleteMany({ _id: { $in: existingDemoIds } });
    console.log(`🧹 Cleared ${existingDemoIds.length} existing demo messes & linked demo orders/passes/payouts.`);
  }

  if (isCleanup) {
    console.log("✓ Demo cleanup complete. Real messes remain untouched.");
    await mongoose.disconnect();
    return;
  }

  let createdMesses = 0;
  let createdPlans = 0;
  let createdSubs = 0;
  let createdOrders = 0;
  let createdPayouts = 0;

  const todayStr = formatISTDateOffset(0);
  const subBatch = [];
  const orderBatch = [];
  const payoutBatch = [];

  for (let i = 0; i < DEMO_MESSES.length; i++) {
    const spec = DEMO_MESSES[i];
    const bankCfg = DEMO_BANKS[i % DEMO_BANKS.length];
    const acctEnding = String(4100 + i * 37);

    // Realistic capacity: even a 50-100 seat hall turns over 3-4 batches per shift (200-300+ meals/day)
    const seatBase = Math.max(25, Math.round(spec.seatingCapacity * 0.45));
    const lCaps = [seatBase, seatBase + 10, seatBase + 5, seatBase - 5];
    const dCaps = [seatBase, seatBase + 10, seatBase + 5, seatBase - 5];
    const lBooked = lCaps.map((c, idx) => Math.min(c, Math.round(c * (0.62 + idx * 0.06))));
    const dBooked = dCaps.map((c, idx) => Math.min(c, Math.round(c * (0.66 + idx * 0.05))));

    const messDoc = await Mess.create({
      name: spec.name,
      locality: spec.locality,
      city: "Pune",
      cuisineType: spec.cuisineType,
      phone: `+91 98230 ${String(41001 + i)}`,
      imageUrl: spec.imageUrl,
      seatingCapacity: spec.seatingCapacity,
      isOpen: true,
      ownerEmail: DEMO_OWNER_EMAIL,
      isPreCreatedByAdmin: true,
      createdByRole: "superadmin",
      verificationStatus: "verified",
      isVerified: true,
      verifiedAt: new Date(),
      todayMenu: spec.todayMenu,
      availableSlots: { lunch: 120, dinner: 115 },
      mealSpreads: buildDemoSpreads(spec.hasBreakfast),
      timeSlots: buildDemoTimeSlots(lCaps, lBooked, dCaps, dBooked),
      address: {
        street: `Shop ${10 + i}, Near College Gate, ${spec.locality}`,
        city: "Pune",
        pincode: spec.pincode,
        latitude: spec.lat,
        longitude: spec.lng,
      },
      complianceDocs: {
        fssaiNumber: `215260${String(10000000 + i * 137).slice(0, 8)}`,
        fssaiCertificateUrl: spec.imageUrl,
        fssaiExpiryDate: "2028-11-30",
        ownerIdType: "Aadhaar Card",
        ownerIdNumber: `XXXX-XXXX-${acctEnding}`,
        establishmentProofType: "Commercial Electricity Bill",
        electricityConsumerNumber: `MSEDCL-PUN-${71020 + i}`,
      },
      bankDetails: {
        accountHolderName: spec.name,
        accountNumber: `50200089${acctEnding}`,
        ifscCode: `${bankCfg.ifscPrefix}${String(19 + i).padStart(2, "0")}`,
        bankName: `${bankCfg.bankName} ${spec.locality}`,
        upiId: `${spec.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14)}@okaxis`,
      },
    });

    // Insert real MessPlan docs linked to this mess
    const createdPlanDocs = [];
    for (const p of spec.plans) {
      const planDoc = await MessPlan.create({
        messId: messDoc._id,
        planName: p.planName,
        price: p.price,
        mealsPerDay: p.mealsPerDay,
        frequency: `${p.mealsPerDay}_meals_per_day`,
        category: p.category,
        totalTokens: p.totalTokens,
        description: p.description,
      });
      createdPlanDocs.push(planDoc);
      createdPlans++;
    }

    // Build activeThalis priced with exact +11.5% formula from linked plans
    const activeThalis = spec.thalis.map((t, idx) => {
      const linkedPlans = t.planIdx.map((pi) => createdPlanDocs[pi]).filter(Boolean);
      const lowestPlan = linkedPlans.reduce((best, cur) => {
        const curRate = cur.price / Math.max(1, cur.totalTokens);
        const bestRate = best.price / Math.max(1, best.totalTokens);
        return curRate < bestRate ? cur : best;
      }, linkedPlans[0]);

      const sellingPrice = lowestPlan ? computeThaliPriceFromPlan(lowestPlan) : 65;
      const eligibleTiers = Array.from(
        new Set(
          linkedPlans.flatMap((pl) => [pl._id.toString(), pl.planName, pl.category])
        )
      );

      return {
        id: `demo_${messDoc._id.toString().slice(-6)}_${idx + 1}`,
        name: t.name,
        category: t.category,
        mealType: t.mealType,
        sellingPrice,
        description: spec.todayMenu[t.mealType === "dinner" ? "dinner" : "lunch"],
        eligibleTiers,
        allowDirectPurchase: true,
        allowMembershipRedemption: true,
        benchmarkPlan: lowestPlan ? lowestPlan.planName : "",
        isActive: true,
      };
    });

    const minPrice = Math.min(...activeThalis.map((t) => t.sellingPrice));
    await Mess.updateOne(
      { _id: messDoc._id },
      { $set: { activeThalis, pricePerMeal: minPrice } }
    );

    // 1. Seed 102 to 136 active student passes per mess (100+ passes each)
    const subCount = 102 + ((i * 7) % 35);
    const todayPassMealCount = 95 + ((i * 5) % 35); // ~95-130 passholders dining today (Day + Evening)
    let passOwnerTotal = 0;

    for (let s = 0; s < subCount; s++) {
      const student = DEMO_STUDENTS[(i + s) % DEMO_STUDENTS.length];
      const chosenPlan = createdPlanDocs[s % createdPlanDocs.length];
      const pricing = calculateMembershipPricing(chosenPlan.price);
      const usedTokens = 4 + ((i + s) % Math.max(6, Math.floor(chosenPlan.totalTokens * 0.45)));
      const remainingTokens = Math.max(2, chosenPlan.totalTokens - usedTokens);
      const subCreatedDate = new Date(Date.now() - ((s % 18) + 1) * 86400000);
      const hasTodaySlot = s < todayPassMealCount;
      const isLunch = s % 2 === 0;
      const slotWindow = isLunch ? "12:30 PM – 01:00 PM" : "08:00 PM – 08:30 PM";
      const slotToken = `MS-P${String(i + 1).padStart(2, "0")}${String(s + 1).padStart(3, "0")}`;

      const redemptions = [
        {
          tokenCode: `${slotToken}Y`,
          date: formatISTDateOffset(1),
          mealType: isLunch ? "LUNCH (12:30 PM – 01:00 PM)" : "DINNER (08:00 PM – 08:30 PM)",
          timeSlot: slotWindow,
          thaliName: activeThalis[0].name,
          thaliCategory: activeThalis[0].category,
          status: "served",
          servedAt: new Date(Date.now() - 86400000),
          scannedByStaffName: "Counter Desk",
        },
      ];

      if (hasTodaySlot) {
        const isServedToday = s % 3 !== 0; // ~2/3 already served today, ~1/3 in active waiting queue
        redemptions.push({
          tokenCode: slotToken,
          date: todayStr,
          mealType: isLunch ? "LUNCH (12:30 PM – 01:00 PM)" : "DINNER (08:00 PM – 08:30 PM)",
          timeSlot: slotWindow,
          thaliName: activeThalis[0].name,
          thaliCategory: activeThalis[0].category,
          status: isServedToday ? "served" : "pending",
          servedAt: isServedToday ? new Date() : undefined,
          scannedByStaffName: isServedToday ? "Counter Desk" : "",
        });

        orderBatch.push({
          messId: messDoc._id,
          messName: spec.name,
          userId: `demo_uid_${(i + s) % DEMO_STUDENTS.length}`,
          userEmail: student.email,
          userPhone: student.phone,
          userName: student.name,
          mealType: isLunch ? "Lunch" : "Dinner",
          timeSlot: slotWindow,
          thaliName: activeThalis[0].name,
          thaliCategory: activeThalis[0].category,
          bookingType: "membership_token",
          bookingDate: todayStr,
          amount: 0,
          paymentStatus: "paid",
          paymentMethod: "token_pass",
          token: slotToken,
          tokenStatus: isServedToday ? "redeemed" : "active",
          redeemedAt: isServedToday ? new Date() : null,
          scannedByStaffName: isServedToday ? "Counter Desk" : null,
        });
        createdOrders++;
      }

      subBatch.push({
        userId: `demo_uid_${(i + s) % DEMO_STUDENTS.length}`,
        userName: `${student.name} #${s + 1}`,
        userEmail: `s${i + 1}_${s + 1}.${student.email}`,
        userPhone: student.phone,
        messId: messDoc._id,
        planId: chosenPlan._id,
        planName: chosenPlan.planName,
        category: chosenPlan.category,
        mealsPerDay: chosenPlan.mealsPerDay,
        frequency: chosenPlan.frequency,
        passCode: `PASS-D${String(i + 1).padStart(2, "0")}${String(s + 1).padStart(3, "0")}`,
        totalTokens: chosenPlan.totalTokens,
        remainingTokens,
        status: "active",
        paymentStatus: "paid",
        amountPaid: pricing.totalPrice,
        basePlanPrice: pricing.basePrice,
        platformCommission: pricing.commission,
        isCommunityMember: true,
        dailyRedemptions: redemptions,
        createdAt: subCreatedDate,
        updatedAt: subCreatedDate,
      });

      passOwnerTotal += pricing.basePrice;
      createdSubs++;
    }

    // 2. Seed 55 to 95 direct paid thalis TODAY (Day + Evening) + 30 past-week history thalis per mess
    const todayDirectCount = 55 + ((i * 7) % 41); // 55-95 direct walk-in thalis today
    const pastDirectCount = 30 + ((i * 3) % 16); // recent week history for Day-by-Day Sales
    const totalDirectCount = todayDirectCount + pastDirectCount;
    let thaliGrossTotal = 0;

    for (let d = 0; d < totalDirectCount; d++) {
      const student = DEMO_STUDENTS[(i + d + 2) % DEMO_STUDENTS.length];
      const thali = activeThalis[d % activeThalis.length];
      const isToday = d < todayDirectCount;
      const daysAgo = isToday ? 0 : (d % 10) + 1;
      const orderDateStr = formatISTDateOffset(daysAgo);
      const isLunch = d % 2 === 0; // Split across Day (Lunch) & Evening (Dinner)
      const isServed = !isToday || d % 4 !== 0; // Past days 100% served; today 75% served, 25% active queue
      const orderTs = new Date(Date.now() - daysAgo * 86400000);

      orderBatch.push({
        messId: messDoc._id,
        messName: spec.name,
        userId: `demo_uid_${(i + d + 2) % DEMO_STUDENTS.length}`,
        userEmail: student.email,
        userPhone: student.phone,
        userName: student.name,
        mealType: isLunch ? "Lunch" : "Dinner",
        timeSlot: isLunch ? "12:30 PM – 01:00 PM" : "08:00 PM – 08:30 PM",
        thaliName: thali.name,
        thaliCategory: thali.category,
        bookingType: "direct_payment",
        bookingDate: orderDateStr,
        amount: thali.sellingPrice,
        paymentStatus: "paid",
        paymentMethod: "phonepe_upi",
        utrNumber: `PPDM${String(i + 1).padStart(2, "0")}${String(d + 1).padStart(4, "0")}`,
        verifiedAt: orderTs,
        verifiedBy: "phonepe_pg_webhook",
        token: `MS-T${String(i + 1).padStart(2, "0")}${String(d + 1).padStart(3, "0")}`,
        tokenStatus: isServed ? "redeemed" : "active",
        redeemedAt: isServed ? orderTs : null,
        scannedByStaffName: isServed ? "Counter Desk" : null,
        createdAt: orderTs,
        updatedAt: orderTs,
      });

      thaliGrossTotal += thali.sellingPrice;
      createdOrders++;
    }

    // 3. Seed realistic partial SettlementPayouts across messes (~55-70% settled on 12 messes)
    if (i % 3 !== 2) {
      const thaliNet = Math.round(thaliGrossTotal * 0.95 * 100) / 100;
      const totalDue = thaliNet + passOwnerTotal;
      const settledRatio = 0.55 + (i % 3) * 0.08;
      const partialSettled = Math.round(totalDue * settledRatio);
      if (partialSettled > 0) {
        payoutBatch.push({
          messId: messDoc._id,
          gateway: "razorpay",
          payoutId: `SET-DEMO-${String(i + 1).padStart(3, "0")}`,
          utrNumber: `UTR412290${String(100 + i)}`,
          grossAmount: partialSettled,
          feeDeductions: 0,
          netDeposited: partialSettled,
          status: "processed",
          bankAccountEnding: acctEnding,
          settlementDate: new Date(Date.now() - 2 * 86400000),
        });
        createdPayouts++;
      }
    }

    createdMesses++;
  }

  // Batch insert in chunks of 500 for fast Atlas writes
  const insertInChunks = async (Model, docs) => {
    for (let idx = 0; idx < docs.length; idx += 500) {
      await Model.insertMany(docs.slice(idx, idx + 500), { ordered: false });
    }
  };

  console.log(`⏳ Writing ${subBatch.length} passes, ${orderBatch.length} orders, ${payoutBatch.length} payouts...`);
  await insertInChunks(Subscription, subBatch);
  await insertInChunks(Order, orderBatch);
  if (payoutBatch.length > 0) await SettlementPayout.insertMany(payoutBatch, { ordered: false });

  const totalMessesNow = await Mess.countDocuments();
  console.log(
    `✅ Seeded ${createdMesses} demo messes, ${createdPlans} plans, ${createdSubs} passholders, ${createdOrders} orders, and ${createdPayouts} payouts.`
  );
  console.log(`📊 Total messes currently in MongoDB: ${totalMessesNow} (including your real messes).`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
