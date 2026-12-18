const Razorpay = require("razorpay");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Order = require("../models/order");
const Mess = require("../models/mess");
const MessPlan = require("../models/MessPlan");
const Subscription = require("../models/Subscription");
const Staff = require("../models/Staff");
const QrScanAudit = require("../models/qrScanAudit");
const { deductRecipeStockFromInventory } = require("./inventorycontroller");
const { creditPartnerWallet } = require("./walletcontroller");
const { evaluateCutOff, getNowIST, formatDate, getTomorrowIST } = require("../utils/bookingCutoff");
const {
  signQrPayload,
  verifyQrSignature,
  validateMealTimeSlotWindow,
  normalizeShiftKey,
} = require("../utils/qrSecurity");

// Helper to record staff meal redemption metrics
const recordStaffMealRedemption = async (staffId) => {
  if (!staffId || !mongoose.Types.ObjectId.isValid(staffId)) return;
  try {
    await Staff.findByIdAndUpdate(staffId, {
      $inc: { mealsServedCount: 1, todayMealsServed: 1 },
      lastActiveAt: new Date(),
    });
  } catch {
    // Non-blocking
  }
};

// Initialize Razorpay instance with dev fallback
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "rzp_secret_placeholder",
});

// Helper to generate a 4-character uppercase token (e.g., MESSTA-7A8B)
const generateToken = () => {
  const chars = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `MESSTA-${chars}`;
};

// Helper: validate max 1-day advance booking
const isValidBookingDate = (dateString) => {
  const targetDate = new Date(dateString);
  targetDate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return (
    targetDate.getTime() === today.getTime() ||
    targetDate.getTime() === tomorrow.getTime()
  );
};

// Anti-Fraud UTR validation algorithm
const validateUtrFormat = (utr) => {
  if (!utr || typeof utr !== "string") {
    return { valid: false, reason: "12-digit UPI Reference Number (UTR) is required." };
  }
  const clean = utr.trim();
  // Standard Indian Banking UPI Ref / UTR is exactly 12 numeric digits
  if (!/^\d{12}$/.test(clean)) {
    return { valid: false, reason: "Invalid UTR format. Bank reference number must be exactly 12 numeric digits (e.g. 428901928312)." };
  }
  // Anti-fraud: reject common fake or dummy sequential patterns
  const dummyPatterns = [
    "000000000000",
    "111111111111",
    "222222222222",
    "333333333333",
    "444444444444",
    "555555555555",
    "666666666666",
    "777777777777",
    "888888888888",
    "999999999999",
    "123456789012",
    "012345678901",
    "123412341234",
    "987654321098",
  ];
  if (dummyPatterns.includes(clean)) {
    return { valid: false, reason: "Invalid or dummy UTR detected. Please enter the authentic 12-digit reference number from your UPI payment app (GPay / PhonePe / Paytm)." };
  }
  return { valid: true, cleanUtr: clean };
};

// @desc    Initiate a Razorpay payment order and reserve a preliminary order record
// @route   POST /api/orders/create-payment
exports.createPaymentOrder = async (req, res) => {
  try {
    const { messId, mealType, bookingDate, userId, userEmail, userName } = req.body;

    const mess = await Mess.findById(messId);
    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess listing not found.",
      });
    }

    // Strict Advance Slot Booking & Cut-Off Validation
    const cutOffEval = evaluateCutOff(mealType, bookingDate, mess.advanceBookingConfig);
    if (!cutOffEval.allowed) {
      return res.status(400).json({
        success: false,
        message: cutOffEval.reason,
        cutOffStatus: cutOffEval,
      });
    }

    const slotType = mealType === "lunch" ? "lunch" : "dinner";
    const available = mess.availableSlots?.[slotType] ?? 10;
    if (available <= 0) {
      return res.status(400).json({
        success: false,
        message: `Sorry, ${mealType} slots are completely sold out for this mess today.`,
      });
    }

    const isNonVegOrder = String(req.body.thaliCategory || "").toLowerCase().includes("non-veg");
    let price = Number(req.body.thaliPrice);
    if (!price || price <= 0) {
      const allPlans = await MessPlan.find({ messId: mess._id });
      if (allPlans.length > 0) {
        const lowestUnitCost = Math.min(
          ...allPlans.map((p) => Number(p.price) / (Number(p.totalTokens) || 60))
        );
        price = Math.round(lowestUnitCost * 1.30);
      } else {
        price = isNonVegOrder ? 75 : (mess.pricePerMeal || 65);
      }
    }
    const options = {
      amount: price * 100, // amount in paise
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
    };

    let razorpayOrder;
    try {
      razorpayOrder = await razorpay.orders.create(options);
    } catch {
      // Mock fallback for local dev when real API keys are not active
      razorpayOrder = {
        id: `order_mock_${Date.now()}`,
        amount: options.amount,
        currency: "INR",
      };
    }

    const uniqueToken = generateToken();

    const preliminaryOrder = new Order({
      messId: mess._id,
      messName: mess.name,
      userId,
      userEmail,
      userName: userName || userEmail.split("@")[0],
      mealType,
      bookingDate,
      amount: price,
      razorpayOrderId: razorpayOrder.id,
      token: uniqueToken,
      paymentStatus: "pending",
      tokenStatus: "locked",
    });

    const savedOrder = await preliminaryOrder.save();

    return res.status(201).json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      dbOrderId: savedOrder._id,
      token: uniqueToken,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error initiating payment order.",
      error: error.message,
    });
  }
};

// @desc    Verify payment signature and finalize slot reservation (Hybrid: Gateway vs UPI QR Verification)
// @route   POST /api/orders/verify-payment
exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, dbOrderId, utrNumber, paymentMethod } = req.body;

    const order = await Order.findById(dbOrderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Reservation order not found.",
      });
    }

    // 1. GATEWAY PAYMENT VERIFICATION (Razorpay PG)
    if (razorpay_signature && razorpay_signature !== "upi_qr_verified") {
      const secret = process.env.RAZORPAY_KEY_SECRET || "rzp_secret_placeholder";
      const hmac = crypto.createHmac("sha256", secret);
      hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
      const expectedSignature = hmac.digest("hex");

      const isDevFallback = !process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET === "rzp_secret_placeholder";
      const isValidSignature = isDevFallback || expectedSignature === razorpay_signature;

      if (!isValidSignature) {
        order.paymentStatus = "failed";
        order.tokenStatus = "cancelled";
        await order.save();
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed. Untrusted payment payload.",
        });
      }

      // Valid Gateway Payment -> Instantly Activate!
      order.paymentStatus = "paid";
      order.tokenStatus = "active";
      order.paymentMethod = "razorpay";
      order.razorpayPaymentId = razorpay_payment_id;
      order.verifiedAt = new Date();
      order.verifiedBy = "Razorpay Gateway (Auto)";
      await order.save();

      // Decrement available slots
      const slotKey = order.mealType === "lunch" ? "availableSlots.lunch" : "availableSlots.dinner";
      await Mess.findByIdAndUpdate(order.messId, { $inc: { [slotKey]: -1 } });

      // Escrow ledger credit
      try {
        const commAmt = Math.round(Number(order.amount) * 0.05 * 100) / 100;
        await creditPartnerWallet({
          messId: order.messId,
          grossAmount: order.amount,
          platePrice: order.amount,
          commissionType: "per_plate",
          source: "per_plate_booking",
          title: `${order.userName || "Student"} - ${order.mealType?.toUpperCase() || "Meal"} Plate`,
          description: `Student paid ₹${order.amount} via Razorpay Gateway. Messta commission: ₹${commAmt} (5% platform fee). Credited ₹${order.amount - commAmt} (95%) to mess income.`,
          studentName: order.userName || order.userEmail || "Student",
          orderId: order.token || `ORD_${order._id.toString().slice(-6)}`,
          paymentMethod: "razorpay",
        });
      } catch (wErr) {
        console.warn("Wallet split notice during order verification:", wErr.message);
      }

      return res.status(200).json({
        success: true,
        verified: true,
        tokenStatus: "active",
        message: "Payment captured successfully via Gateway! Meal token is active.",
        order,
      });
    }

    // 2. DIRECT UPI QR CODE SCAN / UTR VERIFICATION
    const submittedUtr = utrNumber || (razorpay_payment_id && razorpay_payment_id.startsWith("upi_") ? razorpay_payment_id.replace("upi_", "") : "");
    const utrCheck = validateUtrFormat(submittedUtr);
    if (!utrCheck.valid) {
      return res.status(400).json({
        success: false,
        message: utrCheck.reason,
      });
    }

    // Anti-replay / Duplicate check across all orders
    const duplicateOrder = await Order.findOne({
      utrNumber: utrCheck.cleanUtr,
      paymentStatus: { $in: ["paid", "pending_verification"] },
      _id: { $ne: order._id },
    });

    if (duplicateOrder) {
      return res.status(400).json({
        success: false,
        message: `This UPI reference number (UTR: ${utrCheck.cleanUtr}) has already been used on ${duplicateOrder.bookingDate || "a previous order"}. Duplicate submissions are blocked by the fraud prevention system.`,
      });
    }

    // Lock token and transition to pending_verification for mess owner review
    order.paymentStatus = "pending_verification";
    order.tokenStatus = "locked";
    order.paymentMethod = "upi_qr";
    order.utrNumber = utrCheck.cleanUtr;
    order.razorpayPaymentId = `upi_${utrCheck.cleanUtr}`;
    await order.save();

    return res.status(200).json({
      success: true,
      pendingVerification: true,
      tokenStatus: "locked",
      message: "UPI reference submitted! Token locked awaiting mess counter verification.",
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during payment verification.",
      error: error.message,
    });
  }
};

