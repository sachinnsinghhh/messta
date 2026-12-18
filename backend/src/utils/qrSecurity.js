const crypto = require("crypto");
const { getNowIST, formatDate } = require("./bookingCutoff");

const DEFAULT_SPREAD_WINDOWS = {
  morning: "07:00 AM – 10:30 AM",
  breakfast: "07:00 AM – 10:30 AM",
  lunch: "11:30 AM – 03:00 PM",
  snacks: "04:00 PM – 06:30 PM",
  evening: "04:00 PM – 06:30 PM",
  dinner: "07:00 PM – 10:30 PM",
};

const QR_STEP_SECONDS = 60;
const ALLOWED_STEP_DRIFT = 2; // Accepts current 60s slot + up to 2 prior slots (~2 min total) for smooth counter scans

function getQrSigningSecret() {
  if (process.env.QR_SIGNING_SECRET) {
    return process.env.QR_SIGNING_SECRET;
  }
  const seed = process.env.JWT_SECRET || process.env.MONGO_URI || "messta_counter_qr_hmac_fallback_v2";
  return crypto.createHash("sha256").update(`messta_qr_${seed}`).digest("hex");
}

function getCurrentTimeStep(nowMs = Date.now()) {
  return Math.floor(nowMs / (QR_STEP_SECONDS * 1000));
}

function buildV2CanonicalString({ token, tokenType, messId, userId, mealType, bookingDate, step }) {
  return [
    "v2",
    String(token || "").toUpperCase().trim(),
    String(tokenType || "per_plate").toLowerCase().trim(),
    String(messId || "").trim(),
    String(userId || "").trim(),
    String(mealType || "").toLowerCase().trim(),
    String(bookingDate || "").trim(),
    String(step),
  ].join("|");
}

function buildV3CanonicalString({ token, tokenType, messId, userId, mealType, bookingDate }) {
  return [
    "v3",
    String(token || "").toUpperCase().trim(),
    String(tokenType || "per_plate").toLowerCase().trim(),
    String(messId || "").trim(),
    String(userId || "").trim(),
    String(mealType || "").toLowerCase().trim(),
    String(bookingDate || "").trim(),
  ].join("|");
}

/**
 * Generates an HMAC-SHA256 signed QR payload bound to a single meal slot & mess (single-use in DB).
 * Does NOT expire every 60s so a sick student can share their one-time QR with a friend for parcel pickup.
 */
function signQrPayload({ token, tokenType, messId, userId, mealType, bookingDate, timeSlot }) {
  const canonical = buildV3CanonicalString({
    token,
    tokenType,
    messId,
    userId,
    mealType,
    bookingDate,
  });

  const sig = crypto
    .createHmac("sha256", getQrSigningSecret())
    .update(canonical)
    .digest("hex")
    .slice(0, 24);

  return {
    v: 3,
    tokenType: String(tokenType || "per_plate"),
    token: String(token || "").toUpperCase().trim(),
    messId: String(messId || ""),
    userId: String(userId || ""),
    mealType: String(mealType || ""),
    bookingDate: String(bookingDate || ""),
    timeSlot: String(timeSlot || ""),
    sig,
  };
}

/**
 * Verifies cryptographic HMAC-SHA256 signature on signed QR payloads (v3 slot-bound single-use, or legacy v2).
 */
function verifyQrSignature(payloadObj) {
  if (!payloadObj || typeof payloadObj !== "object") {
    return { valid: false, reasonCode: "invalid_format", message: "Invalid QR payload format." };
  }

  const version = Number(payloadObj.v);
  if ((version !== 3 && version !== 2) || !payloadObj.sig) {
    return {
      valid: false,
      reasonCode: "unsigned_qr",
      message: "Legacy or unsigned QR detected. Please ask the student to open their Messta meal QR.",
    };
  }

  let canonical = "";
  if (version === 2) {
    if (payloadObj.step === undefined) {
      return { valid: false, reasonCode: "invalid_step", message: "Malformed QR timestamp." };
    }
    const submittedStep = Number(payloadObj.step);
    if (!Number.isFinite(submittedStep)) {
      return { valid: false, reasonCode: "invalid_step", message: "Malformed QR timestamp." };
    }
    const stepDelta = getCurrentTimeStep() - submittedStep;
    if (stepDelta < -1 || stepDelta > ALLOWED_STEP_DRIFT) {
      return {
        valid: false,
        reasonCode: "expired_qr",
        message: "Old rolling QR expired. Please show the current meal QR.",
      };
    }
    canonical = buildV2CanonicalString({
      token: payloadObj.token || payloadObj.passCode || payloadObj.tokenCode,
      tokenType: payloadObj.tokenType,
      messId: payloadObj.messId,
      userId: payloadObj.userId,
      mealType: payloadObj.mealType,
      bookingDate: payloadObj.bookingDate,
      step: submittedStep,
    });
  } else {
    canonical = buildV3CanonicalString({
      token: payloadObj.token || payloadObj.passCode || payloadObj.tokenCode,
      tokenType: payloadObj.tokenType,
      messId: payloadObj.messId,
      userId: payloadObj.userId,
      mealType: payloadObj.mealType,
      bookingDate: payloadObj.bookingDate,
    });
  }

  const expectedSig = crypto
    .createHmac("sha256", getQrSigningSecret())
    .update(canonical)
    .digest("hex")
    .slice(0, 24);

  const submittedBuf = Buffer.from(String(payloadObj.sig), "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (submittedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(submittedBuf, expectedBuf)) {
    return {
      valid: false,
      reasonCode: "fake_signature",
      message: "FAKE OR TAMPERED QR: Cryptographic signature verification failed. Do NOT serve meal.",
    };
  }

  return { valid: true };
}

