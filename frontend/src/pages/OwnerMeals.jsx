import { API_BASE_URL } from "../config/api";
import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useActiveMess } from "../context/useActiveMess";
import { getStoredAdminKey } from "../config/adminSecurity";

const CATEGORY_DEFAULTS = {
  "Veg": {
    name: "Daily Veg Thali",
    price: 70,
    emoji: "🟢",
    label: "Pure Veg",
    desc: "Dal, Sabzi, Roti, Rice",
    image: "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80",
  },
  "Non-Veg": {
    name: "Special Chicken Thali",
    price: 90,
    emoji: "🔴",
    label: "Non-Veg",
    desc: "Chicken / Mutton / Sukka",
    image: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
  },
  "Egg": {
    name: "Egg Curry Thali",
    price: 80,
    emoji: "🥚",
    label: "Egg Thali",
    desc: "Egg Curry & Roti/Rice",
    image: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=800&q=80",
  },
};

export default function OwnerMeals() {
  const { currentUser, activeRole } = useAuth();
  const isMessAdmin = activeRole === "admin";
  const {
    allMesses,
    activeMessId,
    activeMess,
    loadingMesses,
    error: messLoadError,
    switchMess,
    refreshMesses,
  } = useActiveMess(currentUser);

  // Active Management Tab: "thalis" (Daily Menu & Pricing) | "schedule" (Timings, Capacity & Bookings)
  const [activeTab, setActiveTab] = useState("thalis");

  const DEFAULT_SPREADS = useMemo(
    () => [
      {
        id: "lunch",
        name: "Lunch Spread",
        icon: "☀️",
        timing: "11:30 AM – 02:30 PM",
        description: "Afternoon freshly cooked thalis & sides.",
      },
      {
        id: "dinner",
        name: "Dinner Spread",
        icon: "🌙",
        timing: "07:00 PM – 10:30 PM",
        description: "Evening freshly prepared dinner courses.",
      },
    ],
    []
  );

  // ── STEP A: MEAL SPREADS & TIME-SLOT CONFIGURATION STATES ──
  const [mealSpreads, setMealSpreads] = useState(DEFAULT_SPREADS);
  const [timeSlots, setTimeSlots] = useState({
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

  // Add Custom Meal Spread Modal States (e.g., Breakfast, Snacks)
  const [showAddSpreadModal, setShowAddSpreadModal] = useState(false);
  const [newSpreadName, setNewSpreadName] = useState("Morning Breakfast");
  const [newSpreadIcon, setNewSpreadIcon] = useState("🌅");
  const [newSpreadTiming, setNewSpreadTiming] = useState("07:30 AM – 10:30 AM");
  const [newSpreadCapacity, setNewSpreadCapacity] = useState(30);

  // Sync activeMess timeSlots and mealSpreads whenever activeMess changes
  useEffect(() => {
    if (!activeMess) return;
    const timer = setTimeout(() => {
      if (activeMess.mealSpreads && activeMess.mealSpreads.length > 0) {
        setMealSpreads(activeMess.mealSpreads);
      }
      if (activeMess.timeSlots) {
        setTimeSlots(activeMess.timeSlots);
      }
      const odc = activeMess.onDayBookingConfig || {};
      setOnDayConfig({
        enabled: Boolean(odc.enabled),
        allowLunch: odc.allowLunch !== false,
        allowDinner: odc.allowDinner !== false,
        maxPlatesPerMeal: Number(odc.maxPlatesPerMeal ?? 15),
        lunchCloseTime: odc.lunchCloseTime || "14:00",
        dinnerCloseTime: odc.dinnerCloseTime || "22:00",
        defaultOnDayPrice: Number(odc.defaultOnDayPrice || 0),
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [activeMess]);

  // ── SUPER-MINIMALIST 3-STEP THALI PUBLISHING STATES ──
  const [thaliName, setThaliName] = useState("Daily Veg Thali");
  const [mealCategory, setMealCategory] = useState("Veg"); // "Veg", "Non-Veg", "Special", "Lite", "Egg"
  const [mealSlot, setMealSlot] = useState("both"); // "both", "lunch", "dinner"
  const [eligibleTiers, setEligibleTiers] = useState([]);
  const [publishOnDayEnabled, setPublishOnDayEnabled] = useState(true);
  const [publishOnDayPrice, setPublishOnDayPrice] = useState("");

  // ── MESS OWNER ON-DAY (OUTSIDE CUT-OFF) SPOT BOOKING SETTINGS ──
  const [onDayConfig, setOnDayConfig] = useState({
    enabled: false,
    allowLunch: true,
    allowDinner: true,
    maxPlatesPerMeal: 15,
    lunchCloseTime: "14:00",
    dinnerCloseTime: "22:00",
    defaultOnDayPrice: 0,
  });
  const [savingOnDay, setSavingOnDay] = useState(false);
  const [onDayOpenCard, setOnDayOpenCard] = useState(false);
  const [editingOnDayThaliId, setEditingOnDayThaliId] = useState("");
  const [editingOnDayPriceVal, setEditingOnDayPriceVal] = useState("");

  const handleCategorySelect = (catKey) => {
    setMealCategory(catKey);
    const def = CATEGORY_DEFAULTS[catKey];
    if (def) {
      setThaliName(def.name);
    }
    // Auto-select plans matching this category
    if (publishedPlans && publishedPlans.length > 0) {
      const isNonVeg = catKey === "Non-Veg";
      const isEgg = catKey === "Egg";
      const matchingPlans = publishedPlans.filter((p) => {
        const pCat = (p.category || "veg").toLowerCase();
        if (isNonVeg || isEgg) return pCat.includes("non_veg") || pCat.includes("combo") || pCat === "all";
        return pCat.includes("veg") || pCat.includes("combo") || pCat.includes("lite") || pCat === "all";
      });
      const matchingKeys = matchingPlans.flatMap((p) => [p._id, p.planName].filter(Boolean));
      setEligibleTiers(matchingKeys);
    } else {
      setEligibleTiers([]);
    }
  };

  // Publishing Channels (Direct purchase & Membership Tokens are always enabled for seamless student access)
  const [allowMembershipRedemption] = useState(true);
  const benchmarkPlanId = "auto";

  // ── ADVANCE KITCHEN HEADCOUNT & RATION PREP SHEET STATES ──
  const [headcountData, setHeadcountData] = useState(null);
  const [loadingHeadcount, setLoadingHeadcount] = useState(false);
  const [headcountDate, setHeadcountDate] = useState("");
  const [showCutOffModal, setShowCutOffModal] = useState(false);
  const [editLunchCutOff, setEditLunchCutOff] = useState("22:00");
  const [editDinnerCutOff, setEditDinnerCutOff] = useState("14:00");
  const [editDinnerDay, setEditDinnerDay] = useState("same_day");
  const [savingCutOff, setSavingCutOff] = useState(false);

  const fetchHeadcountSheet = async (dateParam) => {
    if (!activeMessId) return;
    try {
      setLoadingHeadcount(true);
      const query = dateParam ? `?date=${dateParam}` : (headcountDate ? `?date=${headcountDate}` : "");
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/advance-headcount${query}`);
      const data = await res.json();
      if (data.success) {
        setHeadcountData(data);
        if (!headcountDate) setHeadcountDate(data.targetDate);
        if (activeMess?.advanceBookingConfig) {
          setEditLunchCutOff(activeMess.advanceBookingConfig.lunchCutOffTime || "22:00");
          setEditDinnerCutOff(activeMess.advanceBookingConfig.dinnerCutOffTime || "14:00");
          setEditDinnerDay(activeMess.advanceBookingConfig.dinnerCutOffDay || "same_day");
        }
      }
    } catch (err) {
      console.warn("Could not load advance headcount sheet:", err);
    } finally {
      setLoadingHeadcount(false);
    }
  };

  useEffect(() => {
    if (activeMessId) {
      fetchHeadcountSheet();
    }
  }, [activeMessId, activeTab]);

  const handleSaveCutOffConfig = async () => {
    if (!activeMessId || !isMessAdmin) return;
    try {
      setSavingCutOff(true);
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/advance-config`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": getStoredAdminKey(),
        },
        body: JSON.stringify({
          lunchCutOffTime: editLunchCutOff,
          dinnerCutOffTime: editDinnerCutOff,
          dinnerCutOffDay: editDinnerDay,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ text: "Advance cut-off times updated successfully! ✓", type: "success" });
        setShowCutOffModal(false);
        fetchHeadcountSheet();
      } else {
        setFeedback({ text: data.message || "Failed to update cut-offs", type: "error" });
      }
    } catch {
      setFeedback({ text: "Server error updating cut-offs", type: "error" });
    } finally {
      setSavingCutOff(false);
    }
  };

  // Published Membership Plans fetched from the active mess outlet (Step C: Crucial Link)
  const [publishedPlans, setPublishedPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);

  // Fetch real published membership plans for the selected mess branch
  useEffect(() => {
    if (!activeMessId) return;
    let isCancelled = false;

    async function fetchOutletPlans() {
      try {
        setLoadingPlans(true);
        const res = await fetch(`${API_BASE_URL}/api/subscriptions/plans/${activeMessId}`);
        const data = await res.json();
        if (!isCancelled && data.success) {
          const plansList = data.data || [];
          setPublishedPlans(plansList);
          // Auto-select matching published veg/combo plans explicitly (without stale wildcard tags)
          if (plansList.length > 0) {
            const matchingKeys = plansList
              .filter((p) => {
                const pCat = (p.category || "veg").toLowerCase();
                return pCat.includes("veg") || pCat.includes("combo") || pCat.includes("lite") || pCat === "all";
              })
              .flatMap((p) => [p._id, p.planName].filter(Boolean));
            setEligibleTiers(matchingKeys);
          } else {
            setEligibleTiers([]);
          }
        }
      } catch (err) {
        if (!isCancelled) {
          console.warn("Failed fetching mess outlet plans:", err.message);
        }
      } finally {
        if (!isCancelled) {
          setLoadingPlans(false);
        }
      }
    }

    fetchOutletPlans();
    return () => {
      isCancelled = true;
    };
  }, [activeMessId]);

  // ── DYNAMIC PRICING FORMULATION ENGINE ──
  // Rule:
  // 1. If thali is included in membership plan(s):
  //    Take the LOWEST per-token value among all membership plans for which this thali is included,
  //    and apply algorithm: Selling Price = lowestPerToken * 1.30.
  // 2. If thali is under NO membership plan:
  //    Default to ₹65 (Veg) and ₹75 (Non-Veg).
  const benchmarkDetails = useMemo(() => {
    const isNonVeg =
      (mealCategory || "").toLowerCase().includes("non-veg") ||
      (mealCategory || "").toLowerCase().includes("non_veg");
    const isEgg = (mealCategory || "").toLowerCase().includes("egg");

    // Filter to only those published plans explicitly selected for this thali
    const includedPlans =
      allowMembershipRedemption !== false && publishedPlans.length > 0
        ? publishedPlans.filter(
            (p) => eligibleTiers.includes(p._id) || eligibleTiers.includes(p.planName)
          )
        : [];

    let monthlyCost = 3000;
    let totalTokens = 60;
    let planTitle = "Custom Benchmark";
    let baseCostPerToken = 50;
    let formulaSellingPrice = 65;
    let isStandalone = false;

    if (benchmarkPlanId !== "auto" && benchmarkPlanId !== "custom") {
      // Explicit plan selected by owner
      const match = publishedPlans.find((p) => p._id === benchmarkPlanId || p.planName === benchmarkPlanId);
      if (match) {
        monthlyCost = Number(match.price) || 3000;
        totalTokens = Number(match.totalTokens) || 60;
        baseCostPerToken = totalTokens > 0 ? monthlyCost / totalTokens : 50;
        formulaSellingPrice = Math.round(baseCostPerToken * 1.30);
        planTitle = match.planName;
      }
    } else if (includedPlans.length > 0) {
      // Automatic: Take the LOWEST per-token value among all included plans!
      const sortedByLowestPerToken = [...includedPlans].sort((a, b) => {
        const costA = (Number(a.price) || 0) / (Number(a.totalTokens) || 60);
        const costB = (Number(b.price) || 0) / (Number(b.totalTokens) || 60);
        return costA - costB;
      });

      const lowestPlan = sortedByLowestPerToken[0];
      monthlyCost = Number(lowestPlan.price) || 3000;
      totalTokens = Number(lowestPlan.totalTokens) || 60;
      baseCostPerToken = totalTokens > 0 ? monthlyCost / totalTokens : 50;
      formulaSellingPrice = Math.round(baseCostPerToken * 1.30);
      planTitle = lowestPlan.planName;
    } else {
      // Standalone thali under NO membership plan:
      // User rule: Veg -> 65-70 (₹65), Non-Veg -> 70-78 (₹75)
      isStandalone = true;
      formulaSellingPrice = isNonVeg ? 75 : isEgg ? 70 : 65;
      baseCostPerToken = Math.round((formulaSellingPrice / 1.30) * 10) / 10;
      monthlyCost = Math.round(baseCostPerToken * 60);
      totalTokens = 60;
      planTitle = isNonVeg ? "Standalone Non-Veg (No Plan Linked)" : isEgg ? "Standalone Egg (No Plan Linked)" : "Standalone Veg (No Plan Linked)";
    }

    const ownerPayout = Math.round((formulaSellingPrice * 0.95) * 100) / 100;
    const platformFee = Math.round((formulaSellingPrice * 0.05) * 100) / 100;
    const extraProfit = Math.round((ownerPayout - baseCostPerToken) * 100) / 100;

    return {
      monthlyCost,
      totalTokens,
      planTitle,
      baseCostPerToken: Math.round(baseCostPerToken * 10) / 10,
      formulaSellingPrice,
      ownerPayout,
      platformFee,
      extraProfit,
      isStandalone,
      includedPlans,
      includedPlansCount: includedPlans.length,
    };
  }, [benchmarkPlanId, publishedPlans, mealCategory, eligibleTiers, allowMembershipRedemption]);

  // Local state for optimistic updates
  const [localActives, setLocalActives] = useState(null);

  const activePublishedMeals = useMemo(() => {
    return localActives ?? (activeMess?.activeThalis || []);
  }, [localActives, activeMess]);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ text: "", type: "" });

  // ── DYNAMIC CAPACITY AGGREGATE CALCULATIONS (For Any Spread: Lunch, Dinner, Breakfast, etc.) ──
  const getSpreadStats = (spreadId) => {
    const list = timeSlots[spreadId] || [];
    const max = list.reduce((sum, s) => sum + Number(s.maxCapacity || 0), 0) || Number(activeMess?.seatingCapacity || 50);
    const booked = list.reduce((sum, s) => sum + Number(s.bookedCount || 0), 0);
    return { max, booked, remaining: Math.max(0, max - booked) };
  };

  // ── CREATE NEW MEAL SPREAD (e.g. Breakfast, Snacks, Midnight) ──
  const handleCreateSpread = async (e) => {
    e.preventDefault();
    if (!newSpreadName.trim() || !activeMessId) return;

    const spreadKey = newSpreadName.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
    const spreadId = spreadKey || `spread_${Date.now().toString().slice(-4)}`;

    if (mealSpreads.some((s) => s.id === spreadId)) {
      setFeedback({ text: `A meal spread named "${newSpreadName}" already exists.`, type: "error" });
      return;
    }

    const newSpread = {
      id: spreadId,
      name: newSpreadName.trim(),
      icon: newSpreadIcon || "🍽️",
      timing: newSpreadTiming || "Flexible Hours",
      description: `Freshly prepared ${newSpreadName.trim()} courses & sides.`,
    };

    const starterSlots = [
      {
        id: `slot_${spreadId}_1`,
        timeWindow: newSpreadTiming.includes("–")
          ? `${newSpreadTiming.split("–")[0].trim()} – ${newSpreadTiming.split("–")[1]?.trim() || "09:00 AM"}`
          : "08:00 AM – 08:30 AM",
        maxCapacity: Number(newSpreadCapacity) || 30,
        bookedCount: 0,
      },
      {
        id: `slot_${spreadId}_2`,
        timeWindow: "08:30 AM – 09:00 AM",
        maxCapacity: Number(newSpreadCapacity) || 30,
        bookedCount: 0,
      },
    ];

    const updatedSpreads = [...mealSpreads, newSpread];
    const updatedSlots = { ...timeSlots, [spreadId]: starterSlots };

    setMealSpreads(updatedSpreads);
    setTimeSlots(updatedSlots);
    setShowAddSpreadModal(false);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/time-slots`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeSlots: updatedSlots,
          mealSpreads: updatedSpreads,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          text: `"${newSpread.name}" added successfully! Configure its intervals and thalis below. 🚀`,
          type: "success",
        });
        refreshMesses();
      } else {
        setFeedback({ text: data.message || "Failed saving spread.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Network error saving spread.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // ── REMOVE MEAL SPREAD ──
  const handleDeleteSpread = async (spreadId, spreadName) => {
    if (mealSpreads.length <= 1) {
      setFeedback({ text: "You must keep at least one active meal spread.", type: "error" });
      return;
    }
    if (!window.confirm(`Are you sure you want to remove "${spreadName}" and its time slots?`)) return;

    const updatedSpreads = mealSpreads.filter((s) => s.id !== spreadId);
    const updatedSlots = { ...timeSlots };
    delete updatedSlots[spreadId];

    setMealSpreads(updatedSpreads);
    setTimeSlots(updatedSlots);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/time-slots`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeSlots: updatedSlots,
          mealSpreads: updatedSpreads,
        }),
      });
      if (res.ok) {
        setFeedback({ text: `Removed "${spreadName}".`, type: "success" });
        refreshMesses();
      }
    } catch {
      setFeedback({ text: "Error removing spread.", type: "error" });
    } finally {
      setLoading(false);
    }
  };
  // Published Plan Selection Handlers
  const isPlanSelected = (plan) => {
    return eligibleTiers.includes(plan._id) || eligibleTiers.includes(plan.planName);
  };

  const togglePlanEligibility = (plan) => {
    const isSelected = isPlanSelected(plan);
    if (isSelected) {
      setEligibleTiers(
        eligibleTiers.filter((t) => t !== plan._id && t !== plan.planName)
      );
    } else {
      const keysToAdd = [plan._id, plan.planName].filter(Boolean);
      setEligibleTiers(Array.from(new Set([...eligibleTiers, ...keysToAdd])));
    }
  };

  const handleSelectAllPlans = () => {
    const planKeys = publishedPlans.flatMap((p) => [p._id, p.planName].filter(Boolean));
    setEligibleTiers(Array.from(new Set(planKeys)));
  };

  const handleClearAllPlans = () => {
    setEligibleTiers([]);
  };

  // Publish Thali Live (Fast 3-Step Flow)
  const handlePublishThali = async () => {
    if (!thaliName.trim()) {
      setFeedback({ text: "Please enter a Thali Name before publishing.", type: "error" });
      return;
    }
    if (!activeMessId) return;
    setLoading(true);
    setFeedback({ text: "", type: "" });

    const catInfo = CATEGORY_DEFAULTS[mealCategory] || CATEGORY_DEFAULTS["Veg"];
    const autoDesc = `Freshly cooked ${mealCategory} thali with unlimited chapatis, dal, steamed rice, seasonal sabzi, salad & pickle.`;
    const finalPrice = benchmarkDetails.formulaSellingPrice || catInfo.price;
    const resolvedOnDayPrice =
      Number(publishOnDayPrice) > 0
        ? Math.round(Number(publishOnDayPrice))
        : Number(onDayConfig.defaultOnDayPrice) > 0
        ? Math.round(Number(onDayConfig.defaultOnDayPrice))
        : finalPrice + 10;

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/thalis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: thaliName.trim(),
          category: mealCategory,
          mealType: mealSlot,
          sellingPrice: finalPrice,
          description: autoDesc,
          imageUrl: catInfo.image,
          eligibleTiers,
          allowDirectPurchase: true,
          allowMembershipRedemption: eligibleTiers.length > 0,
          onDayEnabled: publishOnDayEnabled,
          onDayPrice: resolvedOnDayPrice,
          benchmarkPlan: benchmarkDetails.planTitle || "Standard Plan",
          items: [],
          miscellaneousCost: 0,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setLocalActives(data.data);
        setPublishOnDayPrice("");
        setFeedback({
          text: `"${thaliName.trim()}" (Advance ₹${finalPrice}${publishOnDayEnabled ? ` • On-Day ₹${resolvedOnDayPrice}` : ""}) published live! 🚀`,
          type: "success",
        });
        refreshMesses();
      } else {
        setFeedback({ text: data.message || "Failed to publish thali.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Network error publishing thali.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Save Mess-Level On-Day (Outside Cut-Off) Configuration (94% Mess / 6% Messta)
  const handleSaveOnDayConfig = async (overrideNext) => {
    if (!activeMessId) return;
    const payload = overrideNext || onDayConfig;
    try {
      setSavingOnDay(true);
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/on-day-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: Boolean(payload.enabled),
          allowLunch: payload.allowLunch !== false,
          allowDinner: payload.allowDinner !== false,
          maxPlatesPerMeal: Number(payload.maxPlatesPerMeal || 0),
          lunchCloseTime: payload.lunchCloseTime || "14:00",
          dinnerCloseTime: payload.dinnerCloseTime || "22:00",
          defaultOnDayPrice: Number(payload.defaultOnDayPrice || 0),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          text: payload.enabled
            ? "On-Day spot booking enabled! Settled at 94% Mess / 6% MESSTA."
            : "On-Day spot booking turned off.",
          type: "success",
        });
        refreshMesses();
      } else {
        setFeedback({ text: data.message || "Could not save On-Day settings.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Network error saving On-Day settings.", type: "error" });
    } finally {
      setSavingOnDay(false);
    }
  };

  // Update On-Day Price / Toggle on an already published thali
  const handleUpdateLiveThaliOnDay = async (thaliId, patch) => {
    if (!activeMessId || !thaliId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/thalis/${thaliId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocalActives(data.data);
        setEditingOnDayThaliId("");
        setEditingOnDayPriceVal("");
        setFeedback({ text: "Thali On-Day price updated! ✓", type: "success" });
        refreshMesses();
      } else {
        setFeedback({ text: data.message || "Could not update thali.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Network error updating thali.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Remove Published Thali
  const handleDeleteThali = async (thaliId) => {
    if (!activeMessId) return;
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/thalis/${thaliId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocalActives(data.data);
        setFeedback({ text: "Thali removed from today's menu.", type: "success" });
        refreshMesses();
      } else {
        setFeedback({ text: data.message || "Failed to remove thali.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Network error removing thali.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50/60 py-4 sm:py-8 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      
      {/* ── CLEAN TOP OUTLET BAR ── */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
            Daily Menu
          </h1>
          <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
            {activePublishedMeals.length} live
          </span>
        </div>

        {/* Outlet Switcher */}
        <select
          value={activeMessId}
          onChange={(e) => switchMess(e.target.value)}
          disabled={loadingMesses || allMesses.length === 0}
          aria-label="Active Outlet Branch"
          className="w-full sm:w-auto bg-stone-50 border border-stone-300 text-stone-900 text-xs sm:text-sm font-medium py-2 px-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition cursor-pointer"
        >
          {allMesses.length === 0 ? (
            <option value="">No Outlets Registered</option>
          ) : (
            allMesses.map((m) => (
              <option key={m._id || m.id} value={m._id || m.id}>
                {m.name} ({m.locality})
              </option>
            ))
          )}
        </select>
      </div>

      {/* ── FIRST-TIME ONBOARDING OR SERVER RETRY NOTICE ── */}
      {!loadingMesses && messLoadError ? (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-7 text-center space-y-3">
          <h3 className="text-lg font-bold text-stone-900">Server Waking Up</h3>
          <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto">
            Could not fetch your outlets yet ({messLoadError}). Wait a few seconds and click Retry.
          </p>
          <button
            type="button"
            onClick={refreshMesses}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <span>Retry Loading Outlets</span>
          </button>
        </div>
      ) : !loadingMesses && allMesses.length === 0 && (
        <div className="bg-orange-50/80 border border-orange-200 rounded-3xl p-7 text-center space-y-3 animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center mx-auto text-2xl font-bold">
            🍽️
          </div>
          <h3 className="text-lg font-bold text-stone-900">Welcome to Messta Partner Portal!</h3>
          <p className="text-xs sm:text-sm text-stone-600 max-w-md mx-auto">
            You haven&apos;t registered your mess branch yet. Set up your mess profile once to start publishing daily menus and receiving student bookings.
          </p>
          <Link
            to="/owner"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm transition"
          >
            <span>Register Mess Branch Now</span>
            <span>&rarr;</span>
          </Link>
        </div>
      )}

      {/* Clean Segmented Tabs Bar */}
      <div className="grid grid-cols-2 sm:inline-flex p-1 bg-stone-200/70 rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("thalis")}
          className={`px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition cursor-pointer ${
            activeTab === "thalis"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          Publish Menu
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition cursor-pointer ${
            activeTab === "schedule" || activeTab === "slots" || activeTab === "headcount"
              ? "bg-white text-stone-900 shadow-xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          Timings & Headcount ({headcountData?.headcount?.total ?? 0})
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between animate-in fade-in duration-150 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback({ text: "", type: "" })}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-md"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* ── TAB 2: MEAL TIMINGS, WINDOWS & TOMORROW'S BOOKINGS ── */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {(activeTab === "schedule" || activeTab === "slots" || activeTab === "headcount") && (
        <div className="space-y-8 animate-in fade-in duration-200">
          
          {/* Header Card */}
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                  Operating Schedule
                </span>
                <span className="text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded-md">
                  {mealSpreads.length} Active {mealSpreads.length === 1 ? "Window" : "Windows"}
                </span>
              </div>
              <h2 className="text-xl font-bold text-stone-900 tracking-tight mt-1">
                Meal Timings & Dining Windows
              </h2>
              <p className="text-xs text-stone-500">
                Configure operational meal periods, seating capacities, and counter shifts.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddSpreadModal(true)}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white font-medium text-xs rounded-lg transition shadow-xs flex items-center gap-1.5 self-start sm:self-auto"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>+ Add Meal Window</span>
            </button>
          </div>

          {/* Meal Windows Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {mealSpreads.map((spread, idx) => {
              const stats = getSpreadStats(spread.id);
              return (
                <div
                  key={spread.id}
                  className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-stone-300 transition"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center text-xl">
                        {spread.icon || "🍽️"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                            Window #{idx + 1}
                          </span>
                          {mealSpreads.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSpread(spread.id, spread.name)}
                              className="text-[11px] text-stone-400 hover:text-rose-600 transition"
                              title="Delete this meal spread"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-stone-900 mt-0.5">
                          {spread.name}
                        </h3>
                        <p className="text-xs text-stone-500">
                          ⏰ {spread.timing}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xl font-bold text-stone-900 block">
                        {stats.remaining}
                      </span>
                      <span className="text-[10px] uppercase font-semibold text-stone-500">
                        Seats Left
                      </span>
                    </div>
                  </div>

                  {spread.description && (
                    <p className="text-xs text-stone-500 line-clamp-1">
                      {spread.description}
                    </p>
                  )}

                  {/* Progress Bar */}
                  <div className="space-y-1.5 pt-1 border-t border-stone-100">
                    <div className="flex justify-between text-[11px] font-medium text-stone-600">
                      <span>Occupancy: {stats.booked} booked</span>
                      <span>{stats.max} Max Capacity</span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden bg-stone-100">
                      <div
                        className="h-full rounded-full bg-orange-500 transition-all duration-300"
                        style={{
                          width: `${stats.max > 0 ? (stats.booked / stats.max) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* ── 2. TOMORROW'S CONFIRMED BOOKINGS & ADVANCE ROSTER ── */}
          {/* ══════════════════════════════════════════════════════════════ */}
          <div className="pt-6 border-t border-stone-200 space-y-6">
          
          {/* Header Card with Cut-Off Status (Admin / Mess Owner Admin Only) */}
          {isMessAdmin && (
          <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    Advance Diners
                  </span>
                  <span className="text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 rounded-md">
                    {headcountData?.targetDateLabel || "Tomorrow"} ({headcountData?.targetDate || ""})
                  </span>
                </div>
                <h2 className="text-xl font-bold text-stone-900 tracking-tight mt-1">
                  Tomorrow&apos;s Confirmed Bookings
                </h2>
                <p className="text-xs text-stone-500">
                  Real-time advance seat reservations from monthly passholders and walk-in students.
                </p>
              </div>

              {/* Actions: Refresh & Config */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCutOffModal(true)}
                  className="px-3 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 hover:border-stone-300 font-medium text-xs rounded-lg transition flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5 text-stone-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>Cut-Off Timings</span>
                </button>
                <button
                  type="button"
                  onClick={() => fetchHeadcountSheet()}
                  disabled={loadingHeadcount}
                  className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-medium text-xs rounded-lg transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <svg className={`w-3.5 h-3.5 ${loadingHeadcount ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>{loadingHeadcount ? "Refreshing..." : "Refresh"}</span>
                </button>
              </div>
            </div>

            {/* Cut-Off Status Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-stone-800 text-xs">☀️ Lunch Cutoff</span>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Deadline: <strong>Tonight 10:00 PM</strong> {headcountData?.cutOffStatus?.lunch?.isLocked ? "• Finalized" : `• ${headcountData?.cutOffStatus?.lunch?.hoursRemaining || 0}h remaining`}
                  </p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  headcountData?.cutOffStatus?.lunch?.isLocked
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                  {headcountData?.cutOffStatus?.lunch?.isLocked ? "Locked" : "Open"}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-stone-800 text-xs">🌙 Dinner Cutoff</span>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Deadline: <strong>Tomorrow 02:00 PM</strong> {headcountData?.cutOffStatus?.dinner?.isLocked ? "• Finalized" : `• ${headcountData?.cutOffStatus?.dinner?.hoursRemaining || 0}h remaining`}
                  </p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                  headcountData?.cutOffStatus?.dinner?.isLocked
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                }`}>
                  {headcountData?.cutOffStatus?.dinner?.isLocked ? "Locked" : "Open"}
                </span>
              </div>
            </div>
          </div>
          )}

          {/* ── UNIFIED TOMORROW'S CONFIRMED DINERS SUMMARY & ROSTER ── */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-stone-900 text-sm sm:text-base">
                  Tomorrow&apos;s Confirmed Diners
                </h4>
                <p className="text-[11px] text-stone-500">
                  Real-time attendance roster of confirmed passholders and walk-ins.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="px-3 py-1.5 rounded-xl bg-stone-900 text-white font-bold">
                  {headcountData?.headcount?.total || 0} Total
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 border border-stone-200">
                  ☀️ {headcountData?.headcount?.lunchCount || 0} Lunch
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 border border-stone-200">
                  🌙 {headcountData?.headcount?.dinnerCount || 0} Dinner
                </span>
              </div>
            </div>

            {/* Mobile Cards for Tomorrow's Diners */}
            <div className="md:hidden divide-y divide-stone-100 rounded-xl border border-stone-200 max-h-96 overflow-y-auto">
              {!headcountData?.diners || headcountData.diners.length === 0 ? (
                <div className="py-8 text-center text-stone-400 text-xs font-medium">
                  No diners recorded yet for tomorrow.
                </div>
              ) : (
                headcountData.diners.map((d, idx) => (
                  <div key={idx} className="p-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <strong className="font-semibold text-sm text-stone-900 block truncate">{d.studentName}</strong>
                        <span className="text-[11px] text-stone-400 block truncate">{d.studentEmail}</span>
                      </div>
                      <span className="font-mono font-bold text-xs text-stone-900 bg-stone-100 px-2.5 py-1 rounded-lg shrink-0">
                        {d.token}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-stone-700 uppercase">{d.mealPeriod} • {d.thaliName}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                        d.bookingType === "membership_token"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-orange-50 text-orange-700 border border-orange-200"
                      }`}>
                        {d.bookingType === "membership_token" ? "Passholder" : "Paid Walk-in"}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-xl border border-stone-200 max-h-96 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-stone-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                    <th className="py-2.5 px-3">Diner</th>
                    <th className="py-2.5 px-3">Meal Period</th>
                    <th className="py-2.5 px-3">Thali / Type</th>
                    <th className="py-2.5 px-3 text-center">Token Code</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {!headcountData?.diners || headcountData.diners.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-stone-400 font-medium">
                        No diners recorded yet for tomorrow.
                      </td>
                    </tr>
                  ) : (
                    headcountData.diners.map((d, idx) => (
                      <tr key={idx} className="hover:bg-stone-50/60 transition">
                        <td className="py-2.5 px-3">
                          <strong className="font-semibold text-stone-900 block">{d.studentName}</strong>
                          <span className="text-[10px] text-stone-400">{d.studentEmail}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-stone-800 uppercase text-[11px]">
                            {d.mealPeriod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-stone-800 block text-[11px]">{d.thaliName}</span>
                          <span className={`inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                            d.bookingType === "membership_token"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-orange-50 text-orange-700 border border-orange-200"
                          }`}>
                            {d.bookingType === "membership_token" ? "Passholder" : "Paid Walk-in"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="font-mono font-bold text-xs text-stone-900 bg-stone-100 px-2 py-1 rounded-lg">
                            {d.token}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </div>

          {/* ── MODAL: EDIT CUT-OFF DEADLINE TIMES (ADMIN ONLY) ── */}
          {isMessAdmin && showCutOffModal && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
              <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full p-5 sm:p-6 pb-safe shadow-2xl border border-stone-200 space-y-4 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
                <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md">
                      Cut-Off Configuration
                    </span>
                    <h3 className="font-bold text-stone-900 text-base mt-1">
                      Configure Daily Booking Cut-Off Times
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCutOffModal(false)}
                    className="text-stone-400 hover:text-stone-600 text-base font-bold p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Tomorrow&apos;s Lunch Cut-Off Time (Night Before)
                    </label>
                    <input
                      type="time"
                      value={editLunchCutOff}
                      onChange={(e) => setEditLunchCutOff(e.target.value)}
                      className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl font-mono text-stone-900 focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
                    />
                    <p className="text-[10px] text-stone-400 mt-1">
                      Standard default: 22:00 (10:00 PM tonight). After this time, tomorrow&apos;s lunch bookings lock.
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Tomorrow&apos;s Dinner Cut-Off Time
                    </label>
                    <input
                      type="time"
                      value={editDinnerCutOff}
                      onChange={(e) => setEditDinnerCutOff(e.target.value)}
                      className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl font-mono text-stone-900 focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
                    />
                    <p className="text-[10px] text-stone-400 mt-1">
                      Standard default: 14:00 (02:00 PM day of dinner).
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Dinner Cut-Off Deadline Day
                    </label>
                    <select
                      value={editDinnerDay}
                      onChange={(e) => setEditDinnerDay(e.target.value)}
                      className="w-full p-2.5 bg-stone-50 border border-stone-300 rounded-xl font-medium text-stone-900 focus:bg-white focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none"
                    >
                      <option value="same_day">Same Day Afternoon (2:00 PM day of dinner)</option>
                      <option value="previous_night">Night Before (10:00 PM along with lunch)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setShowCutOffModal(false)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs rounded-xl transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={savingCutOff}
                    onClick={handleSaveCutOffConfig}
                    className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs rounded-xl transition cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {savingCutOff ? "Saving..." : "Save Cut-Off Times"}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      )}
      {activeTab === "thalis" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 animate-in fade-in duration-200">
          
          {/* LEFT COLUMN: MINIMALIST THALI PUBLISHER */}
          <div className="lg:col-span-7 bg-white p-4 sm:p-6 rounded-2xl border border-stone-200/90 shadow-xs space-y-4 sm:space-y-5">
            
            <h2 className="text-base sm:text-lg font-bold text-stone-900">
              Publish Today&apos;s Thali
            </h2>

            {/* STEP 1: CHOOSE DIETARY TYPE (Veg, Non-Veg, Egg) */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "Veg", label: "Pure Veg", emoji: "🟢", active: "bg-emerald-50 border-emerald-600 text-emerald-950" },
                { id: "Non-Veg", label: "Non-Veg", emoji: "🔴", active: "bg-rose-50 border-rose-600 text-rose-950" },
                { id: "Egg", label: "Egg", emoji: "🥚", active: "bg-amber-50 border-amber-600 text-amber-950" },
              ].map((item) => {
                const isSelected = mealCategory === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleCategorySelect(item.id)}
                    className={`py-2.5 px-2 rounded-xl border-2 text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      isSelected
                        ? item.active + " font-bold"
                        : "bg-stone-50 border-stone-200 text-stone-700 font-semibold hover:bg-stone-100"
                    }`}
                  >
                    <span className="text-sm">{item.emoji}</span>
                    <span className="text-xs sm:text-sm">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* STEP 2: THALI NAME */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                Thali Name
              </label>
              <input
                type="text"
                required
                value={thaliName}
                onChange={(e) => setThaliName(e.target.value)}
                placeholder="e.g. Daily Veg Thali, Kolhapuri Chicken"
                className="w-full p-3 text-sm font-semibold bg-stone-50 border border-stone-300 rounded-xl text-stone-900 focus:bg-white focus:ring-2 focus:ring-orange-500 focus:outline-none transition"
              />
            </div>

            {/* STEP 3: MEMBERSHIP PLANS & FORMULA PRICING (FLAT CLEAN LAYOUT) */}
            <div className="space-y-2.5 pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Valid for Membership Plans
                </label>
                {publishedPlans.length > 0 && (
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <button
                      type="button"
                      onClick={handleSelectAllPlans}
                      className="text-orange-600 hover:underline cursor-pointer"
                    >
                      All
                    </button>
                    <span className="text-stone-300">/</span>
                    <button
                      type="button"
                      onClick={handleClearAllPlans}
                      className="text-stone-500 hover:underline cursor-pointer"
                    >
                      None
                    </button>
                  </div>
                )}
              </div>

              {loadingPlans ? (
                <p className="text-xs text-stone-400 py-2">Loading plans...</p>
              ) : publishedPlans.length === 0 ? (
                <p className="text-xs text-stone-500 bg-stone-50 p-3 rounded-xl">
                  No membership plans yet — using standalone rate (₹{benchmarkDetails.formulaSellingPrice}).
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {publishedPlans.map((plan) => {
                    const isSelected = isPlanSelected(plan);
                    return (
                      <button
                        key={plan._id}
                        type="button"
                        onClick={() => togglePlanEligibility(plan)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? "bg-orange-50/70 border-orange-500 text-stone-900"
                            : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-white"
                        }`}
                      >
                        <span className="text-xs sm:text-sm font-semibold block truncate flex-1">
                          {plan.planName}
                        </span>
                        <span className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                          isSelected ? "bg-orange-600 text-white" : "bg-stone-200 text-stone-500"
                        }`}>
                          {isSelected ? "✓" : "+"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* MEAL WINDOW (Both Lunch & Dinner by default) */}
            <div className="space-y-1.5 pt-2 border-t border-stone-100">
              <label className="block text-xs font-semibold text-stone-700">
                Serving Time
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "both", label: "☀️🌙 Both (Lunch & Dinner)", shortLabel: "☀️🌙 Both" },
                  { id: "lunch", label: "☀️ Lunch Only", shortLabel: "☀️ Lunch" },
                  { id: "dinner", label: "🌙 Dinner Only", shortLabel: "🌙 Dinner" },
                ].map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setMealSlot(slot.id)}
                    className={`py-2.5 sm:py-2 px-2 sm:px-2.5 rounded-xl text-xs font-bold border text-center transition cursor-pointer ${
                      mealSlot === slot.id
                        ? "bg-brand-primary border-transparent shadow-2xs"
                        : "bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-300"
                    }`}
                  >
                    <span className="sm:hidden">{slot.shortLabel}</span>
                    <span className="hidden sm:inline">{slot.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ON-DAY (OUTSIDE CUT-OFF) THALI PRICING */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-stone-900 block">
                    On-Day Spot Price (Outside Cut-Off)
                  </span>
                  <span className="text-[11px] text-stone-600">
                    94% Mess / 6% MESSTA split for same-day &amp; late bookings
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={publishOnDayEnabled}
                    onChange={(e) => setPublishOnDayEnabled(e.target.checked)}
                    className="rounded text-orange-600 focus:ring-orange-500"
                  />
                  <span>Allow On-Day</span>
                </label>
              </div>

              {publishOnDayEnabled && (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-500">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      placeholder={`Suggested: ₹${(benchmarkDetails.formulaSellingPrice || 65) + 10}`}
                      value={publishOnDayPrice}
                      onChange={(e) => setPublishOnDayPrice(e.target.value)}
                      className="w-full pl-7 pr-3 py-2 text-xs font-bold bg-white border border-amber-300 rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  <span className="text-[11px] text-stone-500 shrink-0">
                    Leave blank = ₹{(benchmarkDetails.formulaSellingPrice || 65) + 10}
                  </span>
                </div>
              )}
            </div>

            {/* BIG 1-CLICK PUBLISH BUTTON */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handlePublishThali}
                disabled={loading}
                className="w-full py-3.5 sm:py-4 bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white font-bold text-sm sm:text-base rounded-2xl shadow-sm transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>Publishing...</span>
                  </>
                ) : (
                  <span>Publish Thali • ₹{benchmarkDetails.formulaSellingPrice}</span>
                )}
              </button>
            </div>

          </div>

          {/* RIGHT COLUMN: ON-DAY CONTROLS + LIVE PUBLISHED THALIS */}
          <div className="lg:col-span-5 space-y-6">

            {/* Owner On-Day (Same-Day / Outside Cut-Off) Master Controls */}
            <div className="bg-white p-4 sm:p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOnDayOpenCard((v) => !v)}
                  className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-amber-500" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-stone-900 truncate">
                      On-Day Booking (After Cut-Off)
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      {onDayConfig.enabled
                        ? `Active • Max ${onDayConfig.maxPlatesPerMeal} plates/meal • 94% Mess / 6% MESSTA`
                        : "Off • Enable to sell same-day thalis at custom price"}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={savingOnDay}
                  onClick={() => {
                    const next = { ...onDayConfig, enabled: !onDayConfig.enabled };
                    setOnDayConfig(next);
                    handleSaveOnDayConfig(next);
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer shrink-0 border ${
                    onDayConfig.enabled
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-stone-100 text-stone-700 border-stone-300 hover:bg-stone-200"
                  }`}
                >
                  {onDayConfig.enabled ? "ON ✓" : "Turn ON"}
                </button>
              </div>

              {(onDayOpenCard || onDayConfig.enabled) && (
                <div className="pt-3 border-t border-stone-100 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Max On-Day Plates / Meal
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="300"
                        value={onDayConfig.maxPlatesPerMeal}
                        onChange={(e) =>
                          setOnDayConfig((prev) => ({
                            ...prev,
                            maxPlatesPerMeal: Number(e.target.value),
                          }))
                        }
                        className="w-full px-2.5 py-2 bg-stone-50 border border-stone-300 rounded-lg font-bold text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Fallback On-Day Price (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 80"
                        value={onDayConfig.defaultOnDayPrice || ""}
                        onChange={(e) =>
                          setOnDayConfig((prev) => ({
                            ...prev,
                            defaultOnDayPrice: Number(e.target.value),
                          }))
                        }
                        className="w-full px-2.5 py-2 bg-stone-50 border border-stone-300 rounded-lg font-bold text-stone-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Lunch On-Day Closes
                      </label>
                      <input
                        type="time"
                        value={onDayConfig.lunchCloseTime}
                        onChange={(e) =>
                          setOnDayConfig((prev) => ({ ...prev, lunchCloseTime: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 bg-stone-50 border border-stone-300 rounded-lg font-mono text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Dinner On-Day Closes
                      </label>
                      <input
                        type="time"
                        value={onDayConfig.dinnerCloseTime}
                        onChange={(e) =>
                          setOnDayConfig((prev) => ({ ...prev, dinnerCloseTime: e.target.value }))
                        }
                        className="w-full px-2.5 py-2 bg-stone-50 border border-stone-300 rounded-lg font-mono text-stone-900"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onDayConfig.allowLunch}
                          onChange={(e) =>
                            setOnDayConfig((prev) => ({ ...prev, allowLunch: e.target.checked }))
                          }
                          className="rounded text-orange-600"
                        />
                        <span>Lunch</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={onDayConfig.allowDinner}
                          onChange={(e) =>
                            setOnDayConfig((prev) => ({ ...prev, allowDinner: e.target.checked }))
                          }
                          className="rounded text-orange-600"
                        />
                        <span>Dinner</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={savingOnDay}
                      onClick={() => handleSaveOnDayConfig()}
                      className="px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {savingOnDay ? "Saving..." : "Save On-Day Settings"}
                    </button>
                  </div>
                </div>
              )}
            </div>
            
            {/* Live Published Thalis */}
            <div className="bg-white p-6 rounded-3xl border border-gray-200/80 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wide">
                    Live Published Thalis ({activePublishedMeals.length})
                  </h3>
                  <p className="text-xs text-gray-500">Currently live for student bookings.</p>
                </div>
              </div>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {activePublishedMeals.length === 0 ? (
                  <div className="text-center py-10 space-y-2">
                    <span className="text-3xl">🍲</span>
                    <p className="text-xs text-gray-400">No active thalis published yet for today.</p>
                  </div>
                ) : (
                  activePublishedMeals.map((thali) => (
                    <div
                      key={thali.id || thali._id}
                      className="p-4 bg-orange-50/50 rounded-2xl border border-orange-200/80 space-y-2.5 transition-all hover:bg-white hover:shadow-xs"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-black uppercase text-orange-700 bg-orange-100 px-2 py-0.5 rounded-md">
                              {thali.category}
                            </span>
                            <span className="text-[9px] font-bold text-gray-500 uppercase">
                              • {thali.mealType}
                            </span>
                          </div>
                          <h4 className="font-extrabold text-sm text-gray-900 mt-1">{thali.name}</h4>
                        </div>
                        <span className="text-base font-black text-orange-600">₹{thali.sellingPrice}</span>
                      </div>

                      <p className="text-xs text-gray-600 line-clamp-2">
                        {thali.description || thali.items?.map((i) => i.name).join(", ")}
                      </p>

                      {/* Channels & Tier Mapping Tags */}
                      <div className="flex flex-wrap gap-1 text-[9px] font-bold">
                        {thali.allowDirectPurchase !== false && (
                          <span className="px-2 py-0.5 bg-orange-100 text-orange-800 rounded border border-orange-200">
                            🛍️ Advance ₹{thali.sellingPrice}
                          </span>
                        )}
                        {thali.onDayEnabled !== false && onDayConfig.enabled && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded border border-amber-300">
                            ⚡ On-Day ₹{Number(thali.onDayPrice) > 0 ? thali.onDayPrice : (onDayConfig.defaultOnDayPrice || thali.sellingPrice)} (94/6)
                          </span>
                        )}
                        {thali.allowMembershipRedemption !== false && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded border border-emerald-200">
                            🎟️ 1 Token Pass
                          </span>
                        )}
                        {thali.eligibleTiers && thali.eligibleTiers.length > 0 && (
                          thali.eligibleTiers
                            .filter((tier) => !/^[0-9a-fA-F]{24}$/.test(tier))
                            .map((tier) => (
                              <span
                                key={tier}
                                className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded border border-gray-200"
                              >
                                ✓ {tier.toUpperCase()}
                              </span>
                            ))
                        )}
                      </div>

                      {editingOnDayThaliId === (thali.id || thali._id) && (
                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="number"
                            min="1"
                            placeholder="On-Day ₹"
                            value={editingOnDayPriceVal}
                            onChange={(e) => setEditingOnDayPriceVal(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-amber-300 rounded-lg font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateLiveThaliOnDay(thali.id || thali._id, {
                                onDayEnabled: true,
                                onDayPrice: Number(editingOnDayPriceVal) || thali.sellingPrice,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Save ₹
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOnDayThaliId("");
                              setEditingOnDayPriceVal("");
                            }}
                            className="px-2 py-1.5 text-[10px] text-gray-500 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1 border-t border-orange-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOnDayThaliId(thali.id || thali._id);
                            setEditingOnDayPriceVal(
                              String(Number(thali.onDayPrice) > 0 ? thali.onDayPrice : Number(thali.sellingPrice || 65) + 10)
                            );
                          }}
                          className="text-[10px] font-bold text-amber-700 hover:text-amber-800 transition cursor-pointer"
                        >
                          Edit On-Day ₹
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteThali(thali.id || thali._id)}
                          className="text-[10px] font-black uppercase text-red-600 hover:text-red-700 transition cursor-pointer"
                        >
                          Remove Thali ✕
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* ── MODAL: ADD CUSTOM MEAL SPREAD (BREAKFAST, SNACKS, ETC.) ── */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {showAddSpreadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-100 space-y-6 relative max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                  New Operational Window
                </span>
                <h3 className="text-xl font-black text-gray-900 mt-1">
                  Add Meal Spread
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Expand your mess operations with Breakfast, Snacks, Midnight Meals, etc.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSpreadModal(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 font-bold flex items-center justify-center transition"
              >
                ✕
              </button>
            </div>

            {/* Quick Presets */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase text-gray-400">
                Quick Presets:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewSpreadName("Morning Breakfast");
                    setNewSpreadIcon("🌅");
                    setNewSpreadTiming("07:30 AM – 10:30 AM");
                    setNewSpreadCapacity(30);
                  }}
                  className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/50 hover:bg-amber-100/70 text-left transition flex items-center gap-2"
                >
                  <span className="text-xl">🌅</span>
                  <div>
                    <span className="text-xs font-black text-gray-900 block">Breakfast</span>
                    <span className="text-[9px] text-gray-500">07:30 – 10:30 AM</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNewSpreadName("Evening Snacks & Tea");
                    setNewSpreadIcon("☕");
                    setNewSpreadTiming("04:30 PM – 06:30 PM");
                    setNewSpreadCapacity(25);
                  }}
                  className="p-2.5 rounded-xl border border-orange-200 bg-orange-50/50 hover:bg-orange-100/70 text-left transition flex items-center gap-2"
                >
                  <span className="text-xl">☕</span>
                  <div>
                    <span className="text-xs font-black text-gray-900 block">Evening Snacks</span>
                    <span className="text-[9px] text-gray-500">04:30 – 06:30 PM</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNewSpreadName("Midnight Canteen");
                    setNewSpreadIcon("🌙");
                    setNewSpreadTiming("11:00 PM – 02:00 AM");
                    setNewSpreadCapacity(20);
                  }}
                  className="p-2.5 rounded-xl border border-purple-200 bg-purple-50/50 hover:bg-purple-100/70 text-left transition flex items-center gap-2"
                >
                  <span className="text-xl">🌙</span>
                  <div>
                    <span className="text-xs font-black text-gray-900 block">Midnight Canteen</span>
                    <span className="text-[9px] text-gray-500">11:00 PM – 02:00 AM</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNewSpreadName("Sunday Brunch");
                    setNewSpreadIcon("🥞");
                    setNewSpreadTiming("10:00 AM – 02:00 PM");
                    setNewSpreadCapacity(35);
                  }}
                  className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100/70 text-left transition flex items-center gap-2"
                >
                  <span className="text-xl">🥞</span>
                  <div>
                    <span className="text-xs font-black text-gray-900 block">Sunday Brunch</span>
                    <span className="text-[9px] text-gray-500">10:00 AM – 02:00 PM</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Custom Input Form */}
            <form onSubmit={handleCreateSpread} className="space-y-4">
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-3">
                  <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                    Spread Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newSpreadName}
                    onChange={(e) => setNewSpreadName(e.target.value)}
                    placeholder="e.g. Morning Breakfast, High Tea"
                    className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                    Icon Emoji
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newSpreadIcon}
                    onChange={(e) => setNewSpreadIcon(e.target.value)}
                    className="w-full p-2.5 text-center text-lg bg-gray-50 border border-gray-300 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                  Operational Window Timing <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newSpreadTiming}
                  onChange={(e) => setNewSpreadTiming(e.target.value)}
                  placeholder="e.g. 07:30 AM – 10:30 AM"
                  className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500 font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                  Default Seat Capacity
                </label>
                <input
                  type="number"
                  min="5"
                  max="300"
                  value={newSpreadCapacity}
                  onChange={(e) => setNewSpreadCapacity(Number(e.target.value))}
                  className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl font-bold"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddSpreadModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-100 text-xs font-bold text-gray-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase tracking-wider shadow-xs transition disabled:opacity-50"
                >
                  {loading ? "Creating..." : "Create Meal Spread 🚀"}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
}