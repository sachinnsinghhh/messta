import { Link } from "react-router-dom";

function LegalShell({ badge, title, updatedOn, children }) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="bg-[var(--bg-surface)] rounded-2xl sm:rounded-3xl border border-[var(--border-subtle)] p-6 sm:p-10 shadow-xs space-y-6">
        <div className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)]">
            {badge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            {title}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Last updated: {updatedOn} • Currency: INR (₹) • Jurisdiction: Pune, Maharashtra, India
          </p>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {children}
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-4 text-xs font-semibold">
          <Link to="/terms" className="text-[var(--brand-primary)] hover:underline">
            Terms &amp; Conditions
          </Link>
          <Link to="/privacy" className="text-[var(--brand-primary)] hover:underline">
            Privacy Policy
          </Link>
          <Link to="/refund-policy" className="text-[var(--brand-primary)] hover:underline">
            Refund &amp; Cancellation Policy
          </Link>
          <Link to="/contact" className="text-[var(--brand-primary)] hover:underline">
            Contact Us
          </Link>
          <Link to="/" className="ml-auto text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            ← Back to Messta
          </Link>
        </div>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <LegalShell badge="Legal Compliance" title="Terms & Conditions" updatedOn="December 2026">
      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">1. Platform Overview</h2>
        <p>
          Messta operates an online digital marketplace and meal-pass management platform connecting
          students and diners with independent partner mess canteens in Pune and surrounding campuses.
          All menu prices, single-meal thalis, and monthly membership passes are displayed in Indian
          Rupees (INR / ₹).
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">2. Meal Bookings &amp; Advance Slot Rules</h2>
        <p>
          Single-plate reservations and membership daily slot locks are valid strictly for the
          selected mess outlet, booked dining date, and designated meal shift/time window (such as
          Lunch or Dinner). Each meal QR code or pickup token is strictly single-use and becomes
          permanently invalid once redeemed at the mess counter.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">3. Membership Passes &amp; Platform Fee</h2>
        <p>
          Membership passes allocate meal tokens redeemable only at the issuing mess partner within
          active pass validity. Platform service charges (5% on per-plate direct bookings; 11.5%
          rounded up to the nearest rupee on membership passes) are transparently included at
          checkout.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Fair Usage &amp; Partner Responsibility</h2>
        <p>
          Partner mess outlets are solely responsible for food quality, hygiene, FSSAI compliance, and
          timely counter service. Any attempt to tamper with QR codes, submit fraudulent payment
          references, or abuse multi-device redemptions may result in account suspension.
        </p>
      </section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell badge="Data Protection" title="Privacy Policy" updatedOn="December 2026">
      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">1. Information We Collect</h2>
        <p>
          When you register or book meals on Messta, we collect your name, email address, verified
          mobile number (for booking alerts and counter verification), and order/subscription
          history. Mess partners additionally provide business address, FSSAI license, and payout
          bank/UPI details for settlements.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">2. Payment Security</h2>
        <p>
          Online payments are processed through RBI-compliant payment gateway infrastructure
          (PhonePe Payment Gateway / UPI). Messta does not store your UPI PIN, debit/credit card
          numbers, CVV, or netbanking passwords on its servers.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">3. How We Use Your Data</h2>
        <p>
          Your information is used solely to issue digital meal QR tickets, prevent double-redemption
          fraud, send order/slot reminders, calculate partner settlements, and provide customer
          support. We never sell user data to third-party advertisers.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Contact for Data Requests</h2>
        <p>
          To request account updates or data deletion, write to{" "}
          <a href="mailto:support@messta.in" className="text-[var(--brand-primary)] font-semibold underline">
            support@messta.in
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function RefundPolicyPage() {
  return (
    <LegalShell badge="Payments & Refunds" title="Refund & Cancellation Policy" updatedOn="December 2026">
      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">1. Single-Meal Advance Bookings</h2>
        <p>
          Because partner messes prepare fresh kitchen rations based on confirmed advance bookings,
          unredeemed single-meal tokens cannot be cancelled after the mess&rsquo;s daily cut-off
          deadline (typically 10:00 PM night prior for Lunch; 02:00 PM same day for Dinner) or
          after the meal QR has been scanned.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">2. Failed or Duplicate Gateway Payments</h2>
        <p>
          If money is debited from your bank/UPI account during a failed or timed-out checkout and
          your meal ticket is not activated, the amount is automatically refunded to your original
          payment source within <strong>5–7 working days</strong> as per banking/NPCI settlement
          timelines.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">3. Mess Closure / Unfulfilled Service</h2>
        <p>
          If a partner mess unexpectedly remains closed during a booked meal window or is unable to
          serve your active unredeemed meal, report the token ID within 24 hours at{" "}
          <a href="mailto:support@messta.in" className="text-[var(--brand-primary)] font-semibold underline">
            support@messta.in
          </a>{" "}
          for a full refund (or token restoration for passholders) within 5–7 working days.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Monthly Membership Passes</h2>
        <p>
          Activated membership passes remain valid until allocated meal tokens are exhausted. For
          verified duplicate charges or exceptional outlet shutdowns, pro-rata refunds for unused
          tokens are processed back to the original payment method within 5–7 working days.
        </p>
      </section>
    </LegalShell>
  );
}

export function ContactPage() {
  return (
    <LegalShell badge="Support & Grievance" title="Contact Us" updatedOn="December 2026">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Business Name
          </span>
          <p className="font-bold text-[var(--text-primary)]">Messta Digital Food Network</p>
          <p className="text-xs text-[var(--text-secondary)]">Operated by Sachin Singh (Proprietor)</p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Support Email
          </span>
          <p className="font-bold text-[var(--brand-primary)]">
            <a href="mailto:support@messta.in" className="hover:underline">
              support@messta.in
            </a>
          </p>
          <p className="text-xs text-[var(--text-secondary)]">Response within 24 hours (Mon–Sun)</p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Service Region &amp; Address
          </span>
          <p className="font-semibold text-[var(--text-primary)]">
            Dehu Phata / Alandi Road, Pune – 412105, Maharashtra, India
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Support &amp; Settlement Hours
          </span>
          <p className="font-semibold text-[var(--text-primary)]">9:00 AM – 10:00 PM IST Daily</p>
          <p className="text-xs text-[var(--text-secondary)]">Includes lunch &amp; dinner counter support</p>
        </div>
      </div>

      <section className="space-y-1.5 pt-2">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Payment or Order Issue?</h2>
        <p>
          Share your <strong>Order / Token Code</strong> (e.g., <code>MESSTA-XXXX</code>) or
          PhonePe Transaction ID when contacting{" "}
          <a href="mailto:support@messta.in" className="text-[var(--brand-primary)] font-semibold underline">
            support@messta.in
          </a>{" "}
          for fast resolution.
        </p>
      </section>
    </LegalShell>
  );
}