// @desc    Get order history for a student/customer
// @route   GET /api/orders/user/:userId
exports.getUserOrders = async (req, res) => {
  try {
    const { userId } = req.params;
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error fetching user orders.",
      error: error.message,
    });
  }
};

// @desc    Counter Scanner: Dual Token Lookup (checks single-meal orders AND student subscriptions)
// @route   GET /api/orders/token/:token
exports.verifyToken = async (req, res) => {
  try {
    const rawToken = req.params.token.toUpperCase().trim();

    // 1. First, search in standard single-meal orders
    const order = await Order.findOne({ token: rawToken });
    if (order) {
      return res.status(200).json({
        success: true,
        type: "order",
        data: {
          token: order.token,
          tokenStatus: order.tokenStatus,
          paymentStatus: order.paymentStatus,
          customerName: order.userName,
          customerEmail: order.userEmail,
          mealType: order.mealType,
          bookingDate: order.bookingDate,
          amount: order.amount,
          messId: order.messId,
          messName: order.messName,
          utrNumber: order.utrNumber,
          paymentMethod: order.paymentMethod,
          rejectionReason: order.rejectionReason,
        },
      });
    }

    // 2. Next, search in student membership daily redemptions
    const subscription = await Subscription.findOne({
      $or: [
        { "dailyRedemptions.tokenCode": rawToken },
        { passCode: rawToken },
      ],
    }).populate("messId");

    if (subscription) {
      const redemption = subscription.dailyRedemptions.find(
        (r) => r.tokenCode === rawToken
      );

      return res.status(200).json({
        success: true,
        type: "subscription",
        data: {
          token: rawToken,
          tokenStatus: redemption ? redemption.status : subscription.status,
          paymentStatus: "paid",
          customerName: subscription.userName,
          customerEmail: subscription.userEmail,
          customerPhone: subscription.userPhone,
          mealType: redemption ? redemption.mealType : "membership_pass",
          bookingDate: redemption ? redemption.date : new Date().toISOString().split("T")[0],
          planName: subscription.planName,
          category: subscription.category,
          frequency: subscription.frequency,
          remainingTokens: subscription.remainingTokens,
          totalTokens: subscription.totalTokens,
          subscriptionId: subscription._id,
          messId: subscription.messId?._id || subscription.messId,
          messName: subscription.messId?.name || "Messta Outlet",
        },
      });
    }

    return res.status(404).json({
      success: false,
      message: `Token code '${rawToken}' not found in active orders or student memberships.`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during token verification.",
      error: error.message,
    });
  }
};

const logQrAudit = async (entry) => {
  try {
    if (!entry?.messId || !mongoose.Types.ObjectId.isValid(entry.messId)) return;
    await QrScanAudit.create({
      messId: entry.messId,
      actualTokenMessId:
        entry.actualTokenMessId && mongoose.Types.ObjectId.isValid(entry.actualTokenMessId)
          ? entry.actualTokenMessId
          : null,
      token: String(entry.token || "UNKNOWN").toUpperCase().slice(0, 64),
      tokenType: entry.tokenType || "unknown",
      studentName: entry.studentName || "",
      thaliName: entry.thaliName || "",
      thaliCategory: entry.thaliCategory || "",
      outcome: entry.outcome,
      reason: entry.reason || "",
      source: entry.source === "manual_code" ? "manual_code" : "qr_camera",
      overrideUsed: Boolean(entry.overrideUsed),
      staffId: entry.staffId && mongoose.Types.ObjectId.isValid(entry.staffId) ? entry.staffId : null,
      staffName: entry.staffName || "Counter Desk",
    });
  } catch {
    // Audit logging is non-blocking
  }
};

const formatPhoneLast4 = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
};

const authorizeMessScanner = async ({ scannerMessId, ownerEmail, ownerUid, isSuperAdmin }) => {
  if (!scannerMessId || !mongoose.Types.ObjectId.isValid(scannerMessId)) {
    return {
      ok: false,
      status: 400,
      message: "Counter mess ID (scannerMessId) is required to verify or redeem tokens.",
    };
  }

  const mess = await Mess.findById(scannerMessId);
  if (!mess) {
    return { ok: false, status: 404, message: "Selected counter mess outlet not found." };
  }

  if (isSuperAdmin === true) {
    return { ok: true, mess };
  }

  const isDefaultDemoMess = !mess.ownerEmail || mess.ownerEmail === "owner@messta.com";
  if (isDefaultDemoMess) {
    return { ok: true, mess };
  }

  const cleanEmail = String(ownerEmail || "").toLowerCase().trim();
  const cleanUid = String(ownerUid || "").trim();
  const managerEmails = (mess.allowedManagerEmails || []).map((e) => String(e).toLowerCase().trim());

  const isAuthorizedOwner =
    (cleanEmail && (mess.ownerEmail === cleanEmail || managerEmails.includes(cleanEmail))) ||
    (cleanUid && mess.ownerId && String(mess.ownerId) === cleanUid);

  if (!isAuthorizedOwner) {
    return {
      ok: false,
      status: 403,
      message: "Unauthorized counter device: You do not have permission to scan for this mess outlet.",
    };
  }

  return { ok: true, mess };
};

const formatServedTimestamp = (dateVal) => {
  if (!dateVal) return "";
  try {
    return new Date(dateVal).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "";
  }
};

const resolveTokenRecord = async (rawToken) => {
  const order = await Order.findOne({ token: rawToken });
  const subscription = await Subscription.findOne({
    $or: [{ "dailyRedemptions.tokenCode": rawToken }, { passCode: rawToken }],
  }).populate("messId");

  return { order, subscription };
};

const buildEnrichedCounterData = ({
  rawToken,
  order,
  subscription,
  redemption,
  messDoc,
  validWindowLabel,
  canOverrideSlot = false,
  reasonCode = "",
  source = "qr_camera",
}) => {
  const isMembership = Boolean(subscription || order?.bookingType === "membership_token");
  const thaliCatRaw =
    order?.thaliCategory ||
    redemption?.thaliCategory ||
    (subscription?.category === "non_veg" ? "Non-Veg" : "Veg");
  const resolvedThaliName =
    order?.thaliName ||
    redemption?.thaliName ||
    (subscription ? `${subscription.planName} Thali` : "Standard Daily Thali");

  return {
    token: rawToken,
    tokenStatus: order
      ? order.tokenStatus
      : redemption
        ? redemption.status
        : subscription?.status || "active",
    paymentStatus: order ? order.paymentStatus : "paid",
    customerName: order?.userName || subscription?.userName || "Student Diner",
    customerEmail: order?.userEmail || subscription?.userEmail || "",
    phoneLast4: formatPhoneLast4(order?.userPhone || subscription?.userPhone),
    thaliName: resolvedThaliName,
    thaliCategory: thaliCatRaw,
    mealType: order?.mealType || redemption?.mealType || "Daily Pass",
    timeSlot: order?.timeSlot || redemption?.timeSlot || "",
    validWindowLabel: validWindowLabel || order?.timeSlot || redemption?.timeSlot || "Active Meal Hours",
    bookingDate: order?.bookingDate || redemption?.date || formatDate(getNowIST()),
    amount: order?.amount ?? 0,
    messId: order?.messId || messDoc?._id || subscription?.messId?._id || subscription?.messId || "",
    messName: order?.messName || messDoc?.name || subscription?.messId?.name || "Messta Partner Mess",
    utrNumber: order?.utrNumber || null,
    paymentMethod: order?.paymentMethod || "token_pass",
    rejectionReason: order?.rejectionReason || null,
    planName: subscription?.planName || null,
    category: subscription?.category || null,
    frequency: subscription?.frequency || null,
    remainingTokens: subscription?.remainingTokens ?? null,
    totalTokens: subscription?.totalTokens ?? null,
    subscriptionId: subscription?._id || null,
    redeemedAt: order?.redeemedAt || redemption?.servedAt || null,
    scannedByStaffName: order?.scannedByStaffName || redemption?.scannedByStaffName || null,
    scannedShift: order?.scannedShift || null,
    canOverrideSlot,
    reasonCode,
    source,
    isMembership,
  };
};

