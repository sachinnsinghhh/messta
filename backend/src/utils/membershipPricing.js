/**
 * Zero-Waste Membership Pass Pricing Engine
 *
 * Rules:
 * - Mess owner receives 100% of their original membership cost (basePrice).
 * - Student-facing price = basePrice + 11.5%, rounded up to nearest whole rupee (Math.ceil).
 * - Messta net platform commission = 10% of basePrice, rounded up (Math.ceil).
 * - Gateway / processing fee buffer = remaining surcharge (~1.5%).
 */

function ceilRupee(value) {
  return Math.ceil(Number(Number(value).toFixed(6)));
}

function calculateMembershipPricing(rawBasePrice) {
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

  const studentPrice = ceilRupee(basePrice * 1.115);
  const commissionAmount = ceilRupee(basePrice * 0.10);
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

function deriveBasePriceFromGross(rawGrossAmount) {
  const gross = Math.max(0, Number(rawGrossAmount) || 0);
  if (gross <= 0) return 0;
  return Math.floor(Number((gross / 1.115).toFixed(6)));
}

module.exports = {
  calculateMembershipPricing,
  deriveBasePriceFromGross,
  ceilRupee,
};
