// handlers/jobs.js - Ish e'lonlari bilan ishlash
const Job = require("../db/Job");
const User = require("../db/User");
const { Markup } = require("telegraf");
const { mainMenuClient, cancelKeyboard } = require("../utils/keyboards");
const { 
  sanitizeInput, 
  checkRateLimit, 
  getSafeErrorMessage,
  escapeMarkdownV2
} = require("../utils/security");

// Vaqtinchalik ma'lumotlar uchun Map
const jobTempData = new Map(); // userId -> { step, data, currentMsgId }

// Session cleanup
function startJobSessionCleanup() {
  setInterval(() => {
    const now = Date.now();
    for (const [userId, data] of jobTempData.entries()) {
      if (now - data.lastActivity > 30 * 60 * 1000) { // 30 daqiqa
        jobTempData.delete(userId);
      }
    }
  }, 5 * 60 * 1000); // 5 daqiqada bir
}

startJobSessionCleanup();

// Ish e'loni yaratish validatsiyalari
const validateJobTitle = (text) => {
  const clean = sanitizeInput(text);
  if (clean.length < 5) 
    return { valid: false, error: "Sarlavha juda qisqa (kamida 5 belgi)" };
  if (clean.length > 100) 
    return { valid: false, error: "Sarlavha juda uzun (max 100 belgi)" };
  return { valid: true, value: clean };
};

const validateJobDescription = (text) => {
  const clean = sanitizeInput(text);
  if (clean.length < 20) 
    return { valid: false, error: "Tavsif juda qisqa (kamida 20 belgi)" };
  if (clean.length > 2000) 
    return { valid: false, error: "Tavsif juda uzun (max 2000 belgi)" };
  return { valid: true, value: clean };
};

const validatePriceRange = (text) => {
  const clean = text.trim();
  if (clean.length < 3) 
    return { valid: false, error: "Narx juda qisqa" };
  if (clean.length > 100) 
    return { valid: false, error: "Narx juda uzun" };
  return { valid: true, value: clean };
};

const validateDuration = (text) => {
  const clean = text.trim();
  if (clean.length < 3) 
    return { valid: false, error: "Muddat juda qisqa" };
  if (clean.length > 100) 
    return { valid: false, error: "Muddat juda uzun" };
  return { valid: true, value: clean };
};

// Eski xabarni o'chirish
const deleteOldMessage = async (bot, chatId, messageId) => {
  try {
    if (messageId) {
      await bot.telegram.deleteMessage(chatId, messageId);
    }
  } catch (e) {
    // Xabar allaqachon o'chirilgan
  }
};

