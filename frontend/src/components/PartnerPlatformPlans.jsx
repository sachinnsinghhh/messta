import { useState } from "react";
import { Link } from "react-router-dom";

const PLATFORM_PLANS = [
  {
    id: "plan_1m",
    name: "Monthly Starter",
    durationLabel: "30 Days (1 Month)",
    price: 1999,
    subtitle: "Standard monthly software & portal access",
    badge: "",
    features: [
      "Daily Thali Menu Publisher (5-second updates)",
      "Single-Use QR Token Counter Verification",
      "Live Slot & Seat Headcount Tracking",
      "Digital Passholder Management (1 Outlet)",
    ],
  },
  {
    id: "plan_6m",
    name: "Half-Yearly Growth",
    durationLabel: "6 Months (180 Days)",
    price: 11999,
    subtitle: "Complete campus visibility & automated ledger",
    badge: "Popular",
    features: [
      "Everything in Monthly Starter Plan",
      "Verified Mess Partner Discovery Badge",
      "Automated Settlements & Day-by-Day Sales Reports",
      "Advance Slot Cut-Off & Zero-Wastage Tracking",
    ],
  },
  {
    id: "plan_12m",
    name: "Annual Partner Pro",
    durationLabel: "12 Months (365 Days)",
    price: 16999,
    subtitle: "Best value • Save ₹6,989 vs monthly",
    badge: "Best Value",
    features: [
      "Everything in Half-Yearly Growth Plan",
      "Multi-Outlet & Manager Email Access Control",
      "Priority Partner Onboarding & Support",
      "Effective rate of ₹1,417 / month",
    ],
  },
];

export function PartnerPlatformPlans({ defaultOpen = true }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState("");

  const handleOpenPlan = (plan) => {
    setSelectedPlan(plan);
    setAcceptedTerms(false);
    setSubmittedNotice("");
  };

  const handleConfirmPlan = (e) => {
    e.preventDefault();
    if (!acceptedTerms || !selectedPlan) return;
    setSubmittedNotice(
      `Plan request recorded for ${selectedPlan.name} (₹${selectedPlan.price.toLocaleString("en-IN")} / ${selectedPlan.durationLabel}). Online UPI checkout activates once merchant payment gateway review is live.`
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className={`w-full p-4 sm:p-5 flex items-center justify-between gap-3 bg-stone-50/50 hover:bg-stone-100/70 transition text-left cursor-pointer ${
          isOpen ? "border-b border-stone-200" : ""
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm sm:text-base font-bold text-stone-900">
              Platform Fee &amp; Partner Subscription Plans
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
              3 Plans • INR (₹)
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Transparent portal access pricing for registered mess partners on MESSTA.
          </p>
        </div>
        <span className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>

      {isOpen && (
        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PLATFORM_PLANS.map((plan) => {
              const isHighlighted = plan.badge === "Best Value";
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition ${
                    isHighlighted
                      ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-500/20 shadow-xs"
                      : "border-stone-200 bg-white hover:border-stone-300"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                          {plan.durationLabel}
                        </span>
                        <h3 className="text-base font-extrabold text-stone-900 mt-0.5">
                          {plan.name}
                        </h3>
                      </div>
                      {plan.badge && (
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full shrink-0 ${
                            isHighlighted
                              ? "bg-emerald-700 text-white"
                              : "bg-orange-100 text-orange-700"
                          }`}
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black text-stone-900 tracking-tight">
                        ₹{plan.price.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs font-medium text-stone-500">
                        / {plan.durationLabel.split(" ")[0]} {plan.durationLabel.split(" ")[1]}
                      </span>
                    </div>

                    <p className="text-xs text-stone-500">{plan.subtitle}</p>

                    <ul className="space-y-1.5 pt-2 border-t border-stone-100 text-xs text-stone-700">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <span className="text-emerald-600 font-bold shrink-0">✓</span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenPlan(plan)}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isHighlighted
                        ? "bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs"
                        : "bg-stone-900 hover:bg-stone-800 text-white"
                    }`}
                  >
                    Select Plan • ₹{plan.price.toLocaleString("en-IN")}
                  </button>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-stone-400 text-center">
            All platform subscription plans are billed in INR (₹) under MESSTA (Udyam: UDYAM-MH-33-0854037). See{" "}
            <Link to="/terms" className="underline hover:text-stone-600">
              Terms
            </Link>{" "}
            and{" "}
            <Link to="/refund-policy" className="underline hover:text-stone-600">
              Refund Policy
            </Link>
            .
          </p>
        </div>
      )}

      {/* Checkout Preview Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Partner Platform Plan
                </span>
                <h3 className="text-lg font-extrabold text-stone-900 mt-1">
                  {selectedPlan.name}
                </h3>
                <p className="text-xs text-stone-500">{selectedPlan.durationLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="text-stone-400 hover:text-stone-700 font-bold text-lg px-2 cursor-pointer"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600">Total Payable (INR)</span>
              <span className="text-2xl font-black text-stone-900">
                ₹{selectedPlan.price.toLocaleString("en-IN")}
              </span>
            </div>

            {submittedNotice ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                <p className="font-semibold">{submittedNotice}</p>
                <p className="text-[11px] text-emerald-700">
                  Support: promptcoddee@gmail.com • +91 9028863959
                </p>
              </div>
            ) : (
              <form onSubmit={handleConfirmPlan} className="space-y-3">
                <label className="flex items-start gap-2 text-xs text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 accent-emerald-700"
                    required
                  />
                  <span>
                    I agree to MESSTA&apos;s{" "}
                    <Link to="/terms" className="text-orange-600 font-semibold hover:underline">
                      Terms &amp; Conditions
                    </Link>{" "}
                    and{" "}
                    <Link to="/refund-policy" className="text-orange-600 font-semibold hover:underline">
                      Refund Policy
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={!acceptedTerms}
                  className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                >
                  Proceed to Pay ₹{selectedPlan.price.toLocaleString("en-IN")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PartnerPlansPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="space-y-1.5">
        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          For Mess Partners
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
          Partner Platform Fee &amp; Plans
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-2xl">
          Simple subscription plans for verified mess canteens using MESSTA&apos;s menu publisher, QR counter verification, and passholder management portal.
        </p>
      </div>

      <PartnerPlatformPlans defaultOpen={true} />
    </div>
  );
}
