const crypto = require("crypto");
const mongoose = require("mongoose");
const Order = require("../models/order");
const Subscription = require("../models/Subscription");
const Mess = require("../models/mess");
const MessPlan = require("../models/MessPlan");
const AdminProfile = require("../models/AdminProfile");
const { creditPartnerWallet } = require("./walletcontroller");
const { resolveAuthoritativeThaliPrice } = require("./ordercontroller");
const { sendInstantBookingPush } = require("./notificationController");
const {
  calculateMembershipPricing,
  deriveMembershipFromTotal,
} = require("../utils/membershipPricing");
const {
  evaluateBookingEligibility,
  formatDate,
  getTomorrowIST,
} = require("../utils/bookingCutoff");

// Helper to generate a 4-character pickup token (e.g., MESSTA-7A8B)
const generateToken = () => {
  const chars = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `MESSTA-${chars}`;
};

// Helper to get PhonePe PG Config
const getPhonePeConfig = () => {
  const env = (process.env.PHONEPE_ENV || "UAT").toUpperCase();
  const merchantId = process.env.PHONEPE_MERCHANT_ID || "PGTESTPAYUAT";
  const saltKey = process.env.PHONEPE_SALT_KEY || "099eb0cd-02cf-4e2a-8aca-3e6c6aff0399";
  const saltIndex = process.env.PHONEPE_SALT_INDEX || "1";

  const hostUrl =
    env === "PRODUCTION"
      ? "https://api.phonepe.com/apis/hermes"
      : "https://api-preprod.phonepe.com/apis/pg-sandbox";

  return {
    env,
    merchantId,
    saltKey,
    saltIndex,
    hostUrl,
  };
};

