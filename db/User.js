// db/User.js — KENGAYTIRILGAN VERSIYA
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const userSchema = new mongoose.Schema({
  userId: { type: Number, required: true, unique: true },
  username: String,
  firstName: { type: String, required: true },
  phone: { type: String, required: true },
  role: { type: String, enum: ["freelancer", "client"], required: true },

  // FREELANCER uchun
  category: String, // kasbi
  age: Number, // yoshi
  technologies: String, // texnologiyalar (vergul bilan)
  goal: String, // maqsad
  experience: String, // tajriba tavsifi
  resumeFileId: String, // Telegram file_id (PDF/DOC)
  priceRange: String, // narx oralig'i

  // Reyting va statistika
  rating: { type: Number, default: 0 },
  reviews: { type: Number, default: 0 },
  completedJobs: { type: Number, default: 0 },

  // Holat
  isVerified: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
  registeredAt: { type: Date, default: Date.now },
});

// Profil matnini yaratish metodi (xavfsiz, Markdown escape qilingan)
userSchema.methods.getProfileText = function () {
  const esc = escapeMarkdownV2;

  if (this.role === "client") {
    return (
      `👔 *Ish beruvchi*\n\n` +
      `👤 Ism: ${esc(this.firstName)}\n` +
      `📱 Telefon: ${esc(this.phone)}\n` +
      `💰 Byudjet: ${esc(this.priceRange || "Ko'rsatilmagan")}\n` +
      `📊 Yaratilgan e'lonlar: ${this.completedJobs || 0}`
    );
  }

  // Freelancer
  return (
    `👨‍💼 *Freelancer: ${esc(this.firstName)}*\n` +
    `🕑 Yosh: ${this.age || "Ko'rsatilmagan"}\n` +
    `📚 Texnologiyalar: ${esc(this.technologies || "Ko'rsatilmagan")}\n` +
    `💼 Kasb: ${esc(this.category || "Ko'rsatilmagan")}\n` +
    `💰 Narx: ${esc(this.priceRange || "Ko'rsatilmagan")}\n` +
    `🔎 Maqsad: ${esc(this.goal || "Ko'rsatilmagan")}\n` +
    `📝 Tajriba: ${esc(this.experience || "Ko'rsatilmagan")}\n\n` +
    `⭐️ Reyting: ${this.rating.toFixed(1)}/5\\.0 \\(${
      this.reviews
    } baho\\)\n` +
    `✅ Tugallangan ishlar: ${this.completedJobs}\n\n` +
    `📞 Aloqa: ${esc(this.phone)}\n` +
    `🇺🇿 Telegram: ${
      this.username ? "@" + esc(this.username) : "username mavjud emas"
    }`
  );
};

module.exports = mongoose.model("User", userSchema);
