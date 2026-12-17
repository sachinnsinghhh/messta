const MEMBERSHIP_COMMISSION_RATE = 0.115;

/**
 * Computes membership pricing with an 11.5% Messta platform commission
 * rounded up to the upper integer rupee.
 * The mess owner receives 100% of basePrice as-is.
 */
function calculateMembershipPricing(basePrice) {
  const numericBase = Math.max(0, Number(basePrice) || 0);
  const commission = Math.ceil(Number((numericBase * MEMBERSHIP_COMMISSION_RATE).toFixed(6)));
  const totalPrice = Math.ceil(Number((numericBase + commission).toFixed(6)));

  return {
    basePrice: numericBase,
    commission,
    totalPrice,
    ownerPayout: numericBase,
  };
}

/**
 * Recovers { basePrice, commission, totalPrice, ownerPayout } when only
 * the total student-paid amount is known (e.g. legacy/simulated payloads).
 */
function deriveMembershipFromTotal(totalPaid) {
  const total = Math.max(0, Number(totalPaid) || 0);
  if (total <= 0) {
    return calculateMembershipPricing(0);
  }

  const approxBase = Math.floor(Number((total / (1 + MEMBERSHIP_COMMISSION_RATE)).toFixed(6)));
  for (const candidate of [approxBase, approxBase + 1, approxBase - 1]) {
    if (candidate >= 0) {
      const calc = calculateMembershipPricing(candidate);
      if (calc.totalPrice === total) {
        return calc;
      }
    }
  }

  const fallbackCommission = Math.ceil(Number((approxBase * MEMBERSHIP_COMMISSION_RATE).toFixed(6)));
  const basePrice = Math.max(0, total - fallbackCommission);
  return {
    basePrice,
    commission: total - basePrice,
    totalPrice: total,
    ownerPayout: basePrice,
  };
}

module.exports = {
  MEMBERSHIP_COMMISSION_RATE,
  calculateMembershipPricing,
  deriveMembershipFromTotal,
};
