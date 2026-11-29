import { API_BASE_URL } from "../config/api";
import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useActiveMess } from "../context/useActiveMess";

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
  const { currentUser } = useAuth();
  const {
    allMesses,
    activeMessId,
    activeMess,
    loadingMesses,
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
  const [newSpreadDescription, setNewSpreadDescription] = useState("Poha, Upma, Idli-Vada, Parathas & Hot Chai");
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
    }, 0);
    return () => clearTimeout(timer);
  }, [activeMess]);

  // ── SUPER-MINIMALIST 3-STEP THALI PUBLISHING STATES ──
  const [thaliName, setThaliName] = useState("Daily Veg Thali");
  const [mealCategory, setMealCategory] = useState("Veg"); // "Veg", "Non-Veg", "Special", "Lite", "Egg"
  const [mealSlot, setMealSlot] = useState("both"); // "both", "lunch", "dinner"
  const [sellingPrice, setSellingPrice] = useState(65);
  const [description, setDescription] = useState("");
  const [eligibleTiers, setEligibleTiers] = useState(["veg", "combo", "all"]);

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
        if (isNonVeg) return pCat.includes("non_veg") || pCat.includes("combo");
        if (isEgg) return pCat.includes("non_veg") || pCat.includes("combo");
        return pCat.includes("veg") || pCat.includes("combo");
      });
      const matchingKeys = matchingPlans.flatMap((p) => [p._id, p.planName]);
      setEligibleTiers(matchingKeys.length > 0 ? matchingKeys : ["all"]);
    }
  };

  const adjustPrice = (delta) => {
    setSellingPrice((prev) => Math.max(30, Number(prev) + delta));
  };

  // Publishing Channels (Direct purchase & Membership Tokens are always enabled for seamless student access)
  const [allowDirectPurchase, setAllowDirectPurchase] = useState(true);
  const [allowMembershipRedemption, setAllowMembershipRedemption] = useState(true);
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
    if (!activeMessId) return;
    try {
      setSavingCutOff(true);
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/advance-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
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
          // If eligibleTiers only has default categories, auto-include matching published veg/combo plans
          if (plansList.length > 0) {
            setEligibleTiers((prev) => {
              const vegAndComboNames = plansList
                .filter((p) => p.category === "veg" || p.category === "combo")
                .flatMap((p) => [p._id, p.planName]);
              return Array.from(new Set([...prev, ...vegAndComboNames]));
            });
            // Auto-initialize selling price to lowest per-token rate + 30%
            const lowestCostPlan = [...plansList].sort(
              (a, b) => (Number(a.price) / (Number(a.totalTokens) || 60)) - (Number(b.price) / (Number(b.totalTokens) || 60))
            )[0];
            if (lowestCostPlan) {
              const base = Number(lowestCostPlan.price) / (Number(lowestCostPlan.totalTokens) || 60);
              setSellingPrice(Math.round(base * 1.30));
            }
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

    // Filter to only those published plans this thali is included in
    const includedPlans =
      allowMembershipRedemption !== false && publishedPlans.length > 0
        ? publishedPlans.filter((p) => {
            const isExplicit = eligibleTiers.includes(p._id) || eligibleTiers.includes(p.planName);
            if (isExplicit) return true;
            const pCat = (p.category || "veg").toLowerCase();
            if (eligibleTiers.includes("all")) return true;
            if (pCat.includes("combo") && eligibleTiers.includes("combo")) return true;
            if (pCat.includes("veg") && (eligibleTiers.includes("veg") || eligibleTiers.includes("lite"))) return true;
            if (pCat.includes("non_veg") && eligibleTiers.includes("non_veg")) return true;
            return false;
          })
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
  const [localBookmarks, setLocalBookmarks] = useState(null);
  const [localActives, setLocalActives] = useState(null);

  const bookmarkedMeals = useMemo(() => {
    return localBookmarks ?? (activeMess?.bookmarkedThalis || []);
  }, [localBookmarks, activeMess]);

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
      description: newSpreadDescription || `Freshly prepared ${newSpreadName.trim()} courses & sides.`,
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
      setEligibleTiers([...eligibleTiers, plan._id, plan.planName]);
    }
  };

  const handleSelectAllPlans = () => {
    const planKeys = publishedPlans.flatMap((p) => [p._id, p.planName]);
    setEligibleTiers(Array.from(new Set([...eligibleTiers, ...planKeys])));
  };

  const handleClearAllPlans = () => {
    const planIds = new Set(publishedPlans.map((p) => p._id));
    const planNames = new Set(publishedPlans.map((p) => p.planName));
    setEligibleTiers(
      eligibleTiers.filter((t) => !planIds.has(t) && !planNames.has(t))
    );
  };

  // Automatically sync sellingPrice whenever formula calculation updates
  useEffect(() => {
    if (benchmarkDetails.formulaSellingPrice) {
      setSellingPrice(benchmarkDetails.formulaSellingPrice);
    }
  }, [benchmarkDetails.formulaSellingPrice]);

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

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}/thalis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: thaliName.trim(),
          category: mealCategory,
          mealType: mealSlot,
          sellingPrice: Number(sellingPrice) || benchmarkDetails.formulaSellingPrice || catInfo.price,
          description: autoDesc,
          imageUrl: catInfo.image,
          eligibleTiers: eligibleTiers.length > 0 ? eligibleTiers : ["all", "veg", "combo", "non_veg"],
          allowDirectPurchase: true,
          allowMembershipRedemption: eligibleTiers.length > 0,
          benchmarkPlan: benchmarkDetails.planTitle || "Standard Plan",
          items: [],
          miscellaneousCost: 0,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setLocalActives(data.data);
        setFeedback({
          text: `"${thaliName.trim()}" (₹${sellingPrice}) published live! 🚀`,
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

  // Save Bookmarked Template
  const handleBookmarkTemplate = async () => {
    if (!activeMessId) return;
    setLoading(true);

    const newTemplate = {
      name: thaliName,
      category: mealCategory,
      mealSlot,
      description,
      suggestedPrice: sellingPrice,
      allowDirectPurchase,
      allowMembershipRedemption,
      benchmarkPlan: benchmarkDetails.planTitle,
      items: [],
      miscellaneousCost: 0,
      totalCostPrice: Math.round(benchmarkDetails.baseCostPerToken),
    };

    const updated = [newTemplate, ...bookmarkedMeals];
    setLocalBookmarks(updated);

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarkedThalis: updated }),
      });
      if (res.ok) {
        setFeedback({ text: `Recipe "${thaliName}" saved to reusable bookmarks! ⭐`, type: "success" });
        refreshMesses();
      }
    } catch {
      setFeedback({ text: "Error saving template bookmark.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Remove Bookmarked Recipe
  const handleDeleteBookmark = async (bookmarkIndex) => {
    if (!activeMessId) return;
    const bookmarkToDelete = bookmarkedMeals[bookmarkIndex];
    const updated = bookmarkedMeals.filter((_, idx) => idx !== bookmarkIndex);
    setLocalBookmarks(updated);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${activeMessId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarkedThalis: updated }),
      });
      if (res.ok) {
        setFeedback({
          text: `Recipe "${bookmarkToDelete?.name || "Thali"}" removed from bookmarks. 🗑️`,
          type: "success",
        });
        refreshMesses();
      } else {
        setFeedback({ text: "Failed to remove recipe bookmark.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Error removing recipe bookmark.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50/60 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      
      {/* ── TOP OUTLET HEADER ── */}
      <div className="bg-white rounded-2xl p-6 border border-stone-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wide">
              {activeMess?.name || "Active Mess"} • Kitchen Operations
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            Daily Menu & Meal Slots
          </h1>
        </div>

        {/* Outlet Switcher & Branch Management */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeMessId}
            onChange={(e) => switchMess(e.target.value)}
            disabled={loadingMesses || allMesses.length === 0}
            aria-label="Active Outlet Branch"
            className="bg-stone-50 border border-stone-300 text-stone-900 text-xs font-medium py-2 px-3.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition cursor-pointer"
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

          <Link
            to="/owner"
            className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium rounded-lg transition flex items-center gap-1.5 border border-stone-300 shadow-2xs"
            title="Go to Live Counter, QR Scanner & Outlet Profile"
          >
            <svg className="w-3.5 h-3.5 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span>Manage Outlets</span>
          </Link>
        </div>
      </div>

      {/* ── FIRST-TIME ONBOARDING NOTICE (If owner has not added any mess yet) ── */}
      {!loadingMesses && allMesses.length === 0 && (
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

      {/* Navigation Tabs Bar */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("thalis")}
          className={`px-4 py-2 rounded-lg font-medium text-xs transition flex items-center gap-2 ${
            activeTab === "thalis"
              ? "bg-stone-900 text-white shadow-xs"
              : "bg-white text-stone-600 hover:bg-stone-100 border border-stone-200"
          }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <span>Daily Menu & Pricing</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono">
            {activePublishedMeals.length} live
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("schedule")}
          className={`px-4 py-2 rounded-lg font-medium text-xs transition flex items-center gap-2 ${
            activeTab === "schedule" || activeTab === "slots" || activeTab === "headcount"
              ? "bg-stone-900 text-white shadow-xs"
              : "bg-white text-stone-600 hover:bg-stone-100 border border-stone-200"
          }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Meal Timings & Bookings</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-mono">
            {mealSpreads.length} windows
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
            {headcountData?.headcount?.total ?? 0} booked
          </span>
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
          
          {/* Header Card with Cut-Off Status */}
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

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
                Total Confirmed
              </span>
              <div className="text-2xl font-bold text-stone-900">
                {headcountData?.headcount?.total || 0} <span className="text-xs font-normal text-stone-500">diners</span>
              </div>
              <p className="text-[11px] text-stone-400">Total reserved for tomorrow</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
                Session Breakdown
              </span>
              <div className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <span>☀️ {headcountData?.headcount?.lunchCount || 0}</span>
                <span className="text-stone-300">•</span>
                <span>🌙 {headcountData?.headcount?.dinnerCount || 0}</span>
              </div>
              <p className="text-[11px] text-stone-400">Lunch vs. Dinner</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
                Pass vs Walk-in
              </span>
              <div className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <span className="text-emerald-700 font-semibold">{headcountData?.headcount?.membershipCount || 0} Pass</span>
                <span className="text-stone-300">•</span>
                <span className="text-orange-600 font-semibold">{headcountData?.headcount?.perPlateCount || 0} Walk-in</span>
              </div>
              <p className="text-[11px] text-stone-400">Passholders vs Prepaid</p>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-1">
              <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider block">
                Dietary Preference
              </span>
              <div className="text-xl font-bold text-stone-900 flex items-center gap-2">
                <span className="text-emerald-700 font-semibold">🌱 {headcountData?.headcount?.vegCount || 0}</span>
                <span className="text-stone-300">•</span>
                <span className="text-rose-600 font-semibold">🍗 {headcountData?.headcount?.nonVegCount || 0}</span>
              </div>
              <p className="text-[11px] text-stone-400">Veg vs Non-Veg</p>
            </div>
          </div>

          {/* ── TOMORROW'S CONFIRMED DINERS MANIFEST ── */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-stone-900 text-sm">Tomorrow&apos;s Confirmed Diners Roster</h4>
                <p className="text-[11px] text-stone-500">Real-time attendance roster of passholders and prepaid walk-ins</p>
              </div>
              <span className="text-xs font-mono font-bold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-lg">
                {headcountData?.diners?.length || 0} registered
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200 max-h-96 overflow-y-auto">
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

          {/* ── MODAL: EDIT CUT-OFF DEADLINE TIMES ── */}
          {showCutOffModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4 animate-in zoom-in-95 duration-200">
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-200">
          
          {/* LEFT COLUMN: 3-STEP INSTANT THALI PUBLISHER */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-3xl border border-stone-200/90 shadow-xs space-y-6">
            
            {/* Header */}
            <div className="border-b border-stone-100 pb-4">
              <span className="text-[11px] font-bold text-orange-600 uppercase tracking-wider bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200 inline-block">
                Instant 5-Second Publisher
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight mt-1.5">
                Publish Today&apos;s Thali
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Pick category, name your thali, set the price, and publish. No descriptions or setups needed.
              </p>
            </div>

            {/* STEP 1: CHOOSE DIETARY TYPE (Just Veg, Non-Veg, Egg) */}
            <div className="space-y-2">
              <label className="block text-xs font-black uppercase text-stone-700 tracking-wider">
                1. Select Thali Category
              </label>
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  { id: "Veg", label: "Pure Veg", emoji: "🟢", desc: "Dal, Sabzi, Roti, Rice", bg: "hover:bg-emerald-50", active: "bg-emerald-50 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/20" },
                  { id: "Non-Veg", label: "Non-Veg", emoji: "🔴", desc: "Chicken / Mutton / Sukka", bg: "hover:bg-rose-50", active: "bg-rose-50 border-rose-600 text-rose-950 ring-2 ring-rose-500/20" },
                  { id: "Egg", label: "Egg Thali", emoji: "🥚", desc: "Egg Curry & Roti/Rice", bg: "hover:bg-amber-50", active: "bg-amber-50 border-amber-600 text-amber-950 ring-2 ring-amber-500/20" },
                ].map((item) => {
                  const isSelected = mealCategory === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleCategorySelect(item.id)}
                      className={`p-3 sm:p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between space-y-1.5 ${
                        isSelected
                          ? item.active + " shadow-xs scale-[1.01]"
                          : "bg-stone-50/70 border-stone-200 text-stone-700 " + item.bg
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-base sm:text-lg">{item.emoji}</span>
                        <span className={`w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                          isSelected ? "bg-stone-900 text-white border-stone-900" : "border-stone-300 text-transparent"
                        }`}>
                          ✓
                        </span>
                      </div>
                      <div>
                        <span className="text-xs sm:text-sm font-black block leading-tight">{item.label}</span>
                        <span className="text-[10px] sm:text-[11px] text-stone-400 block leading-tight mt-0.5 truncate">{item.desc}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 2: THALI NAME */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase text-stone-700 tracking-wider">
                2. Thali Name
              </label>
              <input
                type="text"
                required
                value={thaliName}
                onChange={(e) => setThaliName(e.target.value)}
                placeholder="e.g. Daily Veg Thali, Kolhapuri Chicken, Special Paneer"
                className="w-full p-3.5 text-sm font-bold bg-stone-50 border border-stone-300 rounded-2xl text-stone-900 focus:bg-white focus:ring-2 focus:ring-orange-500 focus:outline-none transition"
              />
              <p className="text-[11px] text-stone-400">
                Tip: Keep it short (e.g. &ldquo;Daily Lunch Thali&rdquo; or &ldquo;Paneer Bhurji Thali&rdquo;).
              </p>
            </div>

            {/* STEP 3: MEMBERSHIP PLANS & FORMULA PRICING */}
            <div className="space-y-3 p-4 bg-orange-50/50 rounded-2xl border border-orange-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <label className="block text-xs font-black uppercase text-stone-900 tracking-wider">
                    3. Valid for Membership Plans
                  </label>
                  <p className="text-[11px] text-stone-500">
                    Select plans that can redeem this thali. Price is auto-calculated using formula: <strong>(Lowest Token Rate) × 1.30</strong>.
                  </p>
                </div>
                {publishedPlans.length > 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={handleSelectAllPlans}
                      className="text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-stone-300">|</span>
                    <button
                      type="button"
                      onClick={handleClearAllPlans}
                      className="text-stone-500 hover:text-stone-700 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Plans List */}
              {loadingPlans ? (
                <div className="p-3 text-xs text-stone-400 font-medium">Loading membership plans...</div>
              ) : publishedPlans.length === 0 ? (
                <div className="p-3 bg-white rounded-xl border border-dashed border-stone-200 text-center text-xs text-stone-500">
                  No published membership plans found for this mess branch. Defaulting to standard standalone rate.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {publishedPlans.map((plan) => {
                    const isSelected = isPlanSelected(plan);
                    const perToken = Math.round(((Number(plan.price) || 3000) / (Number(plan.totalTokens) || 60)) * 10) / 10;
                    return (
                      <button
                        key={plan._id}
                        type="button"
                        onClick={() => togglePlanEligibility(plan)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? "bg-white border-orange-500 text-stone-900 shadow-2xs ring-1 ring-orange-500/20"
                            : "bg-white/60 border-stone-200 text-stone-500 hover:border-stone-300 hover:bg-white"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold block truncate">{plan.planName}</span>
                          <span className="text-[10px] text-stone-400 block">
                            ₹{plan.price} • {plan.totalTokens} tokens (₹{perToken}/token)
                          </span>
                        </div>
                        <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                          isSelected ? "bg-orange-600 text-white" : "bg-stone-100 text-stone-400"
                        }`}>
                          {isSelected ? "✓" : "+"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Dynamic Formula Price Status */}
              <div className="p-2.5 bg-white rounded-xl border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1.5">
                <div className="text-stone-700">
                  <span className="font-bold">Formula Calculation: </span>
                  {benchmarkDetails.includedPlansCount > 0 ? (
                    <span>
                      Lowest base ₹{benchmarkDetails.baseCostPerToken} × 1.30 = <strong className="text-orange-600 font-mono text-sm">₹{benchmarkDetails.formulaSellingPrice}</strong>
                    </span>
                  ) : (
                    <span>
                      Standalone standard rate = <strong className="text-orange-600 font-mono text-sm">₹{benchmarkDetails.formulaSellingPrice}</strong>
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 font-bold px-2 py-0.5 rounded-md self-start sm:self-auto">
                  {benchmarkDetails.includedPlansCount > 0
                    ? `Linked to ${benchmarkDetails.planTitle}`
                    : "Standalone (No Plan Linked)"}
                </span>
              </div>
            </div>

            {/* STEP 4: PRICE WITH QUICK ADJUSTMENT & PRESETS */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-black uppercase text-stone-700 tracking-wider">
                  4. Selling Price (₹)
                </label>
                <span className="text-[11px] text-stone-400">
                  Auto-set from formula • Editable
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => adjustPrice(-5)}
                  className="w-12 h-12 rounded-2xl border-2 border-stone-200 bg-stone-50 hover:bg-stone-100 active:scale-95 text-stone-700 font-bold text-lg flex items-center justify-center cursor-pointer transition shadow-2xs"
                  title="Decrease ₹5"
                >
                  –
                </button>

                <div className="flex-1 relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-lg">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="30"
                    max="500"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
                    className="w-full pl-9 pr-4 py-3 text-xl font-black bg-stone-50 border-2 border-stone-300 rounded-2xl text-stone-900 focus:bg-white focus:border-orange-500 focus:outline-none transition"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => adjustPrice(5)}
                  className="w-12 h-12 rounded-2xl border-2 border-stone-200 bg-stone-50 hover:bg-stone-100 active:scale-95 text-stone-700 font-bold text-lg flex items-center justify-center cursor-pointer transition shadow-2xs"
                  title="Increase ₹5"
                >
                  +
                </button>
              </div>

              {/* Quick Price Presets */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wide">Common:</span>
                {[60, 70, 80, 90, 100, 120].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setSellingPrice(p)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      Number(sellingPrice) === p
                        ? "bg-orange-600 text-white border-orange-600 shadow-2xs"
                        : "bg-white text-stone-600 border-stone-200 hover:border-orange-300 hover:text-orange-600"
                    }`}
                  >
                    ₹{p}
                  </button>
                ))}
              </div>
            </div>

            {/* MEAL WINDOW (Both Lunch & Dinner by default) */}
            <div className="space-y-1.5 pt-1 border-t border-stone-100">
              <label className="block text-[11px] font-bold uppercase text-stone-500 tracking-wider">
                Serving Time Window
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "both", label: "☀️🌙 Both (Lunch & Dinner)" },
                  { id: "lunch", label: "☀️ Lunch Only" },
                  { id: "dinner", label: "🌙 Dinner Only" },
                ].map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setMealSlot(slot.id)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border text-center transition cursor-pointer truncate ${
                      mealSlot === slot.id
                        ? "bg-stone-900 text-white border-stone-900 shadow-2xs"
                        : "bg-stone-50 text-stone-600 border-stone-200 hover:border-stone-300"
                    }`}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>

            {/* BIG 1-CLICK PUBLISH BUTTON */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handlePublishThali}
                disabled={loading}
                className="w-full py-4 bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-md shadow-orange-600/20 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    <span>Publishing Live...</span>
                  </>
                ) : (
                  <>
                    <span>🚀</span>
                    <span>Publish {thaliName || "Thali"} (₹{sellingPrice})</span>
                  </>
                )}
              </button>
            </div>

          </div>

          {/* RIGHT COLUMN: PUBLISHED TODAY'S THALIS & BOOKMARKED RECIPES */}
          <div className="lg:col-span-5 space-y-6">
            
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
                            🛍️ Direct ₹{thali.sellingPrice}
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

                      <div className="flex justify-end pt-1 border-t border-orange-100">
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

            {/* Bookmarked Meal Recipes */}
            <div className="bg-white p-6 rounded-3xl border border-gray-200/80 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wide">
                    Saved Recipes ({bookmarkedMeals.length})
                  </h3>
                  <p className="text-xs text-gray-500">Quickly load pre-configured thalis.</p>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                {bookmarkedMeals.length === 0 ? (
                  <p className="text-xs text-gray-400 py-6 text-center">No recipes saved yet.</p>
                ) : (
                  bookmarkedMeals.map((tmpl, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-gray-50 hover:bg-orange-50/40 rounded-xl border border-gray-200 hover:border-orange-200 transition-colors flex items-center justify-between text-xs gap-3 group"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-extrabold text-gray-900 block truncate">{tmpl.name}</span>
                        <span className="text-[10px] text-gray-400">
                          {tmpl.category} • ₹{tmpl.suggestedPrice}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setThaliName(tmpl.name);
                            setMealCategory(tmpl.category || "Veg");
                            setMealSlot(tmpl.mealSlot || "both");
                            setDescription(tmpl.description || (tmpl.items?.map((i) => i.name).join(", ")) || "");
                            setSellingPrice(tmpl.suggestedPrice || 65);
                            setAllowDirectPurchase(tmpl.allowDirectPurchase !== false);
                            setAllowMembershipRedemption(tmpl.allowMembershipRedemption !== false);
                            setFeedback({ text: `Recipe "${tmpl.name}" loaded into builder! ⭐`, type: "success" });
                          }}
                          className="px-2.5 py-1 bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 text-[10px] font-bold uppercase rounded-lg transition cursor-pointer shadow-2xs"
                          title="Load this recipe into builder"
                        >
                          Load ✏️
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBookmark(idx)}
                          disabled={loading}
                          className="w-7 h-7 flex items-center justify-center bg-white border border-gray-200 hover:border-red-300 hover:bg-red-50 text-gray-400 hover:text-red-600 rounded-lg text-xs font-bold transition cursor-pointer shadow-2xs"
                          title={`Delete "${tmpl.name}" from bookmarks`}
                          aria-label={`Delete "${tmpl.name}" bookmark`}
                        >
                          ✕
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
                    setNewSpreadDescription("Poha, Upma, Idli, Parathas & Hot Chai");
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
                    setNewSpreadDescription("Samosas, Sandwiches, Vada Pav & Tea");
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
                    setNewSpreadDescription("Late night Maggi, Fried Rice, Rolls & Coffee");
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
                    setNewSpreadDescription("Special weekend brunch spread & desserts");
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

              <div className="grid grid-cols-2 gap-3">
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
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                    Auto-Generate Slots
                  </label>
                  <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-200 text-[11px] font-semibold text-gray-600 flex items-center gap-1.5">
                    <span>⚡</span>
                    <span>2 starter 30-min intervals</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-gray-700 mb-1">
                  Spread Description (Optional)
                </label>
                <input
                  type="text"
                  value={newSpreadDescription}
                  onChange={(e) => setNewSpreadDescription(e.target.value)}
                  placeholder="e.g. Freshly cooked breakfast with tea or filter coffee"
                  className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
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