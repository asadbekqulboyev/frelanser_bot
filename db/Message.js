// db/Message.js - Xabarlar modeli
const mongoose = require("mongoose");
const { escapeMarkdownV2 } = require("../utils/security");

const messageSchema = new mongoose.Schema({
  messageId: { type: Number, required: true, unique: true },
  chatId: { type: Number, required: true }, // jobId yoki freelancerId_clientId
  senderId: { type: Number, required: true, ref: "User" }, // Kim yuborgan
  receiverId: { type: Number, required: true, ref: "User" }, // Kimga yuborilgan
  text: String, // Xabar matni
  fileId: String, // Telegram file_id (agar fayl bo'lsa)
  fileType: String, // photo, document, voice
  isRead: { type: Boolean, default: false }, // O'qilganmi
  createdAt: { type: Date, default: Date.now }
});

// Xabar matnini yaratish
messageSchema.methods.getMessageText = function () {
  const esc = escapeMarkdownV2;
  const time = new Date(this.createdAt).toLocaleTimeString("uz-UZ", {
    hour: '2-digit',
    minute: '2-digit'
  });
  
  return (
    `💬 ${esc(this.text || "")}\n` +
    `🕐 ${time}`
  );
};

// Fayl turi uchun emoji
messageSchema.methods.getFileEmoji = function () {
  const emojis = {
    photo: "🖼",
    document: "📄",
    voice: "🎤"
  };
  return emojis[this.fileType] || "📎";
};

module.exports = mongoose.model("Message", messageSchema);