/* إعدادات الذكاء الاصطناعي - يضبطها المطوّر مرة واحدة، والتلميذ لا يرى شيئًا منها.
   ضع مفتاحًا واحدًا في API_KEY، ويتعرّف التطبيق على المزوّد من شكل المفتاح:

   الخيار 1 (يعمل مع أي حساب، موصى به الآن): OpenRouter
     - سجّل في https://openrouter.ai ثم https://openrouter.ai/keys واضغط Create Key.
     - المفتاح يبدأ بـ sk-or-v1-  وتُستعمل النماذج المجانية تلقائيًا.

   الخيار 2: Google Gemini من https://aistudio.google.com/apikey
     - بعض الحسابات ترفض مفاتيح AQ. بخطأ ACCESS_TOKEN_TYPE_UNSUPPORTED، وهذه مشكلة عند Google.
     - لحماية المفتاح الحقيقي: ضع BASE_URL لوسيط (Cloudflare Worker) واترك API_KEY فارغًا. */
window.ZK_CONFIG = {
  ENABLE_AI: true,
  PROVIDER: "gemini",      // يتغيّر تلقائيًا حسب المفتاح
  API_KEY: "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",
  BASE_URL: "",            // اختياري: رابط الوسيط
  MODEL: "",               // اتركه فارغًا ليُختار نموذج مجاني تلقائيًا
  DEBUG: true              // يُظهر سبب الخطأ الحقيقي. اجعله false عند الإطلاق
};