// Shared 7-Gate Counter Verification & Atomic Redemption Engine
const verifyAndProcessCounterToken = async ({
  rawToken,
  scannerMess,
  autoRedeem = false,
  allowSlotOverride = false,
  source = "qr_camera",
  staffId = null,
  staffName = "Counter Desk",
  shift = "General Shift",
  payloadMealType = "",
}) => {
  const todayStr = formatDate(getNowIST());
  const { order, subscription } = await resolveTokenRecord(rawToken);

  // Token not found
  if (!order && !subscription) {
    await logQrAudit({
      messId: scannerMess._id,
      token: rawToken,
      outcome: "blocked_not_found",
      reason: "Token code not found in orders or memberships.",
      source,
      staffId,
      staffName,
    });
    return {
      status: 404,
      body: {
        success: false,
        reasonCode: "not_found",
        message: `Token '${rawToken}' not found in active bookings or student memberships.`,
      },
    };
  }

  // Decide authoritative primary record (Order handles both direct orders & synchronized membership slot orders)
  if (order) {
    const tokenMessId = String(order.messId);
    const scannerMessIdStr = String(scannerMess._id);

    // GATE 4: Mess Ownership Validation BEFORE any mutation!
    if (tokenMessId !== scannerMessIdStr) {
      await logQrAudit({
        messId: scannerMess._id,
        actualTokenMessId: order.messId,
        token: rawToken,
        tokenType: order.bookingType === "membership_token" ? "membership" : "per_plate",
        studentName: order.userName,
        thaliName: order.thaliName,
        thaliCategory: order.thaliCategory,
        outcome: "blocked_wrong_mess",
        reason: `Token belongs to ${order.messName || "another mess"}, scanned at ${scannerMess.name}.`,
        source,
        staffId,
        staffName,
      });

      return {
        status: 403,
        body: {
          success: false,
          reasonCode: "wrong_mess",
          message: `WRONG OUTLET: This QR belongs to "${order.messName || "another mess"}", NOT "${scannerMess.name}". Token was NOT consumed.`,
          tokenType: order.bookingType === "membership_token" ? "membership" : "per_plate",
        },
      };
    }

    const tokenTypeLabel = order.bookingType === "membership_token" ? "membership" : "per_plate";
    const linkedRedemption = subscription?.dailyRedemptions?.find((r) => r.tokenCode === rawToken);

    // GATE 6A: Already Redeemed check (returns exact audit details)
    if (order.tokenStatus === "redeemed") {
      const servedTimeStr = formatServedTimestamp(order.redeemedAt);
      const servedBy = order.scannedByStaffName || "Counter Desk";
      await logQrAudit({
        messId: scannerMess._id,
        actualTokenMessId: order.messId,
        token: rawToken,
        tokenType: tokenTypeLabel,
        studentName: order.userName,
        thaliName: order.thaliName,
        thaliCategory: order.thaliCategory,
        outcome: "blocked_already_redeemed",
        reason: `Already redeemed${servedTimeStr ? ` at ${servedTimeStr}` : ""} by ${servedBy}.`,
        source,
        staffId,
        staffName,
      });

      return {
        status: 409,
        body: {
          success: false,
          reasonCode: "already_redeemed",
          tokenType: tokenTypeLabel,
          message: `ALREADY REDEEMED: Served${servedTimeStr ? ` today at ${servedTimeStr}` : ""} by ${servedBy}. Do NOT serve again.`,
          data: buildEnrichedCounterData({
            rawToken,
            order,
            subscription,
            redemption: linkedRedemption,
            messDoc: scannerMess,
            reasonCode: "already_redeemed",
            source,
          }),
        },
      };
    }

    // GATE 6B: Cancelled / Rejected check
    if (order.tokenStatus === "cancelled" || order.paymentStatus === "failed") {
      await logQrAudit({
        messId: scannerMess._id,
        token: rawToken,
        tokenType: tokenTypeLabel,
        studentName: order.userName,
        thaliName: order.thaliName,
        outcome: "blocked_unpaid",
        reason: "Order cancelled or payment failed.",
        source,
        staffId,
        staffName,
      });
      return {
        status: 400,
        body: {
          success: false,
          reasonCode: "cancelled",
          tokenType: tokenTypeLabel,
          message: "CANCELLED: This reservation was cancelled or payment failed. Do NOT serve meal.",
          data: buildEnrichedCounterData({
            rawToken,
            order,
            subscription,
            redemption: linkedRedemption,
            messDoc: scannerMess,
            reasonCode: "cancelled",
            source,
          }),
        },
      };
    }

    // GATE 5: Date & Meal Time-Slot Window Validation
    const slotEval = validateMealTimeSlotWindow({
      mess: scannerMess,
      bookingDate: order.bookingDate,
      mealType: order.mealType,
      timeSlot: order.timeSlot,
      allowSlotOverride,
    });

    if (!slotEval.valid) {
      await logQrAudit({
        messId: scannerMess._id,
        actualTokenMessId: order.messId,
        token: rawToken,
        tokenType: tokenTypeLabel,
        studentName: order.userName,
        thaliName: order.thaliName,
        thaliCategory: order.thaliCategory,
        outcome: slotEval.reasonCode.startsWith("wrong_date") ? "blocked_wrong_date" : "blocked_wrong_slot",
        reason: slotEval.message,
        source,
        staffId,
        staffName,
      });

      return {
        status: 400,
        body: {
          success: false,
          reasonCode: slotEval.reasonCode,
          canOverrideSlot: Boolean(slotEval.canOverrideSlot),
          validWindowLabel: slotEval.validWindowLabel,
          tokenType: tokenTypeLabel,
          message: slotEval.message,
          data: buildEnrichedCounterData({
            rawToken,
            order,
            subscription,
            redemption: linkedRedemption,
            messDoc: scannerMess,
            validWindowLabel: slotEval.validWindowLabel,
            canOverrideSlot: Boolean(slotEval.canOverrideSlot),
            reasonCode: slotEval.reasonCode,
            source,
          }),
        },
      };
    }

    // GATE 6C: Locked / Pending UPI Verification
    const isLocked = order.tokenStatus === "locked" || order.paymentStatus === "pending_verification" || order.paymentStatus !== "paid";
    if (isLocked) {
      if (autoRedeem) {
        await logQrAudit({
          messId: scannerMess._id,
          token: rawToken,
          tokenType: tokenTypeLabel,
          studentName: order.userName,
          thaliName: order.thaliName,
          outcome: "blocked_unpaid",
          reason: `Payment pending (${order.paymentStatus}).`,
          source,
          staffId,
          staffName,
        });
        return {
          status: 400,
          body: {
            success: false,
            reasonCode: "payment_pending",
            tokenType: tokenTypeLabel,
            message: `PAYMENT PENDING: Token is locked (UTR: ${order.utrNumber || "N/A"}). Approve UPI payment on Counter Desk first.`,
            data: buildEnrichedCounterData({
              rawToken,
              order,
              subscription,
              redemption: linkedRedemption,
              messDoc: scannerMess,
              validWindowLabel: slotEval.validWindowLabel,
              source,
            }),
          },
        };
      }

      // Preview mode returns enriched card with Approve & Unlock button
      return {
        status: 200,
        body: {
          success: true,
          redeemed: false,
          tokenType: tokenTypeLabel,
          message: "Token locked: UPI payment pending counter staff verification.",
          data: buildEnrichedCounterData({
            rawToken,
            order,
            subscription,
            redemption: linkedRedemption,
            messDoc: scannerMess,
            validWindowLabel: slotEval.validWindowLabel,
            source,
          }),
        },
      };
    }

    // Preview-only verified response
    if (!autoRedeem) {
      await logQrAudit({
        messId: scannerMess._id,
        actualTokenMessId: order.messId,
        token: rawToken,
        tokenType: tokenTypeLabel,
        studentName: order.userName,
        thaliName: order.thaliName,
        thaliCategory: order.thaliCategory,
        outcome: "verified_preview",
        reason: slotEval.overrideApplied ? "Preview verified with slot override." : "Valid ticket verified.",
        source,
        overrideUsed: Boolean(slotEval.overrideApplied),
        staffId,
        staffName,
      });

      return {
        status: 200,
        body: {
          success: true,
          redeemed: false,
          tokenType: tokenTypeLabel,
          message: slotEval.overrideApplied
            ? "Ticket verified (Late/Shift Override applied)."
            : "Meal ticket verified & valid for current window.",
          data: buildEnrichedCounterData({
            rawToken,
            order,
            subscription,
            redemption: linkedRedemption,
            messDoc: scannerMess,
            validWindowLabel: slotEval.validWindowLabel,
            source,
          }),
        },
      };
    }

    // GATE 7: ATOMIC Single-Use Lock (defeats 2-device concurrent scan race conditions)
    const redeemedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        messId: scannerMess._id,
        tokenStatus: { $in: ["active", "paid"] },
        paymentStatus: "paid",
      },
      {
        $set: {
          tokenStatus: "redeemed",
          redeemedAt: new Date(),
          ...(staffId && mongoose.Types.ObjectId.isValid(staffId) ? { scannedByStaffId: staffId } : {}),
          scannedByStaffName: staffName || "Counter Desk",
          scannedShift: shift || "General Shift",
        },
      },
      { new: true }
    );

    if (!redeemedOrder) {
      await logQrAudit({
        messId: scannerMess._id,
        token: rawToken,
        tokenType: tokenTypeLabel,
        studentName: order.userName,
        thaliName: order.thaliName,
        outcome: "blocked_already_redeemed",
        reason: "Concurrent scan lost atomic lock (already redeemed).",
        source,
        staffId,
        staffName,
      });
      return {
        status: 409,
        body: {
          success: false,
          reasonCode: "already_redeemed",
          message: `ALREADY REDEEMED: Ticket ${rawToken} was just redeemed at another counter!`,
        },
      };
    }

    // Sync companion Subscription slot if applicable
    if (subscription || order.bookingType === "membership_token") {
      try {
        await Subscription.updateOne(
          { "dailyRedemptions.tokenCode": rawToken },
          {
            $set: {
              "dailyRedemptions.$.status": "served",
              "dailyRedemptions.$.servedAt": new Date(),
              "dailyRedemptions.$.scannedByStaffName": staffName || "Counter Desk",
            },
          }
        );
      } catch {
        // Non-blocking
      }
    }

    recordStaffMealRedemption(staffId);
    deductRecipeStockFromInventory({
      messId: redeemedOrder.messId,
      thaliName: redeemedOrder.thaliName,
      orderId: redeemedOrder._id,
      studentName: redeemedOrder.userName,
    });

    await logQrAudit({
      messId: scannerMess._id,
      actualTokenMessId: redeemedOrder.messId,
      token: rawToken,
      tokenType: tokenTypeLabel,
      studentName: redeemedOrder.userName,
      thaliName: redeemedOrder.thaliName,
      thaliCategory: redeemedOrder.thaliCategory,
      outcome: "redeemed",
      reason: slotEval.overrideApplied ? "Meal served with owner slot override." : "Meal verified & served.",
      source,
      overrideUsed: Boolean(slotEval.overrideApplied),
      staffId,
      staffName,
    });

    return {
      status: 200,
      body: {
        success: true,
        redeemed: true,
        tokenType: tokenTypeLabel,
        message: `${redeemedOrder.thaliName || "Meal"} (${redeemedOrder.thaliCategory || "Veg"}) served to ${redeemedOrder.userName}!`,
        data: buildEnrichedCounterData({
          rawToken,
          order: redeemedOrder,
          subscription,
          redemption: linkedRedemption,
          messDoc: scannerMess,
          validWindowLabel: slotEval.validWindowLabel,
          source,
        }),
      },
    };
  }

  // ── 2. SUBSCRIPTION-ONLY PATH (passCode or legacy slot without companion Order) ──
  const subMessDoc = subscription.messId?._id ? subscription.messId : null;
  const subMessIdStr = String(subMessDoc?._id || subscription.messId);
  const scannerMessIdStr = String(scannerMess._id);

  // GATE 4: Cross-Mess Check BEFORE any write
  if (subMessIdStr !== scannerMessIdStr) {
    await logQrAudit({
      messId: scannerMess._id,
      actualTokenMessId: subMessIdStr,
      token: rawToken,
      tokenType: "membership",
      studentName: subscription.userName,
      thaliName: subscription.planName,
      outcome: "blocked_wrong_mess",
      reason: `Membership pass belongs to ${subMessDoc?.name || "another mess"}, scanned at ${scannerMess.name}.`,
      source,
      staffId,
      staffName,
    });

    return {
      status: 403,
      body: {
        success: false,
        reasonCode: "wrong_mess",
        tokenType: "membership",
        message: `WRONG OUTLET: This pass belongs to "${subMessDoc?.name || "another mess"}", NOT "${scannerMess.name}". Pass was NOT charged.`,
      },
    };
  }

  let targetRedemption = (subscription.dailyRedemptions || []).find((r) => r.tokenCode === rawToken);

  // If raw passCode was scanned, find today's pending advance reservation matching current shift
  if (!targetRedemption) {
    const todayPending = (subscription.dailyRedemptions || []).filter(
      (r) => r.date === todayStr && r.status === "pending"
    );
    if (todayPending.length > 0) {
      targetRedemption =
        todayPending.find((r) =>
          validateMealTimeSlotWindow({
            mess: scannerMess,
            bookingDate: r.date,
            mealType: r.mealType,
            timeSlot: r.timeSlot,
          }).valid
        ) || todayPending[0];
    }
  }

  if (targetRedemption) {
    if (targetRedemption.status === "served") {
      const servedTimeStr = formatServedTimestamp(targetRedemption.servedAt);
      const servedBy = targetRedemption.scannedByStaffName || "Counter Desk";
      await logQrAudit({
        messId: scannerMess._id,
        token: targetRedemption.tokenCode,
        tokenType: "membership",
        studentName: subscription.userName,
        thaliName: targetRedemption.thaliName,
        outcome: "blocked_already_redeemed",
        reason: `Membership slot already served at ${servedTimeStr || "earlier"}.`,
        source,
        staffId,
        staffName,
      });
      return {
        status: 409,
        body: {
          success: false,
          reasonCode: "already_redeemed",
          tokenType: "membership",
          message: `ALREADY SERVED: Membership slot ${targetRedemption.tokenCode} was already served${servedTimeStr ? ` at ${servedTimeStr}` : ""} by ${servedBy}.`,
          data: buildEnrichedCounterData({
            rawToken: targetRedemption.tokenCode,
            subscription,
            redemption: targetRedemption,
            messDoc: scannerMess,
            reasonCode: "already_redeemed",
            source,
          }),
        },
      };
    }

    const slotEval = validateMealTimeSlotWindow({
      mess: scannerMess,
      bookingDate: targetRedemption.date,
      mealType: targetRedemption.mealType,
      timeSlot: targetRedemption.timeSlot,
      allowSlotOverride,
    });

    if (!slotEval.valid) {
      await logQrAudit({
        messId: scannerMess._id,
        token: targetRedemption.tokenCode,
        tokenType: "membership",
        studentName: subscription.userName,
        thaliName: targetRedemption.thaliName,
        outcome: slotEval.reasonCode.startsWith("wrong_date") ? "blocked_wrong_date" : "blocked_wrong_slot",
        reason: slotEval.message,
        source,
        staffId,
        staffName,
      });
      return {
        status: 400,
        body: {
          success: false,
          reasonCode: slotEval.reasonCode,
          canOverrideSlot: Boolean(slotEval.canOverrideSlot),
          validWindowLabel: slotEval.validWindowLabel,
          tokenType: "membership",
          message: slotEval.message,
          data: buildEnrichedCounterData({
            rawToken: targetRedemption.tokenCode,
            subscription,
            redemption: targetRedemption,
            messDoc: scannerMess,
            validWindowLabel: slotEval.validWindowLabel,
            canOverrideSlot: Boolean(slotEval.canOverrideSlot),
            reasonCode: slotEval.reasonCode,
            source,
          }),
        },
      };
    }

    if (!autoRedeem) {
      await logQrAudit({
        messId: scannerMess._id,
        token: targetRedemption.tokenCode,
        tokenType: "membership",
        studentName: subscription.userName,
        thaliName: targetRedemption.thaliName,
        outcome: "verified_preview",
        reason: "Membership reservation verified.",
        source,
        overrideUsed: Boolean(slotEval.overrideApplied),
        staffId,
        staffName,
      });
      return {
        status: 200,
        body: {
          success: true,
          redeemed: false,
          tokenType: "membership",
          message: "Student membership slot verified.",
          data: buildEnrichedCounterData({
            rawToken: targetRedemption.tokenCode,
            subscription,
            redemption: targetRedemption,
            messDoc: scannerMess,
            validWindowLabel: slotEval.validWindowLabel,
            source,
          }),
        },
      };
    }

    // GATE 7: Atomic slot redemption
    const updatedSub = await Subscription.findOneAndUpdate(
      {
        _id: subscription._id,
        messId: scannerMess._id,
        dailyRedemptions: { $elemMatch: { tokenCode: targetRedemption.tokenCode, status: "pending" } },
      },
      {
        $set: {
          "dailyRedemptions.$.status": "served",
          "dailyRedemptions.$.servedAt": new Date(),
          "dailyRedemptions.$.scannedByStaffName": staffName || "Counter Desk",
        },
      },
      { new: true }
    );

    if (!updatedSub) {
      return {
        status: 409,
        body: {
          success: false,
          reasonCode: "already_redeemed",
          message: `ALREADY SERVED: Membership slot ${targetRedemption.tokenCode} was just redeemed!`,
        },
      };
    }

    try {
      await Order.updateOne(
        { token: targetRedemption.tokenCode, messId: scannerMess._id },
        {
          $set: {
            tokenStatus: "redeemed",
            redeemedAt: new Date(),
            scannedByStaffName: staffName || "Counter Desk",
          },
        }
      );
    } catch {
      // Non-blocking
    }

    recordStaffMealRedemption(staffId);
    deductRecipeStockFromInventory({
      messId: scannerMess._id,
      thaliName: targetRedemption.thaliName || subscription.planName,
      subscriptionId: subscription._id,
      studentName: subscription.userName,
    });

    await logQrAudit({
      messId: scannerMess._id,
      token: targetRedemption.tokenCode,
      tokenType: "membership",
      studentName: subscription.userName,
      thaliName: targetRedemption.thaliName,
      thaliCategory: targetRedemption.thaliCategory,
      outcome: "redeemed",
      reason: "Membership reservation served.",
      source,
      overrideUsed: Boolean(slotEval.overrideApplied),
      staffId,
      staffName,
    });

    return {
      status: 200,
      body: {
        success: true,
        redeemed: true,
        tokenType: "membership",
        message: `Membership meal served to ${subscription.userName}! Tokens left: ${updatedSub.remainingTokens}.`,
        data: buildEnrichedCounterData({
          rawToken: targetRedemption.tokenCode,
          subscription: updatedSub,
          redemption: { ...targetRedemption.toObject?.() || targetRedemption, status: "served", servedAt: new Date() },
          messDoc: scannerMess,
          validWindowLabel: slotEval.validWindowLabel,
          source,
        }),
      },
    };
  }

  // Direct PassCode scan with NO advance reservation for today
  const isAdvanceOnly = scannerMess.advanceBookingConfig?.isAdvanceOnly !== false;
  if (isAdvanceOnly) {
    await logQrAudit({
      messId: scannerMess._id,
      token: rawToken,
      tokenType: "membership",
      studentName: subscription.userName,
      thaliName: subscription.planName,
      outcome: "blocked_wrong_slot",
      reason: `No advance slot locked for today (${todayStr}).`,
      source,
      staffId,
      staffName,
    });
    return {
      status: 400,
      body: {
        success: false,
        reasonCode: "no_advance_slot",
        tokenType: "membership",
        message: `No advance meal slot locked for today (${todayStr})! Under Advance Slot Booking rules, passholders must lock their meal slot 1 day prior.`,
        data: buildEnrichedCounterData({
          rawToken,
          subscription,
          messDoc: scannerMess,
          source,
        }),
      },
    };
  }

  // Walk-in fallback when Advance-Only is disabled: enforce max 1 pass scan per shift per day
  const currentShiftGuess = normalizeShiftKey(payloadMealType) !== "any"
    ? normalizeShiftKey(payloadMealType)
    : getNowIST().getHours() < 16
      ? "lunch"
      : "dinner";

  const alreadyServedThisShift = (subscription.dailyRedemptions || []).find(
    (r) => r.date === todayStr && r.status === "served" && normalizeShiftKey(r.mealType) === currentShiftGuess
  );

  if (alreadyServedThisShift) {
    await logQrAudit({
      messId: scannerMess._id,
      token: rawToken,
      tokenType: "membership",
      studentName: subscription.userName,
      thaliName: subscription.planName,
      outcome: "blocked_already_redeemed",
      reason: `Pass already used in ${currentShiftGuess} shift today.`,
      source,
      staffId,
      staffName,
    });
    return {
      status: 409,
      body: {
        success: false,
        reasonCode: "already_redeemed",
        tokenType: "membership",
        message: `ALREADY SERVED THIS SHIFT: ${subscription.userName} already redeemed their ${currentShiftGuess.toUpperCase()} meal today.`,
      },
    };
  }

  if (subscription.remainingTokens <= 0) {
    return {
      status: 400,
      body: {
        success: false,
        reasonCode: "exhausted",
        tokenType: "membership",
        message: "Student membership tokens exhausted! Ask student to renew.",
      },
    };
  }

  if (!autoRedeem) {
    return {
      status: 200,
      body: {
        success: true,
        redeemed: false,
        tokenType: "membership",
        message: "Student membership pass verified.",
        data: buildEnrichedCounterData({
          rawToken,
          subscription,
          messDoc: scannerMess,
          source,
        }),
      },
    };
  }

  const walkInTokenCode = `${rawToken}-${todayStr}-${currentShiftGuess.toUpperCase()}`;
  const updatedPass = await Subscription.findOneAndUpdate(
    {
      _id: subscription._id,
      messId: scannerMess._id,
      remainingTokens: { $gt: 0 },
    },
    {
      $inc: { remainingTokens: -1 },
      $push: {
        dailyRedemptions: {
          tokenCode: walkInTokenCode,
          date: todayStr,
          mealType: currentShiftGuess,
          thaliName: `${subscription.planName} Thali`,
          thaliCategory: subscription.category === "non_veg" ? "Non-Veg" : "Veg",
          status: "served",
          redeemedAt: new Date(),
          servedAt: new Date(),
          scannedByStaffName: staffName || "Counter Desk",
        },
      },
    },
    { new: true }
  );

  if (!updatedPass) {
    return {
      status: 400,
      body: { success: false, message: "Tokens exhausted or pass unavailable." },
    };
  }

  if (updatedPass.remainingTokens === 0) {
    await Subscription.updateOne({ _id: updatedPass._id }, { $set: { status: "exhausted", isCommunityMember: false } });
    updatedPass.status = "exhausted";
  }

  recordStaffMealRedemption(staffId);
  deductRecipeStockFromInventory({
    messId: scannerMess._id,
    thaliName: subscription.planName,
    subscriptionId: subscription._id,
    studentName: subscription.userName,
  });

  await logQrAudit({
    messId: scannerMess._id,
    token: walkInTokenCode,
    tokenType: "membership",
    studentName: subscription.userName,
    thaliName: subscription.planName,
    outcome: "redeemed",
    reason: "Walk-in pass redemption served.",
    source,
    staffId,
    staffName,
  });

  return {
    status: 200,
    body: {
      success: true,
      redeemed: true,
      tokenType: "membership",
      message: `Membership meal served! Tokens remaining: ${updatedPass.remainingTokens}`,
      data: buildEnrichedCounterData({
        rawToken,
        subscription: updatedPass,
        messDoc: scannerMess,
        source,
      }),
    },
  };
};

