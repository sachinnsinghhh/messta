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

router.get("/:id/status", getOrderStatus);

module.exports = router;