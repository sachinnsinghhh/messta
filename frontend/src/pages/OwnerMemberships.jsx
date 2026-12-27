import { API_BASE_URL } from "../config/api";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../context/useAuth";
import { useActiveMess } from "../context/useActiveMess";
import { calculateMembershipPricing } from "../utils/membershipPricing";

function CollapsibleCard({ title, subtitle, badge, isOpenOnMobile, onToggle, children }) {
  return (
    <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-gray-200/80 shadow-xs">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 text-left lg:cursor-default cursor-pointer"
        aria-expanded={isOpenOnMobile}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-gray-900">{title}</h2>
            {badge}
          </div>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        <span className="lg:hidden w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${isOpenOnMobile ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      <div className={`${isOpenOnMobile ? "block" : "hidden"} lg:block mt-4 space-y-4`}>
        {children}
      </div>
    </div>
  );
}

export default function OwnerMemberships() {
  const { currentUser } = useAuth();
  const {
    allMesses,
    activeMessId,
    loadingMesses,
    switchMess,
  } = useActiveMess(currentUser);

  const [plans, setPlans] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);

  // Form states for Flexible Membership Plan Creator (1 to 8 meals/day)
  const [newPlanName, setNewPlanName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newMealsPerDay, setNewMealsPerDay] = useState(2); // 1 to 8 meals per day
  const [newCategory, setNewCategory] = useState("veg");
  const [newTotalTokens, setNewTotalTokens] = useState(60);
  const [newDescription, setNewDescription] = useState("");

  // Broadcast note state
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [broadcastTag, setBroadcastTag] = useState("Daily Special");

  // CRM Search & Filter states
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ text: "", type: "" });
  const [reloadTrigger, setReloadTrigger] = useState(0);

  // Mobile accordion dropdown states (desktop lg+ always displays all cards open)
  const [mobileOpen, setMobileOpen] = useState({
    crm: true,
    plans: false,
    createPlan: false,
    announcements: false,
  });
  const toggleMobileSection = (key) => {
    setMobileOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  };


  // Load plans, subscribers, and broadcasts for active outlet via async effect
  useEffect(() => {
    if (!activeMessId) return;
    let isCancelled = false;

    async function fetchData() {
      try {
        setLoading(true);

        const [plansRes, subsRes, bRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/subscriptions/plans/${activeMessId}`),
          fetch(`${API_BASE_URL}/api/subscriptions?messId=${activeMessId}`),
          fetch(`${API_BASE_URL}/api/subscriptions/broadcasts/${activeMessId}`),
        ]);

        const [plansData, subsData, bData] = await Promise.all([
          plansRes.json(),
          subsRes.json(),
          bRes.json(),
        ]);

        if (!isCancelled) {
          if (plansData.success) setPlans(plansData.data || []);
          if (subsData.success) setSubscribers(subsData.data || []);
          if (bData.success) setBroadcasts(bData.data || []);
        }
      } catch (err) {
        if (!isCancelled) {
          console.warn("Failed loading outlet membership data:", err.message);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      isCancelled = true;
    };
  }, [activeMessId, reloadTrigger]);

  const triggerReload = () => setReloadTrigger((prev) => prev + 1);

  // Create Plan Handler
  const handleCreatePlan = async (e) => {
    e.preventDefault();
    if (!activeMessId) {
      setFeedback({ text: "Please select an active mess outlet first.", type: "error" });
      return;
    }
    setActionLoading(true);
    setFeedback({ text: "", type: "" });

    try {
      const res = await fetch(`${API_BASE_URL}/api/subscriptions/plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messId: activeMessId,
          planName: newPlanName,
          price: Number(newPrice),
          mealsPerDay: Number(newMealsPerDay),
          frequency: `${newMealsPerDay} meal${newMealsPerDay > 1 ? "s" : ""} / day`,
          category: newCategory,
          totalTokens: Number(newTotalTokens),
          description: newDescription,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setFeedback({ text: "Membership pass plan published successfully! 🚀", type: "success" });
        setNewPlanName("");
        setNewPrice("");
        setNewDescription("");
        triggerReload();
      } else {
        setFeedback({ text: data.message || "Failed to create plan.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Server error creating membership plan.", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Plan Handler
  const handleDeletePlan = async (planId) => {
    if (!window.confirm("Are you sure you want to delete this membership plan?")) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/subscriptions/plans/${planId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        triggerReload();
      }
    } catch {
      alert("Failed to delete plan.");
    }
  };

  // Send Broadcast Note Handler
  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastMsg.trim() || !activeMessId) return;
    setActionLoading(true);

    try {
      const today = new Date().toISOString().split("T")[0];
      const res = await fetch(`${API_BASE_URL}/api/subscriptions/broadcasts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messId: activeMessId,
          ownerEmail: currentUser?.email || "owner@messta.com",
          message: broadcastMsg,
          tag: broadcastTag,
          date: today,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setBroadcastMsg("");
        setFeedback({ text: "Announcement broadcasted to active student passes! 📢", type: "success" });
        triggerReload();
      } else {
        setFeedback({ text: data.message || "Failed to broadcast announcement.", type: "error" });
      }
    } catch {
      setFeedback({ text: "Server error broadcasting message.", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Cancel/Discontinue Membership Handler
  const handleCancelSubscription = async (subId) => {
    if (!window.confirm("Cancel student membership? This will revoke active dining privileges.")) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/subscriptions/${subId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ text: "Student membership cancelled.", type: "success" });
        triggerReload();
      }
    } catch {
      alert("Error cancelling membership.");
    }
  };

  // Filter subscribers based on search term & status
  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((sub) => {
      const matchesSearch =
        sub.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        sub.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (sub.userPhone && sub.userPhone.includes(searchTerm)) ||
        sub.planName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (sub.passCode && sub.passCode.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus = statusFilter === "all" || sub.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [subscribers, searchTerm, statusFilter]);

  // CRM Analytics Metrics
  const activeMembersCount = subscribers.filter((s) => s.status === "active").length;
  const totalTokensInCirculation = subscribers.reduce((acc, s) => acc + (s.remainingTokens || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50/70 py-4 sm:py-8 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-5 sm:space-y-8">
      
      {/* ── TOP OUTLET SELECTION HEADER ── */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-2xl font-bold text-gray-900 tracking-tight">
            Membership Plans & CRM
          </h1>
          <p className="hidden sm:block text-xs text-gray-500 mt-0.5">
            Create token packages, manage subscribers, and send menu notes.
          </p>
        </div>

        {/* Outlet Selector Dropdown */}
        <select
          value={activeMessId}
          onChange={(e) => switchMess(e.target.value)}
          disabled={loadingMesses || allMesses.length === 0}
          aria-label="Active Outlet Branch"
          className="w-full sm:w-auto bg-gray-50 border border-gray-300 text-gray-900 text-xs sm:text-sm font-medium py-2 px-3 rounded-xl focus:ring-2 focus:ring-orange-500 transition-all cursor-pointer"
        >
          {allMesses.map((m) => (
            <option key={m._id || m.id} value={m._id || m.id}>
              {m.name} ({m.locality})
            </option>
          ))}
        </select>
      </div>

      {/* Compact 3-Column Metric Bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] sm:text-xs text-gray-500 font-medium block">Students</span>
            <span className="text-lg sm:text-2xl font-bold text-gray-900">{activeMembersCount}</span>
          </div>
          <span className="hidden sm:flex w-10 h-10 rounded-xl bg-orange-50 text-orange-600 items-center justify-center text-lg">
            🎓
          </span>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] sm:text-xs text-gray-500 font-medium block">Tokens</span>
            <span className="text-lg sm:text-2xl font-bold text-orange-600">{totalTokensInCirculation}</span>
          </div>
          <span className="hidden sm:flex w-10 h-10 rounded-xl bg-amber-50 text-amber-600 items-center justify-center text-lg">
            🎟️
          </span>
        </div>

        <div className="bg-white rounded-2xl p-3 sm:p-4 border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] sm:text-xs text-gray-500 font-medium block">Plans</span>
            <span className="text-lg sm:text-2xl font-bold text-gray-900">{plans.length}</span>
          </div>
          <span className="hidden sm:flex w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 items-center justify-center text-lg">
            📑
          </span>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback({ text: "", type: "" })}
            className="text-gray-400 hover:text-gray-600"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── CORE 2-COLUMN LAYOUT: PLAN CREATOR & CRM (Mobile puts Subscribers/Plans first) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8">
        
        {/* LEFT COLUMN: FLEXIBLE MEMBERSHIP PLAN CREATOR & COMMUNITY BROADCAST */}
        <div className="lg:col-span-5 space-y-4 lg:space-y-6 order-2 lg:order-1">
          
          {/* 1. FLEXIBLE MEMBERSHIP PLAN CREATOR */}
          <CollapsibleCard
            title="Create Membership Plan"
            subtitle="Set your plan cost and token count."
            badge={
              <span className="lg:hidden text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-orange-50 text-orange-700 border border-orange-200">
                + New Plan
              </span>
            }
            isOpenOnMobile={mobileOpen.createPlan}
            onToggle={() => toggleMobileSection("createPlan")}
          >

            <form onSubmit={handleCreatePlan} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                  Plan Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly Standard Pass"
                  value={newPlanName}
                  onChange={(e) => setNewPlanName(e.target.value)}
                  className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                    Your Plan Cost (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="2400"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                    Total Tokens
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="365"
                    value={newTotalTokens}
                    onChange={(e) => setNewTotalTokens(e.target.value)}
                    className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Live Student Price & Owner Payout Preview */}
              {Number(newPrice) > 0 && (() => {
                const preview = calculateMembershipPricing(newPrice);
                return (
                  <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200 text-[11px] space-y-1">
                    <div className="flex justify-between text-gray-700">
                      <span>Your Mess Payout (100%):</span>
                      <strong className="text-emerald-700">₹{preview.ownerPayout}</strong>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>Messta Fee (+11.5% rounded up):</span>
                      <span className="font-semibold">+₹{preview.commission}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-orange-200/70 font-black text-gray-900">
                      <span>Student Checkout Price:</span>
                      <span className="text-orange-600">₹{preview.totalPrice}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Frequencies (1 to 8 meals per day) & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                    Frequency (Meals/Day)
                  </label>
                  <select
                    value={newMealsPerDay}
                    onChange={(e) => setNewMealsPerDay(Number(e.target.value))}
                    className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                      <option key={num} value={num}>
                        {num} {num === 1 ? "Meal" : "Meals"} / day
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                    Diet Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="veg">Veg Only</option>
                    <option value="non_veg">Non-Veg Tier</option>
                    <option value="combo">Special / Combo</option>
                  </select>
                </div>
              </div>


              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-700 mb-1">
                  Plan Description & Inclusions
                </label>
                <textarea
                  rows="2"
                  placeholder="Includes 2 meals daily with special Sunday dessert..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full p-2.5 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Publishing Plan..." : "Publish Membership Plan ✨"}
              </button>
            </form>
          </CollapsibleCard>

          {/* 2. DAILY COMMUNITY BROADCAST */}
          <CollapsibleCard
            title="Announcements"
            subtitle="Send updates to active pass holders."
            badge={
              <span className="lg:hidden text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                {broadcasts.length} sent
              </span>
            }
            isOpenOnMobile={mobileOpen.announcements}
            onToggle={() => toggleMobileSection("announcements")}
          >

            <form onSubmit={handleSendBroadcast} className="space-y-3">
              <div className="flex gap-2">
                <select
                  value={broadcastTag}
                  onChange={(e) => setBroadcastTag(e.target.value)}
                  className="p-2 text-xs bg-gray-50 border border-gray-300 rounded-xl font-bold text-gray-700"
                >
                  <option value="Daily Special">Daily Special</option>
                  <option value="Menu Note">Menu Note</option>
                  <option value="Timing Alert">Timing Alert</option>
                  <option value="Holiday Notice">Holiday Notice</option>
                </select>
              </div>

              <textarea
                rows="3"
                required
                placeholder="e.g. Special Paneer Butter Masala & Gulab Jamun tonight!"
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                className="w-full p-3 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-orange-500"
              />

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full py-2.5 bg-gray-900 hover:bg-black text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-xs disabled:opacity-50"
              >
                Broadcast to Community 📢
              </button>
            </form>

            {/* Broadcast History */}
            <div className="mt-4 pt-3 border-t border-gray-100 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">
                Recent Broadcasts Sent
              </span>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {broadcasts.length === 0 ? (
                  <p className="text-xs text-gray-400 py-3 text-center">No broadcasts sent yet.</p>
                ) : (
                  broadcasts.map((b) => (
                    <div key={b._id} className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-black uppercase text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                          {b.tag || "Special"}
                        </span>
                        <span className="text-[10px] text-gray-400 font-semibold">{b.date}</span>
                      </div>
                      <p className="font-semibold text-gray-800">{b.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </CollapsibleCard>

        </div>

        {/* RIGHT COLUMN: SUBSCRIBER CRM TABLE & PUBLISHED PLANS */}
        <div className="lg:col-span-7 space-y-4 lg:space-y-6 order-1 lg:order-2">
          
          {/* 3. SUBSCRIBER CRM TABLE (Live Searchable + Token Meter) */}
          <CollapsibleCard
            title="Community CRM & Subscribers"
            subtitle="Live monitoring of remaining tokens vs. plan allocation."
            badge={
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200">
                {subscribers.length} Passes
              </span>
            }
            isOpenOnMobile={mobileOpen.crm}
            onToggle={() => toggleMobileSection("crm")}
          >
            {/* Filters & Search */}
            <div className="flex items-center gap-2 w-full">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="p-2 text-xs bg-gray-50 border border-gray-300 rounded-xl font-bold text-gray-700"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="exhausted">Exhausted</option>
                <option value="paused">Paused</option>
              </select>

              <input
                type="text"
                placeholder="Search student, email, pass..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="p-2 text-xs bg-gray-50 border border-gray-300 rounded-xl flex-1 focus:bg-white focus:ring-2 focus:ring-orange-500"
              />
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-gray-100 max-h-[420px] overflow-y-auto pr-1">
              {loading ? (
                <div className="py-8 text-center text-gray-400 text-xs">Loading student passes...</div>
              ) : filteredSubscribers.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-xs">No students matching search filter.</div>
              ) : (
                filteredSubscribers.map((sub) => {
                  const percentLeft = Math.round((sub.remainingTokens / sub.totalTokens) * 100);
                  const isLow = percentLeft <= 20;
                  return (
                    <div key={sub._id} className="py-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-extrabold text-sm text-gray-900 truncate">{sub.userName}</p>
                          <p className="text-[11px] text-gray-500 truncate">{sub.userEmail}</p>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            {sub.passCode && (
                              <span className="font-mono text-[10px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded">
                                {sub.passCode}
                              </span>
                            )}
                            <span className="text-[11px] font-semibold text-gray-700">
                              {sub.planName}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                            sub.status === "active"
                              ? "bg-emerald-100 text-emerald-800"
                              : sub.status === "exhausted"
                              ? "bg-red-100 text-red-800"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex justify-between items-center text-[11px] font-bold text-gray-700 mb-1">
                            <span>{sub.remainingTokens} / {sub.totalTokens} tokens</span>
                            <span className={isLow ? "text-red-600 font-black" : "text-emerald-700"}>
                              {percentLeft}%
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isLow ? "bg-red-500" : percentLeft < 50 ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                              style={{ width: `${percentLeft}%` }}
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCancelSubscription(sub._id)}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-lg text-[10px] uppercase transition shrink-0"
                        >
                          Discontinue
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto max-h-[420px] overflow-y-auto pr-1">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                    <th className="pb-3">Student & Pass</th>
                    <th className="pb-3">Opted Plan</th>
                    <th className="pb-3">Token Balance</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {loading ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-gray-400">Loading student passes...</td>
                    </tr>
                  ) : filteredSubscribers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-gray-400">
                        No students matching search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredSubscribers.map((sub) => {
                      const percentLeft = Math.round((sub.remainingTokens / sub.totalTokens) * 100);
                      const isLow = percentLeft <= 20;

                      return (
                        <tr key={sub._id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="py-3.5 pr-2">
                            <p className="font-extrabold text-gray-900">{sub.userName}</p>
                            <p className="text-[10px] text-gray-500">{sub.userEmail}</p>
                            {sub.passCode && (
                              <span className="font-mono text-[10px] font-bold text-orange-600 bg-orange-50 px-1.5 py-0.2 rounded">
                                {sub.passCode}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 pr-2">
                            <span className="font-bold text-gray-800 block">{sub.planName}</span>
                            <span className="text-[10px] text-gray-500 uppercase font-bold">
                              {sub.category} • {sub.frequency}
                            </span>
                          </td>

                          <td className="py-3.5 pr-2 min-w-[140px]">
                            <div className="flex justify-between items-center text-[11px] font-bold text-gray-700 mb-1">
                              <span>{sub.remainingTokens} / {sub.totalTokens}</span>
                              <span className={isLow ? "text-red-600 font-black" : "text-emerald-700"}>
                                {percentLeft}%
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isLow ? "bg-red-500" : percentLeft < 50 ? "bg-amber-500" : "bg-emerald-500"
                                }`}
                                style={{ width: `${percentLeft}%` }}
                              ></div>
                            </div>
                          </td>

                          <td className="py-3.5 pr-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                sub.status === "active"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : sub.status === "exhausted"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {sub.status}
                            </span>
                          </td>

                          <td className="py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleCancelSubscription(sub._id)}
                              className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-lg text-[10px] uppercase transition"
                            >
                              Discontinue
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CollapsibleCard>

          {/* 4. PUBLISHED PLANS LIST FOR THIS MESS */}
          <CollapsibleCard
            title={`Published Membership Plans (${plans.length})`}
            subtitle="Live passes available for students to purchase."
            badge={
              plans.length > 0 ? (
                <span className="lg:hidden text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ₹{Math.min(...plans.map((p) => Number(p.price) || 0))}–₹{Math.max(...plans.map((p) => Number(p.price) || 0))}
                </span>
              ) : null
            }
            isOpenOnMobile={mobileOpen.plans}
            onToggle={() => toggleMobileSection("plans")}
          >

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {plans.length === 0 ? (
                <div className="col-span-2 text-center py-8 text-gray-400 text-xs">
                  No plans published yet. Use the Plan Engine on the left to create your first package.
                </div>
              ) : (
                plans.map((p) => {
                  const pricing = calculateMembershipPricing(p.price);
                  return (
                  <div
                    key={p._id}
                    className="p-4 rounded-2xl border border-gray-200 bg-gray-50/60 space-y-3 relative group"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-orange-100 text-orange-700 rounded-md">
                          {p.category}
                        </span>
                        <h4 className="font-extrabold text-sm text-gray-900 mt-1">{p.planName}</h4>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-emerald-700 text-base block">₹{pricing.basePrice}</span>
                        <span className="text-[9px] text-gray-500 font-semibold block">
                          Student pays ₹{pricing.totalPrice} (+11.5%)
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 line-clamp-2">{p.description || "Token-based mess plan."}</p>

                    <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 pt-2 border-t border-gray-200">
                      <span>{p.mealsPerDay || p.frequency}</span>
                      <span className="px-2 py-0.5 bg-white border border-gray-300 rounded-md text-orange-600 font-black">
                        {p.totalTokens} Tokens
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePlan(p._id)}
                      className="w-full mt-2 py-1 text-center text-[10px] font-bold text-red-500 hover:text-red-700 uppercase"
                    >
                      Delete Plan ✕
                    </button>
                  </div>
                  );
                })
              )}
            </div>
          </CollapsibleCard>

        </div>

      </div>

    </div>
  );
}