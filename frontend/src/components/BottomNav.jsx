import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function BottomNav() {
  const { currentUser, activeRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!currentUser || location.pathname === "/login") return null;

  const isOwnerPortal = activeRole === "owner" || location.pathname.startsWith("/owner");
  const isAdminPortal = activeRole === "admin" && !isOwnerPortal;
  const showOwnerQuickScan = activeRole === "owner";

  const ownerTabs = [
    {
      to: "/owner/meals",
      label: "Daily Menu",
      active: location.pathname === "/owner/meals",
      icon: (active) => (
        <svg className="w-5 h-5" fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 1.8 : 1.9} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      to: "/owner",
      label: "Counter",
      active: location.pathname === "/owner",
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.3 : 1.9} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
        </svg>
      ),
    },
    {
      to: "/owner/memberships",
      label: "Passes",
      active: location.pathname === "/owner/memberships",
      icon: (active) => (
        <svg className="w-5 h-5" fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 1.8 : 1.9} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
        </svg>
      ),
    },
    {
      to: "/owner/finance",
      label: "Income",
      active: location.pathname === "/owner/finance",
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.3 : 1.9} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
  ];

  const adminTabs = [
    {
      to: "/admin/finance",
      label: "Finance",
      active: location.pathname === "/admin/finance" || location.pathname === "/admin",
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.3 : 1.9} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      to: "/admin/verifications",
      label: "Verify",
      active: location.pathname === "/admin/verifications",
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.3 : 1.9} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
    },
    {
      to: "/owner/meals",
      label: "Menus",
      active: false,
      icon: () => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
    },
    {
      to: "/owner",
      label: "Outlets",
      active: false,
      icon: () => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
        </svg>
      ),
    },
  ];

  const userTabs = [
    {
      to: "/",
      label: "Home",
      active: location.pathname === "/",
      icon: (active) => (
        <svg className="w-5 h-5" fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 1.8 : 1.9} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      to: "/mess",
      label: "Find Mess",
      active: location.pathname === "/mess" || location.pathname.startsWith("/mess/"),
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.4 : 1.9} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
    },
    {
      to: "/membership",
      label: "My Pass",
      active: location.pathname === "/membership",
      icon: (active) => (
        <svg className="w-5 h-5" fill={active ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 1.8 : 1.9} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
        </svg>
      ),
    },
    {
      to: "/profile",
      label: "Tokens",
      active: location.pathname === "/profile",
      icon: (active) => (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.3 : 1.9} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
        </svg>
      ),
    },
  ];

  const tabs = isOwnerPortal ? ownerTabs : isAdminPortal ? adminTabs : userTabs;

  const renderTab = (tab) => (
    <Link
      key={tab.to + tab.label}
      to={tab.to}
      style={{
        color: tab.active
          ? isAdminPortal
            ? "#9333EA"
            : "var(--brand-primary)"
          : "var(--text-secondary)",
      }}
      className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors active:scale-95"
    >
      {tab.active && (
        <span
          style={{ backgroundColor: isAdminPortal ? "#9333EA" : "var(--brand-primary)" }}
          className="absolute top-0 w-10 h-0.5 rounded-b-full"
        />
      )}
      {tab.icon(tab.active)}
      <span className="leading-none mt-0.5">{tab.label}</span>
    </Link>
  );

  return (
    <nav
      aria-label="Mobile Navigation"
      style={{ backgroundColor: "var(--nav-bg)", borderColor: "var(--border-subtle)" }}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t shadow-[0_-4px_20px_rgba(0,0,0,0.08)] pb-safe"
    >
      {showOwnerQuickScan ? (
        <div className="grid grid-cols-5 h-15">
          {ownerTabs.slice(0, 2).map(renderTab)}

          <button
            type="button"
            onClick={() => navigate("/owner", { state: { openScannerAt: Date.now() } })}
            aria-label="Open Camera QR Scanner"
            className="relative flex flex-col items-center justify-end pb-1.5 active:scale-95 transition-transform cursor-pointer group"
          >
            <span
              style={{
                backgroundColor: "var(--brand-primary)",
                borderColor: "var(--nav-bg)",
                boxShadow: "0 8px 20px rgba(0, 0, 0, 0.22)",
              }}
              className="-mt-6 w-14 h-14 rounded-full border-4 text-white flex items-center justify-center transition-transform group-hover:scale-105"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.1} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </span>
            <span
              style={{ color: "var(--brand-primary)" }}
              className="text-[10px] font-extrabold leading-none mt-0.5 tracking-tight"
            >
              Scan QR
            </span>
          </button>

          {ownerTabs.slice(2).map(renderTab)}
        </div>
      ) : (
        <div className="grid grid-cols-4 h-15">
          {tabs.map(renderTab)}
        </div>
      )}
    </nav>
  );
}
