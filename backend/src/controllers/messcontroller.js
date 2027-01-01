const Mess = require("../models/mess");
const Order = require("../models/order");
const Subscription = require("../models/Subscription");
const { ADMIN_SECURITY_KEY, checkAdminKey } = require("../config/adminSecurity");
const { pickDishImageForMess } = require("../utils/dishImages");
const {
  getNowIST,
  formatDate,
  getTomorrowIST,
  getFormattedDateLabel,
  evaluateCutOff,
  calculateRationSheet,
} = require("../utils/bookingCutoff");

// Standard Defaults for Step A: Meal Period & Time-Slot Configuration with Capacity Limits
const getDefaultTimeSlots = () => ({
  lunch: [
    { id: "slot_l1", timeWindow: "12:00 PM – 12:30 PM", maxCapacity: 30, bookedCount: 8 },
    { id: "slot_l2", timeWindow: "12:30 PM – 01:00 PM", maxCapacity: 30, bookedCount: 16 },
    { id: "slot_l3", timeWindow: "01:00 PM – 01:30 PM", maxCapacity: 30, bookedCount: 5 },
    { id: "slot_l4", timeWindow: "01:30 PM – 02:00 PM", maxCapacity: 25, bookedCount: 0 },
  ],
  dinner: [
    { id: "slot_d1", timeWindow: "07:30 PM – 08:00 PM", maxCapacity: 30, bookedCount: 4 },
    { id: "slot_d2", timeWindow: "08:00 PM – 08:30 PM", maxCapacity: 30, bookedCount: 12 },
    { id: "slot_d3", timeWindow: "08:30 PM – 09:00 PM", maxCapacity: 30, bookedCount: 6 },
    { id: "slot_d4", timeWindow: "09:00 PM – 09:30 PM", maxCapacity: 25, bookedCount: 0 },
  ],
});

// Standard Defaults for Step B & C: Daily Published Thalis with Membership Tier Mapping
const getDefaultThalis = () => [
  {
    id: "thali_paneer",
    name: "Paneer Thali",
    category: "Veg",
    mealType: "both",
    sellingPrice: 65,
    description: "Shahi Paneer butter masala, 3 tawa rotis, dal tadka, jeera rice, gulab jamun & salad.",
    eligibleTiers: ["veg", "lite", "combo", "all", "Veg Membership", "Lite Membership"],
    items: [
      { name: "Paneer Sabzi", quantity: 150, unit: "g", pricePerUnit: 0.2 },
      { name: "Roti", quantity: 3, unit: "pcs", pricePerUnit: 4 },
      { name: "Dal Tadka", quantity: 150, unit: "ml", pricePerUnit: 0.06 },
      { name: "Jeera Rice", quantity: 150, unit: "g", pricePerUnit: 0.05 },
    ],
    miscellaneousCost: 8,
    isActive: true,
  },
  {
    id: "thali_nonveg",
    name: "Special Non-Veg Thali",
    category: "Non-Veg",
    mealType: "both",
    sellingPrice: 75,
    description: "Kolhapuri Chicken rassa/sukka, 3 rotis, steamed indrayani rice, and fresh salad.",
    eligibleTiers: ["non_veg", "combo", "Non-Veg Membership"],
    items: [
      { name: "Chicken Curry", quantity: 180, unit: "g", pricePerUnit: 0.35 },
      { name: "Roti", quantity: 3, unit: "pcs", pricePerUnit: 4 },
      { name: "Steamed Rice", quantity: 150, unit: "g", pricePerUnit: 0.05 },
    ],
    miscellaneousCost: 10,
    isActive: true,
  },
  {
    id: "thali_lite",
    name: "Lite Thali",
    category: "Lite",
    mealType: "both",
    sellingPrice: 55,
    description: "2 Rotis, dry seasonal sabzi, dal fry, plain rice & kachumber salad.",
    eligibleTiers: ["veg", "lite", "combo", "all", "Veg Membership", "Lite Membership"],
    items: [
      { name: "Seasonal Sabzi", quantity: 120, unit: "g", pricePerUnit: 0.12 },
      { name: "Roti", quantity: 2, unit: "pcs", pricePerUnit: 4 },
      { name: "Dal Fry", quantity: 120, unit: "ml", pricePerUnit: 0.05 },
    ],
    miscellaneousCost: 6,
    isActive: true,
  },
];

