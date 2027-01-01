import { API_BASE_URL } from "../config/api";
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import DynamicQRModal from "../components/DynamicQRModal";
import PhoneVerificationModal from "../components/PhoneVerificationModal";
import {
  isPushNotificationSupported,
  registerPushSubscription,
  sendTestPushNotification,
} from "../utils/pushManager";
import { getMessDirectionsUrl } from "../utils/mapNavigation";

function parseTimeToMinutes(rawTime) {
  if (!rawTime || typeof rawTime !== "string") return null;
  const match = rawTime.trim().toUpperCase().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (!match) return null;
  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = match[3];
  if (Number.isNaN(hours) || Number.isNaN(mins) || mins < 0 || mins > 59) return null;
  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + mins;
}

function getSlotEndMinutes(mealType, timeSlot) {
  if (timeSlot && typeof timeSlot === "string") {
    const parts = timeSlot.split(/[–—-]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length === 2) {
      const endMins = parseTimeToMinutes(parts[1]);
      if (endMins !== null) return endMins;
    }
  }
  const lower = String(mealType || "").toLowerCase();
  if (lower.includes("morning") || lower.includes("breakfast")) return 10 * 60 + 30; // 10:30 AM
  if (lower.includes("snack") || lower.includes("evening")) return 19 * 60; // 07:00 PM
  if (lower.includes("dinner") || lower.includes("both")) return 22 * 60 + 30; // 10:30 PM
  return 14 * 60 + 30; // 02:30 PM default Lunch
}

function isThaliOrderExpired(order) {
  if (!order?.bookingDate) return false;
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const todayStr = istNow.toISOString().split("T")[0];
  if (order.bookingDate < todayStr) return true;
  if (order.bookingDate > todayStr) return false;

  const nowMins = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
  const endMins = getSlotEndMinutes(order.mealType, order.timeSlot);
  // Matches 30-min counter grace window
  return nowMins > endMins + 30;
}

