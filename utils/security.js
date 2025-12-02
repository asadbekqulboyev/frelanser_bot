// utils/security.js — XAVFSIZLIK FUNKTSIYALARI

// Rate limiting: har bir foydalanuvchi uchun so'rovlar soni
const rateLimitMap = new Map(); // userId -> { count, lastReset }

/**
 * MarkdownV2 uchun maxsus belgilarni escape qilish
 */
function escapeMarkdownV2(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/[_*[\]()~`>#+\-=|{}.!\\]/g, '\\$&');
}

/**
 * rateLimitMap'ni tozalash (1 soatdan ortiq faol bo'lmagan userlarni o'chirish)
 */
function cleanupRateLimitMap(maxIdleMs = 60 * 60 * 1000) {
  const now = Date.now();
  for (const [userId, data] of rateLimitMap.entries()) {
    if (now - data.lastReset > maxIdleMs) {
      rateLimitMap.delete(userId);
    }
  }
}

// Har 10 daqiqada rateLimitMap'ni tozalash
setInterval(() => cleanupRateLimitMap(), 10 * 60 * 1000);

/**
 * Rate limiting: 1 daqiqada max 10 ta so'rov
 */
function checkRateLimit(userId, limit = 10, windowMs = 60000) {
  const now = Date.now();
  const userData = rateLimitMap.get(userId);

  if (!userData) {
    rateLimitMap.set(userId, { count: 1, lastReset: now });
    return { allowed: true, remaining: limit - 1 };
  }

  // Agar vaqt oynasi o'tgan bo'lsa - reset
  if (now - userData.lastReset > windowMs) {
    rateLimitMap.set(userId, { count: 1, lastReset: now });
    return { allowed: true, remaining: limit - 1 };
  }

  // Limitni tekshirish
  if (userData.count >= limit) {
    return { 
      allowed: false, 
      remaining: 0,
      retryAfter: Math.ceil((windowMs - (now - userData.lastReset)) / 1000) 
    };
  }

  userData.count++;
  return { allowed: true, remaining: limit - userData.count };
}

/**
 * Input sanitization: XSS va injection oldini olish
 */
function sanitizeInput(text) {
  if (typeof text !== 'string') return text;
  
  return text
    .trim()
    .replace(/[<>]/g, '') // HTML teglarni o'chirish
    .replace(/['"]/g, '') // Quoteni o'chirish (MongoDB injection)
    .replace(/javascript:/gi, '') // XSS oldini olish
    .replace(/on\w+=/gi, ''); // Event handlerlarni o'chirish
}

/**
 * Telefon raqamni formatlash
 */
function formatPhone(phone) {
  // Faqat raqamlar va + belgisini qoldirish
  return phone.replace(/[^\d+]/g, '');
}

/**
 * SQL/NoSQL injection oldini olish
 */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Session timeout: 30 daqiqadan keyin o'chirish
 */
function cleanupOldSessions(tempDataMap, timeoutMs = 30 * 60 * 1000) {
  const now = Date.now();
  
  for (const [userId, data] of tempDataMap.entries()) {
    if (!data.lastActivity) {
      data.lastActivity = now;
      continue;
    }
    
    if (now - data.lastActivity > timeoutMs) {
      tempDataMap.delete(userId);
      console.log(`Session timeout: userId ${userId}`);
    }
  }
}

/**
 * ADMIN tekshirish
 */
function isAdmin(userId) {
  const adminIds = process.env.ADMIN_ID.split(',').map(id => parseInt(id.trim()));
  return adminIds.includes(userId);
}

/**
 * Error xabarlarini foydalanuvchiga xavfsiz ko'rsatish
 */
function getSafeErrorMessage(error) {
  // Production'da batafsil xatoliklarni ko'rsatmaslik
  if (process.env.NODE_ENV === 'production') {
    console.error('Internal error:', error);
    return '❌ Xatolik yuz berdi. Iltimos, keyinroq urinib ko\'ring!';
  }
  
  // Development'da batafsil
  return `❌ Xatolik: ${error.message}`;
}

/**
 * Fayl validatsiyasi
 */
function validateFile(file, maxSizeMB = 5, allowedTypes = ['application/pdf']) {
  const maxSize = maxSizeMB * 1024 * 1024;
  
  if (file.file_size > maxSize) {
    return { 
      valid: false, 
      error: `Fayl hajmi ${maxSizeMB}MB dan oshmasligi kerak!` 
    };
  }
  
  if (!allowedTypes.includes(file.mime_type)) {
    return { 
      valid: false, 
      error: 'Noto\'g\'ri fayl formati!' 
    };
  }
  
  return { valid: true };
}

/**
 * Har 5 daqiqada eski sessiyalarni tozalash
 */
function startSessionCleanup(tempDataMap) {
  setInterval(() => {
    cleanupOldSessions(tempDataMap);
  }, 5 * 60 * 1000); // 5 daqiqa
  
  console.log('Session cleanup started');
}

module.exports = {
  checkRateLimit,
  sanitizeInput,
  formatPhone,
  escapeRegex,
  escapeMarkdownV2,
  cleanupOldSessions,
  cleanupRateLimitMap,
  isAdmin,
  getSafeErrorMessage,
  validateFile,
  startSessionCleanup,
};