// @desc    Generate HMAC-SHA256 Signed Short-Lived Dynamic QR Payload for Student Modal
// @route   POST /api/orders/qr-signature
exports.generateSignedQr = async (req, res) => {
  try {
    const { token, passCode, orderId, subscriptionId } = req.body || {};
    const rawToken = String(token || passCode || "").toUpperCase().trim();

    if (!rawToken && !orderId && !subscriptionId) {
      return res.status(400).json({ success: false, message: "Token or booking ID is required." });
    }

    let order = null;
    if (orderId && mongoose.Types.ObjectId.isValid(orderId)) {
      order = await Order.findById(orderId);
    }
    if (!order && rawToken) {
      order = await Order.findOne({ token: rawToken });
    }

    let subscription = null;
    if (subscriptionId && mongoose.Types.ObjectId.isValid(subscriptionId)) {
      subscription = await Subscription.findById(subscriptionId).populate("messId");
    }
    if (!subscription && rawToken) {
      subscription = await Subscription.findOne({
        $or: [{ "dailyRedemptions.tokenCode": rawToken }, { passCode: rawToken }],
      }).populate("messId");
    }

    if (!order && !subscription) {
      return res.status(404).json({ success: false, message: "Active ticket or membership not found." });
    }

    if (order) {
      const mess = await Mess.findById(order.messId);
      const slotEval = validateMealTimeSlotWindow({
        mess,
        bookingDate: order.bookingDate,
        mealType: order.mealType,
        timeSlot: order.timeSlot,
      });

      const signed = signQrPayload({
        token: order.token,
        tokenType: order.bookingType === "membership_token" ? "membership" : "per_plate",
        messId: order.messId,
        userId: order.userId,
        mealType: order.mealType,
        bookingDate: order.bookingDate,
        timeSlot: order.timeSlot,
      });

      return res.status(200).json({
        success: true,
        payload: signed,
        meta: {
          thaliName: order.thaliName || "Standard Daily Thali",
          thaliCategory: order.thaliCategory || "Veg",
          timeSlot: order.timeSlot || "",
          validWindowLabel: slotEval.validWindowLabel,
          isCurrentlyInWindow: slotEval.valid,
          windowStatusMessage: slotEval.valid ? "Valid for active meal window" : slotEval.message,
          bookingDate: order.bookingDate,
          tokenStatus: order.tokenStatus,
          paymentStatus: order.paymentStatus,
          phoneLast4: formatPhoneLast4(order.userPhone),
          messName: order.messName,
        },
      });
    }

    const effectiveToken = rawToken || subscription.passCode;
    const redemption = (subscription.dailyRedemptions || []).find((r) => r.tokenCode === effectiveToken);
    const messDoc = subscription.messId?._id ? subscription.messId : await Mess.findById(subscription.messId);
    const bookingDate = redemption?.date || formatDate(getNowIST());
    const mealType = redemption?.mealType || "Membership Pass";
    const timeSlot = redemption?.timeSlot || "";

    const slotEval = validateMealTimeSlotWindow({
      mess: messDoc,
      bookingDate,
      mealType,
      timeSlot,
    });

    const signed = signQrPayload({
      token: effectiveToken,
      tokenType: "membership",
      messId: messDoc?._id || subscription.messId,
      userId: subscription.userId,
      mealType,
      bookingDate,
      timeSlot,
    });

    return res.status(200).json({
      success: true,
      payload: signed,
      meta: {
        thaliName: redemption?.thaliName || `${subscription.planName} Thali`,
        thaliCategory: redemption?.thaliCategory || (subscription.category === "non_veg" ? "Non-Veg" : "Veg"),
        timeSlot,
        validWindowLabel: slotEval.validWindowLabel,
        isCurrentlyInWindow: slotEval.valid,
        windowStatusMessage: slotEval.valid ? "Valid for active meal window" : slotEval.message,
        bookingDate,
        tokenStatus: redemption?.status || subscription.status,
        paymentStatus: "paid",
        phoneLast4: formatPhoneLast4(subscription.userPhone),
        messName: messDoc?.name || "Messta Partner Mess",
        remainingTokens: subscription.remainingTokens,
        totalTokens: subscription.totalTokens,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error signing dynamic QR payload.",
      error: error.message,
    });
  }
};

// @desc    Get Recent QR Security & Counter Scan Audit Logs for a Mess
// @route   GET /api/orders/scan-audit/:messId
exports.getQrScanAudit = async (req, res) => {
  try {
    const { messId } = req.params;
    if (!messId || !mongoose.Types.ObjectId.isValid(messId)) {
      return res.status(400).json({ success: false, message: "Valid messId is required." });
    }

    const logs = await QrScanAudit.find({ messId }).sort({ createdAt: -1 }).limit(25);
    const blockedCount = logs.filter((l) => String(l.outcome).startsWith("blocked_")).length;

    return res.status(200).json({
      success: true,
      blockedCount,
      data: logs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch QR audit logs.",
      error: error.message,
    });
  }
};

// @desc    Counter Scanner: Redeem/Mark Meal as Served (7-Gate Protected)
// @route   PUT /api/orders/token/:token/redeem
exports.redeemToken = async (req, res) => {
  try {
    const rawToken = String(req.params.token || "").toUpperCase().trim();
    const {
      scannerMessId,
      ownerEmail,
      ownerUid,
      isSuperAdmin,
      allowSlotOverride,
      source,
      staffId,
      staffName,
      shift,
    } = req.body || {};

    const authCheck = await authorizeMessScanner({
      scannerMessId,
      ownerEmail,
      ownerUid,
      isSuperAdmin,
    });
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ success: false, message: authCheck.message });
    }

    const result = await verifyAndProcessCounterToken({
      rawToken,
      scannerMess: authCheck.mess,
      autoRedeem: true,
      allowSlotOverride: Boolean(allowSlotOverride),
      source: source || "manual_code",
      staffId,
      staffName,
      shift,
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error redeeming meal token.",
      error: error.message,
    });
  }
};