// @desc    Get all mess listings with search, cuisine filter, and city
// @route   GET /api/mess?search=kothrud&cuisine=North Indian
// @access  Public / Owner / Admin
exports.getAllMesses = async (req, res) => {
  try {
    const { search, cuisine, city, showAll, ownerEmail, ownerUid } = req.query;
    const adminKey = req.headers["x-admin-key"] || req.query.adminKey;
    const isSuperAdmin = checkAdminKey(adminKey);

    let query = {};

    // 1. Regular Mess Owner Scoped Query (strictly restrict to their assigned mess)
    if ((ownerEmail || ownerUid) && !isSuperAdmin) {
      const ownerConditions = [];
      if (ownerEmail && ownerEmail.trim()) {
        const cleanEmail = ownerEmail.toLowerCase().trim();
        ownerConditions.push({ ownerEmail: cleanEmail });
        ownerConditions.push({ allowedManagerEmails: cleanEmail });
      }
      if (ownerUid && ownerUid.trim()) {
        ownerConditions.push({ ownerId: ownerUid.trim() });
      }

      if (ownerConditions.length > 0) {
        query.$or = ownerConditions;
      }
    } else if (showAll !== "true" && !isSuperAdmin) {
      // 2. Public Student Dining Portal (only verified and open messes)
      query.isOpen = true;
      query.$or = [
        { verificationStatus: "verified" },
        { isVerified: true },
      ];
    }
    // 3. SuperAdmin universal view or unrestricted showAll: query has no owner restriction

    if (search && search.trim()) {
      const term = search.trim();
      const searchConditions = [
        { name: { $regex: term, $options: "i" } },
        { locality: { $regex: term, $options: "i" } },
        { cuisineType: { $regex: term, $options: "i" } },
      ];
      if (query.$or) {
        query = {
          $and: [
            { $or: query.$or },
            { $or: searchConditions },
          ],
        };
      } else {
        query.$or = searchConditions;
      }
    }

    if (cuisine && cuisine !== "All") {
      query.cuisineType = cuisine;
    }

    if (city && city.trim()) {
      query.city = { $regex: city.trim(), $options: "i" };
    }

    const messes = await Mess.find(query).sort({ createdAt: -1 });

    // Ensure each mess has initialized slots (and default thalis ONLY for seeded demo messes)
    const populated = messes.map((m) => {
      const obj = m.toObject();
      const isDemoOutlet = (obj.ownerEmail || "").toLowerCase().trim() === "demo.partner@messta.in";
      if (!obj.timeSlots || !obj.timeSlots.lunch || obj.timeSlots.lunch.length === 0) {
        obj.timeSlots = getDefaultTimeSlots();
      }
      if (isDemoOutlet && (!obj.activeThalis || obj.activeThalis.length === 0)) {
        obj.activeThalis = getDefaultThalis();
      }
      // Calculate dynamic lowest price from active thalis
      const activePrices = (obj.activeThalis || [])
        .filter((t) => t.isActive !== false && Number(t.sellingPrice) > 0)
        .map((t) => Number(t.sellingPrice));
      if (activePrices.length > 0) {
        obj.pricePerMeal = Math.min(...activePrices);
      } else if (!obj.pricePerMeal || obj.pricePerMeal === 80) {
        obj.pricePerMeal = 65;
      }
      return obj;
    });

    return res.status(200).json({
      success: true,
      count: populated.length,
      isSuperAdminView: isSuperAdmin,
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching messes.",
      error: error.message,
    });
  }
};

// @desc    Get a single mess by ID
// @route   GET /api/mess/:id
// @access  Public
exports.getMessById = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess listing not found.",
      });
    }

    let needsSave = false;
    const isDemoOutlet = (mess.ownerEmail || "").toLowerCase().trim() === "demo.partner@messta.in";
    if (!mess.timeSlots || !mess.timeSlots.lunch || mess.timeSlots.lunch.length === 0) {
      mess.timeSlots = getDefaultTimeSlots();
      needsSave = true;
    }
    if (isDemoOutlet && (!mess.activeThalis || mess.activeThalis.length === 0)) {
      mess.activeThalis = getDefaultThalis();
      needsSave = true;
    }

    if (needsSave) {
      await mess.save();
    }

    const obj = mess.toObject();
    const activePrices = (obj.activeThalis || [])
      .filter((t) => t.isActive !== false && Number(t.sellingPrice) > 0)
      .map((t) => Number(t.sellingPrice));
    if (activePrices.length > 0) {
      obj.pricePerMeal = Math.min(...activePrices);
    } else if (!obj.pricePerMeal || obj.pricePerMeal === 80) {
      obj.pricePerMeal = 65;
    }

    // Attach live On-Day sold counts for today (IST) so UI shows remaining buffer plates accurately
    const todayStr = formatDate(getNowIST());
    const todayOnDayOrders = await Order.find(
      {
        messId: mess._id,
        bookingDate: todayStr,
        bookingWindow: "on_day",
        paymentStatus: "paid",
      },
      "mealType"
    ).lean();

    let onDayLunchSold = 0;
    let onDayDinnerSold = 0;
    todayOnDayOrders.forEach((o) => {
      if (String(o.mealType || "").toLowerCase().includes("dinner")) onDayDinnerSold += 1;
      else onDayLunchSold += 1;
    });

    obj.onDaySoldToday = {
      date: todayStr,
      lunch: onDayLunchSold,
      dinner: onDayDinnerSold,
    };

    return res.status(200).json({
      success: true,
      data: obj,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Invalid ID format or server error.",
      error: error.message,
    });
  }
};