const jobsHandler = (bot) => {
  // Yangi e'lon joylash - faqat clientlar uchun
  bot.hears("➕ Yangi e'lon joylash", async (ctx) => {
    const userId = ctx.from.id;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
        `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Faqat clientlar e'lon joylashi mumkin
    if (user.role !== "client") {
      return ctx.reply("❌ Faqat ish beruvchilar e'lon joylashi mumkin!");
    }
    
    // Eski xabarni o'chirish
    const data = jobTempData.get(userId) || {};
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
    
    // Yangi e'lon yaratish jarayonini boshlash
    jobTempData.set(userId, {
      step: "title",
      data: { clientId: userId },
      lastActivity: Date.now()
    });
    
    const msg = await ctx.reply(
      "📋 *Yangi ish e'loni yaratish*\n\n" +
      "📝 E'loningiz uchun sarlavha yozing:\n" +
      "_Misol: Telegram bot yaratish kerak_",
      { 
        parse_mode: "Markdown",
        ...cancelKeyboard 
      }
    );
    
    jobTempData.get(userId).currentMsgId = msg.message_id;
  });
  
  // Matn kiritish - e'lon yaratish jarayonida
  bot.on("text", async (ctx) => {
    const userId = ctx.from.id;
    const text = ctx.message.text.trim();
    const data = jobTempData.get(userId);
    
    if (!data) return;
    
    // Bekor qilish
    if (text === "❌ Bekor qilish") {
      await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
      jobTempData.delete(userId);
      
      const user = await User.findOne({ userId });
      const menu = user?.role === "client" ? mainMenuClient : mainMenuFreelancer;
      
      return ctx.reply("❌ E'lon yaratish bekor qilindi!", menu);
    }
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`
      );
    }
    
    // Activity yangilash
    data.lastActivity = Date.now();
    jobTempData.set(userId, data);
    
    try {
      // QADAM 1: Sarlavha
      if (data.step === "title") {
        const validation = validateJobTitle(text);
        if (!validation.valid) {
          return ctx.reply(`❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`);
        }
        
        data.data.title = validation.value;
        data.step = "description";
        jobTempData.set(userId, data);
        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
        
        const msg = await ctx.reply(
          `✅ Sarlavha: ${validation.value}\n\n` +
          "📝 Endi ishning batafsil tavsifini yozing:\n" +
          "_Nima qilinishi kerak, qanday natija kerak_",
          { parse_mode: "Markdown", ...cancelKeyboard }
        );
        
        data.currentMsgId = msg.message_id;
        jobTempData.set(userId, data);
        return;
      }
      
      // QADAM 2: Tavsif
      if (data.step === "description") {
        const validation = validateJobDescription(text);
        if (!validation.valid) {
          return ctx.reply(`❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`);
        }
        
        data.data.description = validation.value;
        data.step = "category";
        jobTempData.set(userId, data);
        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
        
        // Kategoriyalarni tanlash
        const categories = require("../utils/categories");
        const buttons = categories.map(cat => 
          Markup.button.callback(cat, `jobcat_${encodeURIComponent(cat)}`)
        );
        
        // 2 ustunli qilish
        const rows = [];
        for (let i = 0; i < buttons.length; i += 2) {
          rows.push(buttons.slice(i, i + 2));
        }
        
        rows.push([Markup.button.callback("✏️ Boshqa kategoriya", "jobcat_other")]);
        rows.push([Markup.button.callback("❌ Bekor qilish", "jobcat_cancel")]);
        
        const msg = await ctx.reply(
          `✅ Tavsif saqlandi!\n\n` +
          "💼 Kategoriyani tanlang:",
          Markup.inlineKeyboard(rows)
        );
        
        data.currentMsgId = msg.message_id;
        jobTempData.set(userId, data);
        return;
      }
      
      // QADAM 3: Boshqa kategoriya
      if (data.step === "custom_category") {
        const validation = validateJobTitle(text); // same validation as title
        if (!validation.valid) {
          return ctx.reply(`❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`);
        }
        
        data.data.category = validation.value;
        data.step = "technologies";
        jobTempData.set(userId, data);
        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
        
        const msg = await ctx.reply(
          `✅ Kategoriya: ${validation.value}\n\n` +
          "📚 Agar texnologiyalar talabi bo'lsa, ularni yozing:\n" +
          "_Misol: JavaScript, React, Node.js_\n\n" +
          "Yoki \"Yo'q\" deb yozing",
          { ...cancelKeyboard }
        );
        
        data.currentMsgId = msg.message_id;
        jobTempData.set(userId, data);
        return;
      }
      
      // QADAM 4: Texnologiyalar
      if (data.step === "technologies") {
        const clean = text.trim();
        if (clean.toLowerCase() !== "yo'q" && clean.length > 0) {
          data.data.technologies = clean;
        }
        
        data.step = "price";
        jobTempData.set(userId, data);
        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
        
        const msg = await ctx.reply(
          `✅ ${data.data.technologies ? `Texnologiyalar: ${data.data.technologies}\n\n` : ""}` +
          "💰 Byudjetni yozing:\n" +
          "_Misol: 2-5 mln so'm_\n\n" +
          "Yoki \"Kelishiladi\" deb yozing",
          { ...cancelKeyboard }
        );
        
        data.currentMsgId = msg.message_id;
        jobTempData.set(userId, data);
        return;
      }
      
      // QADAM 5: Narx
      if (data.step === "price") {
        const validation = validatePriceRange(text);
        if (!validation.valid) {
          return ctx.reply(`❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`);
        }
        
        data.data.priceRange = validation.value;
        data.step = "duration";
        jobTempData.set(userId, data);
        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
        
        const msg = await ctx.reply(
          `✅ Byudjet: ${validation.value}\n\n` +
          "📅 Bajarish muddatini yozing:\n" +
          "_Misol: 2 hafta_\n\n" +
          "Yoki \"Shoshilinch\" deb yozing",
          { ...cancelKeyboard }
        );
        
        data.currentMsgId = msg.message_id;
        jobTempData.set(userId, data);
        return;
      }
      
      // QADAM 6: Muddat
      if (data.step === "duration") {
        const validation = validateDuration(text);
        if (!validation.valid) {
          return ctx.reply(`❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`);
        }
        
        data.data.duration = validation.value;
        jobTempData.set(userId, data);
        
        // E'lonni saqlash
        await finishJobCreation(bot, ctx, data);
      }
    } catch (error) {
      console.error("Ish e'loni yaratish xatosi:", error);
      ctx.reply(getSafeErrorMessage(error));
      jobTempData.delete(userId);
    }
  });
  
  // Kategoriya tanlash
  bot.action(/jobcat_(.+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 15, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }
    
    const data = jobTempData.get(userId);
    if (!data || data.step !== "category") return;
    
    const chosen = decodeURIComponent(ctx.match[1]);
    
    // Bekor qilish
    if (chosen === "cancel") {
      await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
      jobTempData.delete(userId);
      
      const user = await User.findOne({ userId });
      const menu = user?.role === "client" ? mainMenuClient : mainMenuFreelancer;
      
      return ctx.reply("❌ E'lon yaratish bekor qilindi!", menu);
    }
    
    // Boshqa kategoriya
    if (chosen === "other") {
      data.step = "custom_category";
      jobTempData.set(userId, data);
      
      await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
      
      const msg = await ctx.reply(
        "✏️ Kategoriyani yozing:",
        cancelKeyboard
      );
      
      data.currentMsgId = msg.message_id;
      jobTempData.set(userId, data);
      return;
    }
    
    // Tanlangan kategoriya
    data.data.category = chosen;
    data.step = "technologies";
    jobTempData.set(userId, data);
    
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
    
    const msg = await ctx.reply(
      `✅ Kategoriya: ${chosen}\n\n` +
      "📚 Agar texnologiyalar talabi bo'lsa, ularni yozing:\n" +
      "_Misol: JavaScript, React, Node.js_\n\n" +
      "Yoki \"Yo'q\" deb yozing",
      { ...cancelKeyboard }
    );
    
    data.currentMsgId = msg.message_id;
    jobTempData.set(userId, data);
  });
  
  // Faol e'lonlarim - client uchun
  bot.hears("📋 Faol e'lonlarim", async (ctx) => {
    const userId = ctx.from.id;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
        `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Faqat clientlar o'z e'lonlarini ko'rishi mumkin
    if (user.role !== "client") {
      return ctx.reply("❌ Faqat ish beruvchilar e'lonlarini ko'rishi mumkin!");
    }
    
    // Faol e'lonlarni olish
    const jobs = await Job.find({ 
      clientId: userId, 
      status: { $in: ["active", "in_progress"] } 
    }).sort({ createdAt: -1 });
    
    if (jobs.length === 0) {
      return ctx.reply("📭 Sizda hozir faol e'lonlar yo'q.");
    }
    
    // E'lonlarni ko'rsatish
    for (let i = 0; i < Math.min(jobs.length, 5); i++) {
      const job = jobs[i];
      const jobText = job.getJobText();
      const statusText = job.getStatusText();
      
      await ctx.reply(
        `${jobText}\n\nStatus: ${statusText}`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "📝 Tahrirlash", callback_data: `edit_job_${job.jobId}` },
                { text: "❌ Bekor qilish", callback_data: `cancel_job_${job.jobId}` }
              ]
            ]
          }
        }
      );
    }
    
    if (jobs.length > 5) {
      await ctx.reply(`_va yana ${jobs.length - 5} ta e'lon..._`, { parse_mode: "Markdown" });
    }
  });
  
  // E'lonni bekor qilish
  bot.action(/cancel_job_(\d+)/, async (ctx) => {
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
    
    // Statusni yangilash
    job.status = "cancelled";
    job.updatedAt = new Date();
    await job.save();
    
    await ctx.reply(`✅ E'lon bekor qilindi!\n\n#${jobId} - ${job.title}`);
  });
};

