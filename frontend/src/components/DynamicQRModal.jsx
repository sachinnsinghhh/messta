import { useState, useEffect, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { API_BASE_URL } from "../config/api";
import { shareTicketToWhatsApp, downloadOfflineTicketImage } from "../utils/ticketDownloader";

/**
 * DynamicQRModal: Single-Use Cryptographically Signed Meal QR Modal
 * - Valid ONCE only for its booked mess, date, and meal time slot
 * - Shareable with a friend for parcel pickup (auto-invalidates immediately after 1st scan)
 */
export default function DynamicQRModal({
  isOpen,
  onClose,
  type = "membership", // "membership" | "per_plate"
  data = {},
}) {
  const [copied, setCopied] = useState(false);
  const [signedPayload, setSignedPayload] = useState(null);
  const [qrMeta, setQrMeta] = useState(null);
  const [signingLoading, setSigningLoading] = useState(false);
  const [signingError, setSigningError] = useState("");

  const isMembership = type === "membership";
  const displayToken = data?.token || data?.tokenCode || data?.passCode || "";
  const passCodeVal = data?.passCode || "";
  const orderIdVal = data?.orderId || (!isMembership ? data?._id : "") || "";
  const subscriptionIdVal = data?.subscriptionId || (isMembership ? data?._id : "") || "";
  const userIdVal = data?.userId || "";

  const fetchSignedQr = useCallback(async () => {
    if (!isOpen || !displayToken) return;
    setSigningLoading(true);
    setSigningError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/orders/qr-signature`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: displayToken,
          passCode: passCodeVal,
          orderId: orderIdVal,
          subscriptionId: subscriptionIdVal,
          userId: userIdVal,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.payload) {
        setSignedPayload(json.payload);
        setQrMeta(json.meta || null);
      } else {
        setSigningError(json.message || "Could not fetch signed QR.");
      }
    } catch {
      setSigningError("Offline mode: Show Pickup Token Code below at counter.");
    } finally {
      setSigningLoading(false);
    }
  }, [isOpen, displayToken, passCodeVal, orderIdVal, subscriptionIdVal, userIdVal]);

  useEffect(() => {
    if (!isOpen) {
      setSignedPayload(null);
      setQrMeta(null);
      setSigningError("");
      return;
    }
    fetchSignedQr();
  }, [isOpen, fetchSignedQr]);

  if (!isOpen || !data) return null;

  const qrString = signedPayload ? JSON.stringify(signedPayload) : String(displayToken || "");

  const effectiveThaliName =
    qrMeta?.thaliName || data.thaliName || (isMembership ? data.planName : "Standard Daily Thali");
  const effectiveCategory = qrMeta?.thaliCategory || data.thaliCategory || data.category || "Veg";
  const effectiveWindow = qrMeta?.validWindowLabel || data.timeSlot || "Active Meal Hours";
  const effectiveDate =
    qrMeta?.bookingDate || data.bookingDate || data.date || new Date().toISOString().split("T")[0];
  const inWindow = qrMeta ? qrMeta.isCurrentlyInWindow : true;

  const catLower = String(effectiveCategory).toLowerCase();
  const isNonVeg = catLower.includes("non-veg") || catLower.includes("non_veg");
  const isEgg = catLower.includes("egg");

  const handleCopy = () => {
    navigator.clipboard?.writeText(displayToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white text-gray-900 rounded-t-3xl sm:rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-gray-200 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 flex flex-col max-h-[92vh] overflow-y-auto pb-safe">
        <div className="pt-2.5 sm:hidden flex justify-center bg-gray-50/50">
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 flex justify-between items-start bg-gray-50/60">
          <div className="min-w-0 pr-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                {isMembership ? "One-Time Pass QR" : "One-Time Meal QR"}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isNonVeg
                    ? "bg-rose-100 text-rose-800"
                    : isEgg
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {isNonVeg ? "🔴 Non-Veg" : isEgg ? "🥚 Egg" : "🟢 Pure Veg"}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-snug mt-1 truncate">
              {effectiveThaliName}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {data.messName || qrMeta?.messName || "Messta Partner Mess"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 flex items-center justify-center text-xs font-bold transition cursor-pointer shrink-0"
            aria-label="Close Modal"
          >
            ✕
          </button>
        </div>

        {/* QR Core Container */}
        <div className="p-5 flex flex-col items-center space-y-3.5">
          {/* Meal Time-Slot Validity Strip */}
          <div
            className={`w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
              inWindow
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-amber-50 border-amber-300 text-amber-900"
            }`}
          >
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider block opacity-80">
                {inWindow ? "✅ Valid Meal Window" : "⏳ Valid Only During Slot"}
              </span>
              <span className="font-bold block truncate">
                {effectiveDate} • {effectiveWindow}
              </span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-white/80 rounded border border-current/15 shrink-0">
              1-Use Only
            </span>
          </div>

          {/* Signed Single-Use QR Canvas */}
          <div
            className={`p-4 bg-white rounded-2xl border-2 shadow-sm relative transition-colors ${
              signedPayload ? "border-emerald-400" : "border-gray-200"
            }`}
          >
            {signingLoading && !signedPayload ? (
              <div className="w-[180px] h-[180px] flex flex-col items-center justify-center gap-2 text-xs text-gray-400">
                <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <span>Generating QR...</span>
              </div>
            ) : (
              <QRCodeSVG
                value={qrString}
                size={180}
                level="H"
                includeMargin={false}
                className="mx-auto"
              />
            )}

            <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] gap-3">
              <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {signedPayload ? "Verified Single-Use" : "Offline Code"}
              </span>
              <span className="text-gray-500 font-semibold">Valid 1 Scan</span>
            </div>
          </div>

          {signingError && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg text-center w-full">
              {signingError}
            </p>
          )}

          {/* Large Token Code Display */}
          <div className="w-full text-center space-y-1">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block">
              Counter Pickup Token Code
            </span>
            <div className="flex items-center justify-center gap-2">
              <span className="font-mono text-2xl font-extrabold text-gray-900 tracking-wider bg-orange-50/70 px-4 py-1.5 rounded-xl border border-orange-200">
                {displayToken}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 transition cursor-pointer"
                title="Copy Code"
              >
                {copied ? "✓" : "Copy"}
              </button>
            </div>
          </div>

          {/* Diner Context */}
          <div className="w-full bg-gray-50 rounded-xl p-3 border border-gray-100 text-xs space-y-1 text-gray-600">
            <div className="flex justify-between items-center">
              <span>
                Diner: <strong className="text-gray-900">{data.userName || data.customerName || "Student"}</strong>
                {qrMeta?.phoneLast4 ? <span className="text-gray-400"> •••{qrMeta.phoneLast4}</span> : null}
              </span>
              {isMembership ? (
                <span>
                  Tokens:{" "}
                  <strong className="text-orange-600 font-bold">
                    {qrMeta?.remainingTokens ?? data.remainingTokens ?? "Active"}
                    {qrMeta?.totalTokens || data.totalTokens ? `/${qrMeta?.totalTokens || data.totalTokens}` : ""}
                  </strong>
                </span>
              ) : (
                <strong className="text-emerald-700 font-bold">₹{data.amount || 0} • Paid</strong>
              )}
            </div>
            <p className="text-[10px] text-gray-500 pt-1 border-t border-gray-200/70">
              🔒 Valid once at this mess during your meal slot. Sending to a friend for parcel? They can scan once &amp; collect!
            </p>
          </div>

          {/* Share / Save for Friend Parcel Pickup */}
          <div className="w-full flex items-center justify-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() =>
                shareTicketToWhatsApp({
                  messName: data.messName || qrMeta?.messName,
                  thaliName: effectiveThaliName,
                  mealType: data.mealType,
                  timeSlot: effectiveWindow,
                  bookingDate: effectiveDate,
                  token: displayToken,
                  amount: data.amount,
                })
              }
              className="flex-1 py-2 px-3 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>Share to Friend</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadOfflineTicketImage({
                  messName: data.messName || qrMeta?.messName,
                  thaliName: effectiveThaliName,
                  mealType: data.mealType,
                  timeSlot: effectiveWindow,
                  bookingDate: effectiveDate,
                  token: displayToken,
                  amount: data.amount,
                  qrData: qrString,
                })
              }
              className="flex-1 py-2 px-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl transition cursor-pointer shadow-xs"
            >
              <span>Save Ticket QR</span>
            </button>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={fetchSignedQr}
            disabled={signingLoading}
            className="text-xs text-gray-500 hover:text-orange-600 font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <span>🔄</span>
            <span>{signingLoading ? "Refreshing..." : "Refresh"}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
