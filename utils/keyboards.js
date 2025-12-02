// utils/keyboards.js — OPTIMAL VERSIYA
const { Markup } = require("telegraf");
const categories = require("./categories");

// 1. Rol tanlash
const roleKeyboard = Markup.inlineKeyboard([
  [Markup.button.callback("👨‍💻 Men Freelancerman", "role_freelancer")],
  [Markup.button.callback("💼 Men Ish beruvchiman", "role_client")],
]);

// 2. Kasblar ro'yxati (2 ustunda - ko'proq sig'adi)
const categoryKeyboard = () => {
  const buttons = categories.map((cat) =>
    Markup.button.callback(cat, `cat_${encodeURIComponent(cat)}`)
  );

  // 2 ustunli qilish
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }

  rows.push([Markup.button.callback("✏️ Boshqa kasb", "cat_other")]);
  return Markup.inlineKeyboard(rows);
};

// 3. Telefon so'rash (REAL contact button)
const requestPhone = Markup.keyboard([
  [Markup.button.contactRequest("📱 Telefon raqamni ulash")],
]).resize();

// 3.1 Telefon inline versiyasi (ortga qaytish uchun)
const requestPhoneInline = Markup.inlineKeyboard([
  [Markup.button.callback("« Ortga", "back_to_name")],
]);

// 4. Ortga qaytish
const backButton = Markup.inlineKeyboard([
  [Markup.button.callback("« Ortga", "back_to_start")],
]);

// 5. Asosiy menular
const mainMenuFreelancer = Markup.keyboard([
  ["🔍 Yangi ishlar", "📋 Mening arizalarim"],
  ["⚙️ Faol loyihalarim", "✅ Tugallangan ishlar"],
  ["👤 Profil", "💰 Balans"],
]).resize();

const mainMenuClient = Markup.keyboard([
  ["➕ Yangi e'lon joylash", "📋 Faol e'lonlarim"],
  ["⚙️ Faol loyihalar", "✅ Tugallangan loyihalar"],
  ["💰 Balans", "👤 Profil"],
]).resize();

// 6. Bekor qilish
const cancelKeyboard = Markup.keyboard([["❌ Bekor qilish"]]).resize();

module.exports = {
  roleKeyboard,
  categoryKeyboard,
  requestPhone,
  requestPhoneInline,
  backButton,
  mainMenuFreelancer,
  mainMenuClient,
  cancelKeyboard,
};
