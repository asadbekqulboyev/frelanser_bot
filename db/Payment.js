// db/Payment.js - To'lovlar modeli
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const paymentSchema = new mongoose.Schema({
  paymentId: { type: Number, required: true, unique: true },
  jobId: { type: Number, ref: "Job" }, // Qaysi ish uchun
  clientId: { type: Number, required: true, ref: "User" }, // Kim to'lagan
  freelancerId: { type: Number, ref: "User" }, // Kimga to'langan
  amount: { type: Number, required: true }, // Summa
  currency: { type: String, default: "UZS" }, // Valyuta
  status: {
    type: String,
    enum: ["pending", "completed", "failed", "refunded"],
    default: "pending"
  },
  paymentMethod: String, // click, payme, card
  transactionId: String, // To'lov tizimidagi ID
  description: String, // To'lov izohi
  createdAt: { type: Date, default: Date.now },
  completedAt: Date // To'lov tugallangan vaqt
});

// To'lov matnini yaratish
paymentSchema.methods.getPaymentText = function () {
  const esc = escapeMarkdownV2;
  const amountFormatted = new Intl.NumberFormat("uz-UZ").format(this.amount);
  
  return (
    `💰 *To'lov #${this.paymentId}*\n\n` +
    `💳 Summa: ${amountFormatted} ${this.currency}\n` +
    `📝 ${esc(this.description || "To'lov izohi yo'q")}\n` +
    `💳 Usul: ${esc(this.paymentMethod || "Noma'lum")}\n` +
    `🕐 Sana: ${new Date(this.createdAt).toLocaleDateString("uz-UZ")}`
  );
};

// Status matnini olish
paymentSchema.methods.getStatusText = function () {
  const statuses = {
    pending: "⏳ Kutmoqda",
    completed: "✅ Muvaffaqiyatli",
    failed: "❌ Muvaffaqiyatsiz",
    refunded: "🔄 Qaytarilgan"
  };
  return statuses[this.status] || "Noma'lum";
};

module.exports = mongoose.model("Payment", paymentSchema);