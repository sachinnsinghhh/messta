const mongoose = require("mongoose");

const qrScanAuditSchema = new mongoose.Schema(
  {
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      required: true,
      index: true,
    },
    actualTokenMessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      default: null,
    },
    token: {
      type: String,
      required: true,
      index: true,
    },
    tokenType: {
      type: String,
      enum: ["per_plate", "membership", "unknown"],
      default: "unknown",
    },
    studentName: {
      type: String,
      default: "",
    },
    thaliName: {
      type: String,
      default: "",
    },
    thaliCategory: {
      type: String,
      default: "",
    },
    outcome: {
      type: String,
      enum: [
        "verified_preview",
        "redeemed",
        "blocked_wrong_mess",
        "blocked_already_redeemed",
        "blocked_wrong_slot",
        "blocked_wrong_date",
        "blocked_fake_signature",
        "blocked_expired_qr",
        "blocked_unpaid",
        "blocked_not_found",
      ],
      required: true,
      index: true,
    },
    reason: {
      type: String,
      default: "",
    },
    source: {
      type: String,
      enum: ["qr_camera", "manual_code"],
      default: "qr_camera",
    },
    overrideUsed: {
      type: Boolean,
      default: false,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      default: null,
    },
    staffName: {
      type: String,
      default: "Counter Desk",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("QrScanAudit", qrScanAuditSchema);
