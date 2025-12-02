// db/Job.js - Ish e'lonlari modeli
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const jobSchema = new mongoose.Schema({
  jobId: { type: Number, required: true, unique: true },
  clientId: { type: Number, required: true, ref: "User" }, // Kim e'lon bergan
  title: { type: String, required: true }, // Sarlavha
  description: { type: String, required: true }, // Tavsif
  category: { type: String, required: true }, // Kategoriya
  technologies: String, // Talab qilinadigan texnologiyalar
  priceRange: String, // Narx oralig'i
  deadline: Date, // Topshirish muddati
  status: {
    type: String,
    enum: ["active", "in_progress", "completed", "cancelled"],
    default: "active"
  },
  freelancerId: { type: Number, ref: "User" }, // Kim qabul qilgan
  applications: [{ type: Number, ref: "Application" }], // Arizalar
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// E'lon matnini yaratish
jobSchema.methods.getJobText = function () {
  const esc = escapeMarkdownV2;
  
  return (
    `📋 *${esc(this.title)}*\n\n` +
    `📝 ${esc(this.description)}\n\n` +
    `💼 Kategoriya: ${esc(this.category)}\n` +
    `📚 Texnologiyalar: ${esc(this.technologies || "Ko'rsatilmagan")}\n` +
    `💰 Byudjet: ${esc(this.priceRange)}\n` +
    `📅 Muddat: ${this.deadline ? new Date(this.deadline).toLocaleDateString("uz-UZ") : "Kelishiladi"}\n` +
    `🕐 E'lon qilingan: ${new Date(this.createdAt).toLocaleDateString("uz-UZ")}`
  );
};

// Status matnini olish
jobSchema.methods.getStatusText = function () {
  const statuses = {
    active: "🟢 Faol",
    in_progress: "🟡 Bajarilmoqda", 
    completed: "✅ Tugallangan",
    cancelled: "❌ Bekor qilingan"
  };
  return statuses[this.status] || "Noma'lum";
};

module.exports = mongoose.model("Job", jobSchema);