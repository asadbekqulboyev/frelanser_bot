// handlers/admin.js - Admin panel
const User = require("../db/User");
const Job = require("../db/Job");
const Application = require("../db/Application");
const Message = require("../db/Message");
const Payment = require("../db/Payment");
const Review = require("../db/Review");
const { Markup } = require("telegraf");
const { 
  checkRateLimit, 
  getSafeErrorMessage,
  escapeMarkdownV2
} = require("../utils/security");

const adminHandler = (bot) => {
  // Admin tekshirish
  const isAdmin = (userId) => {
    const adminIds = process.env.ADMIN_ID.split(",").map(id => parseInt(id.trim()));
    return adminIds.includes(userId);
  };
  
  // Admin panel
  bot.command("admin", async (ctx) => {
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) {
      return ctx.reply("❌ Siz admin emassiz!");
    }
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
        `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }
    
    await ctx.reply(
      "🔧 *Admin panel*\n\n" +
      "Quyidagi bo'limlardan birini tanlang:",
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "👥 Foydalanuvchilar", callback_data: "admin_users" },
              { text: "📋 Ish e'lonlari", callback_data: "admin_jobs" }
            ],
            [
              { text: "📄 Arizalar", callback_data: "admin_apps" },
              { text: "💬 Xabarlar", callback_data: "admin_messages" }
            ],
            [
              { text: "💰 To'lovlar", callback_data: "admin_payments" },
              { text: "⭐ Sharhlar", callback_data: "admin_reviews" }
            ],
            [
              { text: "📊 Statistika", callback_data: "admin_stats" }
            ]
          ]
        }
      }
    );
  });
  
  // Foydalanuvchilar
  bot.action("admin_users", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // Umumiy statistika
    const totalUsers = await User.countDocuments();
    const freelancerCount = await User.countDocuments({ role: "freelancer" });
    const clientCount = await User.countDocumentation({ role: "client" });
    
    // Oxirgi 5 foydalanuvchi
    const recentUsers = await User.find().sort({ registeredAt: -1 }).limit(5);
    
    let response = `👥 *Foydalanuvchilar*\n\n`;
    response += `📊 Umumiy: ${totalUsers}\n`;
    response += `👨‍💻 Freelancer: ${freelancerCount}\n`;
    response += `💼 Client: ${clientCount}\n\n`;
    response += `🟢 *Oxirgi foydalanuvchilar:*\n\n`;
    
    for (const user of recentUsers) {
      response += `👤 ${escapeMarkdownV2(user.firstName)}\n`;
      response += `📱 ${user.phone}\n`;
      response += `📌 ${user.role}\n`;
      response += `🕐 ${new Date(user.registeredAt).toLocaleDateString("uz-UZ")}\n\n`;
    }
    
    await ctx.reply(response, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "◀️ Orqaga", callback_data: "admin_panel" }
          ]
        ]
      }
    });
  });
  
  // Ish e'lonlari
  bot.action("admin_jobs", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // Umumiy statistika
    const totalJobs = await Job.countDocuments();
    const activeJobs = await Job.countDocuments({ status: "active" });
    const inProgressJobs = await Job.countDocuments({ status: "in_progress" });
    const completedJobs = await Job.countDocuments({ status: "completed" });
    
    // Oxirgi 5 e'lon
    const recentJobs = await Job.find().sort({ createdAt: -1 }).limit(5);
    
    let response = `📋 *Ish e'lonlari*\n\n`;
    response += `📊 Umumiy: ${totalJobs}\n`;
    response += `🟢 Faol: ${activeJobs}\n`;
    response += `⚙️ Bajarilmoqda: ${inProgressJobs}\n`;
    response += `✅ Tugallangan: ${completedJobs}\n\n`;
    response += `🟢 *Oxirgi e'lonlar:*\n\n`;
    
    for (const job of recentJobs) {
      response += `📋 ${escapeMarkdownV2(job.title)}\n`;
      response += `📌 ${job.category}\n`;
      response += `💰 ${job.priceRange}\n`;
      response += `🕐 ${new Date(job.createdAt).toLocaleDateString("uz-UZ")}\n\n`;
    }
    
    await ctx.reply(response, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "◀️ Orqaga", callback_data: "admin_panel" }
          ]
        ]
      }
    });
  });
  
  // Arizalar
  bot.action("admin_apps", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // Umumiy statistika
    const totalApps = await Application.countDocuments();
    const pendingApps = await Application.countDocuments({ status: "pending" });
    const acceptedApps = await Application.countDocuments({ status: "accepted" });
    const rejectedApps = await Application.countDocuments({ status: "rejected" });
    
    // Oxirgi 5 ariza
    const recentApps = await Application.find().sort({ createdAt: -1 }).limit(5);
    
    let response = `📄 *Arizalar*\n\n`;
    response += `📊 Umumiy: ${totalApps}\n`;
    response += `⏳ Ko'rib chiqilmoqda: ${pendingApps}\n`;
    response += `✅ Qabul qilingan: ${acceptedApps}\n`;
    response += `❌ Rad etilgan: ${rejectedApps}\n\n`;
    response += `🟢 *Oxirgi arizalar:*\n\n`;
    
    for (const app of recentApps) {
      response += `📄 Ariza #${app.applicationId}\n`;
      response += `📋 Ish #${app.jobId}\n`;
      response += `🕐 ${new Date(app.createdAt).toLocaleDateString("uz-UZ")}\n\n`;
    }
    
    await ctx.reply(response, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "◀️ Orqaga", callback_data: "admin_panel" }
          ]
        ]
      }
    });
  });
  
  // Statistika
  bot.action("admin_stats", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // Umumiy statistika
    const totalUsers = await User.countDocuments();
    const totalJobs = await Job.countDocuments();
    const totalApps = await Application.countDocuments();
    const totalMessages = await Message.countDocuments();
    const totalPayments = await Payment.countDocuments();
    const totalReviews = await Review.countDocuments();
    
    // Rol bo'yicha foydalanuvchilar
    const freelancerCount = await User.countDocuments({ role: "freelancer" });
    const clientCount = await User.countDocuments({ role: "client" });
    
    // Status bo'yicha ishlar
    const activeJobs = await Job.countDocuments({ status: "active" });
    const inProgressJobs = await Job.countDocuments({ status: "in_progress" });
    const completedJobs = await Job.countDocuments({ status: "completed" });
    
    let response = `📊 *Umumiy statistika*\n\n`;
    response += `👥 Foydalanuvchilar: ${totalUsers}\n`;
    response += `  👨‍💻 Freelancer: ${freelancerCount}\n`;
    response += `  💼 Client: ${clientCount}\n\n`;
    response += `📋 Ish e'lonlari: ${totalJobs}\n`;
    response += `  🟢 Faol: ${activeJobs}\n`;
    response += `  ⚙️ Bajarilmoqda: ${inProgressJobs}\n`;
    response += `  ✅ Tugallangan: ${completedJobs}\n\n`;
    response += `📄 Arizalar: ${totalApps}\n`;
    response += `💬 Xabarlar: ${totalMessages}\n`;
    response += `💰 To'lovlar: ${totalPayments}\n`;
    response += `⭐ Sharhlar: ${totalReviews}\n`;
    
    await ctx.reply(response, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "◀️ Orqaga", callback_data: "admin_panel" }
          ]
        ]
      }
    });
  });
  
  // Orqaga qaytish
  bot.action("admin_panel", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) return;
    
    await ctx.reply(
      "🔧 *Admin panel*\n\n" +
      "Quyidagi bo'limlardan birini tanlang:",
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "👥 Foydalanuvchilar", callback_data: "admin_users" },
              { text: "📋 Ish e'lonlari", callback_data: "admin_jobs" }
            ],
            [
              { text: "📄 Arizalar", callback_data: "admin_apps" },
              { text: "💬 Xabarlar", callback_data: "admin_messages" }
            ],
            [
              { text: "💰 To'lovlar", callback_data: "admin_payments" },
              { text: "⭐ Sharhlar", callback_data: "admin_reviews" }
            ],
            [
              { text: "📊 Statistika", callback_data: "admin_stats" }
            ]
          ]
        }
      }
    );
  });
  
  // Foydalanuvchi ma'lumotlarini ko'rish
  bot.command("userinfo", async (ctx) => {
    const userId = ctx.from.id;
    
    if (!isAdmin(userId)) {
      return ctx.reply("❌ Siz admin emassiz!");
    }
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
        `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }
    
    // Foydalanuvchi ID'sini olish
    const args = ctx.message.text.split(" ");
    if (args.length < 2) {
      return ctx.reply("❌ Foydalanuvchi ID'sini kiriting!\n\nNamuna: /userinfo 123456789");
    }
    
    const targetUserId = parseInt(args[1]);
    if (isNaN(targetUserId)) {
      return ctx.reply("❌ Noto'g'ri foydalanuvchi ID'si!");
    }
    
    // Foydalanuvchini topish
    const user = await User.findOne({ userId: targetUserId });
    if (!user) {
      return ctx.reply("❌ Foydalanuvchi topilmadi!");
    }
    
    // Foydalanuvchi haqida ma'lumot
    const profileText = user.getProfileText();
    
    // Statistika
    let statsText = "";
    
    if (user.role === "freelancer") {
      const totalJobs = await Job.countDocuments({ freelancerId: targetUserId });
      const completedJobs = await Job.countDocuments({ freelancerId: targetUserId, status: "completed" });
      const totalApps = await Application.countDocuments({ freelancerId: targetUserId });
      const totalReviews = await Review.countDocuments({ reviewedId: targetUserId });
      
      statsText = 
        `\n\n📊 *Statistika:*\n` +
        `📋 Jami ishlar: ${totalJobs}\n` +
        `✅ Tugallangan: ${completedJobs}\n` +
        `📄 Arizalar: ${totalApps}\n` +
        `⭐ Sharhlar: ${totalReviews}`;
    } else {
      const totalJobs = await Job.countDocuments({ clientId: targetUserId });
      const activeJobs = await Job.countDocuments({ clientId: targetUserId, status: "active" });
      const completedJobs = await Job.countDocuments({ clientId: targetUserId, status: "completed" });
      const totalReviews = await Review.countDocuments({ reviewedId: targetUserId });
      
      statsText = 
        `\n\n📊 *Statistika:*\n` +
        `📋 Jami e'lonlar: ${totalJobs}\n` +
        `🟢 Faol: ${activeJobs}\n` +
        `✅ Tugallangan: ${completedJobs}\n` +
        `⭐ Sharhlar: ${totalReviews}`;
    }
    
    await ctx.reply(
      `${profileText}${statsText}`,
      { parse_mode: "Markdown" }
    );
  });
};

module.exports = adminHandler;