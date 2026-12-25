import { Link } from "react-router-dom";

const BUSINESS_INFO = {
  tradeName: "MESSTA",
  proprietor: "Sachin Manoj Kumar Singh",
  udyamNumber: "UDYAM-MH-33-0854037",
  website: "https://meesta.in",
  email: "promptcoddee@gmail.com",
  phone: "+91 9028863959",
  phoneHref: "tel:+919028863959",
  address:
    "Flat 904, Sonal Laxmi Co-operative Housing Society Limited, Kasarvadavli, Ghodbunder Road, Thane (W) - 400615, Maharashtra, India",
  hours: "9:00 AM – 10:00 PM IST Daily (Mon–Sun)",
};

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
            {BUSINESS_INFO.tradeName} • Udyam: {BUSINESS_INFO.udyamNumber} • Last updated: {updatedOn} • Currency: INR (₹)
          </p>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-[var(--text-secondary)]">
          {children}
        </div>

        <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-4 text-xs font-semibold">
          <Link to="/about" className="text-[var(--brand-primary)] hover:underline">
            About Us
          </Link>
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
            ← Back to MESSTA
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
        <h2 className="text-base font-bold text-[var(--text-primary)]">1. Platform Overview &amp; Operator</h2>
        <p>
          <strong>{BUSINESS_INFO.tradeName}</strong> ({" "}
          <span className="font-medium">{BUSINESS_INFO.website}</span>), operated as a sole
          proprietorship by <strong>{BUSINESS_INFO.proprietor}</strong> (Udyam Reg. No.{" "}
          <span className="font-mono">{BUSINESS_INFO.udyamNumber}</span>), provides an online
          marketplace and meal-pass management platform connecting students and diners with partner
          mess canteens. All prices for single-meal thalis and monthly membership passes are listed
          in Indian Rupees (INR / ₹).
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
          active pass validity. Applicable platform service charges (5% on per-plate direct bookings;
          11.5% rounded up to the nearest rupee on membership passes) are displayed clearly prior to
          payment.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Governing Law &amp; Jurisdiction</h2>
        <p>
          Partner mess outlets are responsible for food preparation, hygiene, FSSAI compliance, and
          counter service. Any misuse, QR tampering, or fraudulent payment dispute may result in
          account suspension. These Terms are governed by the laws of India, with courts in
          Maharashtra having exclusive jurisdiction.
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
          When you register or book meals on <strong>{BUSINESS_INFO.tradeName}</strong>, we collect
          your name, email address, verified mobile number (for booking notifications and counter
          verification), and meal order/membership history. Partner mess owners additionally submit
          establishment address, FSSAI registration, and bank/UPI payout details.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">2. Payment Security</h2>
        <p>
          Online payments are processed through RBI-compliant payment gateway infrastructure
          (PhonePe Payment Gateway / UPI). {BUSINESS_INFO.tradeName} does not collect or store your
          UPI PIN, debit/credit card numbers, CVV, or netbanking credentials on its servers.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">3. How We Use Your Data</h2>
        <p>
          Information is used solely to issue single-use meal QR codes, prevent duplicate redemption
          fraud, send slot reminders, process partner settlements, and provide customer support. We
          never sell personal information to third parties.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Grievance Officer &amp; Data Requests</h2>
        <p>
          For privacy queries or account deletion requests, contact our Grievance Officer:{" "}
          <strong>{BUSINESS_INFO.proprietor}</strong> at{" "}
          <a href={`mailto:${BUSINESS_INFO.email}`} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.email}
          </a>{" "}
          or{" "}
          <a href={BUSINESS_INFO.phoneHref} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.phone}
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
        <h2 className="text-base font-bold text-[var(--text-primary)]">1. Membership Passes (Non-Refundable)</h2>
        <p>
          All monthly and recurring meal membership passes purchased on{" "}
          <strong>{BUSINESS_INFO.tradeName}</strong> are <strong>strictly non-refundable and non-transferable once activated</strong>.
          Please verify the mess outlet, meal category (Veg / Non-Veg / Combo), and token count
          before completing payment.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">2. Single-Meal Advance Bookings</h2>
        <p>
          Because partner messes prepare fresh kitchen rations based on confirmed advance orders,
          single-meal bookings cannot be cancelled or refunded after payment confirmation or once the
          daily booking cut-off deadline passes. Unredeemed tokens expire automatically after the
          booked meal window.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">3. Failed or Duplicate Payment Debits</h2>
        <p>
          If funds are debited from your bank/UPI account during a failed, declined, or timed-out
          checkout where your meal ticket or membership pass was <strong>not activated</strong>, the
          debited amount is automatically refunded to your original payment source within{" "}
          <strong>5–7 working days</strong> as per banking and NPCI timelines.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-base font-bold text-[var(--text-primary)]">4. Payment Support</h2>
        <p>
          If a transaction debited without ticket activation or you notice a duplicate charge, write
          to{" "}
          <a href={`mailto:${BUSINESS_INFO.email}`} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.email}
          </a>{" "}
          or call{" "}
          <a href={BUSINESS_INFO.phoneHref} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.phone}
          </a>{" "}
          with your Transaction ID / UTR within 24 hours.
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
            Legal &amp; Trade Name
          </span>
          <p className="font-bold text-[var(--text-primary)]">{BUSINESS_INFO.tradeName}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Proprietor: {BUSINESS_INFO.proprietor}
          </p>
          <p className="text-[11px] font-mono text-[var(--text-muted)]">
            Udyam Reg: {BUSINESS_INFO.udyamNumber}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Customer Support Email &amp; Phone
          </span>
          <p className="font-bold text-[var(--brand-primary)]">
            <a href={`mailto:${BUSINESS_INFO.email}`} className="hover:underline">
              {BUSINESS_INFO.email}
            </a>
          </p>
          <p className="font-bold text-[var(--text-primary)]">
            <a href={BUSINESS_INFO.phoneHref} className="hover:underline">
              {BUSINESS_INFO.phone}
            </a>
          </p>
          <p className="text-xs text-[var(--text-secondary)]">{BUSINESS_INFO.hours}</p>
        </div>

        <div className="sm:col-span-2 p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Registered Business Address
          </span>
          <p className="font-semibold text-[var(--text-primary)]">{BUSINESS_INFO.address}</p>
          <p className="text-xs text-[var(--text-muted)]">Website: {BUSINESS_INFO.website}</p>
        </div>
      </div>

      <section className="space-y-1.5 pt-2">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Order, Pass, or Payment Query?</h2>
        <p>
          Please include your <strong>Token / Order Code</strong> (e.g., <code>MESSTA-XXXX</code>) or
          PhonePe Transaction ID when reaching out via{" "}
          <a href={`mailto:${BUSINESS_INFO.email}`} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.email}
          </a>{" "}
          or{" "}
          <a href={BUSINESS_INFO.phoneHref} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.phone}
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}