export default function UserProfile() {
  const { currentUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [qrModal, setQrModal] = useState({ isOpen: false, data: null });
  const [userPhone, setUserPhone] = useState(() => localStorage.getItem("messta_user_phone") || "");
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [pushStatus, setPushStatus] = useState(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      return Notification.permission;
    }
    return "unsupported";
  });
  const [pushTesting, setPushTesting] = useState(false);
  const [pushMsg, setPushMsg] = useState("");

  const handleEnablePush = async () => {
    if (!currentUser?.uid) return;
    setPushTesting(true);
    const res = await registerPushSubscription(currentUser.uid, currentUser.email, "user");
    if (res.success) {
      setPushStatus("granted");
      setPushMsg("✓ Lockscreen alerts enabled!");
      setTimeout(() => setPushMsg(""), 3500);
    } else {
      setPushMsg(res.message || "Could not enable push.");
      setTimeout(() => setPushMsg(""), 3500);
    }
    setPushTesting(false);
  };

  const handleTestPush = async () => {
    if (!currentUser?.uid) return;
    setPushTesting(true);
    const res = await sendTestPushNotification(currentUser.uid);
    if (res.success) {
      setPushMsg("✓ Sent! Check your lockscreen / notifications.");
    } else {
      setPushMsg(res.message || "Failed to trigger test alert.");
    }
    setTimeout(() => setPushMsg(""), 4000);
    setPushTesting(false);
  };

  useEffect(() => {
    const fetchUserOrders = async () => {
      if (!currentUser?.uid) return;
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/api/orders/user/${currentUser.uid}`);
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Failed to load order history.");
        }
        setOrders(data.data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchUserOrders();
  }, [currentUser?.uid]);

  const { activeTokens, pastOrders } = useMemo(() => {
    // Only show directly bought thalis (pass bookings & slot QRs live in Meal Passes)
    const boughtThalis = orders.filter(
      (order) => order.bookingType !== "membership_token" && order.paymentStatus === "paid"
    );

    const active = [];
    const past = [];

    boughtThalis.forEach((order) => {
      const expired = isThaliOrderExpired(order);
      if (order.tokenStatus === "active" && !expired) {
        active.push(order);
      } else {
        past.push({ ...order, isExpiredSlot: order.tokenStatus === "active" && expired });
      }
    });

    return { activeTokens: active, pastOrders: past };
  }, [orders]);

  return (
    <div className="min-h-screen bg-gray-50/70 py-4 sm:py-10 px-3 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-5 sm:space-y-8">
      
      {/* ── PROFILE HEADER CARD ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200/80 p-4 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-primary font-black text-2xl flex items-center justify-center uppercase shadow-sm">
            {currentUser?.email?.[0] || "S"}
          </div>

          <div className="space-y-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              {currentUser?.displayName || "Student Diner"}
            </h1>
            <p className="text-xs text-gray-500 font-medium">{currentUser?.email}</p>
            <div className="flex items-center gap-2 pt-0.5 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Verified Student Account
              </span>

              {userPhone ? (
                <span className="text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-800 px-2.5 py-0.5 rounded-full border border-purple-200 flex items-center gap-1">
                  <span>📱 +91 {userPhone}</span>
                  <span className="text-emerald-600">✓ Linked</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPhoneModal(true)}
                  className="text-[10px] font-black uppercase tracking-wider bg-orange-100 hover:bg-orange-200 text-orange-800 px-2.5 py-0.5 rounded-full border border-orange-300 transition cursor-pointer flex items-center gap-1 shadow-2xs"
                >
                  <span>⚠️ Link WhatsApp Number</span>
                </button>
              )}

              {/* Push Notification Alert Badge & Test Action */}
              {isPushNotificationSupported() && (
                <>
                  {pushStatus === "granted" ? (
                    <div className="flex items-center gap-1.5 bg-blue-50 text-blue-800 px-2.5 py-0.5 rounded-full border border-blue-200 text-[10px] font-black uppercase tracking-wider">
                      <span>🔔 Alerts: Active ✓</span>
                      <button
                        type="button"
                        disabled={pushTesting}
                        onClick={handleTestPush}
                        className="underline hover:text-blue-950 font-bold ml-1 cursor-pointer disabled:opacity-50"
                        title="Click to dispatch a live test notification to this device"
                      >
                        {pushTesting ? "Testing..." : "Test Push"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={pushTesting}
                      onClick={handleEnablePush}
                      className="text-[10px] font-black uppercase tracking-wider bg-amber-50 hover:bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full border border-amber-300 transition cursor-pointer flex items-center gap-1"
                    >
                      <span>🔔 {pushTesting ? "Enabling..." : "Enable Lockscreen Alerts"}</span>
                    </button>
                  )}
                </>
              )}

              {pushMsg && (
                <span className="text-[10px] font-bold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md animate-pulse">
                  {pushMsg}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/membership"
            className="px-4 py-2.5 bg-orange-50 hover:bg-orange-100 text-orange-700 font-extrabold text-xs uppercase tracking-wider rounded-xl transition"
          >
            Digital Pass Vault 🎟️
          </Link>
          <Link
            to="/mess"
            className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-xs transition"
          >
            Book Meal Slot
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 text-xs font-semibold rounded-2xl border border-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs font-semibold text-gray-500">Loading your meal tokens...</p>
        </div>
      ) : (
        <div className="space-y-10">
          
          {/* Active Counter Tokens Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                  Counter Pickups
                </span>
                <h2 className="text-xl font-black text-gray-900 mt-1">
                  Active Redeemable Meal Tokens
                </h2>
                <p className="text-xs text-gray-500">Show these tokens at the mess counter to collect your food.</p>
              </div>

              <span className="text-xs font-extrabold bg-orange-100 text-orange-700 px-3 py-1 rounded-full">
                {activeTokens.length} Ready
              </span>
            </div>

            {activeTokens.length === 0 ? (
              <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 text-center space-y-2">
                <span className="text-3xl">🍽️</span>
                <p className="text-sm font-bold text-gray-800">No active thali tokens right now</p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  Buy a single thali from Explore Messes to get an active QR token here, or manage pass slots in Meal Passes.
                </p>
                <div className="pt-2">
                  <Link
                    to="/mess"
                    className="inline-block px-4 py-2 bg-orange-600 text-white font-bold text-xs rounded-xl"
                  >
                    Explore Today's Menus →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeTokens.map((token) => {
                  const effectiveTimeSlot =
                    token.timeSlot ||
                    (token.mealType?.toLowerCase() === "lunch"
                      ? "11:30 AM – 02:30 PM"
                      : "07:00 PM – 10:30 PM");

                  return (
                    <div
                      key={token._id}
                      className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
                    >
                      {/* Top Header: Mess, Thali, Status */}
                      <div className="flex justify-between items-start gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                              {token.messName}
                            </span>
                            <a
                              href={getMessDirectionsUrl({
                                name: token.messName,
                                locality: token.messLocation?.locality,
                                city: token.messLocation?.city,
                                address: token.messLocation?.address,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition"
                            >
                              <span>📍 Open Maps</span>
                              <span>↗</span>
                            </a>
                          </div>
                          <h3 className="font-bold text-gray-900 text-lg leading-snug">
                            {token.thaliName || "Standard Daily Thali"}
                          </h3>

                          <div className="flex items-center gap-2 text-xs text-gray-600 font-medium pt-0.5">
                            <span className="font-semibold text-orange-600 capitalize">
                              {token.mealType || "Lunch"}
                            </span>
                            <span>•</span>
                            <span>{effectiveTimeSlot}</span>
                            <span>•</span>
                            <span>{token.bookingDate}</span>
                          </div>
                        </div>

                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-green-50 text-green-700 border border-green-200 shrink-0 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                          <span>Ready</span>
                        </span>
                      </div>

                      {/* Clean Counter Token Box */}
                      <div className="p-4 bg-orange-50/50 border border-orange-200/70 rounded-xl text-center space-y-2">
                        <span className="text-[11px] font-semibold text-orange-700 uppercase tracking-wider block">
                          Counter Pickup Token
                        </span>
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-3xl font-mono font-extrabold tracking-wider text-gray-900 block">
                            {token.token}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(token.token);
                              setPushMsg("✓ Copied!");
                              setTimeout(() => setPushMsg(""), 2000);
                            }}
                            className="p-1.5 rounded-lg bg-white hover:bg-gray-50 text-gray-600 border border-gray-200 text-xs transition cursor-pointer"
                            title="Copy Token"
                          >
                            Copy
                          </button>
                        </div>
                        <p className="text-[11px] text-gray-500">
                          Show this token or QR at the counter desk to collect your plate.
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setQrModal({
                              isOpen: true,
                              data: {
                                token: token.token,
                                orderId: token._id,
                                messId: token.messId,
                                messName: token.messName,
                                userId: token.userId,
                                userName: token.userName,
                                mealType: token.mealType,
                                timeSlot: effectiveTimeSlot,
                                thaliName: token.thaliName || "Standard Daily Thali",
                                thaliCategory: token.thaliCategory || "Veg",
                                bookingDate: token.bookingDate,
                                amount: token.amount,
                                tokenStatus: token.tokenStatus,
                                paymentStatus: token.paymentStatus,
                              },
                            })
                          }
                          className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 active:scale-98 text-white text-xs font-bold rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>Show Meal QR</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                        <span>Total Amount: <strong>₹{token.amount}</strong></span>
                        <span className="text-emerald-700 font-bold flex items-center gap-1 text-[11px]">
                          ● Verified Slot
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Past Thali History Dropdown */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-gray-200 overflow-hidden shadow-xs">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              className={`w-full p-4 sm:p-6 flex items-center justify-between gap-3 text-left hover:bg-gray-50/70 transition cursor-pointer ${
                showHistory ? "border-b border-gray-200" : ""
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-black text-gray-900">
                    Thali History &amp; Past Orders
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200">
                    {pastOrders.length} {pastOrders.length === 1 ? "thali" : "thalis"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Served and expired single-thali purchases. Pass redemptions stay in Meal Passes.
                </p>
              </div>
              <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center shrink-0">
                <svg
                  className={`w-4 h-4 transition-transform duration-200 ${showHistory ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </button>

            {showHistory && (
              pastOrders.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  No past thali purchases found in this account.
                </div>
              ) : (
                <div>
                  {/* Mobile Stacked Cards */}
                  <div className="md:hidden divide-y divide-gray-100">
                    {pastOrders.map((ord) => {
                      const statusLabel =
                        ord.tokenStatus === "redeemed"
                          ? "Served"
                          : ord.isExpiredSlot
                          ? "Expired"
                          : ord.tokenStatus;
                      return (
                        <div key={ord._id} className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-gray-900 truncate">{ord.messName}</p>
                              {ord.thaliName && (
                                <p className="text-xs text-gray-500 truncate">{ord.thaliName}</p>
                              )}
                            </div>
                            <span className="font-black text-sm text-gray-900 shrink-0">₹{ord.amount}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-orange-600 uppercase">
                              {ord.mealType} • {ord.bookingDate}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
                                {ord.token}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                  ord.tokenStatus === "redeemed"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {statusLabel}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs text-gray-600">
                      <thead className="bg-gray-50 text-gray-700 uppercase font-black border-b border-gray-200 text-[10px] tracking-wider">
                        <tr>
                          <th className="py-3 px-4">Mess</th>
                          <th className="py-3 px-4">Slot</th>
                          <th className="py-3 px-4">Booking Date</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Token Code</th>
                          <th className="py-3 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {pastOrders.map((ord) => {
                          const statusLabel =
                            ord.tokenStatus === "redeemed"
                              ? "Served"
                              : ord.isExpiredSlot
                              ? "Expired"
                              : ord.tokenStatus;
                          return (
                            <tr key={ord._id} className="hover:bg-gray-50/50">
                              <td className="py-3.5 px-4 font-bold text-gray-900">
                                {ord.messName}
                                {ord.thaliName && (
                                  <span className="block text-[10px] text-gray-400 font-medium">{ord.thaliName}</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-black uppercase text-orange-600 block">{ord.mealType}</span>
                                <span className="text-[10px] text-gray-600 font-semibold block mt-0.5">
                                  ⏰ {ord.timeSlot || (ord.mealType?.toLowerCase() === "lunch" ? "11:30 AM – 02:30 PM" : "07:00 PM – 10:30 PM")}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-medium">{ord.bookingDate}</td>
                              <td className="py-3.5 px-4 font-bold text-gray-900">₹{ord.amount}</td>
                              <td className="py-3.5 px-4 font-mono font-bold text-gray-800">{ord.token}</td>
                              <td className="py-3.5 px-4 text-right">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                    ord.tokenStatus === "redeemed"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            )}
          </div>

        </div>
      )}

      {/* Dynamic QR Modal for Per-Plate Meal Ticket */}
      <DynamicQRModal
        isOpen={qrModal.isOpen}
        onClose={() => setQrModal({ isOpen: false, data: null })}
        type="per_plate"
        data={qrModal.data}
      />

      {/* 100% Free OTP Mobile Verification Modal */}
      <PhoneVerificationModal
        isOpen={showPhoneModal}
        onClose={() => setShowPhoneModal(false)}
        onVerified={(verifiedNumber) => setUserPhone(verifiedNumber)}
      />

    </div>
  );
}