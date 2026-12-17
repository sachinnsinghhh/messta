import { API_BASE_URL } from "../config/api";
import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import BookingModal from "../components/bookingmodal";
import PhonePeUpiModal from "../components/PhonePeUpiModal";
import { calculateMembershipPricing } from "../utils/membershipPricing";

const DEFAULT_SPREADS = [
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
];

const CATEGORY_FALLBACK_IMAGES = {
  "Veg": "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?auto=format&fit=crop&w=800&q=80",
  "Non-Veg": "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=800&q=80",
  "Special": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
  "Lite": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
  "Egg": "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=800&q=80",
};

const formatTime12h = (t) => {
  if (!t) return "";
  if (t.includes("AM") || t.includes("PM")) return t;
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  if (isNaN(hour)) return t;
  const ampm = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12;
  return `${h12}:${m || "00"} ${ampm}`;
};

export default function MessDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();

  const [mess, setMess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Step A: Selected Meal Section / Spread ID (e.g. "lunch", "dinner", "breakfast")
  const [selectedMeal, setSelectedMeal] = useState("lunch");

  // Step 2: Selected Thali
  const [selectedThali, setSelectedThali] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Student's active pass status for smart indicator preview
  const [studentPass, setStudentPass] = useState(null);

  // Published Membership Plans for this mess outlet
  const [messPlans, setMessPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(false);

  // Central Payment & UPI States for purchasing membership pass
  const [selectedPlanForPayment, setSelectedPlanForPayment] = useState(null);
  const [phonePePassModalOpen, setPhonePePassModalOpen] = useState(false);
  const [phonePePassData, setPhonePePassData] = useState(null);
  const [membershipUtr, setMembershipUtr] = useState("");
  const [copiedField, setCopiedField] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState({
    centralUpiPhone: "9876543210",
    centralUpiId: "messta.central@hdfcbank",
    centralQrImageUrl: "",
    businessName: "Messta Digital Food Escrow",
  });

  // Fetch Public Payment Config
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/wallet/public-payment-config`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setPaymentConfig({
            centralUpiPhone: d.centralUpiPhone || "9876543210",
            centralUpiId: d.centralUpiId || "messta.central@hdfcbank",
            centralQrImageUrl: d.centralQrImageUrl || "",
            businessName: d.businessName || "Messta Digital Food Escrow",
          });
        }
      })
      .catch(() => {});
  }, []);

  // Fetch published membership plans for this mess
  useEffect(() => {
    if (!id) return;
    let ignore = false;
    async function fetchPlans() {
      try {
        setPlansLoading(true);
        const res = await fetch(`${API_BASE_URL}/api/subscriptions/plans/${id}`);
        const data = await res.json();
        if (!ignore && data.success) {
          setMessPlans(data.data || []);
        }
      } catch {
        // ignore
      } finally {
        if (!ignore) setPlansLoading(false);
      }
    }
    fetchPlans();
    return () => {
      ignore = true;
    };
  }, [id]);

  // Fetch Mess details
  useEffect(() => {
    let ignore = false;
    const fetchMessDetail = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/api/mess/${id}`);

        if (res.ok) {
          const result = await res.json();
          if (!ignore) setMess(result.data);
        } else {
          throw new Error("Mess listing not found. It may have been unlisted or removed.");
        }
      } catch (err) {
        if (!ignore) setError(err.message || "Mess listing not found");
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchMessDetail();
    return () => {
      ignore = true;
    };
  }, [id]);

  // Fetch Student's active pass for this mess outlet (if logged in)
  useEffect(() => {
    let ignore = false;
    async function fetchPass() {
      if (!currentUser?.uid || !id) return;
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/subscriptions?messId=${id}&userId=${currentUser.uid}&status=active`
        );
        const data = await res.json();
        if (!ignore && data.success && data.data?.length > 0) {
          setStudentPass(data.data[0]);
        }
      } catch {
        // ignore
      }
    }
    fetchPass();
    return () => {
      ignore = true;
    };
  }, [currentUser?.uid, id]);



  // Available meal spreads for this mess (falling back to DEFAULT_SPREADS)
  const mealSpreads = useMemo(() => {
    if (mess?.mealSpreads && Array.isArray(mess.mealSpreads) && mess.mealSpreads.length > 0) {
      return mess.mealSpreads;
    }
    return DEFAULT_SPREADS;
  }, [mess]);

  // Ensure selectedMeal matches an available spread
  useEffect(() => {
    if (mealSpreads.length > 0 && !mealSpreads.some((s) => s.id === selectedMeal)) {
      setSelectedMeal(mealSpreads[0].id);
    }
  }, [mealSpreads, selectedMeal]);



  // Dynamic Spread Capacity Aggregator
  const getSpreadStats = (spreadId) => {
    const list = (mess?.timeSlots && mess.timeSlots[spreadId]) || [];
    const max = list.reduce((sum, s) => sum + Number(s.maxCapacity || 0), 0);
    const booked = list.reduce((sum, s) => sum + Number(s.bookedCount || 0), 0);
    const remaining = Math.max(0, max - booked);
    const fallback =
      spreadId === "dinner"
        ? (mess?.availableSlots?.dinner ?? 20)
        : (mess?.availableSlots?.lunch ?? 25);
    return { max, booked, remaining: max > 0 ? remaining : fallback };
  };

  // Filter available thalis for the selected meal section
  const availableThalis = useMemo(() => {
    if (!mess?.activeThalis || mess.activeThalis.length === 0) return [];
    return mess.activeThalis.filter((t) => {
      const type = (t.mealType || "").toLowerCase();
      const current = (selectedMeal || "").toLowerCase();
      return type === current || type === "both" || type === "all" || !type;
    });
  }, [mess, selectedMeal]);

  // Handle Trigger Booking Modal
  const handleInitiateBooking = (thali) => {
    if (!currentUser) {
      navigate("/login", { state: { from: location } });
      return;
    }
    setSelectedThali(thali);
    setIsModalOpen(true);
  };

  // Handle Pass Purchase Modal Trigger (Automated PhonePe UPI Flow)
  const handleSubscribePlan = (plan) => {
    if (!currentUser) {
      navigate("/login", { state: { from: location } });
      return;
    }
    const { totalPrice } = calculateMembershipPricing(plan.price);
    setPhonePePassData({
      bookingType: "membership_pass",
      messId: id,
      planId: plan._id,
      planName: plan.planName,
      category: plan.category,
      frequency: plan.frequency,
      mealsPerDay: plan.mealsPerDay || 2,
      totalTokens: plan.totalTokens,
      amount: totalPrice,
      userId: currentUser.uid,
      userName: currentUser.displayName || currentUser.email.split("@")[0],
      userEmail: currentUser.email,
      userPhone: localStorage.getItem("messta_user_phone") || currentUser.phoneNumber || "",
      title: `${plan.planName} (${plan.totalTokens} Tokens) - ${mess?.name}`,
    });
    setPhonePePassModalOpen(true);
  };

  // Confirm Pass UPI Payment & Activate Pass
  const handleConfirmMembershipPayment = async () => {
    if (!selectedPlanForPayment || !currentUser) return;
    setSubmittingPayment(true);
    const { basePrice, totalPrice } = calculateMembershipPricing(selectedPlanForPayment.price);

    try {
      const res = await fetch(`${API_BASE_URL}/api/subscriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.uid,
          userName: currentUser.displayName || currentUser.email.split("@")[0],
          userEmail: currentUser.email,
          userPhone: currentUser.phoneNumber || "+91 98765 43210",
          messId: id,
          planId: selectedPlanForPayment._id,
          planName: selectedPlanForPayment.planName,
          category: selectedPlanForPayment.category,
          frequency: selectedPlanForPayment.frequency,
          mealsPerDay: selectedPlanForPayment.mealsPerDay || 2,
          totalTokens: selectedPlanForPayment.totalTokens,
          basePrice,
          price: totalPrice,
          utrNumber: membershipUtr,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setStudentPass(data.data);
        setSelectedPlanForPayment(null);
        alert(`🎉 Congratulations! Your pass '${selectedPlanForPayment.planName}' is now active with ${selectedPlanForPayment.totalTokens} tokens. View it anytime in the Student Pass vault!`);
      } else {
        alert(data.message || "Failed to activate pass.");
      }
    } catch {
      alert("Server error activating pass.");
    } finally {
      setSubmittingPayment(false);
    }
  };

  const reloadMess = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/mess/${id}`);
      if (res.ok) {
        const result = await res.json();
        setMess(result.data);
      }
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-semibold text-gray-500">Loading mess dining details...</p>
      </div>
    );
  }

  if (error || !mess) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4 space-y-3">
        <span className="text-3xl">🍲</span>
        <h2 className="text-xl font-black text-gray-800">Mess Listing Not Found</h2>
        <p className="text-xs text-gray-500">This mess provider may no longer be active.</p>
        <Link
          to="/mess"
          className="px-4 py-2 bg-orange-600 text-white font-bold text-xs rounded-xl"
        >
          ← Back to All Messes
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/70 py-4 sm:py-10 px-3 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-4 sm:space-y-6">
      
      {/* Back Button */}
      <Link
        to="/mess"
        className="inline-flex items-center text-xs font-bold text-gray-500 hover:text-orange-600 transition-colors"
      >
        ← Back to Pune Mess Directory
      </Link>

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/80 overflow-hidden shadow-xs space-y-4 sm:space-y-6">
        
        {/* Hero Photo Banner */}
        <div className="relative h-48 sm:h-80 w-full bg-gray-100 overflow-hidden">
          <img
            src={mess.imageUrl || "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800"}
            alt={mess.name}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-4 left-4 bg-black/75 text-white text-xs font-black uppercase tracking-wider px-3 py-1.5 rounded-full backdrop-blur-md">
            📍 {mess.locality}, {mess.city || "Pune"}
          </span>
          {(mess.isVerified || mess.verificationStatus === "verified") && (
            <span className="absolute bottom-4 left-4 bg-emerald-800/90 text-white text-xs font-black tracking-wide px-3 py-1.5 rounded-full backdrop-blur-md shadow-md flex items-center gap-1.5 border border-emerald-400/40">
              <span>🛡️</span>
              <span>FSSAI Certified & Verified Establishment</span>
            </span>
          )}
          <span className="absolute top-4 right-4 bg-orange-600 text-white text-xs font-black uppercase tracking-wider px-3 py-1.5 rounded-full shadow">
            {mess.cuisineType}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-8 space-y-6 sm:space-y-8">
          
          {/* Header Row: Title, Phone & Seating */}
          <div className="border-b border-gray-100 pb-6">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                  {mess.name}
                </h1>
                {(mess.isVerified || mess.verificationStatus === "verified") && (
                  <span className="bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[11px] px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                    <svg className="w-3.5 h-3.5 fill-emerald-600 text-white" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>FSSAI Verified</span>
                  </span>
                )}
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {mess.isOpen ? "Open" : "Closed"}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Contact: <strong className="text-gray-800">{mess.phone || "+91 98765 43210"}</strong> • Seating Capacity: <strong>{mess.seatingCapacity || 40} students</strong>
                {mess.complianceDocs?.fssaiNumber && (
                  <span className="ml-2 font-mono text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    FSSAI #{mess.complianceDocs.fssaiNumber}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Student's Active Plan Indicator Banner (if enrolled) */}
          {studentPass && (
            <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 rounded-2xl border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold">
                  💳
                </span>
                <div>
                  <span className="font-extrabold text-emerald-950 block">
                    Active Pass: {studentPass.planName} ({studentPass.category.toUpperCase()})
                  </span>
                  <span className="text-[11px] text-emerald-700">
                    Remaining: <strong className="text-emerald-950">{studentPass.remainingTokens} / {studentPass.totalTokens} Tokens</strong>
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full border border-emerald-300">
                  Token Pass Enrolled
                </span>
                <Link
                  to={`/membership?messId=${mess._id || mess.id}`}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold uppercase rounded-lg transition flex items-center gap-1 shadow-2xs"
                >
                  <span>📱 Pass Vault</span>
                </Link>
              </div>
            </div>
          )}

          {/* ── ADVANCE BOOKING CUT-OFF SUMMARY (COMPACT) ── */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                Tomorrow&apos;s Booking Cut-offs
              </h3>
              <span className="text-xs text-stone-500">Prepared fresh daily</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-stone-200/80">
                <span className="font-semibold text-stone-900 block">☀️ Lunch</span>
                <span className="text-xs text-stone-500">
                  Tonight {formatTime12h(mess?.advanceBookingConfig?.lunchCutOffTime || "22:00")}
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-stone-200/80">
                <span className="font-semibold text-stone-900 block">🌙 Dinner</span>
                <span className="text-xs text-stone-500">
                  Tomorrow {formatTime12h(mess?.advanceBookingConfig?.dinnerCutOffTime || "14:00")}
                </span>
              </div>
            </div>
          </div>

          {/* ── CHOOSE MEAL SESSION (LUNCH / DINNER) ── */}
          <div className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-stone-900">
              Select Meal Session
            </h2>

            <div className={`grid ${mealSpreads.length >= 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"} gap-2.5 sm:gap-3`}>
              {mealSpreads.map((spread) => {
                const stats = getSpreadStats(spread.id);
                const isSelected = selectedMeal === spread.id;
                return (
                  <div
                    key={spread.id}
                    onClick={() => setSelectedMeal(spread.id)}
                    className={`p-3.5 sm:p-4 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-orange-600 bg-orange-50/50 ring-1 ring-orange-500"
                        : "border-stone-200 bg-white hover:border-stone-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                          <span>{spread.icon || "🍽️"}</span>
                          <span className="truncate">{spread.name}</span>
                        </h3>
                        <span className="text-xs text-stone-500 block mt-0.5">{spread.timing}</span>
                      </div>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          stats.remaining === 0
                            ? "bg-rose-50 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {stats.remaining === 0 ? "Full" : `${stats.remaining}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── AVAILABLE DAILY THALIS ── */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
                Today&apos;s Menu ({availableThalis.length})
              </h3>
              <span className="text-xs font-semibold text-orange-600">
                {mealSpreads.find((s) => s.id === selectedMeal)?.name || selectedMeal}
              </span>
            </div>

            {availableThalis.length === 0 ? (
                <div className="p-8 text-center bg-gray-50 rounded-3xl border border-gray-200 space-y-2">
                  <span className="text-3xl">🍲</span>
                  <p className="text-xs text-gray-500 font-bold">
                    No custom thalis published for this window today.
                  </p>
                  <p className="text-[11px] text-gray-400">
                    You can still reserve a standard single meal ticket below!
                  </p>
                  <button
                    type="button"
                    onClick={() => handleInitiateBooking({
                      name: "Standard Daily Meal",
                      category: "Veg",
                      sellingPrice: mess.pricePerMeal || 65,
                    })}
                    className="mt-2 px-5 py-2 bg-orange-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs"
                  >
                    Reserve Standard Meal (₹{mess.pricePerMeal || 65})
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {availableThalis.map((thali) => {
                    // Check if student's pass covers this thali
                    let coversThali = false;
                    let passReason = "";

                    const allowRedeem = thali.allowMembershipRedemption !== false;
                    const allowDirect = thali.allowDirectPurchase !== false;

                    if (!allowRedeem) {
                      coversThali = false;
                      passReason = "Direct plate only (Tokens not applicable)";
                    } else if (studentPass && studentPass.remainingTokens > 0) {
                      const subCat = (studentPass.category || "veg").toLowerCase();
                      const thaliCat = (thali.category || "veg").toLowerCase();
                      const eligibleTiers = (thali.eligibleTiers || []).map((t) => t.toLowerCase());
                      const subPlanId = studentPass.planId ? String(studentPass.planId).toLowerCase() : "";
                      const subPlanName = (studentPass.planName || "").toLowerCase();

                      const matchesSpecificPlan =
                        (subPlanId && eligibleTiers.includes(subPlanId)) ||
                        (subPlanName && eligibleTiers.includes(subPlanName)) ||
                        eligibleTiers.some(
                          (t) =>
                            t === subPlanName ||
                            t === subPlanId ||
                            (subPlanName && t.length > 3 && (subPlanName.includes(t) || t.includes(subPlanName)))
                        );

                      if (matchesSpecificPlan) {
                        coversThali = true;
                        passReason = `Covered by your ${studentPass.planName}`;
                      } else if (subCat.includes("combo") || eligibleTiers.includes("combo")) {
                        coversThali = true;
                        passReason = "Combo Pass covers all thalis";
                      } else if ((thaliCat === "veg" || thaliCat === "lite") && (subCat.includes("veg") || subCat.includes("lite"))) {
                        coversThali = true;
                        passReason = "100% Covered by Veg Pass";
                      } else if (thaliCat === "non-veg" && subCat.includes("non_veg")) {
                        coversThali = true;
                        passReason = "100% Covered by Non-Veg Pass";
                      } else if (eligibleTiers.includes(subCat) || eligibleTiers.includes("all")) {
                        coversThali = true;
                        passReason = "Covered by Pass Tier Mapping";
                      } else {
                        coversThali = false;
                        passReason = allowDirect ? "Out-of-Plan (Requires direct payment)" : "Plan mismatch (Pass required)";
                      }
                    }

                    return (
                      <div
                        key={thali.id || thali._id}
                        className="bg-white p-4 rounded-2xl border border-gray-200 hover:border-orange-300 transition-all flex flex-col justify-between space-y-3 group"
                      >
                        {/* Food Image Banner */}
                        {(thali.imageUrl || CATEGORY_FALLBACK_IMAGES[thali.category]) && (
                          <div className="w-full h-36 rounded-xl overflow-hidden relative bg-stone-100">
                            <img
                              src={thali.imageUrl || CATEGORY_FALLBACK_IMAGES[thali.category] || CATEGORY_FALLBACK_IMAGES["Veg"]}
                              alt={thali.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                            />
                          </div>
                        )}

                        <div className="space-y-2">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <span
                                className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-md ${
                                  thali.category === "Non-Veg"
                                    ? "bg-red-50 text-red-700"
                                    : thali.category === "Egg"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {thali.category}
                              </span>
                              <h4 className="font-bold text-base text-gray-900 mt-1">{thali.name}</h4>
                            </div>
                            <span className="text-lg font-bold text-orange-600 shrink-0">₹{thali.sellingPrice}</span>
                          </div>

                          <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                            {thali.description || thali.items?.map((i) => i.name).join(", ")}
                          </p>

                          {/* Smart Membership Match Indicator */}
                          {studentPass && (
                            <p className={`text-xs font-medium ${coversThali ? "text-emerald-700" : "text-amber-700"}`}>
                              {coversThali ? `✓ ${passReason || "Covered by 1 Token"}` : passReason || `Requires ₹${thali.sellingPrice}`}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleInitiateBooking(thali)}
                          className="w-full py-2.5 bg-gray-900 hover:bg-black text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer"
                        >
                          <span>{coversThali ? "Redeem 1 Token (₹0)" : `Book Plate (₹${thali.sellingPrice})`}</span>
                          <span>→</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>

          {/* ── PUBLISHED MEMBERSHIP PASSES & DINING PLANS ── */}
          <div id="passes" className="pt-4 border-t border-gray-100 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-gray-900">
                  Monthly Passes
                </h3>
                <p className="text-xs text-gray-500">
                  Unused tokens carry forward without expiry.
                </p>
              </div>

              {studentPass && (
                <Link
                  to={`/membership?messId=${mess._id || mess.id}`}
                  className="text-xs font-semibold text-orange-600 hover:underline shrink-0"
                >
                  Open Vault &rarr;
                </Link>
              )}
            </div>

            {plansLoading ? (
              <p className="text-xs text-gray-400 py-6 text-center">Loading passes...</p>
            ) : messPlans.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">No monthly passes published yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {messPlans.map((p) => {
                  const isCurrentActive = studentPass?.planId === p._id && studentPass?.status === "active";
                  const { basePrice, commission, totalPrice } = calculateMembershipPricing(p.price);

                  return (
                    <div
                      key={p._id}
                      className="p-4 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-white hover:border-orange-300 transition-all flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="text-xs font-semibold text-orange-700 capitalize">
                              {p.category.replace("_", "-")} • {p.totalTokens} Tokens
                            </span>
                            <h4 className="font-bold text-base text-gray-900">{p.planName}</h4>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-lg font-bold text-orange-600 block">₹{totalPrice}</span>
                            <span className="text-[11px] text-gray-500 block">₹{basePrice} + ₹{commission} fee</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 text-xs text-gray-600">
                          <span>{p.frequency}</span>
                          <span>•</span>
                          <span className="font-medium text-emerald-700">₹{Math.ceil(totalPrice / p.totalTokens)} / meal</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSubscribePlan(p)}
                        disabled={submittingPayment || isCurrentActive}
                        className={`w-full py-2.5 rounded-xl font-semibold text-xs transition cursor-pointer ${
                          isCurrentActive
                            ? "bg-emerald-100 text-emerald-800 cursor-default"
                            : "bg-orange-600 hover:bg-orange-700 text-white active:scale-98"
                        }`}
                      >
                        {isCurrentActive ? "Active Plan Enrolled ✓" : `Get Pass (₹${totalPrice})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>

      {/* ── STEP 3: CHECKOUT MODAL ── */}
      {isModalOpen && (
        <BookingModal
          mess={mess}
          selectedMeal={selectedMeal}
          selectedThali={selectedThali}
          onClose={() => setIsModalOpen(false)}
          onBookingSuccess={reloadMess}
        />
      )}

      {/* ── AUTOMATED PHONEPE UPI GATEWAY MODAL FOR PASSES ── */}
      {phonePePassModalOpen && (
        <PhonePeUpiModal
          isOpen={phonePePassModalOpen}
          onClose={() => setPhonePePassModalOpen(false)}
          bookingDetails={phonePePassData}
          onPaymentSuccess={() => {
            setPhonePePassModalOpen(false);
            reloadMess();
            alert(`🎉 Congratulations! Your pass '${phonePePassData?.planName}' is now active with ${phonePePassData?.totalTokens} tokens. View it anytime in the Student Pass vault!`);
          }}
        />
      )}

      {/* ── CENTRAL UPI QR PAYMENT MODAL FOR MEMBERSHIP PASS ── */}
      {selectedPlanForPayment && (() => {
        const selectedPricing = calculateMembershipPricing(selectedPlanForPayment.price);
        return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 pb-safe shadow-2xl border border-gray-100 space-y-4 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
            <div className="w-10 h-1 bg-gray-300 rounded-full mx-auto sm:hidden -mt-1 mb-1" />
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                  Universal UPI QR Payment
                </span>
                <h3 className="font-black text-gray-900 text-base mt-0.5">
                  Activate Membership Pass
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlanForPayment(null)}
                className="text-gray-400 hover:text-gray-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Price Box */}
            <div className="p-4 bg-purple-50/70 rounded-2xl border border-purple-200 text-center space-y-2">
              <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Zero-Waste Pass Total</span>
              <div className="text-3xl font-black text-purple-900 font-mono">
                ₹{selectedPricing.totalPrice}
              </div>
              <p className="text-[11px] text-gray-600 font-bold">
                {selectedPlanForPayment.planName} • {selectedPlanForPayment.totalTokens} Tokens ({selectedPlanForPayment.frequency})
              </p>
              <div className="pt-2 border-t border-purple-200/60 text-[10px] text-gray-600 flex justify-between">
                <span>Mess Monthly Rate: <strong>₹{selectedPricing.basePrice}</strong></span>
                <span>Messta Fee (11.5%): <strong>₹{selectedPricing.commission}</strong></span>
              </div>
            </div>

            {/* Central QR Code Display */}
            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 text-center space-y-2">
              <span className="text-[11px] font-extrabold text-gray-700 block">
                Scan Universal Messta UPI QR
              </span>
              <div className="flex justify-center">
                <img
                  src={
                    paymentConfig.centralQrImageUrl ||
                    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=upi%3A%2F%2Fpay%3Fpa%3D${encodeURIComponent(paymentConfig.centralUpiId)}%26pn%3DMessta%2520Escrow%26am%3D${selectedPricing.totalPrice}%26cu%3DINR%26tn%3DMembership_${selectedPlanForPayment.planName.replace(/\s+/g, "_")}`
                  }
                  alt="Messta Central UPI QR"
                  className="w-44 h-44 rounded-xl border border-gray-200 p-2 bg-white shadow-xs"
                />
              </div>
              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                GPay • PhonePe • Paytm • BHIM
              </div>
            </div>

            {/* UPI Phone Number & ID with Copy Buttons */}
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase block">UPI Mobile Number</span>
                  <strong className="text-gray-900 font-mono text-sm">{paymentConfig.centralUpiPhone}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(paymentConfig.centralUpiPhone);
                    setCopiedField("phone");
                    setTimeout(() => setCopiedField(""), 2000);
                  }}
                  className="px-2.5 py-1 bg-white hover:bg-gray-100 text-gray-700 font-bold text-[11px] rounded-lg border border-gray-200 transition cursor-pointer"
                >
                  {copiedField === "phone" ? "Copied! ✓" : "Copy Phone 📋"}
                </button>
              </div>

              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase block">Central UPI ID (VPA)</span>
                  <strong className="text-gray-900 font-mono text-xs">{paymentConfig.centralUpiId}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(paymentConfig.centralUpiId);
                    setCopiedField("upi");
                    setTimeout(() => setCopiedField(""), 2000);
                  }}
                  className="px-2.5 py-1 bg-white hover:bg-gray-100 text-gray-700 font-bold text-[11px] rounded-lg border border-gray-200 transition cursor-pointer"
                >
                  {copiedField === "upi" ? "Copied! ✓" : "Copy UPI 📋"}
                </button>
              </div>
            </div>

            {/* UTR Reference input */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 mb-1">
                UPI Reference / UTR Number (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. 428901928312"
                value={membershipUtr}
                onChange={(e) => setMembershipUtr(e.target.value)}
                className="w-full p-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs font-mono text-gray-900 focus:bg-white focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Submit Button */}
            <button
              type="button"
              onClick={handleConfirmMembershipPayment}
              disabled={submittingPayment}
              className="w-full py-3.5 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {submittingPayment ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
                  <span>Activating Membership Pass...</span>
                </>
              ) : (
                <>
                  <span>✅ I Have Paid ₹{selectedPricing.totalPrice} — Activate Pass</span>
                </>
              )}
            </button>
          </div>
        </div>
        );
      })()}

    </div>
  );
}