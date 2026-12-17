export const MEMBERSHIP_COMMISSION_RATE = 0.115;
export const MEMBERSHIP_COMMISSION_PCT_LABEL = "11.5%";

/**
 * Calculates student pass price by adding 11.5% Messta commission
 * (rounded up to upper integer rupee) to the mess owner's base plan price.
 * Mess owner receives 100% of basePrice as-is.
 */
export function calculateMembershipPricing(basePrice) {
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
