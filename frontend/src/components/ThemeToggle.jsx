import { useTheme } from "../context/useTheme";

export default function ThemeToggle({ compact = false }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to Cardamom Light Mode" : "Switch to Obsidian Dark Mode"}
      title={isDark ? "Switch to Cardamom Light Mode" : "Switch to Obsidian Dark Mode"}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition cursor-pointer active:scale-95 ${
        compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-1.5 text-xs"
      } ${
        isDark
          ? "bg-[#22252E] border-[#2B2F3A] text-amber-300 hover:bg-[#2B2F3A]"
          : "bg-[#E3EFE9] border-[#C5DEC9] text-[#0F3D2E] hover:bg-[#D5E7DD]"
      }`}
    >
      {isDark ? (
        <>
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.2}
              d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
          {!compact && <span className="font-semibold">Light</span>}
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.2}
              d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
            />
          </svg>
          {!compact && <span className="font-semibold">Dark</span>}
        </>
      )}
    </button>
  );
}