// @desc    Get all orders belonging to a mess outlet (for live orders queue)
// @route   GET /api/orders/mess/:messId
exports.getMessOrders = async (req, res) => {
  try {
    const { messId } = req.params;
    let query = {};

    if (messId && messId !== "all" && mongoose.Types.ObjectId.isValid(messId)) {
      query = { messId };
    }

    const orders = await Order.find(query).sort({ createdAt: -1 }).limit(50);

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error fetching mess orders queue.",
      error: error.message,
    });
  }
};

// @desc    Intelligent Dual QR Scanner: 7-Gate Protected Verification & Optional Atomic Auto-Redeem
// @route   POST /api/orders/scan-qr
exports.scanQrCode = async (req, res) => {
  try {
    const {
      qrPayload,
      autoRedeem,
      allowSlotOverride,
      scannerMessId,
      ownerEmail,
      ownerUid,
      isSuperAdmin,
      source,
      staffId,
      staffName,
      shift,
    } = req.body || {};

    if (!qrPayload) {
      return res.status(400).json({
        success: false,
        message: "No QR code payload provided.",
      });
    }

    // GATE 1: Verify counter scanner authority & mess identity
    const authCheck = await authorizeMessScanner({
      scannerMessId,
      ownerEmail,
      ownerUid,
      isSuperAdmin,
    });
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        success: false,
        message: authCheck.message,
      });
    }
    const scannerMess = authCheck.mess;

    let rawToken = "";
    let payloadObj = null;

    if (typeof qrPayload === "object") {
      payloadObj = qrPayload;
      rawToken = qrPayload.token || qrPayload.passCode || qrPayload.tokenCode || "";
    } else {
      const trimmed = String(qrPayload).trim();
      if (trimmed.startsWith("{")) {
        try {
          payloadObj = JSON.parse(trimmed);
          rawToken = payloadObj.token || payloadObj.passCode || payloadObj.tokenCode || "";
        } catch {
          return res.status(400).json({
            success: false,
            reasonCode: "invalid_qr",
            message: "Malformed QR code payload. Ask student to refresh their Messta app.",
          });
        }
      } else {
        rawToken = trimmed;
      }
    }

    rawToken = String(rawToken).toUpperCase().trim();
    if (!rawToken) {
      return res.status(400).json({
        success: false,
        message: "Could not extract a valid token from QR data.",
      });
    }

    const effectiveSource = source || (payloadObj ? "qr_camera" : "manual_code");

    // GATES 2 & 3: If a structured QR payload was scanned by camera, enforce HMAC-SHA256 & freshness!
    if (payloadObj) {
      const sigCheck = verifyQrSignature(payloadObj);
      if (!sigCheck.valid) {
        const auditOutcome =
          sigCheck.reasonCode === "expired_qr" ? "blocked_expired_qr" : "blocked_fake_signature";
        await logQrAudit({
          messId: scannerMess._id,
          token: rawToken,
          tokenType: payloadObj.tokenType === "membership" ? "membership" : "per_plate",
          outcome: auditOutcome,
          reason: sigCheck.message,
          source: effectiveSource,
          staffId,
          staffName,
        });
        return res.status(400).json({
          success: false,
          reasonCode: sigCheck.reasonCode,
          message: sigCheck.message,
        });
      }

      // Cross-check QR embedded messId early before even touching DB if it obviously belongs elsewhere
      if (payloadObj.messId && String(payloadObj.messId) !== String(scannerMess._id)) {
        // Still look up mess name if helpful, without mutating token
        const targetMess = mongoose.Types.ObjectId.isValid(payloadObj.messId)
          ? await Mess.findById(payloadObj.messId).select("name")
          : null;
        await logQrAudit({
          messId: scannerMess._id,
          actualTokenMessId: targetMess?._id || null,
          token: rawToken,
          tokenType: payloadObj.tokenType === "membership" ? "membership" : "per_plate",
          outcome: "blocked_wrong_mess",
          reason: `QR embedded messId belongs to ${targetMess?.name || "another mess"}.`,
          source: effectiveSource,
          staffId,
          staffName,
        });
        return res.status(403).json({
          success: false,
          reasonCode: "wrong_mess",
          message: `WRONG OUTLET: This QR belongs to "${targetMess?.name || "another mess"}", NOT "${scannerMess.name}". Token was NOT consumed.`,
        });
      }
    }

    // GATES 4, 5, 6, 7: DB lookup, Mess check, Meal Slot Time check, Payment & Atomic Single-Use Lock
    const result = await verifyAndProcessCounterToken({
      rawToken,
      scannerMess,
      autoRedeem: Boolean(autoRedeem),
      allowSlotOverride: Boolean(allowSlotOverride),
      source: effectiveSource,
      staffId,
      staffName,
      shift,
      payloadMealType: payloadObj?.mealType || "",
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during QR code scan.",
      error: error.message,
    });
  }
};

