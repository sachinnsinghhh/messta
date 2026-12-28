import { Link } from "react-router-dom";
import messtaIcon from "../assets/messta-icon.png";

export default function Footer() {
  return (
    <footer className="bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] mt-12 md:mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-12">
        {/* Desktop Full Footer */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src={messtaIcon}
                alt="Messta Logo"
                className="w-8 h-8 object-contain drop-shadow-xs"
              />
              <span className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
                Messta
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] max-w-sm leading-relaxed">
              Messta connects college students in Pune with verified daily mess canteens. Discover menus, book meal passes, and enjoy homestyle food without long lines.
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              © {new Date().getFullYear()} MESSTA (Proprietor: Sachin Manoj Kumar Singh) • UDYAM-MH-33-0854037 • Prices in INR (₹)
            </p>
          </div>

          {/* Student links */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Students
            </h4>
            <div className="flex flex-col space-y-1.5 text-xs text-[var(--text-muted)]">
              <Link to="/mess" className="hover:text-[var(--brand-primary)] transition">
                Find Messes &amp; Menus
              </Link>
              <Link to="/membership" className="hover:text-[var(--brand-primary)] transition">
                Meal Passes &amp; Tokens
              </Link>
              <Link to="/profile" className="hover:text-[var(--brand-primary)] transition">
                My Active Tokens
              </Link>
            </div>
          </div>

          {/* Partner links */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Mess Partners
            </h4>
            <div className="flex flex-col space-y-1.5 text-xs text-[var(--text-muted)]">
              <Link to="/owner/meals" className="hover:text-[var(--brand-primary)] transition">
                Daily Menu Publishing
              </Link>
              <Link to="/owner" className="hover:text-[var(--brand-primary)] transition">
                Live Counter &amp; Mess Setup
              </Link>
              <Link to="/owner/memberships" className="hover:text-[var(--brand-primary)] transition">
                Monthly Pass Subscriptions
              </Link>
              <Link to="/owner/finance" className="hover:text-[var(--brand-primary)] transition">
                Earnings &amp; Payouts
              </Link>
              <Link to="/partner-plans" className="hover:text-[var(--brand-primary)] transition">
                Partner Platform Plans
              </Link>
            </div>
          </div>

          {/* Policies & Compliance */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Legal &amp; Support
            </h4>
            <div className="flex flex-col space-y-1.5 text-xs text-[var(--text-muted)]">
              <Link to="/about" className="hover:text-[var(--brand-primary)] transition">
                About Us
              </Link>
              <Link to="/terms" className="hover:text-[var(--brand-primary)] transition">
                Terms &amp; Conditions
              </Link>
              <Link to="/privacy" className="hover:text-[var(--brand-primary)] transition">
                Privacy Policy
              </Link>
              <Link to="/refund-policy" className="hover:text-[var(--brand-primary)] transition">
                Refund &amp; Cancellation Policy
              </Link>
              <Link to="/contact" className="hover:text-[var(--brand-primary)] transition">
                Contact Us
              </Link>
            </div>
          </div>
        </div>

        {/* Mobile Compact Compliance Bar */}
        <div className="md:hidden flex flex-col items-center gap-2 text-center pb-16">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-medium text-[var(--text-muted)]">
            <Link to="/about" className="hover:text-[var(--brand-primary)]">
              About Us
            </Link>
            <Link to="/terms" className="hover:text-[var(--brand-primary)]">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-[var(--brand-primary)]">
              Privacy
            </Link>
            <Link to="/refund-policy" className="hover:text-[var(--brand-primary)]">
              Refund Policy
            </Link>
            <Link to="/contact" className="hover:text-[var(--brand-primary)]">
              Contact Us
            </Link>
          </div>
          <p className="text-[10px] text-[var(--text-muted)]">
            © {new Date().getFullYear()} MESSTA • UDYAM-MH-33-0854037
          </p>
        </div>
      </div>
    </footer>
  );
}
