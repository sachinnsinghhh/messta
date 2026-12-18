const express = require("express");
const router = express.Router();
const {
  createPaymentOrder,
  verifyPayment,
  smartBook,
  getUserOrders,
  verifyToken,
  redeemToken,
  scanQrCode,
  generateSignedQr,
  getQrScanAudit,
  getMessOrders,
  getPendingUpiOrders,
  approveUpiPayment,
  rejectUpiPayment,
  getOrderStatus,
} = require("../controllers/ordercontroller");

// Booking & payment endpoints
router.post("/create-payment", createPaymentOrder);
router.post("/verify-payment", verifyPayment);
router.post("/smart-book", smartBook);
router.get("/user/:userId", getUserOrders);

// Counter Token & QR Scanner endpoints (7-Gate Cryptographic Protection)
router.post("/qr-signature", generateSignedQr);
router.get("/scan-audit/:messId", getQrScanAudit);
router.post("/scan-qr", scanQrCode);
router.get("/token/:token", verifyToken);
router.put("/token/:token/redeem", redeemToken);
router.get("/mess/:messId", getMessOrders);

// Mess Counter UPI Escrow Verification endpoints
router.get("/pending-upi/:messId", getPendingUpiOrders);
router.post("/approve-upi", approveUpiPayment);
router.post("/reject-upi", rejectUpiPayment);
router.get("/:id/status", getOrderStatus);

module.exports = router;