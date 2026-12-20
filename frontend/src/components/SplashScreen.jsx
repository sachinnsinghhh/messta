import { useState, useEffect } from "react";
import messtaIcon from "../assets/messta-icon.png";

export default function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    if (window.location.pathname.startsWith("/payment-status")) return false;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    try {
      return sessionStorage.getItem("messta_splash_shown") !== "1";
    } catch {
      return true;
    }
  });
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem("messta_splash_shown", "1");
    } catch {
      // Ignore storage errors in private browsing
    }

    const exitTimer = setTimeout(() => setExiting(true), 1150);
    const hideTimer = setTimeout(() => setVisible(false), 1500);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, [visible]);

  const handleSkip = () => {
    setExiting(true);
    setTimeout(() => setVisible(false), 250);
  };

  if (!visible) return null;

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="Opening Messta"
      style={{
        background: "radial-gradient(circle at 50% 42%, #195E47 0%, #0F3D2E 56%, #08231A 100%)",
      }}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center px-6 select-none transition-all duration-300 ease-out ${
        exiting ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      <div className="relative flex flex-col items-center text-center">
        {/* Expanding ambient ring */}
        <span className="absolute top-1 w-28 h-28 rounded-3xl bg-emerald-400/20 splash-ring pointer-events-none" />
        <span className="absolute -inset-6 rounded-full bg-orange-500/15 blur-2xl animate-pulse pointer-events-none" />

        {/* Spring-in branded app tile */}
        <div className="relative w-24 h-24 rounded-[26px] shadow-[0_20px_50px_rgba(0,0,0,0.45)] border border-white/15 overflow-hidden splash-logo-pop bg-[#0F3D2E]">
          <img
            src="/icon-512.png"
            onError={(e) => {
              e.currentTarget.src = messtaIcon;
            }}
            alt="Messta"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Wordmark & Tagline */}
        <div className="mt-5 space-y-1.5 splash-text-rise">
          <h1 className="text-3xl font-black tracking-tight text-white">
            Messta
          </h1>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-200/85">
            Fresh Daily Thalis • Zero Queue
          </p>
        </div>

        {/* Subtle progress bar sweep */}
        <div className="mt-6 w-28 h-1 rounded-full bg-white/15 overflow-hidden">
          <div className="h-full w-full rounded-full bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500 origin-left splash-progress" />
        </div>
      </div>
    </div>
  );
}
