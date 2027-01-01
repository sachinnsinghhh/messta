const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    messId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      required: [true, "Mess ID is required"],
      index: true,
    },
    messName: {
      type: String,
      required: true,
    },
    userId: {
      type: String,
      required: [true, "User ID is required"],
      index: true,
    },
    userEmail: {
      type: String,
      required: true,
    },
    userPhone: {
      type: String,
      default: "",
      trim: true,
    },
    userName: {
      type: String,
      default: "Customer",
    },
    mealType: {
      type: String,
      required: true,
    },
    timeSlot: {
      type: String,
      default: "",
    },
    thaliName: {
      type: String,
      default: "Standard Thali",
    },
    thaliCategory: {
      type: String,
      default: "Veg",
    },
    bookingType: {
      type: String,
      enum: ["direct_payment", "membership_token"],
      default: "direct_payment",
      index: true,
    },
    bookingWindow: {
      type: String,
      enum: ["advance", "on_day"],
      default: "advance",
      index: true,
    },
    commissionRate: {
      type: Number,
      default: 5,
    },
    platformFeeAmount: {
      type: Number,
      default: 0,
    },
    messNetAmount: {
      type: Number,
      default: 0,
    },
    bookingDate: {
      type: String,
      required: [true, "Booking date is required"],
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    razorpayOrderId: {
      type: String,
      default: "DIRECT_OR_TOKEN",
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "pending_verification", "paid", "failed"],
      default: "pending",
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ["token_pass", "razorpay", "upi_qr", "cash", "phonepe_upi"],
      default: "token_pass",
    },
    utrNumber: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: String,
      default: null,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    tokenStatus: {
      type: String,
      enum: ["active", "locked", "redeemed", "expired", "cancelled"],
      default: "active",
      index: true,
    },
    redeemedAt: {
      type: Date,
      default: null,
    },
    scannedByStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      default: null,
    },
    scannedByStaffName: {
      type: String,
      default: null,
    },
    scannedShift: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);