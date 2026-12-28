import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { usePwa } from "../context/PwaContext";
import ThemeToggle from "./ThemeToggle";
import messtaIcon from "../assets/messta-icon.png";

export default function Navbar() {
  const { currentUser, activeRole, logout } = useAuth();
  const { isInstalled, installApp } = usePwa();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      console.error("Failed to log out:", err);
    }
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header
      style={{ backgroundColor: "var(--nav-bg)", borderColor: "var(--border-subtle)" }}
      className="sticky top-0 z-50 backdrop-blur-md border-b shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 md:h-16">
          
          {/* Brand Logo & Location */}
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <Link
              to={activeRole === "admin" ? "/admin/finance" : activeRole === "owner" ? "/owner/meals" : "/"}
              className="flex items-center gap-2 sm:gap-2.5 group shrink-0"
            >
              <img
                src={messtaIcon}
                alt="Messta Logo"
                className="w-8 h-8 md:w-9 md:h-9 object-contain group-hover:scale-105 transition-transform"
              />
              <span className="text-lg md:text-xl font-bold tracking-tight text-gray-900">
                Messta
              </span>
            </Link>

            <div className="flex items-center gap-1 text-[11px] sm:text-xs text-gray-500 pl-2.5 sm:pl-3 border-l border-gray-200 truncate">
              <svg className="w-3.5 h-3.5 text-orange-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="font-medium text-gray-700 sm:hidden">Pune</span>
              <span className="font-medium text-gray-700 hidden sm:inline">Pune Campuses</span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          {currentUser && (
            <nav className="hidden md:flex items-center gap-1">
              {/* If user is inside Mess Owner Portal (whether logged in as regular owner or SuperAdmin) */}
              {(activeRole === "owner" || location.pathname.startsWith("/owner")) ? (
                <>
                  <Link
                    to="/owner/meals"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/owner/meals") ? "bg-orange-50 text-orange-600" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    Daily Menu
                  </Link>
                  <Link
                    to="/owner"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/owner") ? "bg-orange-50 text-orange-600" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    Live Counter
                  </Link>
                  <Link
                    to="/owner/memberships"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/owner/memberships") ? "bg-orange-50 text-orange-600" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    Pass Management
                  </Link>
                  <Link
                    to="/owner/finance"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/owner/finance") ? "bg-orange-50 text-orange-600" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    Settlements
                  </Link>
                  <Link
                    to="/partner-plans"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/partner-plans") ? "bg-orange-50 text-orange-600" : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                  >
                    Platform Plans
                  </Link>

                  {/* SuperAdmin quick toggle to jump to Platform Finance Console */}
                  {activeRole === "admin" && (
                    <Link
                      to="/admin/finance"
                      className="ml-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200 transition-colors flex items-center gap-1.5"
                    >
                      <span>Admin Console</span>
                    </Link>
                  )}
                </>
              ) : activeRole === "admin" ? (
                <>
                  <Link
                    to="/admin/finance"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/admin/finance") || isActive("/admin")
                        ? "bg-purple-50 text-purple-700"
                        : "text-gray-600 hover:text-purple-800 hover:bg-purple-50"
                    }`}
                  >
                    Platform Finance
                  </Link>
                  <Link
                    to="/admin/verifications"
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isActive("/admin/verifications")
                        ? "bg-purple-50 text-purple-700"
                        : "text-gray-600 hover:text-purple-800 hover:bg-purple-50"
                    }`}
                  >
                    Verifications
                  </Link>
                  <Link
                    to="/owner"
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:text-orange-600 hover:bg-orange-50 transition-colors"
                  >
                    Live Counter
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/"
                    className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      isActive("/") ? "text-orange-600 font-bold" : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Home
                  </Link>
                  <Link
                    to="/mess"
                    className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      isActive("/mess") ? "text-orange-600 font-bold" : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Explore Messes
                  </Link>
                  <Link
                    to="/membership"
                    className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      isActive("/membership") ? "text-orange-600 font-bold" : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    Meal Passes
                  </Link>
                  <Link
                    to="/profile"
                    className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      isActive("/profile") ? "text-orange-600 font-bold" : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    My Tokens
                  </Link>
                </>
              )}
            </nav>
          )}

          {/* Right Action Tools: Theme Toggle, Install App, User info & Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* 1-Tap Cardamom Light / Obsidian Dark Switch */}
            <ThemeToggle compact />

            {/* Direct PWA Install Button (Always visible: active to install, or disabled if already installed) */}
            {isInstalled ? (
              <button
                type="button"
                disabled
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-500 text-xs font-semibold rounded-lg border border-gray-200 cursor-default opacity-85"
                title="Messta App is already installed on this device"
              >
                <svg className="w-3.5 h-3.5 text-green-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <span className="hidden sm:inline">Installed ✓</span>
                <span className="sm:hidden">Installed ✓</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={installApp}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 hover:bg-orange-100 active:scale-95 text-orange-700 text-xs font-semibold rounded-lg border border-orange-200 transition cursor-pointer shadow-2xs"
                title="Install Messta on your device"
              >
                <svg className="w-3.5 h-3.5 text-orange-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            <div className="hidden md:flex items-center gap-3">
              {currentUser ? (
                <div className="flex items-center gap-3 pl-2 border-l border-gray-200">
                  <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200 text-stone-700 font-semibold text-xs flex items-center justify-center shrink-0">
                    {(currentUser.displayName || currentUser.email || "U").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-semibold text-gray-800 leading-tight">
                      {currentUser.displayName || currentUser.email?.split("@")[0]}
                    </span>
                    <span className="text-[11px] text-gray-400 leading-tight truncate max-w-[130px]">
                      {currentUser.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="px-2.5 py-1 text-xs font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-gray-200"
                  >
                    Log out
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium rounded-lg shadow-sm transition"
                >
                  Sign In
                </Link>
              )}
            </div>

            {/* Mobile Sign In button when unauthenticated */}
            {!currentUser && (
              <Link
                to="/login"
                className="md:hidden px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-medium rounded-lg shadow-sm transition"
              >
                Sign In
              </Link>
            )}
          </div>

          {/* Mobile Account Trigger (Primary navigation lives in BottomNav on mobile) */}
          {currentUser && (
            <div className="flex items-center gap-1.5 md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="w-9 h-9 rounded-full bg-stone-100 border border-stone-200 text-stone-800 font-bold text-xs flex items-center justify-center active:scale-95 transition cursor-pointer"
                aria-label="Open account menu"
              >
                {mobileMenuOpen ? (
                  <svg className="w-4 h-4 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : (
                  <span>{(currentUser.displayName || currentUser.email || "U").charAt(0).toUpperCase()}</span>
                )}
              </button>
            </div>
          )}

        </div>
      </div>

      {/* Mobile Compact Account Sheet */}
      {mobileMenuOpen && currentUser && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-bold text-sm flex items-center justify-center shrink-0">
              {(currentUser.displayName || currentUser.email || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-gray-900 truncate">
                {currentUser.displayName || currentUser.email?.split("@")[0]}
              </p>
              <p className="text-xs text-gray-500 truncate">{currentUser.email}</p>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200 shrink-0">
              {activeRole === "admin" ? "Admin" : activeRole === "owner" ? "Owner" : "User"}
            </span>
          </div>

          {(activeRole === "admin" || activeRole === "owner") && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              {activeRole === "admin" ? (
                <>
                  <Link
                    to="/admin/finance"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold text-center"
                  >
                    Admin Finance
                  </Link>
                  <Link
                    to="/owner/meals"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold text-center"
                  >
                    Mess Portal
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/owner/finance"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold text-center"
                  >
                    Settlements
                  </Link>
                  <Link
                    to="/partner-plans"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold text-center"
                  >
                    Platform Plans
                  </Link>
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {isInstalled ? (
              <div className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 bg-gray-100 text-gray-500 text-xs font-semibold rounded-xl border border-gray-200">
                <svg className="w-4 h-4 text-green-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <span>Installed ✓</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  installApp();
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                handleLogout();
                setMobileMenuOpen(false);
              }}
              className="py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}