// @desc    Auto-link / claim pre-created messes when owner signs up or logs in
// @route   POST /api/mess/claim-by-email
// @access  Public / Authenticated Owner
exports.claimMessByEmail = async (req, res) => {
  try {
    const { email, uid } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Email address is required to link mess account.",
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanUid = uid ? String(uid).trim() : "";

    // Find all messes where ownerEmail or allowedManagerEmails matches cleanEmail
    const matchingMesses = await Mess.find({
      $or: [
        { ownerEmail: cleanEmail },
        { allowedManagerEmails: cleanEmail },
      ],
    });

    if (!matchingMesses || matchingMesses.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No unlinked or pre-created mess found for this email address.",
        claimedCount: 0,
        data: [],
      });
    }

    let claimedCount = 0;
    const updatedMesses = [];

    for (const mess of matchingMesses) {
      let modified = false;

      // If this user is the primary owner and ownerId is missing or needs updating
      if (mess.ownerEmail === cleanEmail) {
        if (!mess.ownerId && cleanUid) {
          mess.ownerId = cleanUid;
          modified = true;
        }
        if (!mess.isClaimed) {
          mess.isClaimed = true;
          mess.claimedAt = new Date();
          mess.claimedByUid = cleanUid;
          modified = true;
        }
      }

      if (modified) {
        await mess.save();
        claimedCount++;
      }
      updatedMesses.push(mess);
    }

    return res.status(200).json({
      success: true,
      message: `Account linked to ${matchingMesses.length} mess outlet(s) successfully.`,
      claimedCount,
      data: updatedMesses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during mess account linking.",
      error: error.message,
    });
  }
};

// @desc    Grant or update owner access permissions for a specific mess
// @route   PUT /api/mess/:id/grant-access
// @access  SuperAdmin Only
exports.grantMessAccess = async (req, res) => {
  try {
    const adminKey = req.headers["x-admin-key"] || req.body.adminKey;
    if (!checkAdminKey(adminKey)) {
      return res.status(403).json({
        success: false,
        message: "Access Denied: SuperAdmin master passkey required to grant mess access.",
      });
    }

    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess listing not found.",
      });
    }

    const { ownerEmail, allowedManagerEmails } = req.body;

    if (ownerEmail && ownerEmail.trim()) {
      const cleanEmail = ownerEmail.toLowerCase().trim();
      if (cleanEmail !== mess.ownerEmail) {
        mess.ownerEmail = cleanEmail;
        // Reset claim so the new owner can claim it upon login
        mess.isClaimed = false;
        mess.ownerId = "";
        mess.claimedAt = null;
        mess.claimedByUid = "";
      }
    }

    if (Array.isArray(allowedManagerEmails)) {
      mess.allowedManagerEmails = allowedManagerEmails
        .map((e) => (typeof e === "string" ? e.toLowerCase().trim() : ""))
        .filter(Boolean);
    } else if (typeof allowedManagerEmails === "string") {
      mess.allowedManagerEmails = allowedManagerEmails
        .split(",")
        .map((e) => e.toLowerCase().trim())
        .filter(Boolean);
    }

    await mess.save();

    return res.status(200).json({
      success: true,
      message: `Access permissions updated successfully! Assigned to ${mess.ownerEmail}.`,
      data: mess,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error updating mess permissions.",
      error: error.message,
    });
  }
};

// @desc    Create a new mess listing (SuperAdmin pre-creation or owner registration)
// @route   POST /api/mess
// @access  Public / Owner / SuperAdmin
exports.createMess = async (req, res) => {
  try {
    const adminKey = req.headers["x-admin-key"] || req.body.adminKey;
    const isSuperAdmin = checkAdminKey(adminKey);

    const messData = { ...req.body };

    // Standardize owner email (required for hybrid model)
    if (messData.ownerEmail && typeof messData.ownerEmail === "string") {
      messData.ownerEmail = messData.ownerEmail.toLowerCase().trim();
    } else {
      messData.ownerEmail = "owner@messta.com";
    }

    // Standardize additional manager emails
    if (Array.isArray(messData.allowedManagerEmails)) {
      messData.allowedManagerEmails = messData.allowedManagerEmails
        .map((e) => (typeof e === "string" ? e.toLowerCase().trim() : ""))
        .filter(Boolean);
    } else if (typeof messData.allowedManagerEmails === "string") {
      messData.allowedManagerEmails = messData.allowedManagerEmails
        .split(",")
        .map((e) => e.toLowerCase().trim())
        .filter(Boolean);
    } else {
      messData.allowedManagerEmails = [];
    }

    if (isSuperAdmin) {
      messData.isPreCreatedByAdmin = true;
      messData.createdByRole = "superadmin";
      // If UID was explicitly provided (e.g. existing user), link immediately; otherwise leave for auto-claim
      if (messData.ownerId && messData.ownerId.trim()) {
        messData.isClaimed = true;
        messData.claimedAt = new Date();
      } else {
        messData.isClaimed = false;
      }
    } else {
      // If created by regular owner
      messData.isPreCreatedByAdmin = false;
      messData.createdByRole = "owner";
      messData.isClaimed = true;
      messData.claimedAt = new Date();
    }

    if (!messData.timeSlots) {
      messData.timeSlots = getDefaultTimeSlots();
    }
    if (!messData.activeThalis) {
      const isDemoOutlet = (messData.ownerEmail || "").toLowerCase().trim() === "demo.partner@messta.in";
      messData.activeThalis = isDemoOutlet ? getDefaultThalis() : [];
    }

    if (messData.address && typeof messData.address === "object") {
      const lat = Number(messData.address.latitude);
      const lng = Number(messData.address.longitude);
      const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 18.5204 || lng !== 73.8567);
      const cleanMapLink = typeof messData.address.mapLink === "string" ? messData.address.mapLink.trim() : "";
      messData.address = {
        street: typeof messData.address.street === "string" ? messData.address.street.trim() : "",
        city: typeof messData.address.city === "string" && messData.address.city.trim() ? messData.address.city.trim() : "Pune",
        pincode: typeof messData.address.pincode === "string" ? messData.address.pincode.trim() : "",
        latitude: Number.isFinite(lat) ? lat : 18.5204,
        longitude: Number.isFinite(lng) ? lng : 73.8567,
        mapLink: cleanMapLink,
        isLocationPinned: Boolean(messData.address.isLocationPinned || hasCoords || cleanMapLink),
      };
    }

    const rawImage = typeof messData.imageUrl === "string" ? messData.imageUrl.trim() : "";
    if (!rawImage || rawImage.includes("photo-1546069901-ba9599a7e63c")) {
      messData.imageUrl = pickDishImageForMess({
        name: messData.name,
        locality: messData.locality,
        city: messData.address?.city || messData.city || "Pune",
      });
    }

    const mess = await Mess.create(messData);
    return res.status(201).json({
      success: true,
      message: isSuperAdmin
        ? `Mess "${mess.name}" pre-created successfully and access granted to ${mess.ownerEmail}.`
        : "Mess created successfully.",
      data: mess,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Failed to create mess listing.",
      error: error.message,
    });
  }
};

