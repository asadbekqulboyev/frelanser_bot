// handlers/messages.js - Xabarlar tizimi
const Message = require("../db/Message");
const User = require("../db/User");
const Job = require("../db/Job");
const Application = require("../db/Application");
const { Markup } = require("telegraf");
const { 
  checkRateLimit, 
  getSafeErrorMessage,
  escapeMarkdownV2
} = require("../utils/security");

// Vaqtinchalik chat sessiyalari
const chatSessions = new Map(); // userId -> { chatId, partnerId }

const messagesHandler = (bot) => {
  // Faol loyihalarim - freelancer uchun
  bot.hears("⚙️ Faol loyihalarim", async (ctx) => {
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
    
    let jobs = [];
    
    if (user.role === "freelancer") {
      // Freelancer qabul qilgan faol ishlarni olish
      jobs = await Job.find({ 
        freelancerId: userId,
        status: "in_progress"
      }).sort({ createdAt: -1 });
    } else {
      // Client bergan faol ishlarni olish
      jobs = await Job.find({ 
        clientId: userId,
        status: "in_progress"
      }).sort({ createdAt: -1 });
    }
    
    if (jobs.length === 0) {
      return ctx.reply("📭 Sizda hozir faol loyihalar yo'q.");
    }
    
    // Ishlarni ko'rsatish
    for (let i = 0; i < Math.min(jobs.length, 5); i++) {
      const job = jobs[i];
      const jobText = job.getJobText();
      const statusText = job.getStatusText();
      
      // Partner ma'lumotlarini olish
      const partnerId = user.role === "freelancer" ? job.clientId : job.freelancerId;
      const partner = await User.findOne({ userId: partnerId });
      const partnerName = partner ? partner.firstName : "Noma'lum foydalanuvchi";
      const partnerUsername = partner ? (partner.username ? `@${partner.username}` : "username yo'q") : "Noma'lum";
      
      await ctx.reply(
        `${jobText}\n\n` +
        `Status: ${statusText}\n` +
        `👤 Partner: ${escapeMarkdownV2(partnerName)} ${partnerUsername}`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "💬 Xabar yozish", callback_data: `chat_${job.jobId}` }
              ]
            ]
          }
        }
      );
    }
    
    if (jobs.length > 5) {
      await ctx.reply(`_va yana ${jobs.length - 5} ta loyiha..._`, { parse_mode: "Markdown" });
    }
  });
  
  // Chatni ochish
  bot.action(/chat_(\d+)/, async (ctx) => {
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
    
    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }
    
    // Ishni topish
    const job = await Job.findOne({ jobId });
    if (!job) {
      return ctx.reply("❌ Ish topilmadi!");
    }
    
    // Foydalanuvchi bu ishga ruxsat etilganligini tekshirish
    if (user.role === "freelancer" && job.freelancerId !== userId) {
      return ctx.reply("❌ Sizga bu chatga ruxsat yo'q!");
    }
    
    if (user.role === "client" && job.clientId !== userId) {
      return ctx.reply("❌ Sizga bu chatga ruxsat yo'q!");
    }
    
    // Partner aniqlash
    const partnerId = user.role === "freelancer" ? job.clientId : job.freelancerId;
    const partner = await User.findOne({ userId: partnerId });
    const partnerName = partner ? partner.firstName : "Noma'lum foydalanuvchi";
    
    // Chat sessiyasini saqlash
    chatSessions.set(userId, {
      chatId: jobId,
      partnerId: partnerId,
      jobId: jobId
    });
    
    // Oxirgi xabarlarni olish
    const messages = await Message.find({ 
      chatId: jobId 
    }).sort({ createdAt: -1 }).limit(10);
    
    let chatHistory = `💬 *Chat: ${escapeMarkdownV2(job.title)}*\n`;
    chatHistory += `👤 Partner: ${escapeMarkdownV2(partnerName)}\n\n`;
    
    if (messages.length === 0) {
      chatHistory += "📭 Hali xabarlar yo'q.\n\n";
    } else {
      // Xabarlarni teskari tartibda ko'rsatish
      for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        const sender = msg.senderId === userId ? "Siz" : partnerName;
        const messageText = msg.getMessageText();
        const fileEmoji = msg.getFileEmoji();
        
        chatHistory += `*${escapeMarkdownV2(sender)}:* ${fileEmoji} ${messageText}\n`;
      }
      chatHistory += "\n";
    }
    
    await ctx.reply(
      chatHistory +
      "Yozishingiz mumkin. Fayl yuborish uchun document/photo/voice yuboring.\n" +
      "Chatdan chiqish uchun /exit_chat yozing.",
      {
        parse_mode: "Markdown",
        reply_markup: {
          remove_keyboard: true
        }
      }
    );
  });
  
  // Matn xabarlarini qabul qilish
  bot.on("text", async (ctx) => {
    const userId = ctx.from.id;
    const text = ctx.message.text;
    const session = chatSessions.get(userId);
    
    if (!session || text.startsWith("/")) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`
      );
    }
    
    // Xabarni saqlash
    const lastMessage = await Message.findOne().sort({ messageId: -1 });
    const newMessageId = lastMessage ? lastMessage.messageId + 1 : 300000;
    
    const message = await Message.create({
      messageId: newMessageId,
      chatId: session.chatId,
      senderId: userId,
      receiverId: session.partnerId,
      text: text,
      isRead: false
    });
    
    // Partnerga xabar yuborish
    try {
      const messageText = message.getMessageText();
      await ctx.telegram.sendMessage(
        session.partnerId,
        `💬 *Yangi xabar:*\n${messageText}`,
        { parse_mode: "Markdown" }
      );
    } catch (e) {
      // Partner botni blocklagan bo'lishi mumkin
    }
    
    await ctx.reply("✅ Xabar yuborildi!");
  });
  
  // Fayl xabarlarni qabul qilish
  bot.on(["document", "photo", "voice"], async (ctx) => {
    const userId = ctx.from.id;
    const session = chatSessions.get(userId);
    
    if (!session) return;
    
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Fayl yuborish uchun ${rateCheck.retryAfter}s kutib turing.`
      );
    }
    
    let fileId, fileType;
    
    if (ctx.message.document) {
      fileId = ctx.message.document.file_id;
      fileType = "document";
    } else if (ctx.message.photo) {
      fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
      fileType = "photo";
    } else if (ctx.message.voice) {
      fileId = ctx.message.voice.file_id;
      fileType = "voice";
    }
    
    // Xabarni saqlash
    const lastMessage = await Message.findOne().sort({ messageId: -1 });
    const newMessageId = lastMessage ? lastMessage.messageId + 1 : 300000;
    
    const message = await Message.create({
      messageId: newMessageId,
      chatId: session.chatId,
      senderId: userId,
      receiverId: session.partnerId,
      fileId: fileId,
      fileType: fileType,
      isRead: false
    });
    
    // Partnerga xabar yuborish
    try {
      const fileEmoji = message.getFileEmoji();
      await ctx.telegram.sendMessage(
        session.partnerId,
        `💬 *Yangi xabar:*\n${fileEmoji} Fayl yuborildi`
      );
    } catch (e) {
      // Partner botni blocklagan bo'lishi mumkin
    }
    
    await ctx.reply("✅ Fayl yuborildi!");
  });
  
  // Chatdan chiqish
  bot.command("exit_chat", async (ctx) => {
    const userId = ctx.from.id;
    const session = chatSessions.get(userId);
    
    if (!session) {
      return ctx.reply("❌ Siz chatda emassiz!");
    }
    
    chatSessions.delete(userId);
    
    await ctx.reply("✅ Chatdan chiqildi!", {
      reply_markup: {
        remove_keyboard: true
      }
    });
  });
};

module.exports = messagesHandler;