// Helper: Finalize payment success atomically (called by webhook or status check)
const finalizePaymentSuccess = async ({ merchantTransactionId, paymentId, utrNumber }) => {
  // 1. Check if it's a Per-Plate Order (atomic claim prevents double-credit on duplicate webhooks)
  const existingOrder = await Order.findOne({ razorpayOrderId: merchantTransactionId });

  if (existingOrder) {
    if (existingOrder.paymentStatus === "paid") {
      return { success: true, alreadyPaid: true, type: "per_plate", order: existingOrder };
    }

    const updatedOrder = await Order.findOneAndUpdate(
      { _id: existingOrder._id, paymentStatus: { $ne: "paid" } },
      {
        $set: {
          paymentStatus: "paid",
          tokenStatus: "active",
          paymentMethod: "phonepe_upi",
          razorpayPaymentId: paymentId || `PH_${merchantTransactionId}`,
          utrNumber: utrNumber || (paymentId ? String(paymentId).slice(-12) : null),
          verifiedAt: new Date(),
          verifiedBy: "PhonePe PG (Auto Webhook)",
        },
      },
      { new: true }
    );

    if (!updatedOrder) {
      return { success: true, alreadyPaid: true, type: "per_plate", order: existingOrder };
    }

    // Trigger instant lockscreen push notification to student
    sendInstantBookingPush({
      userId: updatedOrder.userId,
      messName: updatedOrder.messName,
      mealType: updatedOrder.mealType,
      token: updatedOrder.token,
    }).catch(() => {});

    // Atomically decrement available slots without going negative
    const slotKey = updatedOrder.mealType === "lunch" ? "availableSlots.lunch" : "availableSlots.dinner";
    await Mess.findOneAndUpdate(
      { _id: updatedOrder.messId, [slotKey]: { $gt: 0 } },
      { $inc: { [slotKey]: -1 } }
    ).catch(() => {});

    // Escrow ledger automatic split (95% Mess / 5% Messta for Advance, 94% Mess / 6% Messta for On-Day)
    try {
      const isOnDay = updatedOrder.bookingWindow === "on_day" || Number(updatedOrder.commissionRate) === 6;
      const commRatePct = isOnDay ? 6 : 5;
      const commAmt =
        Number(updatedOrder.platformFeeAmount) > 0
          ? Number(updatedOrder.platformFeeAmount)
          : Math.round(Number(updatedOrder.amount) * (commRatePct / 100) * 100) / 100;
      const messNetAmt = Math.round((Number(updatedOrder.amount) - commAmt) * 100) / 100;
      await creditPartnerWallet({
        messId: updatedOrder.messId,
        grossAmount: updatedOrder.amount,
        platePrice: updatedOrder.amount,
        commissionType: "per_plate",
        commissionRate: commRatePct,
        commissionAmount: commAmt,
        source: "per_plate_booking",
        title: `${updatedOrder.userName || "Student"} - ${updatedOrder.mealType?.toUpperCase() || "Meal"} Plate`,
        description: `Student paid ₹${updatedOrder.amount} via PhonePe UPI (${isOnDay ? "On-Day" : "Advance"}). Messta commission: ₹${commAmt} (${commRatePct}% platform fee). Credited ₹${messNetAmt} (${100 - commRatePct}%) to mess partner wallet.`,
        studentName: updatedOrder.userName || updatedOrder.userEmail || "Student",
        orderId: updatedOrder.token || `ORD_${updatedOrder._id.toString().slice(-6)}`,
        paymentMethod: "phonepe_upi",
      });
    } catch (wErr) {
      console.warn("Wallet split notice during PhonePe order confirmation:", wErr.message);
    }

    return { success: true, type: "per_plate", order: updatedOrder };
  }

  // 2. Check if it's a Membership Pass Subscription (atomic claim)
  const existingSub = await Subscription.findOne({
    $or: [
      { merchantTransactionId },
      { passCode: merchantTransactionId },
    ],
  });

  if (existingSub) {
    if (existingSub.paymentStatus === "paid" && existingSub.status === "active") {
      return { success: true, alreadyPaid: true, type: "membership_pass", subscription: existingSub };
    }

    const updatedSub = await Subscription.findOneAndUpdate(
      { _id: existingSub._id, paymentStatus: { $ne: "paid" } },
      { $set: { paymentStatus: "paid", status: "active" } },
      { new: true }
    );

    if (!updatedSub) {
      return { success: true, alreadyPaid: true, type: "membership_pass", subscription: existingSub };
    }

    // Trigger instant lockscreen push notification to student
    sendInstantBookingPush({
      userId: updatedSub.userId,
      messName: updatedSub.userName || "Your Mess",
      mealType: updatedSub.planName || "Monthly Pass",
      token: updatedSub.passCode,
    }).catch(() => {});

    // Escrow ledger automatic split (100% of Base Mess Plan to Mess Partner, 11.5% rounded up commission to Messta)
    try {
      let pricing;
      if (updatedSub.planId) {
        const planDoc = await MessPlan.findById(updatedSub.planId);
        if (planDoc?.price) {
          pricing = calculateMembershipPricing(planDoc.price);
        }
      }
      if (!pricing && updatedSub.amountPaid) {
        pricing = deriveMembershipFromTotal(updatedSub.amountPaid);
      }
      if (!pricing) {
        pricing = calculateMembershipPricing(1700);
      }

      const { basePrice: baseMessPrice, commission, totalPrice: totalCollected } = pricing;
      const passTokens = Number(updatedSub.totalTokens) || 30;

      await creditPartnerWallet({
        messId: updatedSub.messId,
        grossAmount: totalCollected,
        baseAmount: baseMessPrice,
        commissionAmount: commission,
        commissionType: "membership",
        source: "membership_pass",
        tokens: passTokens,
        title: `${updatedSub.userName || "Student"} - ${updatedSub.planName || "Monthly Pass"}`,
        description: `Student paid ₹${totalCollected} via PhonePe UPI (Base Mess Rate ₹${baseMessPrice} + 11.5% Messta commission ₹${commission}). Credited ₹${baseMessPrice} (100% of mess rate) to mess partner wallet.`,
        studentName: updatedSub.userName || updatedSub.userEmail || "Student",
        orderId: updatedSub.passCode,
        paymentMethod: "phonepe_upi",
      });
    } catch (wErr) {
      console.warn("Wallet split notice during PhonePe subscription confirmation:", wErr.message);
    }

    return { success: true, type: "membership_pass", subscription: updatedSub };
  }

  return { success: false, message: "Order or Subscription not found for transaction: " + merchantTransactionId };
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. INITIATE PHONEPE PAYMENT (DAILY THALI OR MEMBERSHIP PASS)
// ─────────────────────────────────────────────────────────────────────────────
exports.initiatePayment = async (req, res) => {
  try {
    const {
      bookingType = "per_plate", // "per_plate" | "membership_pass"
      messId,
      userId,
      userName,
      userEmail,
      userPhone,
      // For Per-Plate:
      mealType,
      timeSlot,
      thaliId,
      thaliName,
      thaliCategory,
      bookingDate,
      // For Membership Pass:
      planId,
    } = req.body;

    if (!messId || !userId) {
      return res.status(400).json({
        success: false,
        message: "Missing required booking details (messId, userId).",
      });
    }

    const mess = await Mess.findById(messId);
    if (!mess) {
      return res.status(404).json({ success: false, message: "Mess outlet not found." });
    }

    // Fetch Central Admin Profile for Central UPI details
    const adminProfile = await AdminProfile.findOne({ key: "superadmin_config" }).lean();
    const centralUpiId = adminProfile?.centralUpiId || "messta.central@hdfcbank";
    const centralBusinessName = adminProfile?.businessName || "Messta Food Services";

    // Generate unique merchant transaction ID
    const txnPrefix = bookingType === "membership_pass" ? "MT_PASS" : "MT_THALI";
    const merchantTransactionId = `${txnPrefix}_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    let createdRecord = null;
    let pickupToken = null;
    let payableAmount = 0;

    if (bookingType === "per_plate") {
      const effectiveDate = bookingDate || formatDate(getTomorrowIST());
      const effectiveMeal = (mealType || "lunch").toLowerCase();
      const eligibility = evaluateBookingEligibility(effectiveMeal, effectiveDate, mess);
      if (!eligibility.allowed) {
        return res.status(400).json({
          success: false,
          message: eligibility.reason,
        });
      }

      const isOnDay = Boolean(eligibility.isOnDay);
      const bookingWindow = isOnDay ? "on_day" : "advance";
      const commissionRate = isOnDay ? 6 : 5;

      if (isOnDay) {
        const maxOnDayPlates = Number(mess.onDayBookingConfig?.maxPlatesPerMeal ?? 15);
        if (maxOnDayPlates > 0) {
          const onDayBooked = await Order.countDocuments({
            messId: mess._id,
            bookingDate: effectiveDate,
            mealType: effectiveMeal,
            bookingWindow: "on_day",
            paymentStatus: "paid",
          });
          if (onDayBooked >= maxOnDayPlates) {
            return res.status(400).json({
              success: false,
              message: `On-day plates for ${effectiveMeal.toUpperCase()} (${effectiveDate}) are sold out (${maxOnDayPlates}/${maxOnDayPlates}).`,
            });
          }
        }
      }

      // Authoritative Server-Side Price Lookup (never trust client amount)
      const resolved = await resolveAuthoritativeThaliPrice({
        mess,
        thaliId,
        thaliName,
        thaliCategory,
        bookingWindow,
      });
      if (isOnDay && !resolved.onDayAllowedForThali) {
        return res.status(400).json({
          success: false,
          message: "This thali is currently not enabled for on-day spot booking.",
        });
      }
      payableAmount = resolved.price;
      const platformFeeAmount = Math.round(payableAmount * (commissionRate / 100) * 100) / 100;
      const messNetAmount = Math.round((payableAmount - platformFeeAmount) * 100) / 100;
      pickupToken = generateToken();

      const order = new Order({
        messId: mess._id,
        messName: mess.name,
        userId,
        userEmail: userEmail || "student@messta.in",
        userPhone: userPhone || "",
        userName: userName || (userEmail ? userEmail.split("@")[0] : "Student Diner"),
        mealType: effectiveMeal,
        timeSlot: timeSlot || "",
        thaliName: resolved.thali?.name || thaliName || "Standard Daily Thali",
        thaliCategory: resolved.thali?.category || thaliCategory || "Veg",
        bookingType: "direct_payment",
        bookingWindow,
        commissionRate,
        platformFeeAmount,
        messNetAmount,
        bookingDate: effectiveDate,
        amount: payableAmount,
        razorpayOrderId: merchantTransactionId, // Stored as gateway txn id
        token: pickupToken,
        paymentStatus: "pending",
        tokenStatus: "locked",
        paymentMethod: "phonepe_upi",
      });
      createdRecord = await order.save();
    } else {
      // Membership Pass — require valid planId belonging to this mess
      if (!planId || !mongoose.Types.ObjectId.isValid(planId)) {
        return res.status(400).json({
          success: false,
          message: "Valid membership planId is required for pass purchase.",
        });
      }
      const planDoc = await MessPlan.findOne({ _id: planId, messId: mess._id }).lean();
      if (!planDoc) {
        return res.status(404).json({
          success: false,
          message: "Selected membership plan was not found for this mess.",
        });
      }

      const existingActive = await Subscription.findOne({ userId, messId: mess._id, status: "active" }).lean();
      if (existingActive) {
        return res.status(400).json({
          success: false,
          message: "You already hold an active membership pass for this mess outlet.",
        });
      }

      const pricing = calculateMembershipPricing(planDoc.price);
      payableAmount = pricing.totalPrice;
      const passCode = `PASS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      pickupToken = passCode;

      const sub = new Subscription({
        userId,
        userName: userName || (userEmail ? userEmail.split("@")[0] : "Student Passholder"),
        userEmail: userEmail || "student@messta.in",
        userPhone: userPhone || "",
        messId: mess._id,
        planId: planDoc._id,
        planName: planDoc.planName,
        category: planDoc.category || "veg",
        frequency: planDoc.frequency || "2 meals / day",
        mealsPerDay: planDoc.mealsPerDay || 2,
        passCode,
        totalTokens: Number(planDoc.totalTokens) || 30,
        remainingTokens: Number(planDoc.totalTokens) || 30,
        status: "pending_payment",
        paymentStatus: "pending",
        amountPaid: payableAmount,
        basePlanPrice: pricing.basePrice,
        platformCommission: pricing.commission,
        merchantTransactionId,
        isCommunityMember: true,
        dailyRedemptions: [],
      });
      createdRecord = await sub.save();
    }

    const { env, merchantId, saltKey, saltIndex, hostUrl } = getPhonePeConfig();
    const amountInPaise = Math.round(payableAmount * 100);

    const frontendBase = process.env.FRONTEND_URL || "http://localhost:5173";
    const backendBase = process.env.BACKEND_URL || "http://localhost:5000";

    // 1-Tap Direct UPI Intent Deep Link (Opens GPay, PhonePe, Paytm directly on student's mobile!)
    const paymentNote = bookingType === "membership_pass" ? `Messta Pass ${pickupToken}` : `Messta Thali ${pickupToken}`;
    const directUpiIntentUrl = `upi://pay?pa=${encodeURIComponent(centralUpiId)}&pn=${encodeURIComponent(centralBusinessName)}&am=${payableAmount}&tr=${merchantTransactionId}&tn=${encodeURIComponent(paymentNote)}&cu=INR`;

    // Construct standard PhonePe PG Payload
    const phonePePayload = {
      merchantId,
      merchantTransactionId,
      merchantUserId: String(userId).replace(/[^a-zA-Z0-9]/g, "_").slice(0, 36) || "student_user",
      amount: amountInPaise,
      redirectUrl: `${frontendBase}/payment-status?txnId=${merchantTransactionId}`,
      redirectMode: "POST",
      callbackUrl: `${backendBase}/api/payment/phonepe/callback`,
      mobileNumber: String(userPhone || "9876543210").replace(/[^0-9]/g, "").slice(-10),
      paymentInstrument: {
        type: "PAY_PAGE",
      },
    };

    const base64Payload = Buffer.from(JSON.stringify(phonePePayload)).toString("base64");
    const stringToHash = base64Payload + "/pg/v1/pay" + saltKey;
    const sha256Hash = crypto.createHash("sha256").update(stringToHash).digest("hex");
    const xVerifyHeader = `${sha256Hash}###${saltIndex}`;

    let phonePeRedirectUrl = null;

    // Call PhonePe PG API if in UAT or PRODUCTION mode
    if (env !== "MOCK") {
      try {
        const response = await fetch(`${hostUrl}/pg/v1/pay`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-VERIFY": xVerifyHeader,
          },
          body: JSON.stringify({ request: base64Payload }),
        });

        const resJson = await response.json().catch(() => null);
        if (resJson && resJson.success && resJson.data?.instrumentResponse?.redirectInfo?.url) {
          phonePeRedirectUrl = resJson.data.instrumentResponse.redirectInfo.url;
        }
      } catch (apiErr) {
        console.warn("PhonePe PG API connection fallback:", apiErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      bookingType,
      merchantTransactionId,
      amount: payableAmount,
      token: pickupToken,
      upiIntentUrl: directUpiIntentUrl,
      paymentUrl: phonePeRedirectUrl || `${frontendBase}/payment-status?txnId=${merchantTransactionId}&mock=true`,
      centralUpiId,
      centralBusinessName,
      createdId: createdRecord._id,
      env,
      allowSimulation: env !== "PRODUCTION" && process.env.NODE_ENV !== "production",
    });
  } catch (error) {
    console.error("Error initiating PhonePe payment:", error);
    return res.status(500).json({ success: false, message: "Payment initiation error: " + error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. PHONEPE SERVER-TO-SERVER WEBHOOK CALLBACK (AUTOMATIC VERIFICATION)
// ─────────────────────────────────────────────────────────────────────────────
exports.handleCallback = async (req, res) => {
  try {
    const xVerify = req.headers["x-verify"];
    const { response: responseBase64 } = req.body;

    if (!responseBase64) {
      return res.status(400).json({ success: false, message: "Missing response payload" });
    }

    const { env, saltKey, saltIndex } = getPhonePeConfig();

    // Enforce SHA256 Checksum Signature strictly in Production
    if (env === "PRODUCTION") {
      if (!xVerify) {
        return res.status(401).json({ success: false, message: "Missing X-VERIFY checksum header." });
      }
      const stringToHash = responseBase64 + saltKey;
      const expectedHash = crypto.createHash("sha256").update(stringToHash).digest("hex");
      const expectedVerify = `${expectedHash}###${saltIndex}`;

      if (xVerify !== expectedVerify) {
        console.error("PhonePe callback signature verification failed!");
        return res.status(401).json({ success: false, message: "Invalid webhook signature." });
      }
    } else if (xVerify) {
      const stringToHash = responseBase64 + saltKey;
      const expectedHash = crypto.createHash("sha256").update(stringToHash).digest("hex");
      const expectedVerify = `${expectedHash}###${saltIndex}`;
      if (xVerify !== expectedVerify) {
        return res.status(401).json({ success: false, message: "Invalid sandbox webhook signature." });
      }
    }

    const decodedBuffer = Buffer.from(responseBase64, "base64");
    const decodedJson = JSON.parse(decodedBuffer.toString("utf8"));

    const code = decodedJson.code;
    const txnData = decodedJson.data || {};
    const merchantTransactionId = txnData.merchantTransactionId;
    const paymentId = txnData.transactionId;
    const utrNumber = txnData.paymentInstrument?.utr || null;

    if (code === "PAYMENT_SUCCESS") {
      const result = await finalizePaymentSuccess({
        merchantTransactionId,
        paymentId,
        utrNumber,
        provider: "phonepe",
      });

      return res.status(200).json({ success: true, message: "Payment processed successfully", result });
    } else {
      // Payment Failed or Pending
      const order = await Order.findOne({ razorpayOrderId: merchantTransactionId });
      if (order && order.paymentStatus === "pending") {
        order.paymentStatus = "failed";
        order.tokenStatus = "cancelled";
        await order.save();
      }

      return res.status(200).json({ success: false, message: "Payment not successful: " + code });
    }
  } catch (error) {
    console.error("Error processing PhonePe webhook:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. CHECK TRANSACTION STATUS (POLLING & USER REDIRECT)
// ─────────────────────────────────────────────────────────────────────────────
exports.checkPaymentStatus = async (req, res) => {
  try {
    const { txnId } = req.params;

    if (!txnId) {
      return res.status(400).json({ success: false, message: "Transaction ID required" });
    }

    // Check Order
    const order = await Order.findOne({ razorpayOrderId: txnId }).lean();
    if (order) {
      return res.status(200).json({
        success: true,
        type: "per_plate",
        isPaid: order.paymentStatus === "paid",
        status: order.paymentStatus,
        token: order.token,
        thaliName: order.thaliName,
        mealType: order.mealType,
        timeSlot: order.timeSlot,
        bookingDate: order.bookingDate,
        amount: order.amount,
        messName: order.messName,
      });
    }

    // Check Subscription
    const sub = await Subscription.findOne({
      $or: [{ merchantTransactionId: txnId }, { passCode: txnId }],
    }).lean();

    if (sub) {
      return res.status(200).json({
        success: true,
        type: "membership_pass",
        isPaid: sub.paymentStatus === "paid" || sub.status === "active",
        status: sub.paymentStatus || sub.status,
        token: sub.passCode,
        planName: sub.planName,
        totalTokens: sub.totalTokens,
        amount: sub.amountPaid,
      });
    }

    return res.status(404).json({ success: false, message: "Transaction record not found" });
  } catch (error) {
    console.error("Error checking payment status:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. TEST / SIMULATE PAYMENT SUCCESS (FOR DEMO & INSTANT TESTING)
// ─────────────────────────────────────────────────────────────────────────────
exports.simulatePaymentSuccess = async (req, res) => {
  try {
    const { env } = getPhonePeConfig();
    if (env === "PRODUCTION" || process.env.NODE_ENV === "production") {
      return res.status(403).json({
        success: false,
        message: "Payment simulation is disabled in production mode.",
      });
    }

    const { txnId } = req.body;
    if (!txnId) {
      return res.status(400).json({ success: false, message: "Transaction ID is required to simulate" });
    }

    const dummyUtr = `UTR${Date.now().toString().slice(-8)}${Math.floor(1000 + Math.random() * 9000)}`;
    const result = await finalizePaymentSuccess({
      merchantTransactionId: txnId,
      paymentId: `SIM_${Date.now()}`,
      utrNumber: dummyUtr,
      provider: "phonepe_simulator",
    });

    return res.status(200).json({
      success: true,
      message: "Payment simulated successfully! Order confirmed and escrow split executed.",
      result,
    });
  } catch (error) {
    console.error("Error simulating payment success:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