// @desc    Update mess details, daily menu, pricing, thalis, and slots
// @route   PUT /api/mess/:id
// @access  Public / Owner
exports.updateMess = async (req, res) => {
  try {
    const updatePayload = { ...req.body };

    // Merge address fields with dot notation so partial updates preserve city/pincode/compliance fields
    if (updatePayload.address && typeof updatePayload.address === "object") {
      const addr = updatePayload.address;
      delete updatePayload.address;
      if (addr.street !== undefined) updatePayload["address.street"] = String(addr.street).trim();
      if (addr.city !== undefined && String(addr.city).trim()) updatePayload["address.city"] = String(addr.city).trim();
      if (addr.pincode !== undefined) updatePayload["address.pincode"] = String(addr.pincode).trim();
      if (addr.latitude !== undefined && Number.isFinite(Number(addr.latitude))) {
        updatePayload["address.latitude"] = Number(addr.latitude);
      }
      if (addr.longitude !== undefined && Number.isFinite(Number(addr.longitude))) {
        updatePayload["address.longitude"] = Number(addr.longitude);
      }
      if (addr.mapLink !== undefined) updatePayload["address.mapLink"] = String(addr.mapLink).trim();
      if (addr.isLocationPinned !== undefined) {
        updatePayload["address.isLocationPinned"] = Boolean(addr.isLocationPinned);
      }
    }

    const updatedMess = await Mess.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true, runValidators: true, upsert: false }
    );

    if (!updatedMess) {
      return res.status(404).json({
        success: false,
        message: "Mess listing not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Mess updated successfully.",
      data: updatedMess,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Failed to update mess listing.",
      error: error.message,
    });
  }
};