export function AboutPage() {
  return (
    <LegalShell badge="Our Story & Mission" title="About MESSTA" updatedOn="December 2026">
      <section className="space-y-2">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Reimagining Campus Mess Dining</h2>
        <p>
          <strong>{BUSINESS_INFO.tradeName}</strong> ({" "}
          <span className="font-medium">{BUSINESS_INFO.website}</span>) is a digital campus dining
          web portal built to connect college students with verified local messes and homestyle
          canteens. From discovering daily thali menus to managing flexible meal passes and QR counter
          tokens, MESSTA replaces paper coupons, manual registers, and long queues with one fast,
          transparent digital experience.
        </p>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1.5">
          <span className="text-lg">🍱</span>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Live Daily Menus</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Check Veg, Non-Veg, and Egg thali menus published directly by partner messes before you
            walk in.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1.5">
          <span className="text-lg">📱</span>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Digital Passes &amp; QR</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Book monthly token passes or single meals online in INR (₹) and redeem with secure,
            single-use QR codes.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1.5">
          <span className="text-lg">🥗</span>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Zero Food Wastage</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Advance dining slot bookings give mess kitchens accurate daily headcounts so food stays
            fresh and waste stays low.
          </p>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-[var(--text-primary)]">Built for Both Students &amp; Mess Partners</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
              For Students
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Transparent pricing, instant slot availability, live meal pass tracking, and fast QR
              redemption — even when picking up a parcel for an unwell friend.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
              For Mess Owners
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              5-second daily thali publishing, anti-fraud QR counter verification, subscriber pass
              management, and clear day-by-day earnings &amp; settlements.
            </p>
          </div>
        </div>
      </section>

      <section className="p-4 rounded-2xl bg-[var(--bg-muted)] border border-[var(--border-subtle)] space-y-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Platform Operator &amp; Registration
        </span>
        <p className="text-xs text-[var(--text-primary)] font-semibold">
          {BUSINESS_INFO.tradeName} • Sole Proprietorship by {BUSINESS_INFO.proprietor}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Udyam Registration: <span className="font-mono">{BUSINESS_INFO.udyamNumber}</span>
        </p>
        <p className="text-xs text-[var(--text-secondary)]">{BUSINESS_INFO.address}</p>
        <p className="text-xs text-[var(--text-muted)] pt-1">
          Questions or partner onboarding? Email{" "}
          <a href={`mailto:${BUSINESS_INFO.email}`} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.email}
          </a>{" "}
          or call{" "}
          <a href={BUSINESS_INFO.phoneHref} className="text-[var(--brand-primary)] font-semibold underline">
            {BUSINESS_INFO.phone}
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
}
