/**
 * Zero-Waste Membership Pass Pricing Engine (Frontend Mirror)
 *
 * - Mess owner receives 100% of their original membership cost (basePrice).
 * - Student-facing price = basePrice + 11.5%, rounded up (Math.ceil).
 * - Messta platform commission = 10% of basePrice, rounded up (Math.ceil).
 * - Gateway / processing buffer = remaining ~1.5%.
 */
export function calculateMembershipPricing(rawBasePrice) {
  const basePrice = Math.max(0, Number(rawBasePrice) || 0);
  if (basePrice <= 0) {
    return {
      basePrice: 0,
      studentPrice: 0,
      commissionAmount: 0,
      gatewayFee: 0,
      totalPlatformCharge: 0,
      ownerPayout: 0,
    };
  }

  const studentPrice = Math.ceil(Number((basePrice * 1.115).toFixed(6)));
  const commissionAmount = Math.ceil(Number((basePrice * 0.10).toFixed(6)));
  const totalPlatformCharge = Math.max(0, studentPrice - basePrice);
  const gatewayFee = Math.max(0, totalPlatformCharge - commissionAmount);

  return {
    basePrice,
    studentPrice,
    commissionAmount,
    gatewayFee,
    totalPlatformCharge,
    ownerPayout: basePrice,
  };
}