// @desc    Update Time Slots and Meal Spreads for an Outlet
// @route   PUT /api/mess/:id/time-slots
// @access  Owner
exports.updateTimeSlots = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const { timeSlots, mealSpreads } = req.body;

    if (timeSlots) {
      mess.timeSlots = timeSlots;
      mess.markModified("timeSlots");
    } else {
      // If sent directly as { lunch, dinner, breakfast, ... }
      mess.timeSlots = req.body;
      mess.markModified("timeSlots");
    }

    if (mealSpreads && Array.isArray(mealSpreads)) {
      mess.mealSpreads = mealSpreads;
      mess.markModified("mealSpreads");
    }

    await mess.save();
    return res.status(200).json({
      success: true,
      message: "Time slot intervals, meal spreads and capacities updated successfully.",
      data: {
        timeSlots: mess.timeSlots,
        mealSpreads: mess.mealSpreads,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a New Meal Spread (e.g. Breakfast, Evening Snacks)
// @route   POST /api/mess/:id/spreads
// @access  Owner
exports.addMealSpread = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const { name, icon, timing, description, initialSlots } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Spread name is required." });
    }

    const spreadKey = name.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
    const spreadId = `spread_${spreadKey}_${Date.now().toString().slice(-4)}`;

    // Ensure mess has initialized mealSpreads
    if (!mess.mealSpreads || mess.mealSpreads.length === 0) {
      mess.mealSpreads = [
        { id: "lunch", name: "Lunch Spread", icon: "☀️", timing: "11:30 AM – 02:30 PM", description: "Afternoon freshly cooked thalis & sides." },
        { id: "dinner", name: "Dinner Spread", icon: "🌙", timing: "07:00 PM – 10:30 PM", description: "Evening freshly prepared dinner courses." },
      ];
    }

    const newSpread = {
      id: spreadKey || spreadId,
      name: name.trim(),
      icon: icon || "🍽️",
      timing: timing || "Flexible Hours",
      description: description || `Freshly prepared ${name.trim()} courses & sides.`,
    };

    mess.mealSpreads.push(newSpread);
    mess.markModified("mealSpreads");

    // Initialize time slots for this spread
    if (!mess.timeSlots) mess.timeSlots = {};
    const defaultIntervals = initialSlots || [
      { id: `slot_${spreadKey}_1`, timeWindow: timing ? timing.split("–")[0].trim() + " – " + (timing.split("–")[1]?.trim() || "09:00 AM") : "08:00 AM – 08:30 AM", maxCapacity: 30, bookedCount: 0 },
      { id: `slot_${spreadKey}_2`, timeWindow: "08:30 AM – 09:00 AM", maxCapacity: 30, bookedCount: 0 },
    ];
    mess.timeSlots[newSpread.id] = defaultIntervals;
    mess.markModified("timeSlots");

    await mess.save();

    return res.status(201).json({
      success: true,
      message: `Meal spread "${name}" added successfully!`,
      data: {
        mealSpreads: mess.mealSpreads,
        timeSlots: mess.timeSlots,
        newSpread,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a Meal Spread
// @route   DELETE /api/mess/:id/spreads/:spreadId
// @access  Owner
exports.deleteMealSpread = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const { spreadId } = req.params;

    if (mess.mealSpreads && mess.mealSpreads.length <= 1) {
      return res.status(400).json({
        success: false,
        message: "You must keep at least one active operational meal spread.",
      });
    }

    mess.mealSpreads = (mess.mealSpreads || []).filter((s) => s.id !== spreadId);
    mess.markModified("mealSpreads");

    if (mess.timeSlots && mess.timeSlots[spreadId]) {
      delete mess.timeSlots[spreadId];
      mess.markModified("timeSlots");
    }

    await mess.save();

    return res.status(200).json({
      success: true,
      message: "Meal spread removed successfully.",
      data: {
        mealSpreads: mess.mealSpreads,
        timeSlots: mess.timeSlots,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Publish a new Thali with Membership Tier Mapping
// @route   POST /api/mess/:id/thalis
// @access  Owner
exports.publishThali = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const {
      name,
      category,
      mealType,
      sellingPrice,
      description,
      imageUrl,
      eligibleTiers,
      allowDirectPurchase,
      allowMembershipRedemption,
      onDayEnabled,
      onDayPrice,
      benchmarkPlan,
      items,
      miscellaneousCost,
    } = req.body;

    const safeCat = category || "Veg";
    const defaultDesc = `Freshly cooked ${safeCat} thali with unlimited chapatis, dal, steamed rice, sabzi, salad & pickle.`;

    const newThali = {
      id: `thali_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: name || `${safeCat} Thali`,
      category: safeCat,
      mealType: mealType || "both",
      sellingPrice: Number(sellingPrice) || 70,
      description: description || defaultDesc,
      imageUrl: imageUrl || "",
      eligibleTiers:
        allowMembershipRedemption === false
          ? []
          : eligibleTiers && eligibleTiers.length > 0
            ? eligibleTiers
            : ["all", "veg", "combo", "lite", "non_veg"],
      allowDirectPurchase: allowDirectPurchase !== false,
      allowMembershipRedemption: allowMembershipRedemption !== false,
      onDayEnabled: onDayEnabled === true || Number(onDayPrice) > 0,
      onDayPrice: Math.max(0, Math.round(Number(onDayPrice) || 0)),
      benchmarkPlan: benchmarkPlan || "",
      items: items || [],
      miscellaneousCost: Number(miscellaneousCost || 0),
      isActive: true,
    };

    mess.activeThalis.unshift(newThali);
    const activePrices = mess.activeThalis
      .filter((t) => t.isActive !== false && Number(t.sellingPrice) > 0)
      .map((t) => Number(t.sellingPrice));
    if (activePrices.length > 0) {
      mess.pricePerMeal = Math.min(...activePrices);
    }
    await mess.save();

    return res.status(201).json({
      success: true,
      message: `Thali "${name}" published live with tier mapping!`,
      data: mess.activeThalis,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete/Remove a Thali
// @route   DELETE /api/mess/:id/thalis/:thaliId
// @access  Owner
exports.deleteThali = async (req, res) => {
  try {
    const mess = await Mess.findById(req.params.id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const { thaliId } = req.params;
    mess.activeThalis = mess.activeThalis.filter((t) => t.id !== thaliId && String(t._id) !== thaliId);
    const activePrices = mess.activeThalis
      .filter((t) => t.isActive !== false && Number(t.sellingPrice) > 0)
      .map((t) => Number(t.sellingPrice));
    mess.pricePerMeal = activePrices.length > 0 ? Math.min(...activePrices) : 65;
    await mess.save();

    return res.status(200).json({
      success: true,
      message: "Thali removed from today's menu.",
      data: mess.activeThalis,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a mess outlet
// @route   DELETE /api/mess/:id
// @access  Public / Owner
exports.deleteMess = async (req, res) => {
  try {
    const deleted = await Mess.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Mess listing not found.",
      });
    }

    // Cascade cleanup of associated plans, broadcasts, subscriptions, and orders
    try {
      const MessPlan = require("../models/MessPlan");
      const MessBroadcast = require("../models/MessBroadcast");
      const Subscription = require("../models/Subscription");
      const Order = require("../models/order");

      await Promise.all([
        MessPlan.deleteMany({ messId: req.params.id }),
        MessBroadcast.deleteMany({ messId: req.params.id }),
        Subscription.deleteMany({ messId: req.params.id }),
        Order.deleteMany({ messId: req.params.id }),
      ]);
    } catch (cleanupErr) {
      console.warn("Cascade cleanup notice:", cleanupErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `Mess branch "${deleted.name}" deleted successfully.`,
      data: deleted,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error deleting mess outlet.",
      error: error.message,
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// VERIFICATION SYSTEM (KYC, FSSAI, DOCUMENTS & ADMIN REVIEW)
// ─────────────────────────────────────────────────────────────────────────────

// @desc    Submit compliance documents and KYC for mess verification
// @route   POST /api/mess/:id/verification
// @access  Owner
exports.submitVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const { address, complianceDocs, bankDetails } = req.body;

    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    if (address) {
      mess.address = {
        street: address.street || mess.address?.street || "",
        city: address.city || mess.city || "Pune",
        pincode: address.pincode || mess.address?.pincode || "",
        latitude: Number(address.latitude) || mess.address?.latitude || 18.5204,
        longitude: Number(address.longitude) || mess.address?.longitude || 73.8567,
      };
      if (address.street) mess.locality = address.street;
    }

    if (complianceDocs) {
      mess.complianceDocs = {
        fssaiNumber: complianceDocs.fssaiNumber || mess.complianceDocs?.fssaiNumber || "",
        fssaiCertificateUrl: complianceDocs.fssaiCertificateUrl || mess.complianceDocs?.fssaiCertificateUrl || "",
        fssaiExpiryDate: complianceDocs.fssaiExpiryDate || mess.complianceDocs?.fssaiExpiryDate || "",
        ownerIdType: complianceDocs.ownerIdType || "Aadhaar Card",
        ownerIdNumber: complianceDocs.ownerIdNumber || mess.complianceDocs?.ownerIdNumber || "",
        ownerIdDocumentUrl: complianceDocs.ownerIdDocumentUrl || mess.complianceDocs?.ownerIdDocumentUrl || "",
        establishmentProofType: complianceDocs.establishmentProofType || "Commercial Electricity Bill",
        establishmentProofUrl: complianceDocs.establishmentProofUrl || mess.complianceDocs?.establishmentProofUrl || "",
        electricityConsumerNumber: complianceDocs.electricityConsumerNumber || mess.complianceDocs?.electricityConsumerNumber || "",
      };
    }

    if (bankDetails) {
      mess.bankDetails = {
        accountHolderName: bankDetails.accountHolderName || mess.bankDetails?.accountHolderName || "",
        accountNumber: bankDetails.accountNumber || mess.bankDetails?.accountNumber || "",
        ifscCode: bankDetails.ifscCode || mess.bankDetails?.ifscCode || "",
        bankName: bankDetails.bankName || mess.bankDetails?.bankName || "",
        upiId: bankDetails.upiId || mess.bankDetails?.upiId || "",
      };
    }

    mess.verificationStatus = "pending_review";
    mess.rejectionReason = "";
    await mess.save();

    return res.status(200).json({
      success: true,
      message: "Verification credentials submitted successfully. Status updated to Pending Review.",
      data: mess,
    });
  } catch (error) {
    console.error("Error submitting verification:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Admin review: Approve or reject mess verification
// @route   PUT /api/mess/:id/verification/review
// @access  Admin
exports.reviewVerification = async (req, res) => {
  try {
    const adminKey = req.headers["x-admin-key"] || req.body.adminKey || req.query.adminKey;
    if (!checkAdminKey(adminKey)) {
      return res.status(403).json({
        success: false,
        message: "403 Forbidden: Administrator authorization required to verify or reject messes.",
      });
    }

    const { id } = req.params;
    const { decision, rejectionReason, adminEmail } = req.body;

    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    if (decision === "approve") {
      mess.verificationStatus = "verified";
      mess.isVerified = true;
      mess.verifiedAt = new Date();
      mess.rejectionReason = "";
      mess.reviewedByAdmin = adminEmail || "compliance@messta.com";
    } else if (decision === "reject") {
      mess.verificationStatus = "rejected";
      mess.isVerified = false;
      mess.rejectionReason = rejectionReason || "Documents could not be verified. Please re-upload clear credentials.";
      mess.reviewedByAdmin = adminEmail || "compliance@messta.com";
    } else {
      return res.status(400).json({ success: false, message: "Decision must be 'approve' or 'reject'." });
    }

    await mess.save();

    return res.status(200).json({
      success: true,
      message: `Mess verification ${decision === "approve" ? "approved" : "rejected"} successfully.`,
      data: mess,
    });
  } catch (error) {
    console.error("Error reviewing verification:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all messes in verification queue for admin inspection
// @route   GET /api/mess/admin/verifications
// @access  Admin
exports.getVerificationQueue = async (req, res) => {
  try {
    const adminKey = req.headers["x-admin-key"] || req.query.adminKey;
    if (!checkAdminKey(adminKey)) {
      return res.status(403).json({
        success: false,
        message: "403 Forbidden: Administrator credentials required to access verification queue.",
      });
    }

    const { status } = req.query;
    let query = {};
    if (status && status !== "all") {
      query.verificationStatus = status;
    }

    const messes = await Mess.find(query).sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: messes.length,
      data: messes,
    });
  } catch (error) {
    console.error("Error fetching verification queue:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// ADVANCE KITCHEN HEADCOUNT & RATION PREPARATION REPORT
// ─────────────────────────────────────────────────────────────────────────────
// @desc    Generate exact kitchen headcount, slot occupancy, and raw grocery ration sheet
// @route   GET /api/mess/:id/advance-headcount
// @access  Public / Mess Owner
exports.getAdvanceHeadcount = async (req, res) => {
  try {
    const { id } = req.params;
    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess outlet not found." });
    }

    const nowIST = getNowIST();
    const tomorrowIST = getTomorrowIST();
    const todayStr = formatDate(nowIST);
    const tomorrowStr = formatDate(tomorrowIST);

    // Target date defaults to tomorrow
    const targetDate = req.query.date || tomorrowStr;
    const isTargetTomorrow = targetDate === tomorrowStr;

    const config = mess.advanceBookingConfig || {};

    // Live Cut-off statuses
    const lunchCutOff = evaluateCutOff("lunch", targetDate, config);
    const dinnerCutOff = evaluateCutOff("dinner", targetDate, config);

    // 1. Fetch Paid Orders for this mess and date
    const orders = await Order.find({
      messId: id,
      bookingDate: targetDate,
      paymentStatus: "paid",
    }).lean();

    // 2. Fetch Active Subscriptions with redemptions on this date
    const subscriptions = await Subscription.find({
      messId: id,
      "dailyRedemptions.date": targetDate,
    }).lean();

    let dinersList = [];

    // Aggregate from Orders
    orders.forEach((o) => {
      dinersList.push({
        id: o._id,
        source: "order",
        bookingType: o.bookingType || "direct_payment",
        studentName: o.userName || "Student Diner",
        studentEmail: o.userEmail,
        mealPeriod: (o.mealType || "lunch").toLowerCase(),
        timeSlot: o.timeSlot || "Standard Interval",
        thaliName: o.thaliName || "Standard Thali",
        thaliCategory: o.thaliCategory || "Veg",
        token: o.token,
        tokenStatus: o.tokenStatus,
        bookedAt: o.createdAt,
      });
    });

    // Aggregate from Subscriptions
    const existingTokens = new Set(dinersList.map((d) => d.token));
    subscriptions.forEach((sub) => {
      (sub.dailyRedemptions || []).forEach((r) => {
        if (r.date === targetDate && !existingTokens.has(r.tokenCode)) {
          dinersList.push({
            id: r._id || `${sub._id}_${r.tokenCode}`,
            source: "subscription",
            bookingType: "membership_token",
            studentName: sub.userName || "Passholder Diner",
            studentEmail: sub.userEmail,
            mealPeriod: (r.mealType || "lunch").toLowerCase().includes("dinner") ? "dinner" : "lunch",
            timeSlot: r.timeSlot || "Standard Interval",
            thaliName: r.thaliName || sub.planName || "Membership Pass Thali",
            thaliCategory: sub.category === "non_veg" ? "Non-Veg" : "Veg",
            token: r.tokenCode,
            tokenStatus: r.status === "served" ? "redeemed" : "active",
            bookedAt: r.redeemedAt || sub.updatedAt,
          });
          existingTokens.add(r.tokenCode);
        }
      });
    });

    const totalDiners = dinersList.length;
    const lunchDiners = dinersList.filter((d) => d.mealPeriod.includes("lunch"));
    const dinnerDiners = dinersList.filter((d) => d.mealPeriod.includes("dinner"));

    const membershipDiners = dinersList.filter((d) => d.bookingType === "membership_token");
    const perPlateDiners = dinersList.filter((d) => d.bookingType !== "membership_token");

    const vegDiners = dinersList.filter((d) => {
      const cat = (d.thaliCategory || "veg").toLowerCase();
      return cat.includes("veg") && !cat.includes("non");
    });
    const nonVegDiners = dinersList.filter((d) => (d.thaliCategory || "").toLowerCase().includes("non"));

    // Slot distribution map
    const slotDistribution = {};
    dinersList.forEach((d) => {
      const slot = d.timeSlot || "General Interval";
      slotDistribution[slot] = (slotDistribution[slot] || 0) + 1;
    });

    // Calculate raw ration sheet
    const rationSheet = calculateRationSheet(
      totalDiners,
      vegDiners.length,
      nonVegDiners.length,
      config.rationPerHead || {}
    );

    return res.status(200).json({
      success: true,
      targetDate,
      targetDateLabel: getFormattedDateLabel(targetDate),
      isTargetTomorrow,
      todayStr,
      tomorrowStr,
      systemTimeIST: nowIST.toISOString(),
      cutOffStatus: {
        lunch: lunchCutOff,
        dinner: dinnerCutOff,
      },
      headcount: {
        total: totalDiners,
        lunchCount: lunchDiners.length,
        dinnerCount: dinnerDiners.length,
        membershipCount: membershipDiners.length,
        perPlateCount: perPlateDiners.length,
        vegCount: vegDiners.length,
        nonVegCount: nonVegDiners.length,
        slotDistribution,
      },
      rations: rationSheet.rations,
      diners: dinersList,
    });
  } catch (error) {
    console.error("Error generating advance headcount sheet:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update mess cut-off times and ration formulas
// @route   PUT /api/mess/:id/advance-config
// @access  SuperAdmin / Mess Owner Admin Only
exports.updateAdvanceBookingConfig = async (req, res) => {
  try {
    const adminKey = req.headers["x-admin-key"] || req.body?.adminKey;
    if (!checkAdminKey(adminKey)) {
      return res.status(403).json({
        success: false,
        message: "403 Forbidden: SuperAdmin credentials required to modify cut-off timings.",
      });
    }

    const { id } = req.params;
    const { lunchCutOffTime, dinnerCutOffTime, dinnerCutOffDay, rationPerHead } = req.body;

    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    if (!mess.advanceBookingConfig) {
      mess.advanceBookingConfig = {};
    }

    if (lunchCutOffTime) mess.advanceBookingConfig.lunchCutOffTime = lunchCutOffTime;
    if (dinnerCutOffTime) mess.advanceBookingConfig.dinnerCutOffTime = dinnerCutOffTime;
    if (dinnerCutOffDay) mess.advanceBookingConfig.dinnerCutOffDay = dinnerCutOffDay;
    if (rationPerHead) {
      mess.advanceBookingConfig.rationPerHead = {
        ...mess.advanceBookingConfig.rationPerHead,
        ...rationPerHead,
      };
    }

    await mess.save();

    return res.status(200).json({
      success: true,
      message: "Advance booking cut-off times and ration formulas updated successfully.",
      data: mess.advanceBookingConfig,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update a published thali's pricing / on-day availability
// @route   PUT /api/mess/:id/thalis/:thaliId
// @access  Owner / Admin
exports.updateThali = async (req, res) => {
  try {
    const { id, thaliId } = req.params;
    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const thali = (mess.activeThalis || []).find(
      (t) => t.id === thaliId || String(t._id) === String(thaliId)
    );
    if (!thali) {
      return res.status(404).json({ success: false, message: "Thali not found." });
    }

    const { sellingPrice, onDayEnabled, onDayPrice, isActive, name } = req.body;
    if (name !== undefined && String(name).trim()) thali.name = String(name).trim();
    if (sellingPrice !== undefined && Number(sellingPrice) > 0) {
      thali.sellingPrice = Math.round(Number(sellingPrice));
    }
    if (onDayEnabled !== undefined) thali.onDayEnabled = Boolean(onDayEnabled);
    if (onDayPrice !== undefined) {
      thali.onDayPrice = Math.max(0, Math.round(Number(onDayPrice) || 0));
    }
    if (isActive !== undefined) thali.isActive = Boolean(isActive);

    mess.markModified("activeThalis");
    await mess.save();

    return res.status(200).json({
      success: true,
      message: "Thali settings updated successfully.",
      data: mess.activeThalis,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update Owner-Controlled On-Day (Outside Cut-Off) Spot Booking Config (94% Mess / 6% Messta)
// @route   PUT /api/mess/:id/on-day-config
// @access  Owner / Admin
exports.updateOnDayConfig = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      enabled,
      allowLunch,
      allowDinner,
      maxPlatesPerMeal,
      lunchCloseTime,
      dinnerCloseTime,
      defaultOnDayPrice,
    } = req.body;

    const mess = await Mess.findById(id);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    if (!mess.onDayBookingConfig) {
      mess.onDayBookingConfig = {};
    }

    if (enabled !== undefined) mess.onDayBookingConfig.enabled = Boolean(enabled);
    if (allowLunch !== undefined) mess.onDayBookingConfig.allowLunch = Boolean(allowLunch);
    if (allowDinner !== undefined) mess.onDayBookingConfig.allowDinner = Boolean(allowDinner);
    if (maxPlatesPerMeal !== undefined) {
      mess.onDayBookingConfig.maxPlatesPerMeal = Math.max(0, Math.round(Number(maxPlatesPerMeal) || 0));
    }
    if (lunchCloseTime) mess.onDayBookingConfig.lunchCloseTime = String(lunchCloseTime);
    if (dinnerCloseTime) mess.onDayBookingConfig.dinnerCloseTime = String(dinnerCloseTime);
    if (defaultOnDayPrice !== undefined) {
      mess.onDayBookingConfig.defaultOnDayPrice = Math.max(0, Math.round(Number(defaultOnDayPrice) || 0));
    }

    mess.markModified("onDayBookingConfig");
    await mess.save();

    return res.status(200).json({
      success: true,
      message: "On-Day booking settings saved successfully.",
      data: mess.onDayBookingConfig,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};