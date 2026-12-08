/* فكرني - ملف مشترك بين كل الصفحات */
(function () {
  const Z = (window.Z = {});
  const root = document.documentElement;
  const NAME = 'ZakerniAppDB_v9';
  Z.stores = { subjects: 'subjects', lessons: 'lessons', notes: 'notes', tutors: 'tutors', sessions: 'sessions', payments: 'payments', homework: 'homework', cards: 'cards' };

  /* ---------- أدوات صغيرة ---------- */
  Z.$ = (id) => document.getElementById(id);
  Z.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  Z.h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  };
  Z.i = (name) => Z.h('i', { class: 'fa-solid fa-' + name });
  Z.dayKey = (d = new Date()) => d.toLocaleDateString('sv-SE');
  Z.parseDay = (s) => new Date(s + 'T00:00:00');
  Z.startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  Z.fmtDate = (d) => new Date(d).toLocaleDateString('ar-DZ', { day: '2-digit', month: 'short', year: 'numeric' });
  Z.ago = (iso) => {
    if (!iso) return 'لم تُراجَع بعد';
    const n = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
    return n <= 0 ? 'روجعت اليوم' : n === 1 ? 'روجعت أمس' : 'روجعت قبل ' + n + ' يوم';
  };

  /* ---------- قاعدة البيانات (نفس الاسم القديم، فلا تضيع بياناتك) ---------- */
  let db = null, dbPromise = null;
  function ensureStores(d) {
    Object.values(Z.stores).forEach((n) => {
      if (!d.objectStoreNames.contains(n)) {
        const s = d.createObjectStore(n, { keyPath: 'id', autoIncrement: true });
        if (n === 'lessons') s.createIndex('subjectId', 'subjectId', { unique: false });
        if (n === 'sessions' || n === 'payments') s.createIndex('tutorId', 'tutorId', { unique: false });
      }
    });
  }
  Z.db = {
    init() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((res, rej) => {
        const open = (ver) => {
          const r = ver ? indexedDB.open(NAME, ver) : indexedDB.open(NAME);
          r.onupgradeneeded = () => ensureStores(r.result);
          r.onerror = () => rej(r.error);
          r.onsuccess = () => {
            const d = r.result;
            // إصلاح: إذا فُتحت قاعدة قديمة ينقصها مخزن الملاحظات نُنشئه
            if (Object.values(Z.stores).some((n) => !d.objectStoreNames.contains(n))) {
              const v = d.version + 1; d.close(); open(v);
            } else { db = d; d.onversionchange = () => d.close(); res(d); }
          };
        };
        open();
      });
      return dbPromise;
    },
    _run(store, mode, fn) {
      return new Promise((res, rej) => {
        const tx = db.transaction(store, mode);
        let out;
        const r = fn(tx.objectStore(store));
        if (r) r.onsuccess = () => { out = r.result; };
        tx.oncomplete = () => res(out);
        tx.onerror = tx.onabort = () => rej(tx.error);
      });
    },
    getAll(s) { return this._run(s, 'readonly', (o) => o.getAll()); },
    get(s, id) { return this._run(s, 'readonly', (o) => o.get(id)); },
    add(s, d) { return this._run(s, 'readwrite', (o) => o.add(d)); },
    put(s, d) { return this._run(s, 'readwrite', (o) => o.put(d)); },
    delete(s, id) { return this._run(s, 'readwrite', (o) => o.delete(id)); },
    clear(s) { return this._run(s, 'readwrite', (o) => o.clear()); }
  };

  /* ---------- المظهر ---------- */
  Z.theme = {
    get() { return root.dataset.theme || 'light'; },
    set(t) {
      root.dataset.theme = t;
      try { localStorage.setItem('zk_theme', t); } catch (e) {}
      document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
        b.innerHTML = '';
        b.append(Z.i(t === 'dark' ? 'sun' : 'moon'));
        b.setAttribute('aria-label', t === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن');
      });
      const sw = Z.$('themeSwitch');
      if (sw) sw.checked = t === 'dark';
    }
  };

  /* ---------- إشعارات وتأكيد ونوافذ ---------- */
  Z.toast = (msg, type) => {
    let box = Z.$('toasts');
    if (!box) { box = Z.h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = Z.h('div', { class: 'toast ' + (type || ''), text: msg });
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2400);
    setTimeout(() => t.remove(), 2800);
  };
  Z.open = (id) => Z.$(id) && Z.$(id).classList.add('show');
  Z.close = (id) => Z.$(id) && Z.$(id).classList.remove('show');
  Z.confirm = (msg, okText = 'حذف') => new Promise((res) => {
    const done = (v) => { w.classList.remove('show'); setTimeout(() => w.remove(), 250); res(v); };
    const w = Z.h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === w) done(false); } },
      Z.h('div', { class: 'sheet', role: 'alertdialog' },
        Z.h('p', { class: 'confirm-msg', text: msg }),
        Z.h('div', { class: 'row-btns' },
          Z.h('button', { class: 'btn danger', text: okText, onclick: () => done(true) }),
          Z.h('button', { class: 'btn ghost', text: 'إلغاء', onclick: () => done(false) }))));
    document.body.append(w);
    requestAnimationFrame(() => w.classList.add('show'));
  });

  /* ---------- ضغط الصور (توفير مساحة كبير) ---------- */
  Z.compress = (file, max = 1280, q = 0.78) => new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تعذّر قراءة الصورة')); };
    img.src = url;
  });

  /* ---------- سجل المذاكرة (دقائق يوميًا + سلسلة الأيام) ---------- */
  Z.study = {
    all() { try { return JSON.parse(localStorage.getItem('zk_study') || '{}'); } catch (e) { return {}; } },
    subj() { try { return JSON.parse(localStorage.getItem('zk_study_subj') || '{}'); } catch (e) { return {}; } },
    add(min, subject) {
      const a = this.all(), k = Z.dayKey();
      a[k] = (a[k] || 0) + min;
      try { localStorage.setItem('zk_study', JSON.stringify(a)); } catch (e) {}
      if (subject) {
        const s = this.subj(); s[k] = s[k] || {}; s[k][subject] = (s[k][subject] || 0) + min;
        try { localStorage.setItem('zk_study_subj', JSON.stringify(s)); } catch (e) {}
      }
    },
    today() { return this.all()[Z.dayKey()] || 0; },
    week() { return this.days(7).reduce((t, x) => t + x.min, 0); },
    days(n) {   // آخر n يوم من الأقدم إلى الأحدث
      const a = this.all(), out = [];
      for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push({ date: Z.dayKey(d), day: d.getDay(), min: a[Z.dayKey(d)] || 0 }); }
      return out;
    },
    total() { return Object.values(this.all()).reduce((t, v) => t + v, 0); },
    bySubject(n) {
      const s = this.subj(), out = {};
      for (let i = 0; i < n; i++) { const d = new Date(); d.setDate(d.getDate() - i); const m = s[Z.dayKey(d)] || {}; Object.keys(m).forEach((k) => { out[k] = (out[k] || 0) + m[k]; }); }
      return out;
    },
    streak() {
      const a = this.all(); let n = 0; const d = new Date();
      if (!a[Z.dayKey(d)]) d.setDate(d.getDate() - 1);
      while (a[Z.dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
  };

  /* ---------- المراجعة المتباعدة: متى يحتاج كل درس مراجعة ---------- */
  Z.srs = {
    INT: [1, 3, 7, 14, 30],
    due(lessons, limit = 5) {
      const now = Date.now();
      return lessons.map((l) => {
        const n = l.reviewCount != null ? l.reviewCount : (l.lastReviewed ? 1 : 0);
        const last = new Date(l.lastReviewed || l.createdAt).getTime();
        const days = Math.floor((now - last) / 864e5), need = this.INT[Math.min(n, this.INT.length - 1)];
        return { l, over: days - need, days, need, n };
      }).filter((x) => x.over >= 0).sort((x, y) => y.over - x.over).slice(0, limit);
    },
    mark(l) { const base = l.reviewCount != null ? l.reviewCount : (l.lastReviewed ? 1 : 0); l.lastReviewed = new Date().toISOString(); l.reviewCount = base + 1; return l; }
  };

  /* ---------- التنبيهات: تُجمَّع من كل البيانات، وتظهر كإشعارات أثناء فتح التطبيق ---------- */
  Z.reminders = {
    async collect() {
      const g = (s) => Z.db.getAll(s);
      const [subjects, lessons, notes, hw, tutors, sessions, payments] = await Promise.all([g('subjects'), g('lessons'), g('notes'), g('homework'), g('tutors'), g('sessions'), g('payments')]);
      const out = [], now = new Date(), t0 = Z.startOfToday();
      const dd = (d) => Math.round((Z.parseDay(d) - t0) / 864e5);
      const add = (key, title, body, level, href) => out.push({ key, title, body, level, href });
      subjects.forEach((s) => {
        if (!s.date) return; const n = dd(s.date);
        if (n === 0) add('exam-' + s.id + '-0', 'امتحان ' + s.subject + ' اليوم 🎯', 'بالتوفيق! راجع بهدوء.', 'bad', 'lessons.html');
        else if (n === 1) add('exam-' + s.id + '-1', 'امتحان ' + s.subject + ' غدًا', 'اجعل اليوم للمراجعة الأخيرة.', 'bad', 'review.html?subject=' + s.id);
        else if (n === 3) add('exam-' + s.id + '-3', 'بقي 3 أيام على امتحان ' + s.subject, 'ابدأ المراجعة اليوم.', 'warn', 'review.html?subject=' + s.id);
      });
      notes.filter((n) => !n.done && n.reminderDate).forEach((n) => {
        const due = new Date(n.reminderDate + 'T' + (n.reminderTime || '08:00')), min = (due - now) / 6e4;
        if (due < now) add('note-' + n.id + '-late', 'ملاحظة متأخرة', n.content, 'bad', 'lessons.html');
        else if (min <= 30 && n.reminderDate === Z.dayKey(now)) add('note-' + n.id + '-' + n.reminderDate, 'تذكير الآن', n.content, 'warn', 'lessons.html');
      });
      hw.filter((h) => !h.done && h.due).forEach((h) => {
        const n = dd(h.due);
        if (n < 0) add('hw-' + h.id + '-late', 'واجب متأخر: ' + h.title, h.subject || '', 'bad', 'homework.html');
        else if (n === 0) add('hw-' + h.id + '-0', 'واجب اليوم: ' + h.title, h.subject || '', 'bad', 'homework.html');
        else if (n === 1) add('hw-' + h.id + '-1', 'واجب غدًا: ' + h.title, h.subject || '', 'warn', 'homework.html');
      });
      tutors.filter((t) => t.mode === 'sessions').forEach((t) => {
        const bought = payments.filter((p) => p.tutorId === t.id).reduce((s, p) => s + (Number(p.sessions) || 0), 0);
        const used = sessions.filter((s) => s.tutorId === t.id && s.status === 'present').length;
        const left = bought - used;
        if (bought && left <= 2) add('priv-' + t.id + '-' + left, 'دروس ' + t.name + ': ' + (left > 0 ? 'بقي ' + left + ' حصص فقط' : 'انتهت الحصص المدفوعة'), 'راجع سجلك قبل الدفعة القادمة.', left > 0 ? 'warn' : 'bad', 'private.html');
      });
      const due = Z.srs.due(lessons, 50);
      if (due.length) add('srs-' + Z.dayKey(), 'لديك ' + due.length + ' ' + (due.length > 2 && due.length < 11 ? 'دروس' : 'درسًا') + ' للمراجعة اليوم', 'مراجعة قصيرة تثبّت المعلومة.', 'warn', 'lessons.html');
      return out;
    },
    supported() { return 'Notification' in window; },
    permission() { return this.supported() ? Notification.permission : 'unsupported'; },
    async enable() {
      if (!this.supported()) return 'unsupported';
      const p = await Notification.requestPermission();
      if (p === 'granted') this.start();
      return p;
    },
    async show(title, body, href) {
      const opt = { body, lang: 'ar', dir: 'rtl', tag: title, data: { href } };
      try {
        if ('serviceWorker' in navigator) {
          const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register('sw.js'));
          await navigator.serviceWorker.ready; await reg.showNotification(title, opt); return true;
        }
      } catch (e) {}
      try { new Notification(title, opt); return true; } catch (e) { return false; }
    },
    async notify() {
      if (this.permission() !== 'granted') return;
      let sent = {}; try { sent = JSON.parse(localStorage.getItem('zk_notified') || '{}'); } catch (e) {}
      const cutoff = Date.now() - 3 * 864e5; Object.keys(sent).forEach((k) => { if (sent[k] < cutoff) delete sent[k]; });
      for (const r of await this.collect()) {
        const id = r.key + '@' + Z.dayKey();
        if (sent[id]) continue;
        if (await this.show(r.title, r.body, r.href)) sent[id] = Date.now();
      }
      try { localStorage.setItem('zk_notified', JSON.stringify(sent)); } catch (e) {}
    },
    start() {
      if (this._t || this.permission() !== 'granted') return;
      Z.db.init().then(() => this.notify()); this._t = setInterval(() => this.notify(), 60000);
    }
  };
  document.addEventListener('DOMContentLoaded', () => Z.reminders.start());

  /* ---------- شريط التنقل ---------- */
  Z.nav = (active) => {
    const items = [
      ['lessons', 'house', 'الرئيسية'], ['add', 'circle-plus', 'إضافة'], ['review', 'book-open', 'مراجعة'],
      ['timer', 'stopwatch', 'المؤقت'], ['more', 'ellipsis', 'المزيد']
    ];
    const nav = Z.h('nav', { class: 'bottom-nav', 'aria-label': 'التنقل' },
      Z.h('div', { class: 'in' }, items.map(([p, ic, label]) =>
        Z.h('a', { class: 'nav-item' + (p === active ? ' on' : ''), href: p + '.html', 'aria-current': p === active ? 'page' : null }, Z.i(ic), Z.h('span', { text: label })))));
    document.body.append(nav);
  };

  document.addEventListener('click', (e) => {
    const wrap = e.target.closest && e.target.classList.contains('sheet-wrap') ? e.target : null;
    if (wrap && wrap.id) wrap.classList.remove('show');
    const c = e.target.closest && e.target.closest('[data-close]');
    if (c) { const w = c.closest('.sheet-wrap'); if (w) w.classList.remove('show'); }
    if (e.target.closest && e.target.closest('[data-theme-toggle]')) Z.theme.set(Z.theme.get() === 'dark' ? 'light' : 'dark');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.sheet-wrap.show[id]').forEach((w) => w.classList.remove('show'));
  });
  document.addEventListener('DOMContentLoaded', () => Z.theme.set(Z.theme.get()));

  /* ---------- الذكاء الاصطناعي: المفتاح يضعه المطوّر في config.js والتلميذ لا يرى شيئًا ---------- */
  Z.ai = (function () {
    const NO_KEY = 'خدمة الذكاء الاصطناعي غير مفعّلة بعد. (للمطوّر: ضع المفتاح في ملف config.js)';
    const conf = () => window.ZK_CONFIG || {};
    const MKEY = (p) => 'zk_ai_model_' + p;
    function cfg() {
      const d = conf(), k = d.API_KEY || '';
      let provider = d.PROVIDER || 'gemini';
      if (/^sk-or-/.test(k)) provider = 'openrouter';            // نتعرّف على المزوّد من شكل المفتاح
      else if (/^(AIza|AQ\.)/.test(k)) provider = 'gemini';
      else if (/^gsk_/.test(k)) provider = 'groq';
      let cached = ''; try { cached = localStorage.getItem(MKEY(provider)) || ''; } catch (e) {}
      return { provider, key: d.API_KEY || '', base: (d.BASE_URL || '').replace(/\/$/, ''), model: d.MODEL || cached };
    }
    const remember = (p, m) => { try { localStorage.setItem(MKEY(p), m); } catch (e) {} };
    const ready = (c) => !!(c.key || c.base);

    function explain(status, msg) {
      if (console && console.warn) console.warn('AI error', status, msg);
      if (status === 401 || status === 403) return 'تعذّر تشغيل الخدمة حاليًا. (للمطوّر: مفتاح API غير صالح أو غير مفعّل)';
      if (status === 402) return 'تعذّر تشغيل الخدمة حاليًا. (للمطوّر: لا يوجد رصيد في المفتاح)';
      if (status === 404) return 'تعذّر العثور على النموذج، أعد المحاولة.';
      if (status === 429) return 'الخدمة مزدحمة الآن. انتظر دقيقة ثم أعد المحاولة.';
      if (status >= 500) return 'الخدمة مشغولة حاليًا، أعد المحاولة بعد قليل.';
      return 'تعذّر تنفيذ الطلب. أعد المحاولة.';
    }
    async function call(url, init) {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
      let r;
      try { r = await fetch(url, { ...init, signal: ctl.signal }); }
      catch (e) { throw new Error(e.name === 'AbortError' ? 'انتهت مهلة الاتصال، حاول مرة أخرى.' : 'تعذّر الاتصال بالإنترنت.'); }
      finally { clearTimeout(t); }
      let data = null; try { data = await r.json(); } catch (e) {}
      if (!r.ok) {
        const m = data && (data.error ? (data.error.message || data.error) : data.message);
        const det = data && data.error && ((data.error.details && data.error.details[0] && data.error.details[0].reason) || data.error.status);
        const dbg = conf().DEBUG ? ' [HTTP ' + r.status + (det ? ' · ' + det : '') + (m ? ' · ' + String(m).slice(0, 140) : '') + ']' : '';
        const base = det === 'ACCESS_TOKEN_TYPE_UNSUPPORTED'
          ? 'مفتاح Google (AQ.) مرفوض من حسابك، وهذه مشكلة معروفة عند بعض الحسابات. (للمطوّر: استعمل مفتاح OpenRouter في config.js)'
          : explain(r.status, m);
        const err = new Error(base + dbg); err.status = r.status; throw err;
      }
      return data;
    }
    const gBase = (c) => c.base || 'https://generativelanguage.googleapis.com';
    const gHead = (c, extra) => ({ ...(c.key ? { 'x-goog-api-key': c.key } : {}), ...(extra || {}) });
    async function gcall(c, path, init = {}) {
      const url = gBase(c) + path;
      try { return await call(url, { ...init, headers: gHead(c, init.headers) }); }
      catch (e) {
        if (c.key && !c.base && (e.status === 401 || e.status === 403)) {
          try { return await call(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(c.key), { ...init, headers: init.headers || {} }); }
          catch (e2) { /* نُظهر الخطأ الأول */ }
        }
        throw e;
      }
    }

    /* نجلب أسماء النماذج المتاحة بدل تثبيتها، لأنها تتغير كثيرًا */
    async function models(vision) {
      const c = cfg();
      if (!ready(c)) throw new Error(NO_KEY);
      if (c.provider === 'gemini') {
        const d = await gcall(c, '/v1beta/models?pageSize=200');
        const list = (d.models || [])
          .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map((m) => m.name.replace('models/', ''))
          .filter((n) => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|live|audio|embed|vision|robot|computer|native|thinking|exp/.test(n));
        const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]);
        list.sort((a, b) => (/preview/.test(a) - /preview/.test(b)) || (/lite/.test(b) - /lite/.test(a)) || (ver(b) - ver(a)));
        return list;
      }
      if (c.provider === 'groq') {
        const d = await call((c.base || 'https://api.groq.com/openai') + '/v1/models', { headers: { Authorization: 'Bearer ' + c.key } });
        if (vision) return (d.data || []).filter((m) => m.active !== false && /llama-4|scout|maverick|vision/.test(m.id) && !/guard|safeguard/.test(m.id)).map((m) => m.id);
        const pref = [/llama-3\.3-70b/, /gpt-oss/, /llama/, /qwen/, /kimi/];
        const rank = (id) => { const k = pref.findIndex((re) => re.test(id)); return k < 0 ? 99 : k; };
        return (d.data || []).filter((m) => m.active !== false && !/whisper|guard|tts|playai|orpheus|embed|compound|safeguard/.test(m.id))
          .map((m) => m.id).sort((x, y) => rank(x) - rank(y));
      }
      const d = await call((c.base || 'https://openrouter.ai/api') + '/v1/models', {});
      if (vision) return (d.data || []).filter((m) => ((m.architecture && m.architecture.input_modalities) || []).includes('image') && ((String(m.pricing && m.pricing.prompt) === '0' && String(m.pricing && m.pricing.completion) === '0') || /:free$/.test(m.id)))
        .sort((x, y) => (y.context_length || 0) - (x.context_length || 0)).map((m) => m.id);
      const pref = [/gemini/, /llama/, /qwen/, /gpt-oss/, /deepseek/, /mistral/];
      const rank = (id) => { const k = pref.findIndex((re) => re.test(id)); return k < 0 ? 99 : k; };
      return (d.data || [])
        .filter((m) => (String(m.pricing && m.pricing.prompt) === '0' && String(m.pricing && m.pricing.completion) === '0') || /:free$/.test(m.id))
        .filter((m) => !/vision|image|audio|embed|guard|safety/.test(m.id))
        .sort((x, y) => rank(x.id) - rank(y.id) || (y.context_length || 0) - (x.context_length || 0)).map((m) => m.id);
    }

    async function send(c, model, messages, opt) {
      const max = opt.maxTokens || 2048;
      if (c.provider === 'gemini') {
        const body = {
          contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }].concat((m.images || []).map((u) => ({ inline_data: { mime_type: u.slice(5, u.indexOf(';')), data: u.split(',')[1] } }))) })),
          generationConfig: { maxOutputTokens: max, ...(opt.json && { responseMimeType: 'application/json' }) }
        };
        if (opt.system) body.systemInstruction = { parts: [{ text: opt.system }] };
        const d = await gcall(c, '/v1beta/models/' + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
        const text = parts.map((p) => p.text || '').join('').trim();
        if (!text) throw new Error(d.promptFeedback && d.promptFeedback.blockReason ? 'حُجب الرد لأسباب أمان. أعد صياغة سؤالك.' : 'لم يصل رد. حاول مرة أخرى.');
        return text;
      }
      const msgs = (opt.system ? [{ role: 'system', content: opt.system }] : []).concat(messages.map((m) => m.images && m.images.length
        ? { role: m.role, content: [{ type: 'text', text: m.content }].concat(m.images.map((u) => ({ type: 'image_url', image_url: { url: u } }))) } : m));
      const root = c.base || (c.provider === 'groq' ? 'https://api.groq.com/openai' : 'https://openrouter.ai/api');
      const d = await call(root + '/v1/chat/completions', {
        method: 'POST', headers: { ...(c.key ? { Authorization: 'Bearer ' + c.key } : {}), 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: msgs, max_tokens: max })
      });
      const text = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
      if (!text || !String(text).trim()) throw new Error('لم يصل رد. حاول مرة أخرى.');
      return String(text).trim();
    }

    async function ask(messages, opt = {}) {
      const c = cfg();
      if (!ready(c)) throw new Error(NO_KEY);
      const VK = 'zk_ai_vmodel_' + c.provider;
      const saved = () => { try { return localStorage.getItem(VK) || ''; } catch (e) { return ''; } };
      const keep = (m) => { if (opt.vision) { try { localStorage.setItem(VK, m); } catch (e) {} } else remember(c.provider, m); };
      let model = opt.vision ? saved() : c.model;
      if (!model) {
        model = (await models(!!opt.vision))[0];
        if (!model) throw new Error(opt.vision ? 'لا يتوفر نموذج يقرأ الصور لهذا المفتاح حاليًا.' : 'لا توجد نماذج متاحة لهذا المفتاح.');
        keep(model);
      }
      try { return await send(c, model, messages, opt); }
      catch (e) {
        if (e.status === 404 && !opt._retry) {   // اسم نموذج قديم: نختار نموذجًا حاليًا ونعيد مرة واحدة
          const fresh = (await models(!!opt.vision))[0];
          if (fresh && fresh !== model) { keep(fresh); return ask(messages, { ...opt, _retry: true }); }
        }
        throw e;
      }
    }

    function parseJSON(text) {
      try { return JSON.parse(text); } catch (e) {}
      const a = text.indexOf('{'), b = text.lastIndexOf('}');
      if (a >= 0 && b > a) { try { return JSON.parse(text.slice(a, b + 1)); } catch (e) {} }
      throw new Error('وصل الرد بصيغة غير مفهومة. أعد المحاولة.');
    }

    return { cfg, models, ask, parseJSON, NO_KEY, enabled: () => conf().ENABLE_AI !== false };
  })();
})();
