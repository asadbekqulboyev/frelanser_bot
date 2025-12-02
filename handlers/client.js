// handlers/client.js - Client funksionalligi
const Job = require("../db/Job");
const Application = require("../db/Application");
const User = require("../db/User");
const { Markup } = require("telegraf");
const { mainMenuClient, cancelKeyboard } = require("../utils/keyboards");
const { 
  checkRateLimit, 
  getSafeErrorMessage,
  escapeMarkdownV2
} = require("../utils/security");

const clientHandler = (bot) => {
  // E'lonlarga kelgan arizalar - client uchun
  bot.action(/detail_job_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const jobId = parseInt(ctx.match[1]);
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Faqat o'z e'lonlariga kirish mumkin
    const job = await Job.findOne({ jobId, clientId: userId });
    if (!job) {
      return ctx.reply("❌ Sizning bu e'loningiz yo'q!");
    }
    
    // E'lon matnini olish
    const jobText = job.getJobText();
    const statusText = job.getStatusText();
    
    // Arizalarni olish
    const applications = await Application.find({ 
      jobId: job.jobId 
    }).sort({ createdAt: 1 });
    
    let response = `${jobText}\n\nStatus: ${statusText}\n\n`;
    
    if (applications.length === 0) {
      response += "📭 Hali arizalar yo'q.";
    } else {
      response += `📥 Kelgan arizalar: ${applications.length} ta\n\n`;
      
      // Oxirgi 3 ta arizani ko'rsatish
      for (let i = 0; i < Math.min(applications.length, 3); i++) {
        const app = applications[i];
        const appText = app.getApplicationText();
        const statusText = app.getStatusText();
        
        // Freelancer ma'lumotlarini olish
        const freelancer = await User.findOne({ userId: app.freelancerId });
        const freelancerName = freelancer ? freelancer.firstName : "Noma'lum foydalanuvchi";
        
        response += `👤 *${escapeMarkdownV2(freelancerName)}*\n`;
        response += `${appText}\n`;
        response += `Status: ${statusText}\n`;
        response += `[Ariza #${app.applicationId}]\n\n`;
      }
      
      if (applications.length > 3) {
        response += `_va yana ${applications.length - 3} ta ariza..._\n\n`;
      }
    }
    
    await ctx.reply(response, {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ Qabul qilish", callback_data: `accept_app_${job.jobId}` },
            { text: "❌ Rad etish", callback_data: `reject_app_${job.jobId}` }
          ],
          [
            { text: "◀️ Orqaga", callback_data: "back_to_jobs" }
          ]
        ]
      }
    });
  });
  
  // Arizalarni ko'rish
  bot.action(/accept_app_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const jobId = parseInt(ctx.match[1]);
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // E'lonni topish
    const job = await Job.findOne({ jobId, clientId: userId });
    if (!job) {
      return ctx.reply("❌ E'lon topilmadi!");
    }
    
    // E'lonni bajarilmoqda statusiga o'tkazish
    job.status = "in_progress";
    job.updatedAt = new Date();
    await job.save();
    
    // Barcha arizalarni rad etish
    await Application.updateMany(
      { jobId: job.jobId },
      { status: "rejected", updatedAt: new Date() }
    );
    
    // Qabul qilingan arizani topish (oxirgi ariza)
    const lastApp = await Application.findOne({ 
      jobId: job.jobId 
    }).sort({ createdAt: -1 });
    
    if (lastApp) {
      lastApp.status = "accepted";
      lastApp.updatedAt = new Date();
      await lastApp.save();
      
      // Freelancerga xabar berish
      try {
        await bot.telegram.sendMessage(
          lastApp.freelancerId,
          `✅ Sizning arizangiz qabul qilindi!\n\n` +
          `📋 Ish: ${escapeMarkdownV2(job.title)}\n` +
          `🆔 E'lon raqami: #${job.jobId}\n\n` +
          `Ish beruvchi bilan bog'laning: @${user.username || "username yo'q"}`,
          { parse_mode: "Markdown" }
        );
      } catch (e) {
        // Foydalanuvchi botni blocklagan bo'lishi mumkin
      }
    }
    
    await ctx.reply(
      `✅ Ish bajaruvchi tanlandi!\n\n` +
      `E'lon #${job.jobId} "Bajarilmoqda" statusiga o'tdi.`
    );
  });
  
  // Arizani rad etish
  bot.action(/reject_app_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const jobId = parseInt(ctx.match[1]);
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    // E'lonni topish
    const job = await Job.findOne({ jobId, clientId: userId });
    if (!job) {
      return ctx.reply("❌ E'lon topilmadi!");
    }
    
    // Oxirgi arizani rad etish
    const lastApp = await Application.findOne({ 
      jobId: job.jobId 
    }).sort({ createdAt: -1 });
    
    if (lastApp) {
      lastApp.status = "rejected";
      lastApp.updatedAt = new Date();
      await lastApp.save();
      
      // Freelancerga xabar berish
      try {
        await bot.telegram.sendMessage(
          lastApp.freelancerId,
          `❌ Sizning arizangiz rad etildi!\n\n` +
          `📋 Ish: ${escapeMarkdownV2(job.title)}\n` +
          `🆔 E'lon raqami: #${job.jobId}`,
          { parse_mode: "Markdown" }
        );
      } catch (e) {
        // Foydalanuvchi botni blocklagan bo'lishi mumkin
      }
    }
    
    await ctx.reply(`❌ Ariza rad etildi!`);
  });
  
  // Orqaga qaytish
  bot.action("back_to_jobs", async (ctx) => {
    await ctx.answerCbQuery();
    // Bu yerda faol e'lonlarni qayta ko'rsatish mumkin
    await ctx.reply("📋 Faol e'lonlarim menyusiga qayting.");
  });
};

module.exports = clientHandler;