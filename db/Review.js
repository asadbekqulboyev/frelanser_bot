// db/Review.js - Sharhlar modeli
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const reviewSchema = new mongoose.Schema({
  reviewId: { type: Number, required: true, unique: true },
  jobId: { type: Number, required: true, ref: "Job" }, // Qaysi ish uchun
  reviewerId: { type: Number, required: true, ref: "User" }, // Kim sharh bergan
  reviewedId: { type: Number, required: true, ref: "User" }, // Kimga sharh berilgan
  rating: { type: Number, required: true, min: 1, max: 5 }, // 1-5 gacha reyting
  comment: String, // Sharh matni
  type: {
    type: String,
    enum: ["client_to_freelancer", "freelancer_to_client"],
    required: true
  },
  createdAt: { type: Date, default: Date.now }
});

// Sharh matnini yaratish
reviewSchema.methods.getReviewText = function () {
  const esc = escapeMarkdownV2;
  const stars = "⭐️".repeat(this.rating) + "☆".repeat(5 - this.rating);
  
  return (
    `${stars} ${this.rating}/5\n\n` +
    `📝 ${esc(this.comment || "Izoh yo'q")}\n` +
    `🕐 ${new Date(this.createdAt).toLocaleDateString("uz-UZ")}`
  );
};

// Reytingni yangilash uchun statik metod
reviewSchema.statics.updateUserRating = async function(userId) {
  const reviews = await this.find({ reviewedId: userId });
  if (reviews.length === 0) {
    return { rating: 0, reviews: 0 };
  }
  
  const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
  const averageRating = totalRating / reviews.length;
  
  return {
    rating: Math.round(averageRating * 10) / 10,
    reviews: reviews.length
  };
};

module.exports = mongoose.model("Review", reviewSchema);