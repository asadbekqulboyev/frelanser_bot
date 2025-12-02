// debug.js - Debug uchun test fayli
console.log("=== AR RAQAMIY JOBS DEBUG ===");

// Fayllar mavjudligini tekshirish
const fs = require('fs');
const path = require('path');

const requiredFiles = [
  'index.js',
  'handlers/register.js',
  'handlers/jobs.js',
  'handlers/freelancer.js',
  'handlers/client.js',
  'handlers/messages.js',
  'handlers/completed.js',
  'handlers/profile.js',
  'handlers/admin.js',
  'db/User.js',
  'db/Job.js',
  'db/Application.js',
  'db/Message.js',
  'db/Payment.js',
  'db/Review.js'
];

console.log("\n📋 FAYLLAR MAVJUDLIGI:");
requiredFiles.forEach(file => {
  const exists = fs.existsSync(file);
  console.log(`${exists ? '✅' : '❌'} ${file}`);
});

// Handlerlarni test qilish
console.log("\n🔧 HANDLERLARNI TEST QILISH:");

try {
  const register = require('./handlers/register');
  console.log("✅ Register handler yuklandi");
} catch (e) {
  console.log("❌ Register handler xatosi:", e.message);
}

try {
  const jobs = require('./handlers/jobs');
  console.log("✅ Jobs handler yuklandi");
} catch (e) {
  console.log("❌ Jobs handler xatosi:", e.message);
}

try {
  const freelancer = require('./handlers/freelancer');
  console.log("✅ Freelancer handler yuklandi");
} catch (e) {
  console.log("❌ Freelancer handler xatosi:", e.message);
}

try {
  const client = require('./handlers/client');
  console.log("✅ Client handler yuklandi");
} catch (e) {
  console.log("❌ Client handler xatosi:", e.message);
}

try {
  const messages = require('./handlers/messages');
  console.log("✅ Messages handler yuklandi");
} catch (e) {
  console.log("❌ Messages handler xatosi:", e.message);
}

try {
  const completed = require('./handlers/completed');
  console.log("✅ Completed handler yuklandi");
} catch (e) {
  console.log("❌ Completed handler xatosi:", e.message);
}

try {
  const profile = require('./handlers/profile');
  console.log("✅ Profile handler yuklandi");
} catch (e) {
  console.log("❌ Profile handler xatosi:", e.message);
}

try {
  const admin = require('./handlers/admin');
  console.log("✅ Admin handler yuklandi");
} catch (e) {
  console.log("❌ Admin handler xatosi:", e.message);
}

console.log("\n=== DEBUG TUGADI ===");