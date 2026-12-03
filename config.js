/* إعدادات الذكاء الاصطناعي (تظهر أدوات AI داخل صفحة المراجعة فقط)
   - غيّر ENABLE_AI إلى false لإخفاء الأدوات بالكامل.
   - تنبيه: أي مفتاح داخل ملف في الموقع يراه كل من يفتح الصفحة. أنشئ مفتاحًا جديدًا وألغِ القديم. */
window.ZK_CONFIG = {
  ENABLE_AI: true,
  OPENROUTER_API_KEY: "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",
  MODEL: "openai/gpt-3.5-turbo",
  MAX_TOKENS: 1500
};
