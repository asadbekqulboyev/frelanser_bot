// handlers/testModels.js - Modellarni test qilish
const User = require("../db/User");
const Job = require("../db/Job");
const Application = require("../db/Application");
const Message = require("../db/Message");
const Payment = require("../db/Payment");
const Review = require("../db/Review");

const { Markup } = require("telegraf");
const { mainMenuFreelancer, mainMenuClient } = require("../utils/keyboards");

const testModelsHandler = (bot) => {
  // Test komandasi - faqat admin uchun
  bot.command("testmodels", async (ctx) => {
    const userId = ctx.from.id;
    
    // Admin tekshirish
    const adminIds = process.env.ADMIN_ID.split(",").map(id => parseInt(id.trim()));
    if (!adminIds.includes(userId)) {
      return ctx.reply("❌ Bu komanda faqat adminlar uchun!");
    }
    
    await ctx.reply("🧪 Model testlash menyusi:", Markup.inlineKeyboard([
      [Markup.button.callback("👤 User model test", "test_user")],
      [Markup.button.callback("📋 Job model test", "test_job")],
      [Markup.button.callback("📄 Application model test", "test_application")],
      [Markup.button.callback("💬 Message model test", "test_message")],
      [Markup.button.callback("💰 Payment model test", "test_payment")],
      [Markup.button.callback("⭐ Review model test", "test_review")],
      [Markup.button.callback("🗑 Barcha test ma'lumotlarini o'chirish", "test_cleanup")]
    ]));
  });
  
  // User model test
  bot.action("test_user", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test foydalanuvchi yaratish
      const testUser = await User.create({
        userId: 999999,
        username: "testuser",
        firstName: "Test Foydalanuvchi",
        phone: "+998901234567",
        role: "freelancer",
        category: "Telegram bot / Mini-app",
        age: 25,
        technologies: "JavaScript, Node.js, MongoDB",
        goal: "Tajriba orttirish",
        experience: "2 yillik tajriba",
        priceRange: "2-5 mln so'm",
        isVerified: true
      });
      
      const profileText = testUser.getProfileText();
      
      // Test foydalanuvchini o'chirish
      await User.deleteOne({ userId: 999999 });
      
      await ctx.reply(`✅ User model testi muvaffaqiyatli!\n\n${profileText}`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ User model testida xato: ${error.message}`);
    }
  });
  
  // Job model test
  bot.action("test_job", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test ish e'loni yaratish
      const testJob = await Job.create({
        jobId: 999999,
        clientId: 2109316820, // admin ID
        title: "Test Ish E'loni",
        description: "Bu test e'lon. Haqiqiy ish emas.",
        category: "Telegram bot / Mini-app",
        technologies: "JavaScript, Node.js",
        priceRange: "1-3 mln so'm",
        status: "active"
      });
      
      const jobText = testJob.getJobText();
      const statusText = testJob.getStatusText();
      
      // Test e'lonni o'chirish
      await Job.deleteOne({ jobId: 999999 });
      
      await ctx.reply(`✅ Job model testi muvaffaqiyatli!\n\n${jobText}\n\nStatus: ${statusText}`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ Job model testida xato: ${error.message}`);
    }
  });
  
  // Application model test
  bot.action("test_application", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test ariza yaratish
      const testApplication = await Application.create({
        applicationId: 999999,
        jobId: 123456,
        freelancerId: 2109316820,
        clientId: 2109316820,
        coverLetter: "Bu test ariza. Men bu ishni bajarishga tayyorman.",
        price: "2 mln so'm",
        duration: "2 hafta",
        status: "pending"
      });
      
      const appText = testApplication.getApplicationText();
      const statusText = testApplication.getStatusText();
      
      // Test arizani o'chirish
      await Application.deleteOne({ applicationId: 999999 });
      
      await ctx.reply(`✅ Application model testi muvaffaqiyatli!\n\n${appText}\n\nStatus: ${statusText}`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ Application model testida xato: ${error.message}`);
    }
  });
  
  // Message model test
  bot.action("test_message", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test xabar yaratish
      const testMessage = await Message.create({
        messageId: 999999,
        chatId: 123456,
        senderId: 2109316820,
        receiverId: 2109316820,
        text: "Bu test xabar.",
        isRead: false
      });
      
      const messageText = testMessage.getMessageText();
      const fileEmoji = testMessage.getFileEmoji();
      
      // Test xabarni o'chirish
      await Message.deleteOne({ messageId: 999999 });
      
      await ctx.reply(`✅ Message model testi muvaffaqiyatli!\n\n${fileEmoji} ${messageText}`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ Message model testida xato: ${error.message}`);
    }
  });
  
  // Payment model test
  bot.action("test_payment", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test to'lov yaratish
      const testPayment = await Payment.create({
        paymentId: 999999,
        jobId: 123456,
        clientId: 2109316820,
        freelancerId: 2109316820,
        amount: 2000000,
        currency: "UZS",
        status: "completed",
        paymentMethod: "click",
        transactionId: "TEST123456",
        description: "Test to'lov"
      });
      
      const paymentText = testPayment.getPaymentText();
      const statusText = testPayment.getStatusText();
      
      // Test to'lovni o'chirish
      await Payment.deleteOne({ paymentId: 999999 });
      
      await ctx.reply(`✅ Payment model testi muvaffaqiyatli!\n\n${paymentText}\n\nStatus: ${statusText}`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ Payment model testida xato: ${error.message}`);
    }
  });
  
  // Review model test
  bot.action("test_review", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Test sharh yaratish
      const testReview = await Review.create({
        reviewId: 999999,
        jobId: 123456,
        reviewerId: 2109316820,
        reviewedId: 2109316820,
        rating: 5,
        comment: "A'lo ish bajarildi!",
        type: "client_to_freelancer"
      });
      
      const reviewText = testReview.getReviewText();
      
      // Reytingni hisoblash
      const ratingInfo = await Review.updateUserRating(2109316820);
      
      // Test sharhni o'chirish
      await Review.deleteOne({ reviewId: 999999 });
      
      await ctx.reply(`✅ Review model testi muvaffaqiyatli!\n\n${reviewText}\n\nYangi reyting: ${ratingInfo.rating}/5.0 (${ratingInfo.reviews} sharh)`, {
        parse_mode: "Markdown"
      });
    } catch (error) {
      await ctx.reply(`❌ Review model testida xato: ${error.message}`);
    }
  });
  
  // Barcha test ma'lumotlarini tozalash
  bot.action("test_cleanup", async (ctx) => {
    await ctx.answerCbQuery();
    try {
      // Barcha test ma'lumotlarini o'chirish
      await User.deleteMany({ userId: 999999 });
      await Job.deleteMany({ jobId: 999999 });
      await Application.deleteMany({ applicationId: 999999 });
      await Message.deleteMany({ messageId: 999999 });
      await Payment.deleteMany({ paymentId: 999999 });
      await Review.deleteMany({ reviewId: 999999 });
      
      await ctx.reply("✅ Barcha test ma'lumotlari o'chirildi!");
    } catch (error) {
      await ctx.reply(`❌ Tozalashda xato: ${error.message}`);
    }
  });
};

module.exports = testModelsHandler;