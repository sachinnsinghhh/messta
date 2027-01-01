export function getNowIST() {
  const now = new Date();
  const utcOffset = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcOffset + 5.5 * 3600000);
}

export function getTomorrowIST() {
  const ist = getNowIST();
  ist.setDate(ist.getDate() + 1);
  return ist;
}

export function formatISTDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatTime12h(time24) {
  if (!time24) return "";
  if (String(time24).includes("AM") || String(time24).includes("PM")) return String(time24);
  const [h, m] = String(time24).split(":").map(Number);
  if (Number.isNaN(h)) return String(time24);
  const period = h >= 12 ? "PM" : "AM";
  const hours12 = h % 12 || 12;
  const minutes = Number.isNaN(m) ? "00" : String(m).padStart(2, "0");
  return `${hours12}:${minutes} ${period}`;
}

export function resolveThaliPrices(thali, mess) {
  const advancePrice =
    Number(thali?.sellingPrice) > 0
      ? Math.round(Number(thali.sellingPrice))
      : mess?.pricePerMeal && Number(mess.pricePerMeal) > 0 && Number(mess.pricePerMeal) !== 80
      ? Math.round(Number(mess.pricePerMeal))
      : 65;

  const thaliOnDay = Number(thali?.onDayPrice || 0);
  const messDefaultOnDay = Number(mess?.onDayBookingConfig?.defaultOnDayPrice || 0);
  const onDayPrice =
    thaliOnDay > 0 ? Math.round(thaliOnDay) : messDefaultOnDay > 0 ? Math.round(messDefaultOnDay) : advancePrice;

  return {
    advancePrice,
    onDayPrice,
    onDayAllowedForThali: thali ? thali.onDayEnabled !== false : true,
  };
}

export function getTomorrowAdvanceCutOffStatus(mealPeriod, mess) {
  const nowIST = getNowIST();
  const period = String(mealPeriod || "lunch").toLowerCase();
  const adv = mess?.advanceBookingConfig || {};
  const lunchCutOffTime = adv.lunchCutOffTime || "22:00";
  const dinnerCutOffTime = adv.dinnerCutOffTime || "14:00";
  const dinnerCutOffDay = adv.dinnerCutOffDay || "same_day";

  let deadline = new Date(nowIST);
  let deadlineLabel;

  if (period === "lunch" || period === "breakfast" || dinnerCutOffDay === "previous_night") {
    const cutStr = period === "dinner" ? dinnerCutOffTime : lunchCutOffTime;
    const [h, m] = cutStr.split(":").map(Number);
    deadline.setHours(Number.isFinite(h) ? h : 22, Number.isFinite(m) ? m : 0, 0, 0);
    deadlineLabel = `${formatTime12h(cutStr)} Tonight`;
  } else {
    const [h, m] = dinnerCutOffTime.split(":").map(Number);
    deadline = getTomorrowIST();
    deadline.setHours(Number.isFinite(h) ? h : 14, Number.isFinite(m) ? m : 0, 0, 0);
    deadlineLabel = `${formatTime12h(dinnerCutOffTime)} Tomorrow`;
  }

  return {
    isCutOffPassed: nowIST.getTime() >= deadline.getTime(),
    deadlineLabel,
  };
}

export function getOnDayStatusForMeal(mealPeriod, mess, thali) {
  const odc = mess?.onDayBookingConfig || {};
  const enabled = Boolean(odc.enabled);
  const period = String(mealPeriod || "lunch").toLowerCase();
  const isDinner = period.includes("dinner");
  const periodAllowed = isDinner ? odc.allowDinner !== false : odc.allowLunch !== false;
  const thaliAllowed = thali ? thali.onDayEnabled !== false : true;

  const closeHHMM = isDinner ? odc.dinnerCloseTime || "22:00" : odc.lunchCloseTime || "14:00";
  const [closeH, closeM] = closeHHMM.split(":").map(Number);
  const nowIST = getNowIST();
  const closeIST = new Date(nowIST);
  closeIST.setHours(Number.isFinite(closeH) ? closeH : 14, Number.isFinite(closeM) ? closeM : 0, 0, 0);

  const pastCloseTimeToday = nowIST.getTime() >= closeIST.getTime();
  const maxPlates = Number(odc.maxPlatesPerMeal ?? 15);
  const soldToday = Number(mess?.onDaySoldToday?.[isDinner ? "dinner" : "lunch"] || 0);
  const remainingPlates = maxPlates > 0 ? Math.max(0, maxPlates - soldToday) : null;
  const isSoldOut = maxPlates > 0 && remainingPlates <= 0;

  return {
    enabled,
    periodAllowed,
    thaliAllowed,
    canBookToday: enabled && periodAllowed && thaliAllowed && !pastCloseTimeToday && !isSoldOut,
    canBookPostCutoffTomorrow: enabled && periodAllowed && thaliAllowed && !isSoldOut,
    pastCloseTimeToday,
    closeTimeLabel: formatTime12h(closeHHMM),
    maxPlates,
    soldToday,
    remainingPlates,
    isSoldOut,
  };
}