// @desc    Smart Decision Engine: Evaluates token match vs cross-category direct payment
// @route   POST /api/orders/smart-book
// @access  Public / Student
exports.smartBook = async (req, res) => {
  try {
    const {
      messId,
      userId,
      userEmail,
      userName,
      mealPeriod, // "lunch" | "dinner"
      timeSlotId,
      timeWindow,
      thaliId,
      thaliName,
      thaliCategory,
      thaliPrice,
      bookingDate,
      actionChoice, // "auto" | "token" | "direct_payment"
    } = req.body;

    if (!messId || !userId || !mealPeriod) {
      return res.status(400).json({
        success: false,
        message: "Missing required booking details (messId, userId, mealPeriod).",
      });
    }

    const mess = await Mess.findById(messId);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess not found." });
    }

    const tomorrowStr = formatDate(getTomorrowIST());
    const dateToBook = bookingDate || tomorrowStr;

    // Strict Advance Slot Booking & Cut-Off Validation (Must be tomorrow & before cut-off deadline)
    const cutOffEval = evaluateCutOff(mealPeriod, dateToBook, mess.advanceBookingConfig);
    if (!cutOffEval.allowed) {
      return res.status(400).json({
        success: false,
        message: cutOffEval.reason,
        cutOffStatus: cutOffEval,
      });
    }

    // Check time slot capacity for any operational window (breakfast, lunch, dinner, snacks, etc.)
    const periodKey = (mealPeriod || "lunch").toLowerCase();
    let targetSlot = null;
    if (mess.timeSlots && mess.timeSlots[periodKey]) {
      targetSlot = mess.timeSlots[periodKey].find(
        (s) => s.id === timeSlotId || s.timeWindow === timeWindow
      );
    }

    if (targetSlot && targetSlot.bookedCount >= targetSlot.maxCapacity) {
      return res.status(400).json({
        success: false,
        message: `Time slot ${targetSlot.timeWindow} is fully booked (${targetSlot.maxCapacity} seats reached). Please choose an adjacent time interval!`,
      });
    }

    // Look for active student subscription for this mess
    const activeSub = await Subscription.findOne({
      userId,
      messId,
      status: "active",
      remainingTokens: { $gt: 0 },
    });

    // Check Thali eligibility mapping
    const thali = (mess.activeThalis || []).find(
      (t) => t.id === thaliId || String(t._id) === thaliId || t.name === thaliName
    );

    const thaliCat = (thaliCategory || thali?.category || "Veg").toLowerCase();
    const isNonVeg = thaliCat.includes("non-veg") || thaliCat.includes("non_veg");

    let price = Number(thaliPrice || thali?.sellingPrice);
    if (!price || price <= 0) {
      const allPlans = await MessPlan.find({ messId: mess._id });
      const eligibleTiers = (thali?.eligibleTiers || []).map((t) => String(t).toLowerCase());

      const includedPlans =
        thali?.allowMembershipRedemption !== false && allPlans.length > 0
          ? allPlans.filter((p) => {
              const pId = String(p._id).toLowerCase();
              const pName = (p.planName || "").toLowerCase();
              const pCat = (p.category || "veg").toLowerCase();
              if (eligibleTiers.includes(pId) || eligibleTiers.includes(pName)) return true;
              if (eligibleTiers.includes("all")) return true;
              if (pCat.includes("combo") && eligibleTiers.includes("combo")) return true;
              if (pCat.includes("veg") && (eligibleTiers.includes("veg") || eligibleTiers.includes("lite"))) return true;
              if (pCat.includes("non_veg") && eligibleTiers.includes("non_veg")) return true;
              return false;
            })
          : [];

      if (includedPlans.length > 0) {
        // Take the lowest per-token value among all plans for which that particular thali is there
        const lowestUnitCost = Math.min(
          ...includedPlans.map((p) => Number(p.price) / (Number(p.totalTokens) || 60))
        );
        price = Math.round(lowestUnitCost * 1.30);
      } else {
        // Thali is under NO membership plan:
        // Veg -> default ₹65 (within 65-70)
        // Non-Veg -> default ₹75 (within 70-78)
        price = isNonVeg ? 75 : 65;
      }
    }
    const category = (thaliCategory || thali?.category || "Veg").toLowerCase();
    const finalThaliName = thaliName || thali?.name || "Standard Thali";
    const slotWindow =
      timeWindow ||
      targetSlot?.timeWindow ||
      (periodKey === "lunch" ? "12:30 PM – 01:00 PM" : "08:00 PM – 08:30 PM");

    // Match algorithm:
    let isTokenMatch = false;
    let matchReason = "";

    if (activeSub && activeSub.remainingTokens > 0) {
      const subCat = (activeSub.category || "veg").toLowerCase();
      const eligibleTiers = (thali?.eligibleTiers || []).map((t) => t.toLowerCase());
      const subPlanId = activeSub.planId ? String(activeSub.planId).toLowerCase() : "";
      const subPlanName = (activeSub.planName || "").toLowerCase();

      // Check specific published plan match first (Crucial Link)
      const matchesSpecificPlan =
        (subPlanId && eligibleTiers.includes(subPlanId)) ||
        (subPlanName && eligibleTiers.includes(subPlanName)) ||
        eligibleTiers.some(
          (t) =>
            t === subPlanName ||
            t === subPlanId ||
            (subPlanName && t.length > 3 && (subPlanName.includes(t) || t.includes(subPlanName)))
        );

      if (matchesSpecificPlan) {
        isTokenMatch = true;
        matchReason = `Covered by published plan: ${activeSub.planName}`;
      }
      // 1. Combo covers all
      else if (subCat.includes("combo") || eligibleTiers.includes("combo")) {
        isTokenMatch = true;
        matchReason = "Covered by Combo Membership Pass";
      }
      // 2. Veg / Lite thalis covered by Veg or Lite subscriptions
      else if (
        (category === "veg" || category === "lite") &&
        (subCat.includes("veg") || subCat.includes("lite"))
      ) {
        isTokenMatch = true;
        matchReason = "Covered by Veg Membership Pass";
      }
      // 3. Non-veg thalis covered by Non-Veg subscriptions
      else if (category === "non-veg" && subCat.includes("non_veg")) {
        isTokenMatch = true;
        matchReason = "Covered by Non-Veg Membership Pass";
      }
      // 4. Check explicit tier tags
      else if (eligibleTiers.includes(subCat) || eligibleTiers.includes("all")) {
        isTokenMatch = true;
        matchReason = "Covered by Plan Tier Tag";
      }
    }

    // If user explicitly chose direct payment or there is a mismatch
    if (!isTokenMatch || actionChoice === "direct_payment") {
      let mismatchMsg = "Direct payment required.";
      if (activeSub && activeSub.remainingTokens > 0) {
        mismatchMsg = `Your active plan is ${activeSub.category.toUpperCase()} (${activeSub.planName}), which does not cover ${thaliCategory || "this"} Thali. Direct payment required.`;
      } else if (activeSub && activeSub.remainingTokens <= 0) {
        mismatchMsg = "Your membership tokens are exhausted. Please renew or pay directly.";
      } else {
        mismatchMsg = "No active membership pass enrolled for this outlet.";
      }

      // Initiate direct Razorpay payment flow
      const options = {
        amount: price * 100,
        currency: "INR",
        receipt: `rcpt_sb_${Date.now()}`,
      };

      let razorpayOrder;
      try {
        razorpayOrder = await razorpay.orders.create(options);
      } catch {
        razorpayOrder = {
          id: `order_mock_${Date.now()}`,
          amount: options.amount,
          currency: "INR",
        };
      }

      const uniqueToken = generateToken();

      const preliminaryOrder = new Order({
        messId: mess._id,
        messName: mess.name,
        userId,
        userEmail,
        userName: userName || userEmail.split("@")[0],
        mealType: periodKey,
        timeSlot: slotWindow,
        thaliName: finalThaliName,
        thaliCategory: thaliCategory || "Veg",
        bookingType: "direct_payment",
        bookingDate: dateToBook,
        amount: price,
        razorpayOrderId: razorpayOrder.id,
        token: uniqueToken,
        paymentStatus: "pending",
        tokenStatus: "locked",
      });

      const savedOrder = await preliminaryOrder.save();

      return res.status(200).json({
        success: true,
        bookingType: "direct_payment",
        mismatchReason: mismatchMsg,
        orderId: razorpayOrder.id,
        amount: price,
        currency: "INR",
        dbOrderId: savedOrder._id,
        token: uniqueToken,
        details: {
          messName: mess.name,
          mealPeriod: periodKey,
          timeSlot: slotWindow,
          thaliName: finalThaliName,
          thaliPrice: price,
          bookingDate: dateToBook,
        },
      });
    }

    // Scenario 1: Token Match! Decrement 1 token, update slot capacity, generate QR pass
    // Check duplicate reservation for this student on the same date and session
    const existingBooking = (activeSub.dailyRedemptions || []).find((r) => {
      const rPeriod = (r.mealType || "").toLowerCase();
      const matchPeriod =
        (periodKey.includes("lunch") && rPeriod.includes("lunch")) ||
        (periodKey.includes("dinner") && rPeriod.includes("dinner"));
      return r.date === dateToBook && matchPeriod && r.status !== "cancelled";
    });

    if (existingBooking) {
      return res.status(400).json({
        success: false,
        message: `You already have a confirmed advance reservation (${existingBooking.tokenCode}) for ${periodKey.toUpperCase()} on ${dateToBook}. Show your existing token at counter.`,
        tokenCode: existingBooking.tokenCode,
      });
    }

    activeSub.remainingTokens = Math.max(0, activeSub.remainingTokens - 1);
    const tokenCode = generateToken();

    activeSub.dailyRedemptions.push({
      tokenCode,
      date: dateToBook,
      mealType: `${periodKey.toUpperCase()} - ${finalThaliName}`,
      timeSlot: slotWindow,
      thaliName: finalThaliName,
      status: "pending",
      redeemedAt: new Date(),
    });

    if (activeSub.remainingTokens === 0) {
      activeSub.status = "exhausted";
      activeSub.isCommunityMember = false;
    }
    await activeSub.save();

    // Increment timeSlot booked count and decrement availableSlots
    if (targetSlot) {
      targetSlot.bookedCount = (targetSlot.bookedCount || 0) + 1;
    }
    if (mess.availableSlots && mess.availableSlots[periodKey] !== undefined) {
      mess.availableSlots[periodKey] = Math.max(0, mess.availableSlots[periodKey] - 1);
    }
    await mess.save();

    // Create companion confirmed Order record for unified queue and history
    const companionOrder = new Order({
      messId: mess._id,
      messName: mess.name,
      userId,
      userEmail,
      userName: userName || activeSub.userName,
      mealType: periodKey,
      timeSlot: slotWindow,
      thaliName: finalThaliName,
      thaliCategory: thaliCategory || "Veg",
      bookingType: "membership_token",
      bookingDate: dateToBook,
      amount: 0,
      razorpayOrderId: `TOKEN_PASS_${activeSub._id}`,
      token: tokenCode,
      paymentStatus: "paid",
      tokenStatus: "active",
    });
    const savedOrder = await companionOrder.save();

    return res.status(200).json({
      success: true,
      bookingType: "membership_token",
      message: `Token matched (${matchReason})! 1 token deducted from your active pass.`,
      token: tokenCode,
      subscription: activeSub,
      remainingTokens: activeSub.remainingTokens,
      order: savedOrder,
      details: {
        messName: mess.name,
        mealPeriod: periodKey,
        timeSlot: slotWindow,
        thaliName: finalThaliName,
        bookingDate: dateToBook,
        customerName: activeSub.userName,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error executing smart booking decision engine.",
      error: error.message,
    });
  }
};