// E'lon yaratishni yakunlash
async function finishJobCreation(bot, ctx, data) {
  try {
    const userId = ctx.from.id;
    
    // Yangi jobId generatsiya qilish
    const lastJob = await Job.findOne().sort({ jobId: -1 });
    const newJobId = lastJob ? lastJob.jobId + 1 : 100000;
    
    // E'lonni saqlash
    const job = await Job.create({
      jobId: newJobId,
      clientId: data.data.clientId,
      title: data.data.title,
      description: data.data.description,
      category: data.data.category,
      technologies: data.data.technologies,
      priceRange: data.data.priceRange,
      duration: data.data.duration,
      status: "active"
    });
    
    // Eski xabarni o'chirish
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);
    jobTempData.delete(userId);
    
    // E'lon matnini olish
    const jobText = job.getJobText();
    
    await ctx.reply(
      `✅ *E'lon muvaffaqiyatli yaratildi!*\n\n` +
      `${jobText}\n\n` +
      `🆔 E'lon raqami: #${job.jobId}`,
      { 
        parse_mode: "Markdown",
        ...mainMenuClient
      }
    );
  } catch (error) {
    console.error("E'lon saqlash xatosi:", error);
    ctx.reply("❌ Xatolik yuz berdi. E'lon yaratishda muammo yuzaga keldi.");
    jobTempData.delete(ctx.from.id);
  }
}

module.exports = jobsHandler;