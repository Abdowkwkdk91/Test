/* إعدادات الذكاء الاصطناعي - يضبطها المطوّر مرة واحدة، والتلميذ لا يرى شيئًا منها.
   1) افتح https://aistudio.google.com/apikey وسجّل بحساب Google.
   2) اضغط "Create API key" وانسخ المفتاح (يبدأ بـ AIza).
   3) الصقه بين علامتي الاقتباس في API_KEY أدناه.
   لحماية المفتاح: ضع BASE_URL لوسيط (Cloudflare Worker) يحمل المفتاح، واترك API_KEY فارغًا. */
window.ZK_CONFIG = {
  ENABLE_AI: true,
  PROVIDER: "gemini",      // "gemini" أو "openrouter"
  API_KEY: "AQ.Ab8RN6IRNXkozl5nup8Y2x0hK8_AtdDaQul-xLIwAkLJ8puPZw",             // الصق المفتاح هنا
  BASE_URL: "",            // اختياري: رابط الوسيط
  MODEL: "",               // اتركه فارغًا ليُختار أحدث نموذج مجاني تلقائيًا
  DEBUG: true              // يُظهر سبب الخطأ الحقيقي من Google. اجعله false عند الإطلاق
};