/**
 * Parses a time string like "12:30 PM", "02:00 PM", or "14:00" into minutes from 00:00 IST.
 */
function parseTimeToMinutes(rawTime) {
  if (!rawTime || typeof rawTime !== "string") return null;
  const cleaned = rawTime.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = match[3];

  if (Number.isNaN(hours) || Number.isNaN(mins) || mins < 0 || mins > 59) return null;

  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;

  if (hours < 0 || hours > 23) return null;
  return hours * 60 + mins;
}

/**
 * Parses a window string like "12:30 PM – 01:00 PM" or "11:30 AM - 02:30 PM".
 */
function parseTimeRange(rangeStr) {
  if (!rangeStr || typeof rangeStr !== "string") return null;
  const parts = rangeStr.split(/[–—-]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length !== 2) return null;

  const startMins = parseTimeToMinutes(parts[0]);
  const endMins = parseTimeToMinutes(parts[1]);
  if (startMins === null || endMins === null) return null;

  return { startMins, endMins, label: rangeStr.trim() };
}

function formatMinutesLabel(totalMins) {
  const normalized = ((totalMins % 1440) + 1440) % 1440;
  let h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const meridiem = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${meridiem}`;
}

function normalizeShiftKey(mealTypeRaw) {
  const lower = String(mealTypeRaw || "").toLowerCase();
  if (lower.includes("morning") || lower.includes("breakfast")) return "morning";
  if (lower.includes("lunch")) return "lunch";
  if (lower.includes("snack") || lower.includes("evening")) return "snacks";
  if (lower.includes("dinner")) return "dinner";
  if (lower.includes("both")) return "both";
  return "any";
}

function getCurrentActiveShift(nowMinutes, mess) {
  const spreads = Array.isArray(mess?.mealSpreads) && mess.mealSpreads.length > 0
    ? mess.mealSpreads
    : [
        { id: "morning", name: "Breakfast", timing: DEFAULT_SPREAD_WINDOWS.morning },
        { id: "lunch", name: "Lunch", timing: DEFAULT_SPREAD_WINDOWS.lunch },
        { id: "snacks", name: "Snacks", timing: DEFAULT_SPREAD_WINDOWS.snacks },
        { id: "dinner", name: "Dinner", timing: DEFAULT_SPREAD_WINDOWS.dinner },
      ];

  for (const spread of spreads) {
    const parsed = parseTimeRange(spread.timing || DEFAULT_SPREAD_WINDOWS[spread.id]);
    if (parsed && nowMinutes >= parsed.startMins - 15 && nowMinutes <= parsed.endMins + 30) {
      return { id: spread.id, name: spread.name || spread.id, timing: parsed.label };
    }
  }
  return null;
}

/**
 * Validates both Date (IST) and Meal Shift / Time-Slot window for a ticket.
 */
function validateMealTimeSlotWindow({ mess, bookingDate, mealType, timeSlot, allowSlotOverride = false }) {
  const nowIST = getNowIST();
  const todayStr = formatDate(nowIST);

  // 1. Date validation
  if (bookingDate) {
    if (bookingDate > todayStr) {
      return {
        valid: false,
        reasonCode: "wrong_date_future",
        canOverrideSlot: false,
        message: `Seat locked for FUTURE date (${bookingDate}). Cannot serve early.`,
        validWindowLabel: `${bookingDate}${timeSlot ? ` • ${timeSlot}` : ""}`,
      };
    }
    if (bookingDate < todayStr) {
      return {
        valid: false,
        reasonCode: "wrong_date_expired",
        canOverrideSlot: false,
        message: `Reservation for ${bookingDate} has EXPIRED.`,
        validWindowLabel: `${bookingDate}${timeSlot ? ` • ${timeSlot}` : ""}`,
      };
    }
  }

  const shiftKey = normalizeShiftKey(mealType);
  const nowMinutes = nowIST.getHours() * 60 + nowIST.getMinutes();

  // Resolve spread-level window from Mess config or defaults
  const matchedSpread = Array.isArray(mess?.mealSpreads)
    ? mess.mealSpreads.find((s) => {
        const sid = String(s.id || "").toLowerCase();
        return sid === shiftKey || (shiftKey === "morning" && sid === "breakfast") || (shiftKey === "snacks" && sid === "evening");
      })
    : null;

  const spreadTimingStr = matchedSpread?.timing || DEFAULT_SPREAD_WINDOWS[shiftKey] || "";
  const spreadRange = parseTimeRange(spreadTimingStr);
  const slotRange = parseTimeRange(timeSlot);

  // Determine active window: prefer explicit timeSlot if valid, otherwise spread timing
  let activeRange = slotRange || spreadRange;
  let validWindowLabel = activeRange?.label || spreadTimingStr || "Active Meal Hours";

  // Grace buffer: 15 mins early, 30 mins late
  const earlyGrace = 15;
  const lateGrace = 30;

  // Handle "both" (valid during either Lunch OR Dinner shift)
  if (shiftKey === "both") {
    const lunchRange = parseTimeRange(
      mess?.mealSpreads?.find((s) => s.id === "lunch")?.timing || DEFAULT_SPREAD_WINDOWS.lunch
    );
    const dinnerRange = parseTimeRange(
      mess?.mealSpreads?.find((s) => s.id === "dinner")?.timing || DEFAULT_SPREAD_WINDOWS.dinner
    );

    const inLunch = lunchRange && nowMinutes >= lunchRange.startMins - earlyGrace && nowMinutes <= lunchRange.endMins + lateGrace;
    const inDinner = dinnerRange && nowMinutes >= dinnerRange.startMins - earlyGrace && nowMinutes <= dinnerRange.endMins + lateGrace;

    validWindowLabel = `${lunchRange?.label || DEFAULT_SPREAD_WINDOWS.lunch} or ${dinnerRange?.label || DEFAULT_SPREAD_WINDOWS.dinner}`;

    if (inLunch || inDinner || allowSlotOverride) {
      return { valid: true, validWindowLabel, nowTimeLabel: formatMinutesLabel(nowMinutes) };
    }

    return {
      valid: false,
      reasonCode: "outside_meal_hours",
      canOverrideSlot: true,
      validWindowLabel,
      message: `Outside active serving hours (${formatMinutesLabel(nowMinutes)}). Valid during Lunch (${lunchRange?.label}) or Dinner (${dinnerRange?.label}).`,
    };
  }

  // If no explicit time range could be parsed (e.g. generic "Daily Pass" with no active slot), check if any spread is open or allow
  if (!activeRange) {
    return { valid: true, validWindowLabel, nowTimeLabel: formatMinutesLabel(nowMinutes) };
  }

  const effectiveStart = activeRange.startMins - earlyGrace;
  const effectiveEnd = activeRange.endMins + lateGrace;

  if (nowMinutes >= effectiveStart && nowMinutes <= effectiveEnd) {
    return {
      valid: true,
      validWindowLabel: `${activeRange.label} (±grace)`,
      nowTimeLabel: formatMinutesLabel(nowMinutes),
    };
  }

  // Check if owner chose explicit override — ONLY allow override within the SAME shift or same day if authorized
  const activeShiftNow = getCurrentActiveShift(nowMinutes, mess);
  const currentShiftText = activeShiftNow
    ? `Current active shift is ${activeShiftNow.name.toUpperCase()} (${activeShiftNow.timing}).`
    : `Current time (${formatMinutesLabel(nowMinutes)} IST) is outside active meal hours.`;

  // Hard message distinction: wrong meal shift vs slightly early/late for slot
  const isWrongShift =
    spreadRange &&
    (nowMinutes < spreadRange.startMins - earlyGrace || nowMinutes > spreadRange.endMins + lateGrace);

  if (allowSlotOverride) {
    return {
      valid: true,
      overrideApplied: true,
      validWindowLabel: activeRange.label,
      nowTimeLabel: formatMinutesLabel(nowMinutes),
    };
  }

  return {
    valid: false,
    reasonCode: isWrongShift ? "wrong_meal_shift" : "outside_time_slot",
    canOverrideSlot: true,
    validWindowLabel: activeRange.label,
    message: isWrongShift
      ? `WRONG MEAL SHIFT: QR is valid only for ${shiftKey.toUpperCase()} (${spreadRange?.label || activeRange.label}). ${currentShiftText}`
      : `OUTSIDE BOOKED SLOT: Valid window is ${formatMinutesLabel(effectiveStart)} – ${formatMinutesLabel(effectiveEnd)} (Slot: ${activeRange.label}).`,
  };
}

module.exports = {
  signQrPayload,
  verifyQrSignature,
  validateMealTimeSlotWindow,
  normalizeShiftKey,
  DEFAULT_SPREAD_WINDOWS,
  QR_STEP_SECONDS,
};