// @desc    Mess Counter / Owner approves pending UPI payment and unlocks token
// @route   POST /api/orders/approve-upi
// @access  Private / Owner Counter
exports.approveUpiPayment = async (req, res) => {
  try {
    const { orderId, ownerName } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Order ID is required." });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    if (order.paymentStatus === "paid" && order.tokenStatus === "active") {
      return res.status(200).json({
        success: true,
        message: "Order has already been verified and token is active.",
        order,
      });
    }

    order.paymentStatus = "paid";
    order.tokenStatus = "active";
    order.verifiedAt = new Date();
    order.verifiedBy = ownerName || "Mess Counter Staff";
    order.rejectionReason = null;
    await order.save();

    // Safely decrement available slots for the mess
    const slotKey = order.mealType === "lunch" ? "availableSlots.lunch" : "availableSlots.dinner";
    await Mess.findByIdAndUpdate(order.messId, {
      $inc: { [slotKey]: -1 },
    });

    // Messta Virtual Escrow Ledger: credit mess wallet and split 5% plate platform cut
    try {
      const commAmt = Math.round(Number(order.amount) * 0.05 * 100) / 100;
      await creditPartnerWallet({
        messId: order.messId,
        grossAmount: order.amount,
        platePrice: order.amount,
        commissionType: "per_plate",
        source: "per_plate_booking",
        title: `${order.userName || "Student"} - ${order.mealType?.toUpperCase() || "Meal"} Plate`,
        description: `Student paid ₹${order.amount} via UPI QR (UTR: ${order.utrNumber || "N/A"}). Messta commission: ₹${commAmt} (5% platform fee). Credited ₹${order.amount - commAmt} (95%) to mess income. Verified by ${order.verifiedBy}.`,
        studentName: order.userName || order.userEmail || "Student",
        orderId: order.token || `ORD_${order._id.toString().slice(-6)}`,
        paymentMethod: "upi_qr",
      });
    } catch (wErr) {
      console.warn("Wallet split notice during order verification:", wErr.message);
    }

    return res.status(200).json({
      success: true,
      message: `UPI Payment verified! Token ${order.token} is now ACTIVE and unlocked.`,
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error approving UPI payment.",
      error: error.message,
    });
  }
};

