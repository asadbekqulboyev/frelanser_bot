// handlers/freelancer.js - Freelancer funksionalligi (SODDALASHTIRILGAN)
const Job = require("../db/Job");
const User = require("../db/User");
const { Markup } = require("telegraf");
const { 
  checkRateLimit, 
  getSafeErrorMessage,
  escapeMarkdownV2
} = require("../utils/security");

const freelancerHandler = (bot) => {
  // Test komanda
  bot.command("testfree", async (ctx) => {
    await ctx.reply("✅ Freelancer handler ishlayapti!");
  });
  
  // Yangi ishlar - freelancer uchun
  bot.hears("🔍 Yangi ishlar", async (ctx) => {
    const userId = ctx.from.id;
    
    console.log("Yangi ishlar so'rovi:", userId);
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Faqat freelancerlar ishlarni ko'rishi mumkin
    if (user.role !== "freelancer") {
      return ctx.reply("❌ Faqat freelancerlar ishlarni ko'rishi mumkin!");
    }
    
    await ctx.reply("✅ Yangi ishlar funksiyasi ishlayapti!");
  });
  
  // Mening arizalarim - freelancer uchun
  bot.hears("📋 Mening arizalarim", async (ctx) => {
    const userId = ctx.from.id;
    
    console.log("Mening arizalarim so'rovi:", userId);
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Faqat freelancerlar arizalarini ko'rishi mumkin
    if (user.role !== "freelancer") {
      return ctx.reply("❌ Faqat freelancerlar arizalarini ko'rishi mumkin!");
    }
    
    await ctx.reply("✅ Mening arizalarim funksiyasi ishlayapti!");
  });
};

module.exports = freelancerHandler;