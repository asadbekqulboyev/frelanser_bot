// handlers/register.js — XAVFSIZ VERSIYA (FIX)

const User = require("../db/User");
const { Markup } = require("telegraf");
const {  
  roleKeyboard,  
  categoryKeyboard,  
  requestPhone,  
  mainMenuFreelancer,  
  mainMenuClient,
} = require("../utils/keyboards");
const {  
  checkRateLimit,  
  sanitizeInput,  
  formatPhone,  
  getSafeErrorMessage,  
  validateFile,  
  startSessionCleanup,  
  escapeMarkdownV2,
} = require("../utils/security");

const tempData = new Map(); // userId → { role, name, phone, category, currentMsgId, lastActivity }

// Validatsiya
const validateName = (text) => {  
  const clean = sanitizeInput(text);  
  if (clean.length < 2)    
    return { valid: false, error: "Ism juda qisqa (kamida 2 harf)" };  
  if (clean.length > 100)    
    return { valid: false, error: "Ism juda uzun (max 100 harf)" };  
  if (!/^[a-zA-Zа-яА-ЯЁёўҚқҒғҲҳ\s'-]+$/.test(clean)) {    
    return {      
      valid: false,      
      error: "Ism faqat harflardan iborat bo'lishi kerak",    
    };  
  }  
  return { valid: true, value: clean };
};

const validatePrice = (text) => {  
  const clean = text.trim();  
  if (clean.length < 3) return { valid: false, error: "Narx juda qisqa" };  
  if (clean.length > 100) return { valid: false, error: "Narx juda uzun" };  
  return { valid: true, value: clean };
};

const validateAge = (text) => {  
  const age = parseInt(text);  
  if (isNaN(age)) return { valid: false, error: "Yosh raqamda bo'lishi kerak" };  
  if (age < 14 || age > 80)    
    return { valid: false, error: "Yosh 14-80 oralig'ida bo'lishi kerak" };  
  return { valid: true, value: age };
};

const validateTechnologies = (text) => {  
  const clean = text.trim();  
  if (clean.length < 3) return { valid: false, error: "Juda qisqa" };  
  if (clean.length > 500)    
    return { valid: false, error: "Juda uzun (max 500 belgi)" };  
  return { valid: true, value: clean };
};

const validateGoal = (text) => {  
  const clean = text.trim();  
  if (clean.length < 10)    
    return { valid: false, error: "Juda qisqa (kamida 10 belgi)" };  
  if (clean.length > 300)    
    return { valid: false, error: "Juda uzun (max 300 belgi)" };  
  return { valid: true, value: clean };
};

const validateExperience = (text) => {  
  const clean = text.trim();  
  if (clean.length < 10)    
    return { valid: false, error: "Juda qisqa (kamida 10 belgi)" };  
  if (clean.length > 1000)    
    return { valid: false, error: "Juda uzun (max 1000 belgi)" };  
  return { valid: true, value: clean };
};

const validatePhone = (phone) => {  
  const cleaned = formatPhone(phone);  
  const digits = cleaned.replace(/\D/g, "");  
  return digits.length >= 9;
};

// Eski xabarni o'chirish
const deleteOldMessage = async (bot, chatId, messageId) => {  
  try {    
    if (messageId) {      
      await bot.telegram.deleteMessage(chatId, messageId);    
    }  
  } catch (e) {    
    // Xabar allaqachon o'chirilgan yoki mavjud emas  
  }
};

const registerHandler = (bot) => {  
  // Session cleanup'ni boshlash  
  startSessionCleanup(tempData);   

  // /start  
  bot.start(async (ctx) => {    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 5, 60000); // 5 so'rov/daqiqa    
    if (!rateCheck.allowed) {      
      return ctx.reply(        
        `⏱ Juda ko'p so'rov yuborildi.\n\n` +          
        `Iltimos, ${rateCheck.retryAfter} soniyadan keyin urinib ko'ring.`      
      );    
    }   

    const existingUser = await User.findOne({ userId });   

    if (existingUser) {      
      const menu =        
        existingUser.role === "freelancer"          
          ? mainMenuFreelancer          
          : mainMenuClient;      
      return ctx.reply(        
        `👋 Salom yana, ${existingUser.firstName}!\n\nNima qilmoqchisiz?`,        
        menu      
      );    
    }   

    // Yangi foydalanuvchi    
    const msg = await ctx.replyWithMarkdownV2(      
      `👋 Salom\\! *Ar Raqamiy Jobs* ga xush kelibsiz\\!\n\n` +        
      `🇺🇿 O'zbekistondagi eng ishonchli freelancer platformasi\n\n` +        
      `Kim sifatida ro'yxatdan o'tasiz\\?`,      
      roleKeyboard     
    );   

    tempData.set(userId, {      
      currentMsgId: msg.message_id,      
      lastActivity: Date.now(),    
    });  
  });   

  // Rol tanlash  
  bot.action(/role_(freelancer|client)/, async (ctx) => {    
    await ctx.answerCbQuery();    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 15, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {        
        show_alert: true,      
      });    
    }   

    const role = ctx.match[1];   

    const data = tempData.get(userId) || {};   

    // Eski xabarni o'chirish    
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

    data.role = role;    
    data.step = "name";    
    tempData.set(userId, data);   

    const prompt =      
      role === "client"        
        ? "📝 Ism yoki kompaniya nomini yozing:"        
        : "📝 Ism-familyangizni yozing:";   

    // YANGI xabar    
    const msg = await ctx.reply(prompt);    
    data.currentMsgId = msg.message_id;    
    tempData.set(userId, data);  
  });   

  // Matn kiritish  
  bot.on("text", async (ctx) => {    
    const userId = ctx.from.id;    
    const text = ctx.message.text.trim();    
    const data = tempData.get(userId);   

    if (!data) return;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 10, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.reply(        
        `⏱ Iltimos, sekinroq yozing. ${rateCheck.retryAfter}s kutib turing.`      
      );    
    }   

    // Activity yangilash    
    data.lastActivity = Date.now();    
    tempData.set(userId, data);   

    try {      
      // QADAM 1: Ism      
      if (data.step === "name") {        
        const validation = validateName(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.name = validation.value;        
        data.step = "phone";        
        tempData.set(userId, data);   

        // Eski xabarni o'chirish        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        // YANGI xabar        
        const msg = await ctx.reply(          
          `✅ Ism: ${data.name}\n\n📱 Telefon raqamingizni ulang yoki +998XXXXXXXXX formatida yozing:`,          
          requestPhone         
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 2: Telefon (matn sifatida)      
      if (data.step === "phone") {        
        let phone = text;        
        if (!phone.startsWith("+")) phone = "+" + phone;   

        if (!validatePhone(phone)) {          
          return ctx.reply(            
            "❌ Telefon raqam noto'g'ri.\n\nMisol: +998901234567"          
          );        
        }   

        data.phone = phone;        
        tempData.set(userId, data);   

        // Reply klaviaturani o'chirish        
        await ctx          
          .reply("✅", { reply_markup: { remove_keyboard: true } })          
          .then((msg) =>            
            setTimeout(              
              () => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id),              
              100            
            )          
          );   

        // Eski xabarni o'chirish        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        if (data.role === "freelancer") {          
          data.step = "category";          
          tempData.set(userId, data);   

          // YANGI xabar          
          const msg = await ctx.reply(            
            `✅ Ism: ${data.name}\n✅ Telefon: ${phone}\n\n💼 Kasbingizni tanlang:`,            
            categoryKeyboard()          
          );          
          data.currentMsgId = msg.message_id;          
          tempData.set(userId, data);        
        } else {          
          data.step = "price";          
          tempData.set(userId, data);   

          // YANGI xabar          
          const msg = await ctx.reply(            
            `✅ Ism: ${data.name}\n✅ Telefon: ${phone}\n\n💰 Odatda qancha byudjet bilan ishlaysiz?\n(masalan: 3–15 mln so'm)`          
          );          
          data.currentMsgId = msg.message_id;          
          tempData.set(userId, data);        
        }        
        return;      
      }   

      // QADAM 3: Narx      
      if (data.step === "price") {        
        const validation = validatePrice(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.priceRange = validation.value;        
        tempData.set(userId, data);   

        // Agar CLIENT bo'lsa - tugadi        
        if (data.role === "client") {          
          await User.create({            
            userId,            
            username: ctx.from.username || null,            
            firstName: data.name,            
            phone: data.phone,            
            role: data.role,            
            category: "Ish beruvchi",            
            priceRange: data.priceRange,            
            isVerified: true,          
          });   

          await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);          
          tempData.delete(userId);   

          return ctx.reply(            
            `✅ *Muvaffaqiyatli ro'yxatdan o'tdingiz!*\n\n` +              
            `👤 Ism: ${data.name}\n` +              
            `📱 Telefon: ${data.phone}\n` +              
            `💰 Byudjet: ${data.priceRange}\n\n` +              
            `Endi ish boshlaylik! 🚀`,            
            { parse_mode: "Markdown", ...mainMenuClient }          
          );        
        }   

        // FREELANCER uchun davom etamiz        
        data.step = "age";        
        tempData.set(userId, data);   

        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        const msg = await ctx.reply(          
          `✅ Ism: ${data.name}\n✅ Kasb: ${data.category}\n✅ Narx: ${data.priceRange}\n\n` +            
          `🕑 Yoshingiz nechada?\n(masalan: 22)`        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 4: Yosh (faqat freelancer)      
      if (data.step === "age") {        
        const validation = validateAge(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.age = validation.value;        
        data.step = "technologies";        
        tempData.set(userId, data);   

        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        const msg = await ctx.reply(          
          `✅ Ism: ${data.name}\n✅ Yosh: ${data.age}\n\n` +            
          `📚 Qaysi texnologiyalar bilan ishlaysiz?\n\n` +            
          `Misol: C#, ASP.NET Core, PostgreSQL, Redis, Docker\n\n` +            
          `(Vergul bilan ajratib yozing)`        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 5: Texnologiyalar      
      if (data.step === "technologies") {        
        const validation = validateTechnologies(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.technologies = validation.value;        
        data.step = "goal";        
        tempData.set(userId, data);   

        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        const msg = await ctx.reply(          
          `✅ Texnologiyalar qo'shildi!\n\n` +            
          `🔎 Maqsadingiz nima?\n\n` +            
          `Misol: "Tajriba oshirish, real loyihalar ustida jamoa bilan ishlash"`        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 6: Maqsad      
      if (data.step === "goal") {        
        const validation = validateGoal(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.goal = validation.value;        
        data.step = "experience";        
        tempData.set(userId, data);   

        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        const msg = await ctx.reply(          
          `✅ Maqsad saqlandi!\n\n` +            
          `📝 Tajribangiz haqida qisqacha yozing:\n\n` +            
          `Misol: "2 yil davomida e-commerce loyihalarda ishlagan, 5 ta to'liq loyihani deploy qilganman. Microservices arxitekturasini yaxshi bilaman."`        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 7: Tajriba      
      if (data.step === "experience") {        
        const validation = validateExperience(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.experience = validation.value;        
        data.step = "resume";        
        tempData.set(userId, data);   

        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        const msg = await ctx.reply(          
          `✅ Tajriba saqlandi!\n\n` +            
          `📄 Rezyumengiz bor bo'lsa PDF yoki DOC formatida yuboring.\n\n` +            
          `❌ Yoki "O'tkazib yuborish" tugmasini bosing.`,          
          Markup.inlineKeyboard([            
            [Markup.button.callback("⏭ O'tkazib yuborish", "skip_resume")],          
          ])        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);        
        return;      
      }   

      // QADAM 4: Boshqa kasb      
      if (data.step === "custom_category") {        
        const validation = validateName(text);        
        if (!validation.valid) {          
          return ctx.reply(            
            `❌ ${validation.error}\n\nIltimos, qaytadan kiriting:`          
          );        
        }   

        data.category = validation.value;        
        data.step = "price";        
        tempData.set(userId, data);   

        // Eski xabarni o'chirish        
        await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

        // YANGI xabar        
        const msg = await ctx.reply(          
          `✅ Ism: ${data.name}\n✅ Telefon: ${data.phone}\n✅ Kasb: ${data.category}\n\n💰 Narx oralig'ingizni yozing (masalan: 2–8 mln so'm):`        
        );        
        data.currentMsgId = msg.message_id;        
        tempData.set(userId, data);      
      }    
    } catch (error) {      
      console.error("Registratsiya xatosi:", error);      
      ctx.reply(getSafeErrorMessage(error));      
      tempData.delete(userId);    
    }  
  });   

  // Telefon contact qabul qilish  
  bot.on("contact", async (ctx) => {    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 10, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.reply(`⏱ ${rateCheck.retryAfter}s kutib turing.`);    
    }   

    const data = tempData.get(userId);   

    if (!data || data.step !== "phone") return;   

    let phone = ctx.message.contact.phone_number;    
    if (!phone.startsWith("+")) phone = "+" + phone;   

    if (!validatePhone(phone)) {      
      return ctx.reply("❌ Telefon raqam noto'g'ri.");    
    }   

    data.phone = phone;    
    tempData.set(userId, data);   

    // Reply klaviaturani o'chirish    
    await ctx      
      .reply("✅", { reply_markup: { remove_keyboard: true } })      
      .then((msg) =>        
        setTimeout(          
          () => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id),          
          100        
        )      
      );   

    // Eski xabarni o'chirish    
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

    if (data.role === "freelancer") {      
      data.step = "category";      
      tempData.set(userId, data);   

      // YANGI xabar      
      const msg = await ctx.reply(        
        `✅ Ism: ${data.name}\n✅ Telefon: ${phone}\n\n💼 Kasbingizni tanlang:`,        
        categoryKeyboard()      
      );      
      data.currentMsgId = msg.message_id;      
      tempData.set(userId, data);    
    } else {      
      data.step = "price";      
      tempData.set(userId, data);   

      // YANGI xabar      
      const msg = await ctx.reply(        
        `✅ Ism: ${data.name}\n✅ Telefon: ${phone}\n\n💰 Odatda qancha byudjet bilan ishlaysiz?\n(masalan: 3–15 mln so'm)`      
      );      
      data.currentMsgId = msg.message_id;      
      tempData.set(userId, data);    
    }  
  });   

  // Kasb tanlash  
  bot.action(/cat_(.+)/, async (ctx) => {    
    await ctx.answerCbQuery();    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 15, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {        
        show_alert: true,      
      });    
    }   

    const data = tempData.get(userId);   

    if (!data || data.step !== "category") return;   

    const chosen = decodeURIComponent(ctx.match[1]);   

    if (chosen === "other") {      
      data.step = "custom_category";      
      tempData.set(userId, data);   

      // Eski xabarni o'chirish      
      await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

      // YANGI xabar      
      const msg = await ctx.reply(        
        `✅ Ism: ${data.name}\n✅ Telefon: ${data.phone}\n\n✏️ Kasbingizni yozing:`      
      );      
      data.currentMsgId = msg.message_id;      
      tempData.set(userId, data);      
      return;    
    }   

    data.category = chosen;    
    data.step = "price";    
    tempData.set(userId, data);   

    // Eski xabarni o'chirish    
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);   

    // YANGI xabar    
    const msg = await ctx.reply(      
      `✅ Ism: ${data.name}\n✅ Telefon: ${data.phone}\n✅ Kasb: ${chosen}\n\n💰 Narx oralig'ingizni yozing (masalan: 2–8 mln so'm):`    
    );    
    data.currentMsgId = msg.message_id;    
    tempData.set(userId, data);  
  });   

  // Resume o'tkazib yuborish  
  bot.action("skip_resume", async (ctx) => {    
    await ctx.answerCbQuery("Resume o'tkazib yuborildi");    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 15, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.answerCbQuery(`⏱ ${rateCheck.retryAfter}s kutib turing`, {        
        show_alert: true,      
      });    
    }   

    const data = tempData.get(userId);   

    if (!data || data.step !== "resume") return;   

    // Ro'yxatdan o'tishni yakunlash    
    await finishRegistration(bot, ctx, data);  
  });   

  // Resume fayl qabul qilish  
  bot.on("document", async (ctx) => {    
    const userId = ctx.from.id;   

    // Rate limiting    
    const rateCheck = checkRateLimit(userId, 5, 60000);    
    if (!rateCheck.allowed) {      
      return ctx.reply(`⏱ ${rateCheck.retryAfter}s kutib turing.`);    
    }   

    const data = tempData.get(userId);   

    if (!data || data.step !== "resume") return;   

    const file = ctx.message.document;   

    // Fayl validatsiyasi    
    const allowedTypes = [      
      "application/pdf",      
      "application/msword",      
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",    
    ];   

    const validation = validateFile(file, 5, allowedTypes);    
    if (!validation.valid) {      
      return ctx.reply(`❌ ${validation.error}`);    
    }   

    data.resumeFileId = file.file_id;    
    data.lastActivity = Date.now();    
    tempData.set(userId, data);   

    // Ro'yxatdan o'tishni yakunlash    
    await finishRegistration(bot, ctx, data);  
  }); 
}; 

// Ro'yxatdan o'tishni yakunlash funksiyasi 
async function finishRegistration(bot, ctx, data) {  
  try {    
    const userId = ctx.from.id;   

    // MongoDB'ga saqlash    
    const user = await User.create({      
      userId,      
      username: ctx.from.username || null,      
      firstName: data.name,      
      phone: data.phone,      
      role: data.role,      
      category: data.category,      
      age: data.age,      
      technologies: data.technologies,      
      goal: data.goal,      
      experience: data.experience,      
      resumeFileId: data.resumeFileId || null,      
      priceRange: data.priceRange,      
      isVerified: true,    
    });   

    // Eski xabarni o'chirish    
    await deleteOldMessage(bot, ctx.chat.id, data.currentMsgId);    
    tempData.delete(userId);   

    // Profil matnini olish    
    const profileText = user.getProfileText();   

    await ctx.reply(      
      `✅ *Ro'yxatdan o'tish muvaffaqiyatli yakunlandi!*\n\n` +        
      `${profileText}\n\n` +        
      `Endi ish boshlaylik! 🚀`,      
      { parse_mode: "Markdown", ...mainMenuFreelancer }    
    );  
  } catch (error) {    
    console.error("Saqlash xatosi:", error);    
    ctx.reply("❌ Xatolik yuz berdi. /start ni bosib qaytadan urinib ko'ring.");    
    tempData.delete(ctx.from.id);  
  } 
}

module.exports = registerHandler;