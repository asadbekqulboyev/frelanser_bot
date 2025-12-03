// handlers/freelancer.js - Freelancer funksionalligi (To'liq versiya)
const { Markup } = require("telegraf");
const Job = require("../db/Job");
const User = require("../db/User");
const Application = require("../db/Application");
const {
  checkRateLimit,
  getSafeErrorMessage,
  escapeMarkdownV2,
} = require("../utils/security");
const { mainMenuFreelancer } = require("../utils/keyboards");

const freelancerHandler = (bot) => {
  // Yangi ishlar - freelancer uchun
  bot.hears("🔍 Yangi ishlar", async (ctx) => {
    await ctx.reply("✅ Yangi ishlar funksiyasi ishlayapti!");
    const userId = ctx.from.id;
    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱️ Juda ko'p so'rov yuborildi.\n\n` +
          `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }

    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }

    // Faqat freelancerlar ishlarni ko'rishi mumkin
    if (user.role !== "freelancer") {
      return ctx.reply("❌ Faqat freelancerlar ishlarni ko'rishi mumkin!");
    }

    // Yangi ishlarni olish
    const jobs = await Job.find({
      status: "active",
    })
      .sort({ createdAt: -1 })
      .limit(20);

    if (jobs.length === 0) {
      return ctx.reply("📭 Hozir yangi ishlar yo'q.");
    }

    // Ishlarni ko'rsatish
    for (let i = 0; i < Math.min(jobs.length, 5); i++) {
      const job = jobs[i];
      const jobText = job.getJobText();
      const statusText = job.getStatusText();

      // Client ma'lumotlarini olish
      const client = await User.findOne({ userId: job.clientId });
      const clientName = client ? client.firstName : "Noma'lum client";

      await ctx.reply(
        `${jobText}\n\n` +
          `Status: ${statusText}\n` +
          `👤 Client: ${escapeMarkdownV2(clientName)}`,
        {
          parse_mode: "MarkdownV2",
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "📝 Ariza yozish",
                  callback_data: `apply_job_${job.jobId}`,
                },
              ],
            ],
          },
        }
      );
    }

    if (jobs.length > 5) {
      await ctx.reply(`_va yana ${jobs.length - 5} ta ish..._`, {
        parse_mode: "MarkdownV2",
      });
    }
  });

  // Ariza yozish
  bot.action(/apply_job_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const jobId = parseInt(ctx.match[1]);

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱️ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }

    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }

    // Faqat freelancerlar ariza yozishi mumkin
    if (user.role !== "freelancer") {
      return ctx.reply("❌ Faqat freelancerlar ariza yozishi mumkin!");
    }

    // Ishni topish
    const job = await Job.findOne({ jobId, status: "active" });
    if (!job) {
      return ctx.reply("❌ Ish topilmadi yoki faol emas!");
    }

    // Avval ariza yozilganligini tekshirish
    const existingApp = await Application.findOne({
      jobId: jobId,
      freelancerId: userId,
    });

    if (existingApp) {
      return ctx.reply("❌ Siz allaqachon ariza yozib bo'lgansiz!");
    }

    // Ariza sessiyasini saqlash
    ctx.session = ctx.session || {};
    ctx.session.applyData = {
      jobId: jobId,
      clientId: job.clientId,
      step: "coverLetter",
    };

    await ctx.reply(
      `📝 *Ariza yozish*\n\n` +
        `📋 Ish: ${escapeMarkdownV2(job.title)}\n\n` +
        `Iltimos, motivatsion xatingizni yozing:\n` +
        `_Nima uchun siz bu ishni qila olasiz?_`,
      { parse_mode: "MarkdownV2" }
    );
  });

  // Ariza matnini qabul qilish
  bot.on("text", async (ctx) => {
    if (!ctx.session || !ctx.session.applyData) {
      return next();
    }
    const userId = ctx.from.id;
    const text = ctx.message.text.trim();
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱️ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`
      );
    }

    try {
      const applyData = ctx.session.applyData;
      if (applyData.step === "coverLetter") {
        applyData.coverLetter = text;
        applyData.step = "price";
        ctx.session.applyData = applyData;

        await ctx.reply(
          `✅ Motivatsion xat saqlandi!\n\n` +
            `💰 Taklif qilayotgan narxingizni yozing:\n` +
            `_Misol: 2 mln so'm, 500$ yoki Kelishiladi_`
        );
        return;
      }

      if (applyData.step === "price") {
        applyData.price = text;
        applyData.step = "duration";
        ctx.session.applyData = applyData;

        await ctx.reply(
          `✅ Narx saqlandi: ${text}\n\n` +
            `📅 Bajarish muddatini yozing:\n` +
            `_Misol: 2 hafta, 1 oy yoki Kelishiladi_`
        );
        return;
      }

      if (applyData.step === "duration") {
        applyData.duration = text;
        // Ariza yaratish
        const lastApp = await Application.findOne().sort({ applicationId: -1 });
        const newAppId = lastApp ? lastApp.applicationId + 1 : 200000;

        const application = await Application.create({
          applicationId: newAppId,
          jobId: applyData.jobId,
          freelancerId: userId,
          clientId: applyData.clientId,
          coverLetter: applyData.coverLetter,
          price: applyData.price,
          duration: applyData.duration,
          status: "pending",
        });
        // Clientga xabar berish
        try {
          const job = await Job.findOne({ jobId: applyData.jobId });
          const freelancer = await User.findOne({ userId });

          await bot.telegram.sendMessage(
            applyData.clientId,
            `📥 *Yangi ariza kelib tushdi!*\n\n` +
              `📋 Ish: ${escapeMarkdownV2(job.title)}\n` +
              `👤 Freelancer: ${escapeMarkdownV2(freelancer.firstName)}\n` +
              `📝 Izoh: ${escapeMarkdownV2(
                application.coverLetter || "Izoh yo'q"
              )}\n` +
              `💰 Taklif: ${escapeMarkdownV2(
                application.price || "Kelishiladi"
              )}\n` +
              `📅 Muddati: ${escapeMarkdownV2(
                application.duration || "Kelishiladi"
              )}\n\n` +
              `Ariza raqami: #${application.applicationId}`,
            { parse_mode: "MarkdownV2" }
          );
        } catch (e) {}
        delete ctx.session.applyData;
        await ctx.reply(
          `✅ *Arizangiz muvaffaqiyatli yuborildi!*\n\n` +
            `Ariza raqami: #${application.applicationId}\n` +
            `Status: ⏳ Ko'rib chiqilmoqda\n\n` +
            `Client javobini kuting!`,
          { parse_mode: "MarkdownV2", ...mainMenuFreelancer }
        );
      }
    } catch (error) {
      console.error("Ariza yozish xatosi:", error);
      ctx.reply("❌ Xatolik yuz berdi. Iltimos, keyinroq urinib ko'ring.");
      delete ctx.session?.applyData;
    }
  });

  // Mening arizalarim - freelancer uchun
  bot.hears("📋 Mening arizalarim", async (ctx) => {
    const userId = ctx.from.id;

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 10, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱️ Juda ko'p so'rov yuborildi.\n\n` +
          `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }

    // Foydalanuvchi ro'yxatdan o'tganligini tekshirish
    const user = await User.findOne({ userId });
    if (!user) {
      return ctx.reply("❌ Avval ro'yxatdan o'tishingiz kerak. /start");
    }

    // Faqat freelancerlar arizalarini ko'rishi mumkin
    if (user.role !== "freelancer") {
      return ctx.reply("❌ Faqat freelancerlar arizalarini ko'rishi mumkin!");
    }

    // Arizalarni olish
    const applications = await Application.find({
      freelancerId: userId,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    if (applications.length === 0) {
      return ctx.reply("📭 Siz hali ariza yozmagansiz.");
    }

    // Arizalarni ko'rsatish
    for (let i = 0; i < Math.min(applications.length, 5); i++) {
      const app = applications[i];
      const job = await Job.findOne({ jobId: app.jobId });
      const jobTitle = job ? job.title : "Noma'lum ish";

      const appText = app.getApplicationText();
      const statusText = app.getStatusText();

      await ctx.reply(
        `${appText}\n\n` +
          `📋 Ish: ${escapeMarkdownV2(jobTitle)}\n` +
          `Status: ${statusText}`,
        {
          parse_mode: "MarkdownV2",
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: "❌ Ariza bekor qilish",
                  callback_data: `cancel_app_${app.applicationId}`,
                },
              ],
            ],
          },
        }
      );
    }

    if (applications.length > 5) {
      await ctx.reply(`_va yana ${applications.length - 5} ta ariza..._`, {
        parse_mode: "MarkdownV2",
      });
    }
  });

  // Ariza bekor qilish
  bot.action(/cancel_app_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const appId = parseInt(ctx.match[1]);

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.answerCbQuery(`⏱️ ${rateCheck.retryAfter}s kutib turing`, {
        show_alert: true,
      });
    }

    // Ariza topish
    const application = await Application.findOne({
      applicationId: appId,
      freelancerId: userId,
    });

    if (!application) {
      return ctx.reply("❌ Ariza topilmadi!");
    }

    // Faqat "pending" statusidagi arizalarni bekor qilish mumkin
    if (application.status !== "pending") {
      return ctx.reply(
        `❌ Ariza ${application.getStatusText()} statusida, bekor qilish mumkin emas!`
      );
    }

    // Ariza statusini yangilash
    application.status = "cancelled";
    application.updatedAt = new Date();
    await application.save();

    await ctx.reply(`✅ Ariza bekor qilindi!\n\nAriza #${appId}`);
  });

  console.log("✅ freelancerHandler ishga tushdi!");
};

module.exports = freelancerHandler;