// @desc    Mess Counter / Owner rejects unverified / fake UPI payment
// @route   POST /api/orders/reject-upi
// @access  Private / Owner Counter
exports.rejectUpiPayment = async (req, res) => {
  try {
    const { orderId, reason } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, message: "Order ID is required." });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    order.paymentStatus = "failed";
    order.tokenStatus = "cancelled";
    order.rejectionReason = reason || "Payment reference (UTR) not received in mess bank account / soundbox.";
    await order.save();

    return res.status(200).json({
      success: true,
      message: "Payment rejected. Token cancelled.",
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error rejecting UPI payment.",
      error: error.message,
    });
  }
};

// @desc    Get all orders pending UPI verification for a mess
// @route   GET /api/orders/pending-upi/:messId
// @access  Private / Owner Counter
exports.getPendingUpiOrders = async (req, res) => {
  try {
    const { messId } = req.params;
    let query = { paymentStatus: "pending_verification" };

    if (messId && messId !== "all" && mongoose.Types.ObjectId.isValid(messId)) {
      query.messId = messId;
    }

    const orders = await Order.find(query).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error fetching pending UPI orders.",
      error: error.message,
    });
  }
};

// @desc    Get live order status (for student modal polling)
// @route   GET /api/orders/:id/status
// @access  Public / Student
exports.getOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID." });
    }

    const order = await Order.findById(
      id,
      "paymentStatus tokenStatus token amount utrNumber rejectionReason bookingDate mealType thaliName messName"
    );
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error fetching order status.",
      error: error.message,
    });
  }
};