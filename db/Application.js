// db/Application.js - Arizalar modeli
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const applicationSchema = new mongoose.Schema({
  applicationId: { type: Number, required: true, unique: true },
  jobId: { type: Number, required: true, ref: "Job" }, // Qaysi ishga
  freelancerId: { type: Number, required: true, ref: "User" }, // Kim ariza yuborgan
  clientId: { type: Number, required: true, ref: "User" }, // Kim e'lon bergan
  coverLetter: String, // Motivatsion xat
  price: String, // Taklif qilingan narx
  duration: String, // Bajarish muddati
  status: {
    type: String,
    enum: ["pending", "accepted", "rejected", "cancelled"],
    default: "pending"
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Ariza matnini yaratish
applicationSchema.methods.getApplicationText = function () {
  const esc = escapeMarkdownV2;
  
  return (
    `📄 *Ariza #${this.applicationId}*\n\n` +
    `📝 ${esc(this.coverLetter || "Izoh yo'q")}\n\n` +
    `💰 Taklif narxi: ${esc(this.price || "Kelishiladi")}\n` +
    `📅 Bajarish muddati: ${esc(this.duration || "Kelishiladi")}\n` +
    `🕐 Yuborilgan: ${new Date(this.createdAt).toLocaleDateString("uz-UZ")}`
  );
};

// Status matnini olish
applicationSchema.methods.getStatusText = function () {
  const statuses = {
    pending: "⏳ Ko'rib chiqilmoqda",
    accepted: "✅ Qabul qilingan",
    rejected: "❌ Rad etilgan",
    cancelled: "🔄 Bekor qilingan"
  };
  return statuses[this.status] || "Noma'lum";
};

module.exports = mongoose.model("Application", applicationSchema);