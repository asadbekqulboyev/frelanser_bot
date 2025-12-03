// handlers/completed.js - Tugallangan ishlar tizimi
const Job = require("../db/Job");
const User = require("../db/User");
const Review = require("../db/Review");
const { Markup } = require("telegraf");
const {
  checkRateLimit,
  getSafeErrorMessage,
  escapeMarkdownV2,
} = require("../utils/security");

// Vaqtinchalik sharh sessiyalari
const reviewSessions = new Map(); // userId -> { jobId, reviewedId }

const completedHandler = (bot) => {
  bot.hears("✅ Tugallangan ishlar", async (ctx) => {
    const userId = ctx.from.id;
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
      // Freelancer tugallagan ishlarni olish
      jobs = await Job.find({
        freelancerId: userId,
        status: "completed",
      })
        .sort({ completedAt: -1 })
        .limit(20);
    } else {
      // Client tugallagan ishlarni olish
      jobs = await Job.find({
        clientId: userId,
        status: "completed",
      })
        .sort({ completedAt: -1 })
        .limit(20);
    }

    if (jobs.length === 0) {
      return ctx.reply("📭 Sizda hali tugallangan ishlar yo'q.");
    }

    // Ishlarni ko'rsatish
    for (let i = 0; i < Math.min(jobs.length, 5); i++) {
      const job = jobs[i];
      const jobText = job.getJobText();
      const statusText = job.getStatusText();

      // Partner ma'lumotlarini olish
      const partnerId =
        user.role === "freelancer" ? job.clientId : job.freelancerId;
      const partner = await User.findOne({ userId: partnerId });
      const partnerName = partner
        ? partner.firstName
        : "Noma'lum foydalanuvchi";

      // Sharhni tekshirish
      const review = await Review.findOne({
        jobId: job.jobId,
        reviewerId: userId,
      });

      const hasReview = !!review;
      const reviewText = hasReview
        ? "\n⭐ Sharh berilgan"
        : "\n📝 Sharh berish";

      await ctx.reply(
        `${jobText}\n\n` +
          `Status: ${statusText}\n` +
          `👤 Partner: ${escapeMarkdownV2(partnerName)}${reviewText}`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              hasReview
                ? [
                    {
                      text: "⭐ Sharhni ko'rish",
                      callback_data: `view_review_${job.jobId}`,
                    },
                  ]
                : [
                    {
                      text: "📝 Sharh berish",
                      callback_data: `review_${job.jobId}`,
                    },
                  ],
            ],
          },
        }
      );
    }

    if (jobs.length > 5) {
      await ctx.reply(`_va yana ${jobs.length - 5} ta ish..._`, {
        parse_mode: "Markdown",
      });
    }
  });

  // Sharh berish
  bot.action(/review_(\d+)/, async (ctx) => {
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
    const job = await Job.findOne({ jobId, status: "completed" });
    if (!job) {
      return ctx.reply("❌ Ish topilmadi yoki tugallanmagan!");
    }

    // Foydalanuvchi bu ishda ishtirok etganligini tekshirish
    if (user.role === "freelancer" && job.freelancerId !== userId) {
      return ctx.reply("❌ Siz bu ishda ishtirok etmagansiz!");
    }

    if (user.role === "client" && job.clientId !== userId) {
      return ctx.reply("❌ Siz bu ishni bermagansiz!");
    }

    // Oldin sharh berilganligini tekshirish
    const existingReview = await Review.findOne({
      jobId: jobId,
      reviewerId: userId,
    });

    if (existingReview) {
      return ctx.reply("❌ Siz allaqachon sharh bergansiz!");
    }

    // Sharh berish uchun partner aniqlash
    const reviewedId =
      user.role === "freelancer" ? job.clientId : job.freelancerId;

    // Sharh sessiyasini saqlash
    reviewSessions.set(userId, {
      jobId: jobId,
      reviewedId: reviewedId,
      reviewerRole: user.role,
    });

    await ctx.reply(
      `⭐ *Sharh berish*\n\n` +
        `📋 Ish: ${escapeMarkdownV2(job.title)}\n\n` +
        `Iltimos, 1 dan 5 gacha reyting bering:`,
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            ["⭐⭐⭐⭐⭐", "⭐⭐⭐⭐", "⭐⭐⭐", "⭐⭐", "⭐"].map(
              (stars, index) => ({
                text: stars,
                callback_data: `rating_${5 - index}_${jobId}`,
              })
            ),
          ],
        },
      }
    );
  });

  // Reyting tanlash
  bot.action(/rating_(\d+)_(\d+)/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = ctx.from.id;
    const rating = parseInt(ctx.match[1]);
    const jobId = parseInt(ctx.match[2]);

    const session = reviewSessions.get(userId);
    if (!session) {
      return ctx.reply("❌ Sharh sessiyasi tugagan!");
    }

    session.rating = rating;
    reviewSessions.set(userId, session);

    await ctx.reply(
      `✅ ${"⭐".repeat(rating)} tanlandi!\n\n` +
        "Izohingizni yozing (ixtiyoriy):"
    );
  });

  // Izoh qabul qilish
  bot.on("text", async (ctx) => {
    const userId = ctx.from.id;
    const text = ctx.message.text;
    const session = reviewSessions.get(userId);

    // Bu sharh jarayonimi?
    if (!session || !session.rating) {
      return next();
    }

    // Rate limiting
    const rateCheck = checkRateLimit(userId, 5, 60000);
    if (!rateCheck.allowed) {
      return ctx.reply(
        `⏱ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`
      );
    }

    // Sharhni saqlash
    const lastReview = await Review.findOne().sort({ reviewId: -1 });
    const newReviewId = lastReview ? lastReview.reviewId + 1 : 400000;

    const reviewType =
      session.reviewerRole === "freelancer"
        ? "freelancer_to_client"
        : "client_to_freelancer";

    const review = await Review.create({
      reviewId: newReviewId,
      jobId: session.jobId,
      reviewerId: userId,
      reviewedId: session.reviewedId,
      rating: session.rating,
      comment: text,
      type: reviewType,
    });

    // Foydalanuvchi reytingini yangilash
    const ratingInfo = await Review.updateUserRating(session.reviewedId);
    await User.updateOne(
      { userId: session.reviewedId },
      {
        rating: ratingInfo.rating,
        reviews: ratingInfo.reviews,
      }
    );

    // Sessiyani o'chirish
    reviewSessions.delete(userId);

    const stars = "⭐".repeat(review.rating);
    await ctx.reply(
      `✅ *Sharh muvaffaqiyatli saqlandi!*\n\n` +
        `${stars} ${review.rating}/5\n` +
        `📝 ${escapeMarkdownV2(review.comment || "Izoh yo'q")}`,
      { parse_mode: "Markdown" }
    );
  });

  // Sharhni ko'rish
  bot.action(/view_review_(\d+)/, async (ctx) => {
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

    // Sharhni topish
    const review = await Review.findOne({
      jobId: jobId,
      reviewerId: userId,
    });

    if (!review) {
      return ctx.reply("❌ Sharh topilmadi!");
    }

    const job = await Job.findOne({ jobId: jobId });
    const jobTitle = job ? job.title : "Noma'lum ish";

    const reviewText = review.getReviewText();

    await ctx.reply(
      `⭐ *Sizning sharhingiz*\n\n` +
        `📋 Ish: ${escapeMarkdownV2(jobTitle)}\n\n` +
        `${reviewText}`,
      { parse_mode: "Markdown" }
    );
  });

  // Ishni tugallash - client uchun
  bot.action(/complete_job_(\d+)/, async (ctx) => {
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

    // Ishni topish
    const job = await Job.findOne({
      jobId,
      clientId: userId,
      status: "in_progress",
    });
    if (!job) {
      return ctx.reply("❌ Faol ish topilmadi!");
    }

    // Ishni tugallangan statusiga o'tkazish
    job.status = "completed";
    job.completedAt = new Date();
    job.updatedAt = new Date();
    await job.save();

    // Freelancerga xabar berish
    try {
      await ctx.telegram.sendMessage(
        job.freelancerId,
        `✅ Ish tugallandi!\n\n` +
          `📋 ${escapeMarkdownV2(
            job.title
          )} ishi muvaffaqiyatli tugallandi.\n` +
          `Iltimos, clientdan sharh so'rang.`
      );
    } catch (e) {
      // Foydalanuvchi botni blocklagan bo'lishi mumkin
    }

    await ctx.reply(
      `✅ Ish muvaffaqiyatli tugallandi!\n\n` +
        `Endi freelancerdan sharh oling.`
    );
  });
};

module.exports = completedHandler;
