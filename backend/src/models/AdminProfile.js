const mongoose = require("mongoose");

const adminProfileSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "superadmin_config",
      unique: true,
      index: true,
    },
    adminName: {
      type: String,
      default: "Sachin Singh",
      trim: true,
    },
    businessName: {
      type: String,
      default: "Messta Digital Food Escrow",
      trim: true,
    },
    email: {
      type: String,
      default: "admin@messta.in",
      trim: true,
    },
    phone: {
      type: String,
      default: "+91 98765 43210",
      trim: true,
    },

    // ── 1. CENTRAL PAYMENT ACCOUNT (QR & Phone displayed to students for payment) ──
    centralUpiPhone: {
      type: String,
      default: "9876543210",
      trim: true,
    },
    centralUpiId: {
      type: String,
      default: "messta.central@hdfcbank",
      trim: true,
    },
    centralQrImageUrl: {
      type: String,
      default: "", // If empty, frontend dynamically creates live UPI QR using upiId & amount
    },
    centralBankName: {
      type: String,
      default: "HDFC Business Bank",
    },
    centralAccountNumber: {
      type: String,
      default: "50200089218201",
    },
    centralIfsc: {
      type: String,
      default: "HDFC0001029",
    },

    // ── 2. ADMIN'S PERSONAL BANK ACCOUNT (Where daily commission profit is transferred) ──
    commissionBankName: {
      type: String,
      default: "State Bank of India",
    },
    commissionAccountHolder: {
      type: String,
      default: "Sachin Singh",
    },
    commissionAccountNumber: {
      type: String,
      default: "389201928312",
    },
    commissionIfsc: {
      type: String,
      default: "SBIN0004521",
    },
    commissionUpiId: {
      type: String,
      default: "sachin.singh@sbi",
    },

    // ── 3. COMMISSION CONFIGURATION ──
    // Zero-Waste Membership Pass Rule: +11.5% student markup (10% Messta commission + ~1.5% PG buffer), 100% base rate to mess
    membershipFlatFee: {
      type: Number,
      default: 0,
    },
    membershipTokenRate: {
      type: Number,
      default: 11.5, // 11.5% added on top of original membership cost for student checkout
    },
    // Advance Per-Plate Rule: (Plate Price x 0.05) i.e. 5%
    perPlateRatePct: {
      type: Number,
      default: 5.0, // 5.0% of advance plate price
    },
    commissionPerPlate: {
      type: Number,
      default: 5.0, // % representation
    },
    commissionMembershipPct: {
      type: Number,
      default: 10.0, // 10% Messta commission on original membership plan cost
    },

    autoEodSettlementEnabled: {
      type: Boolean,
      default: true,
    },
    lastEodSettlementDate: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AdminProfile", adminProfileSchema);
