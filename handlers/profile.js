// handlers/profile.js - TAXRIRLANGAN KOD
const User = require("../db/User");
const Job = require("../db/Job");
const Application = require("../db/Application");
const Review = require("../db/Review");
const { Markup } = require("telegraf");
const {
  checkRateLimit,
  getSafeErrorMessage,
  escapeMarkdownV2,
  sanitizeInput,
} = require("../utils/security");
const {
  mainMenuFreelancer,
  mainMenuClient,
  requestPhone,
} = require("../utils/keyboards");

// Maydon nomlari - BUNI BU YERGA OLING
const fieldNames = {
  firstName: "Ism",
  phone: "Telefon raqam",
  technologies: "Texnologiyalar",
  priceRange: "Narx oralig'i",
};

// Vaqtinchalik profil sessiyalari
const profileSessions = new Map(); // userId -> { step, field, currentMsgId }

const profileHandler = (bot) => {
  // Profilni ko'rish
  bot.hears("👤 Profil", async (ctx) => {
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

    // Profil matnini olish
    const profileText = user.getProfileText();

    // Statistikani qo'shish
    let statsText = "";

    if (user.role === "freelancer") {
      const totalJobs = await Job.countDocuments({ freelancerId: userId });
      const completedJobs = await Job.countDocuments({
        freelancerId: userId,
        status: "completed",
      });
      const totalApps = await Application.countDocuments({
        freelancerId: userId,
      });

      statsText =
        `\n\n📊 *Statistika:*\n` +
        `📋 Jami ishlar: ${totalJobs}\n` +
        `✅ Tugallangan: ${completedJobs}\n` +
        `📄 Arizalar: ${totalApps}`;
    } else {
      const totalJobs = await Job.countDocuments({ clientId: userId });
      const activeJobs = await Job.countDocuments({
        clientId: userId,
        status: "active",
      });
      const completedJobs = await Job.countDocuments({
        clientId: userId,
        status: "completed",
      });

      statsText =
        `\n\n📊 *Statistika:*\n` +
        `📋 Jami e'lonlar: ${totalJobs}\n` +
        `🟢 Faol: ${activeJobs}\n` +
        `✅ Tugallangan: ${completedJobs}`;
    }

    await ctx.reply(
      `${profileText}${statsText}\n\n` +
        "⚙️ Profilni tahrirlash uchun quyidagi tugmalardan foydalaning:",
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "✏️ Ismni o'zgartirish",
                callback_data: "edit_firstName",
              },
              {
                text: "📱 Telefonni o'zgartirish",
                callback_data: "edit_phone",
              },
            ],
            user.role === "freelancer"
              ? [
                  {
                    text: "📚 Texnologiyalarni o'zgartirish",
                    callback_data: "edit_technologies",
                  },
                  {
                    text: "💰 Narxni o'zgartirish",
                    callback_data: "edit_priceRange",
                  },
                ]
              : [
                  {
                    text: "💰 Byudjetni o'zgartirish",
                    callback_data: "edit_priceRange",
                  },
                ],
            [{ text: "🔒 Profilni yopish", callback_data: "close_profile" }],
          ],
        },
      }
    );
  });

  // Maydonni tahrirlash
  bot.action(/edit_(\w+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const field = ctx.match[1];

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

    // Maydon nomini o'zbekchaga tarjima qilish
    const currentFieldNames = {
      firstName: "Ism",
      phone: "Telefon raqam",
      technologies: "Texnologiyalar",
      priceRange: user.role === "freelancer" ? "Narx oralig'i" : "Byudjet",
    };

    const fieldName = currentFieldNames[field] || field;

    // Sessiyani saqlash
    profileSessions.set(userId, {
      step: "editing",
      field: field,
      currentMsgId: null,
    });

    let prompt = `✏️ Yangi ${fieldName.toLowerCase()}ni kiriting:`;
    let keyboard = null;

    // Telefon uchun maxsus klaviatura
    if (field === "phone") {
      prompt = `📱 Telefon raqamingizni ulang yoki yangisini kiriting:`;
      keyboard = requestPhone;
    }

    const msg = await ctx.reply(prompt, keyboard || {});
    profileSessions.get(userId).currentMsgId = msg.message_id;
  });

  // Matn kiritish - profil tahrirlash jarayonida
  bot.on("text", async (ctx) => {
    const userId = ctx.from.id;
    const text = ctx.message.text.trim();
    const session = profileSessions.get(userId);

    if (!session || session.step !== "editing") return;

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`
      );
    }

    const field = session.field;
    let value = text;

    // Telefon raqamini formatlash
    if (field === "phone") {
      if (!value.startsWith("+")) value = "+" + value;
      // Oddiy validatsiya
      if (value.replace(/\D/g, "").length < 9) {
        return ctx.reply(
          "❌ Telefon raqam noto'g'ri. Iltimos, qaytadan kiriting."
        );
      }
    }

    // Foydalanuvchini yangilash
    try {
      const update = {};
      update[field] = value;

      await User.updateOne({ userId }, { $set: update });

      // Sessiyani o'chirish
      profileSessions.delete(userId);

      // Yangilangan profilni ko'rsatish
      const user = await User.findOne({ userId });
      const profileText = user.getProfileText();

      await ctx.reply(
        `✅ ${fieldNames[field] || field} muvaffaqiyatli yangilandi!\n\n` +
          `${profileText}`,
        { parse_mode: "Markdown" }
      );
    } catch (error) {
      console.error("Profilni yangilash xatosi:", error);
      ctx.reply("❌ Xatolik yuz berdi. Iltimos, keyinroq urinib ko'ring.");
      profileSessions.delete(userId);
    }
  });

  // Kontakt orqali telefon raqamini qabul qilish
  bot.on("contact", async (ctx) => {
    const userId = ctx.from.id;
    const session = profileSessions.get(userId);

    if (!session || session.field !== "phone") return;

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(`⏱ ${rateCheck.retryAfter}s kutib turing.`);
    }

    let phone = ctx.message.contact.phone_number;
    if (!phone.startsWith("+")) phone = "+" + phone;

    // Foydalanuvchini yangilash
    try {
      await User.updateOne({ userId }, { $set: { phone } });

      // Sessiyani o'chirish
      profileSessions.delete(userId);

      // Reply klaviaturani o'chirish
      await ctx.reply("✅", { reply_markup: { remove_keyboard: true } });

      // Yangilangan profilni ko'rsatish
      const user = await User.findOne({ userId });
      const profileText = user.getProfileText();

      await ctx.reply(
        `✅ Telefon raqam muvaffaqiyatli yangiladi!\n\n` + `${profileText}`,
        { parse_mode: "Markdown" }
      );
    } catch (error) {
      console.error("Telefonni yangilash xatosi:", error);
      ctx.reply("❌ Xatolik yuz berdi. Iltimos, keyinroq urinib ko'ring.");
      profileSessions.delete(userId);
    }
  });

  // Profilni yopish
  bot.action("close_profile", async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;

    // Sessiyani o'chirish
    profileSessions.delete(userId);

    // Asosiy menyuga qaytish
    const user = await User.findOne({ userId });
    const menu =
      user?.role === "freelancer" ? mainMenuFreelancer : mainMenuClient;

    await ctx.reply("✅ Profil yopildi.", menu);
  });

  // Balansni ko'rish
  bot.hears("💰 Balans", async (ctx) => {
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

    // Balans haqida ma'lumot (hozircha namuna sifatida)
    await ctx.reply(
      `💰 *Sizning balansingiz*\n\n` +
        `💳 Hisob: 0 UZS\n\n` +
        `📥 To'lov qilish uchun /deposit yozing\n` +
        `📤 Yechib olish uchun /withdraw yozing`,
      { parse_mode: "Markdown" }
    );
  });

  // Deposit (to'lov qilish)
  bot.command("deposit", async (ctx) => {
    const userId = ctx.from.id;

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
          `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }

    await ctx.reply(
      `💳 *To'lov qilish*\n\n` +
        `Hozircha to'lov tizimi mavjud emas.\n` +
        `To'lov qilish uchun administratorga murojaat qiling.`,
      { parse_mode: "Markdown" }
    );
  });

  // Withdraw (yechib olish)
  bot.command("withdraw", async (ctx) => {
    const userId = ctx.from.id;

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +
          `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`
      );
    }

    await ctx.reply(
      `📤 *Hisobdan yechib olish*\n\n` +
        `Hozircha yechib olish imkoniyati mavjud emas.\n` +
        `Yechib olish uchun administratorga murojaat qiling.`,
      { parse_mode: "Markdown" }
    );
  });
};

module.exports = profileHandler;
// handlers/profile.js - MINIMAL VERSIYA
// const User = require("../db/User");

// module.exports = function profileHandler(bot) {
//   bot.hears("👤 Profil", async (ctx) => {
//     await ctx.reply("Bu profil bo‘limi!");
//   });

//   bot.hears("💰 Balans", async (ctx) => {
//     await ctx.reply("Bu balans bo‘limi!");
//   });

//   bot.hears("📊 Statistika", async (ctx) => {
//     await ctx.reply("Bu statistika bo‘limi!");
//   });

//   bot.hears("⚙️ Sozlamalar", async (ctx) => {
//     await ctx.reply("Bu sozlamalar bo‘limi!");
//   });

//   console.log("profileHandler ishga tushdi!");
// };
